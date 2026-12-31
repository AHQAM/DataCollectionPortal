import { FieldValue } from "firebase-admin/firestore";
import { db } from "./config/db";
import { onCallGen2, HttpsError, CallableContextCompat } from "./config/gen2";
import { logAuditSafe } from "./auditLogger";
import { USER_ROLES } from "./roles";
import {
  sanitizeApprovalSteps,
  sanitizeProcedureFields,
} from "./config/workflowResolver";
import { sanitizeRolePermissions } from "./config/orgClaims";

export type StarterPackId =
  "HR_PACK" | "MERCHANDISING_PACK" | "SALES_PACK" | "IT_ADMIN_PACK";

interface StarterPackDefinition {
  id: StarterPackId;
  nameAr: string;
  nameEn: string;
  department: {
    code: string;
    nameAr: string;
    nameEn: string;
    descriptionAr: string;
    descriptionEn: string;
    sortOrder: number;
  };
  roles: Array<{
    code: string;
    nameAr: string;
    nameEn: string;
    descriptionAr: string;
    descriptionEn: string;
    scope: "SELF" | "BRANCH" | "DEPARTMENT" | "ALL";
    permissions: Record<string, boolean>;
  }>;
  procedures: Array<{
    code: string;
    category: string;
    titleAr: string;
    titleEn: string;
    descriptionAr: string;
    descriptionEn: string;
    fields: Array<Record<string, unknown>>;
    approvalSteps: Array<Record<string, unknown>>;
  }>;
  biAlertRule: {
    ruleId: string;
    nameAr: string;
    nameEn: string;
    metricType:
      | "SLA_COMPLIANCE_BELOW"
      | "OVERDUE_WORKFLOWS_ABOVE"
      | "CAMPAIGN_COMPLETION_BELOW";
    threshold: number;
    cooldownHours: number;
  };
  announcement: {
    announcementId: string;
    titleAr: string;
    titleEn: string;
    bodyAr: string;
    bodyEn: string;
    category: "HR" | "MERCHANDISING" | "SALES" | "IT";
    priority: "INFO" | "IMPORTANT" | "URGENT";
    requireAcknowledgement: boolean;
  };
}

export const STARTER_PACKS: Record<StarterPackId, StarterPackDefinition> = {
  HR_PACK: {
    id: "HR_PACK",
    nameAr: "حزمة الموارد البشرية",
    nameEn: "HR Operations Pack",
    department: {
      code: "HR",
      nameAr: "الموارد البشرية",
      nameEn: "Human Resources",
      descriptionAr: "إدارة شؤون الموظفين والإجازات والخطابات الرسمية.",
      descriptionEn:
        "Employee relations, leave requests, and official letters.",
      sortOrder: 10,
    },
    roles: [
      {
        code: "HR_MANAGER",
        nameAr: "مدير الموارد البشرية",
        nameEn: "HR Manager",
        descriptionAr: "اعتماد طلبات الموارد البشرية وإدارة السياسات.",
        descriptionEn: "Approves HR workflows and manages HR policies.",
        scope: "DEPARTMENT",
        permissions: {
          canApproveDepartment: true,
          canManageProcedures: true,
          canViewAllDepartments: true,
        },
      },
      {
        code: "HR_SPECIALIST",
        nameAr: "أخصائي موارد بشرية",
        nameEn: "HR Specialist",
        descriptionAr: "مراجعة وتنفيذ طلبات الموظفين اليومية.",
        descriptionEn: "Reviews and processes day-to-day employee requests.",
        scope: "DEPARTMENT",
        permissions: {
          canApproveDepartment: true,
        },
      },
    ],
    procedures: [
      {
        code: "HR_LEAVE_REQ",
        category: "HR",
        titleAr: "طلب إجازة أو استئذان",
        titleEn: "Leave & Permission Request",
        descriptionAr:
          "تقديم طلب إجازة سنوية أو طارئة أو استئذان مع اعتماد تلقائي حسب عدد الأيام.",
        descriptionEn:
          "Submit annual, emergency, or permission leave with conditional multi-step approval.",
        fields: [
          {
            fieldKey: "leaveType",
            labelAr: "نوع الإجازة",
            labelEn: "Leave Type",
            type: "select",
            required: true,
            options: [
              {
                value: "annual",
                labelAr: "إجازة سنوية",
                labelEn: "Annual Leave",
              },
              {
                value: "emergency",
                labelAr: "إجازة طارئة",
                labelEn: "Emergency Leave",
              },
              {
                value: "permission",
                labelAr: "استئذان ساعات",
                labelEn: "Short Permission",
              },
            ],
          },
          {
            fieldKey: "startDate",
            labelAr: "تاريخ البداية",
            labelEn: "Start Date",
            type: "date",
            required: true,
          },
          {
            fieldKey: "endDate",
            labelAr: "تاريخ النهاية",
            labelEn: "End Date",
            type: "date",
            required: true,
          },
          {
            fieldKey: "daysCount",
            labelAr: "عدد الأيام",
            labelEn: "Number of Days",
            type: "number",
            required: true,
          },
          {
            fieldKey: "reason",
            labelAr: "الملاحظات والمبرر",
            labelEn: "Notes & Reason",
            type: "textarea",
            required: false,
          },
        ],
        approvalSteps: [
          {
            stepOrder: 1,
            nameAr: "اعتماد المدير المباشر",
            nameEn: "Direct Manager Approval",
            approverType: "DIRECT_MANAGER",
            slaHours: 24,
          },
          {
            stepOrder: 2,
            nameAr: "اعتماد مدير الموارد البشرية (أكثر من 3 أيام)",
            nameEn: "HR Head Approval (> 3 days)",
            approverType: "DEPARTMENT_HEAD",
            slaHours: 48,
            condition: {
              fieldKey: "daysCount",
              operator: "gt",
              value: 3,
            },
          },
        ],
      },
      {
        code: "HR_LETTER_REQ",
        category: "HR",
        titleAr: "طلب خطاب تعريف أو شهادة راتب",
        titleEn: "Employment / Salary Letter Request",
        descriptionAr: "طلب إصدار خطاب تعريف بالراتب موجه لجهة خارجية.",
        descriptionEn: "Request an official employment or salary certificate.",
        fields: [
          {
            fieldKey: "letterType",
            labelAr: "نوع الخطاب",
            labelEn: "Letter Type",
            type: "select",
            required: true,
            options: [
              {
                value: "salary",
                labelAr: "تعريف بالراتب",
                labelEn: "Salary Certificate",
              },
              {
                value: "employment",
                labelAr: "إثبات عمل بدون راتب",
                labelEn: "Employment Verification",
              },
            ],
          },
          {
            fieldKey: "directedTo",
            labelAr: "الجهة الموجه إليها الخطاب",
            labelEn: "Directed To",
            type: "text",
            required: true,
          },
          {
            fieldKey: "notes",
            labelAr: "ملاحظات إضافية",
            labelEn: "Additional Notes",
            type: "textarea",
            required: false,
          },
        ],
        approvalSteps: [
          {
            stepOrder: 1,
            nameAr: "اعتماد وإصدار الموارد البشرية",
            nameEn: "HR Review & Issuance",
            approverType: "DEPARTMENT_HEAD",
            slaHours: 24,
          },
        ],
      },
    ],
    biAlertRule: {
      ruleId: "PACK_HR_SLA",
      nameAr: "انخفاض التزام SLA في الموارد البشرية",
      nameEn: "HR Workflow SLA Below 85%",
      metricType: "SLA_COMPLIANCE_BELOW",
      threshold: 85,
      cooldownHours: 12,
    },
    announcement: {
      announcementId: "PACK_ANN_HR",
      titleAr: "إطلاق بوابة طلبات الموارد البشرية الرقمية",
      titleEn: "Launch of Digital HR Requests Portal",
      bodyAr:
        "يمكن لجميع الموظفين الآن تقديم طلبات الإجازات وخطابات التعريف إلكترونياً ومتابعة حالة الاعتماد لحظياً عبر البوابة والتطبيق.",
      bodyEn:
        "All employees can now submit leave and official letter requests digitally and track live approval status on web and mobile.",
      category: "HR",
      priority: "IMPORTANT",
      requireAcknowledgement: true,
    },
  },

  MERCHANDISING_PACK: {
    id: "MERCHANDISING_PACK",
    nameAr: "حزمة الميرشندايزنج والجولات الميدانية",
    nameEn: "Merchandising & Retail Execution Pack",
    department: {
      code: "MERCH",
      nameAr: "إدارة الميرشندايزنج",
      nameEn: "Merchandising",
      descriptionAr:
        "متابعة المتاجر والبلانوجرام وصور الأرفف وبلاغات نفاد المخزون والتسعير.",
      descriptionEn:
        "Store execution, planogram audits, shelf photos, OOS and pricing compliance.",
      sortOrder: 20,
    },
    roles: [
      {
        code: "MERCH_LEAD",
        nameAr: "مشرف ميرشندايزنج",
        nameEn: "Merchandising Lead",
        descriptionAr: "مراجعة التزام المتاجر وتقارير BI وبلاغات الأرفف.",
        descriptionEn:
          "Oversees store scorecards, BI dashboards, and shelf alerts.",
        scope: "DEPARTMENT",
        permissions: {
          canViewBi: true,
          canApproveDepartment: true,
          canManageProcedures: true,
        },
      },
      {
        code: "MERCHANDISER",
        nameAr: "ميرشندايزر ميداني",
        nameEn: "Field Merchandiser",
        descriptionAr:
          "تنفيذ زيارات المتاجر ورفع صور الأرفف وبلاغات نفاد المخزون.",
        descriptionEn:
          "Executes store visits, shelf photography, and OOS reports.",
        scope: "SELF",
        permissions: {},
      },
    ],
    procedures: [
      {
        code: "MERCH_OOS_ALERT",
        category: "Merchandising",
        titleAr: "بلاغ نفاد مخزون أو مخالفة تسعير",
        titleEn: "Out-of-Stock & Pricing Violation Alert",
        descriptionAr:
          "توثيق فوري لنفاد صنف أو خطأ سعر في المتجر مع تصعيد سريع للحالات العاجلة.",
        descriptionEn:
          "Instant store OOS or pricing alert with rapid escalation for urgent issues.",
        fields: [
          {
            fieldKey: "storeCode",
            labelAr: "كود المتجر",
            labelEn: "Store Code",
            type: "text",
            required: true,
          },
          {
            fieldKey: "storeName",
            labelAr: "اسم المتجر",
            labelEn: "Store Name",
            type: "text",
            required: true,
          },
          {
            fieldKey: "issueType",
            labelAr: "نوع البلاغ",
            labelEn: "Issue Type",
            type: "select",
            required: true,
            options: [
              {
                value: "oos",
                labelAr: "نفاد مخزون (OOS)",
                labelEn: "Out of Stock",
              },
              {
                value: "price",
                labelAr: "مخالفة تسعير",
                labelEn: "Pricing Mismatch",
              },
              {
                value: "display",
                labelAr: "خلل في العرض / البلانوجرام",
                labelEn: "Planogram / Display Issue",
              },
            ],
          },
          {
            fieldKey: "skuName",
            labelAr: "الصنف / SKU المتأثر",
            labelEn: "Affected SKU / Product",
            type: "text",
            required: true,
          },
          {
            fieldKey: "severity",
            labelAr: "درجة الأهمية",
            labelEn: "Severity",
            type: "select",
            required: true,
            options: [
              { value: "Normal", labelAr: "عادي", labelEn: "Normal" },
              { value: "Urgent", labelAr: "عاجل", labelEn: "Urgent" },
            ],
          },
          {
            fieldKey: "notes",
            labelAr: "تفاصيل المعاينة الميدانية",
            labelEn: "Field Observation Notes",
            type: "textarea",
            required: false,
          },
        ],
        approvalSteps: [
          {
            stepOrder: 1,
            nameAr: "مراجعة مشرف الميرشندايزنج",
            nameEn: "Merchandising Supervisor Review",
            approverType: "DIRECT_MANAGER",
            slaHours: 12,
          },
          {
            stepOrder: 2,
            nameAr: "تصعيد لمدير القسم (للحالات العاجلة)",
            nameEn: "Department Head Escalation (Urgent)",
            approverType: "DEPARTMENT_HEAD",
            slaHours: 24,
            condition: {
              fieldKey: "severity",
              operator: "eq",
              value: "Urgent",
            },
          },
        ],
      },
      {
        code: "MERCH_PROMO_SETUP",
        category: "Merchandising",
        titleAr: "توثيق تنفيذ عرض ترويجي وبلانوجرام",
        titleEn: "Promo Display & Planogram Audit",
        descriptionAr: "تسجيل نسبة الالتزام بالعرض الترويجي وتجهيز الأرفف.",
        descriptionEn:
          "Log promo execution compliance and shelf display readiness.",
        fields: [
          {
            fieldKey: "storeCode",
            labelAr: "كود المتجر",
            labelEn: "Store Code",
            type: "text",
            required: true,
          },
          {
            fieldKey: "promoTitle",
            labelAr: "اسم الحملة الترويجية",
            labelEn: "Promo Campaign Name",
            type: "text",
            required: true,
          },
          {
            fieldKey: "compliancePct",
            labelAr: "نسبة الالتزام (%)",
            labelEn: "Compliance Score (%)",
            type: "number",
            required: true,
          },
          {
            fieldKey: "observations",
            labelAr: "ملاحظات الرف والعرض",
            labelEn: "Shelf & Display Notes",
            type: "textarea",
            required: false,
          },
        ],
        approvalSteps: [
          {
            stepOrder: 1,
            nameAr: "اعتماد المشرف المباشر",
            nameEn: "Direct Supervisor Approval",
            approverType: "DIRECT_MANAGER",
            slaHours: 24,
          },
        ],
      },
    ],
    biAlertRule: {
      ruleId: "PACK_MERCH_COMPLETION",
      nameAr: "انخفاض إنجاز زيارات الميرشندايزنج عن 80%",
      nameEn: "Merchandising Visit Completion Below 80%",
      metricType: "CAMPAIGN_COMPLETION_BELOW",
      threshold: 80,
      cooldownHours: 12,
    },
    announcement: {
      announcementId: "PACK_ANN_MERCH",
      titleAr: "دليل معايير البلانوجرام وتصوير الأرفف",
      titleEn: "Planogram & Shelf Photo Audit Standards",
      bodyAr:
        "يرجى التأكد في كل زيارة متجر من توثيق الإحداثيات الجغرافية (GPS) والتقاط صورة واضحة للرف الرئيسي، ورفع بلاغ نفاد المخزون فوراً عبر إدارة الميرشندايزنج.",
      bodyEn:
        "For every store visit, please capture verified GPS coordinates and a clear shelf photo, and report any Out-of-Stock items immediately via the Merchandising Hub.",
      category: "MERCHANDISING",
      priority: "IMPORTANT",
      requireAcknowledgement: true,
    },
  },

  SALES_PACK: {
    id: "SALES_PACK",
    nameAr: "حزمة المبيعات والعملاء",
    nameEn: "Sales Operations Pack",
    department: {
      code: "SALES",
      nameAr: "إدارة المبيعات",
      nameEn: "Sales Operations",
      descriptionAr: "إدارة الموافقات التجارية، الخصومات، وفتح حسابات العملاء.",
      descriptionEn:
        "Commercial approvals, discounts, and customer onboarding.",
      sortOrder: 30,
    },
    roles: [
      {
        code: "SALES_DIRECTOR",
        nameAr: "مدير المبيعات",
        nameEn: "Sales Director",
        descriptionAr: "اعتماد الخصومات الاستثنائية ومراجعة تقارير BI.",
        descriptionEn: "Approves special discounts and monitors sales BI.",
        scope: "DEPARTMENT",
        permissions: {
          canViewBi: true,
          canApproveDepartment: true,
          canManageProcedures: true,
        },
      },
      {
        code: "SALES_REP",
        nameAr: "مندوب مبيعات",
        nameEn: "Sales Representative",
        descriptionAr: "تقديم طلبات العملاء والخصومات التجارية.",
        descriptionEn: "Submits customer onboarding and commercial requests.",
        scope: "SELF",
        permissions: {},
      },
    ],
    procedures: [
      {
        code: "SALES_CREDIT_LIMIT",
        category: "Sales",
        titleAr: "طلب رفع الحد الائتماني",
        titleEn: "Credit Limit Increase Request",
        descriptionAr:
          "النموذج المعتمد لحركة العميل وطلب رفع الحد الائتماني والفترة الائتمانية مع تفاصيل المديونية.",
        descriptionEn:
          "Official customer credit limit & period increase request with debt aging and payment history.",
        fields: [
          {
            fieldKey: "customer_name",
            labelAr: "اسم العميل",
            labelEn: "Customer Name",
            fieldType: "text",
            isRequired: true,
          },
          {
            fieldKey: "customer_number",
            labelAr: "رقم العميل",
            labelEn: "Customer Number",
            fieldType: "text",
            isRequired: true,
          },
          {
            fieldKey: "branch",
            labelAr: "الفرع",
            labelEn: "Branch",
            fieldType: "text",
            isRequired: true,
          },
          {
            fieldKey: "customer_type",
            labelAr: "نوع العميل",
            labelEn: "Customer Type",
            fieldType: "text",
            isRequired: true,
          },
          {
            fieldKey: "request_date",
            labelAr: "التاريخ",
            labelEn: "Date",
            fieldType: "date",
            isRequired: true,
          },
          {
            fieldKey: "current_credit_limit",
            labelAr: "الحد الائتماني (الحالي)",
            labelEn: "Current Credit Limit",
            fieldType: "currency",
            isRequired: true,
          },
          {
            fieldKey: "requested_credit_limit",
            labelAr: "الحد الائتماني (المطلوب)",
            labelEn: "Requested Credit Limit",
            fieldType: "currency",
            isRequired: true,
          },
          {
            fieldKey: "current_credit_period",
            labelAr: "الفترة الائتمانية (الحالية - بالأيام)",
            labelEn: "Current Credit Period (Days)",
            fieldType: "integer",
            isRequired: true,
          },
          {
            fieldKey: "requested_credit_period",
            labelAr: "الفترة الائتمانية (المطلوبة - بالأيام)",
            labelEn: "Requested Credit Period (Days)",
            fieldType: "integer",
            isRequired: true,
          },
          {
            fieldKey: "current_debt",
            labelAr: "المديونية الحالية",
            labelEn: "Current Debt Balance",
            fieldType: "currency",
            isRequired: true,
          },
          {
            fieldKey: "debt_period",
            labelAr: "فترة المديونية",
            labelEn: "Debt Aging Period",
            fieldType: "text",
            isRequired: true,
          },
          {
            fieldKey: "debt_due_date",
            labelAr: "موعد تاريخ سداد المديونية",
            labelEn: "Scheduled Debt Payment Date",
            fieldType: "date",
            isRequired: true,
          },
          {
            fieldKey: "last_invoice_date",
            labelAr: "تاريخ آخر فاتورة",
            labelEn: "Last Invoice Date",
            fieldType: "date",
            isRequired: true,
          },
          {
            fieldKey: "last_payment_date",
            labelAr: "تاريخ آخر سداد",
            labelEn: "Last Payment Date",
            fieldType: "date",
            isRequired: true,
          },
          {
            fieldKey: "last_invoice_value",
            labelAr: "قيمة الفاتورة",
            labelEn: "Last Invoice Value",
            fieldType: "currency",
            isRequired: true,
          },
          {
            fieldKey: "notes",
            labelAr: "الملاحظات",
            labelEn: "Notes",
            fieldType: "textarea",
            isRequired: false,
          },
        ],
        approvalSteps: [
          {
            stepOrder: 1,
            nameAr: "مراجعة مشرف / مدير الفرع",
            nameEn: "Branch / Direct Manager Review",
            approverType: "DIRECT_MANAGER",
            slaHours: 12,
          },
          {
            stepOrder: 2,
            nameAr: "اعتماد مدير المبيعات / الائتمان",
            nameEn: "Sales & Credit Director Approval",
            approverType: "DEPARTMENT_HEAD",
            slaHours: 24,
          },
        ],
      },
      {
        code: "SALES_EXCEPTIONAL_OFFER",
        category: "Sales",
        titleAr: "العرض الاستثنائي (FSF#31-13)",
        titleEn: "Exceptional Commercial Offer (FSF#31-13)",
        descriptionAr:
          "نموذج العرض الاستثنائي المعتمد (FSF#31-13,rev.0) لتوثيق الأصناف والعروض والخصومات.",
        descriptionEn:
          "Official Exceptional Offer form (FSF#31-13,rev.0) with items, official offers, annual contracts, and cash discounts.",
        fields: [
          {
            fieldKey: "customer_name",
            labelAr: "اسم العميل",
            labelEn: "Customer Name",
            fieldType: "text",
            isRequired: true,
          },
          {
            fieldKey: "customer_number",
            labelAr: "رقم العميل",
            labelEn: "Customer Number",
            fieldType: "text",
            isRequired: true,
          },
          {
            fieldKey: "order_number",
            labelAr: "رقم الطلب",
            labelEn: "Order Number",
            fieldType: "text",
            isRequired: true,
          },
          {
            fieldKey: "order_date",
            labelAr: "تاريخ الطلب",
            labelEn: "Order Date",
            fieldType: "date",
            isRequired: true,
          },
          {
            fieldKey: "order_due_date",
            labelAr: "تاريخ استحقاق الطلب",
            labelEn: "Order Due Date",
            fieldType: "date",
            isRequired: true,
          },
          {
            fieldKey: "order_expiry_date",
            labelAr: "تاريخ انتهاء الطلب",
            labelEn: "Order Expiry Date",
            fieldType: "date",
            isRequired: true,
          },
          {
            fieldKey: "item_name",
            labelAr: "اسم الصنف (الرئيسي)",
            labelEn: "Primary Item Name",
            fieldType: "text",
            isRequired: true,
          },
          {
            fieldKey: "invoice_quantity",
            labelAr: "كمية الفاتورة",
            labelEn: "Invoice Quantity",
            fieldType: "decimal",
            isRequired: true,
          },
          {
            fieldKey: "official_offer",
            labelAr: "العرض الرسمي",
            labelEn: "Official Offer",
            fieldType: "text",
            isRequired: false,
          },
          {
            fieldKey: "annual_contract",
            labelAr: "عقد سنوي",
            labelEn: "Annual Contract",
            fieldType: "text",
            isRequired: false,
          },
          {
            fieldKey: "cash_discount_total",
            labelAr: "خصم نقدي على إجمالي الفاتورة",
            labelEn: "Cash Discount on Invoice Total",
            fieldType: "text",
            isRequired: false,
          },
          {
            fieldKey: "additional_items",
            labelAr: "أصناف إضافية (إن وجدت)",
            labelEn: "Additional Items (if any)",
            fieldType: "textarea",
            isRequired: false,
          },
          {
            fieldKey: "notes",
            labelAr: "ملاحظات",
            labelEn: "Notes",
            fieldType: "textarea",
            isRequired: false,
          },
        ],
        approvalSteps: [
          {
            stepOrder: 1,
            nameAr: "اعتماد مشرف المبيعات",
            nameEn: "Sales Supervisor Approval",
            approverType: "DIRECT_MANAGER",
            slaHours: 12,
          },
          {
            stepOrder: 2,
            nameAr: "اعتماد مدير المبيعات",
            nameEn: "Sales Director Approval",
            approverType: "DEPARTMENT_HEAD",
            slaHours: 24,
          },
        ],
      },
      {
        code: "SALES_NAFITH_BOND",
        category: "Sales",
        titleAr: "سند نافذ (سندات تنفيذية من شركة لفرد)",
        titleEn: "Nafith Promissory Note (Company to Individual)",
        descriptionAr:
          "النموذج المعتمد لإصدار سند تنفيذي عبر منصة نافذ من شركة لفرد.",
        descriptionEn:
          "Official Nafith platform promissory note request from company to individual.",
        fields: [
          {
            fieldKey: "bond_amount",
            labelAr: "قيمة السند",
            labelEn: "Promissory Note Amount",
            fieldType: "currency",
            isRequired: true,
          },
          {
            fieldKey: "max_approval_period",
            labelAr: "أقصى فترة للموافقة",
            labelEn: "Maximum Approval Period",
            fieldType: "text",
            isRequired: true,
          },
          {
            fieldKey: "promissory_reason",
            labelAr: "سبب سند الأمر",
            labelEn: "Reason for Promissory Note",
            fieldType: "textarea",
            isRequired: true,
          },
          {
            fieldKey: "authorized_person_name",
            labelAr: "اسم الشخص المفوض",
            labelEn: "Authorized Person Name",
            fieldType: "text",
            isRequired: true,
          },
          {
            fieldKey: "authorized_person_id",
            labelAr: "رقم الهوية",
            labelEn: "National ID / Iqama No.",
            fieldType: "text",
            isRequired: true,
          },
          {
            fieldKey: "authorized_person_mobile",
            labelAr: "رقم الجوال",
            labelEn: "Mobile Number",
            fieldType: "text",
            isRequired: true,
          },
          {
            fieldKey: "customer_name",
            labelAr: "اسم العميل",
            labelEn: "Customer Name",
            fieldType: "text",
            isRequired: true,
          },
          {
            fieldKey: "customer_system_no",
            labelAr: "رقمه في النظام",
            labelEn: "Customer System Number",
            fieldType: "text",
            isRequired: true,
          },
        ],
        approvalSteps: [
          {
            stepOrder: 1,
            nameAr: "مراجعة المدير المباشر / مشرف الفرع",
            nameEn: "Direct Manager / Branch Review",
            approverType: "DIRECT_MANAGER",
            slaHours: 12,
          },
          {
            stepOrder: 2,
            nameAr: "اعتماد الإدارة وإصدار السند في منصة نافذ",
            nameEn: "Management Approval & Nafith Issuance",
            approverType: "DEPARTMENT_HEAD",
            slaHours: 24,
          },
        ],
      },
      {
        code: "SALES_CUSTOMER_DATA",
        category: "Sales",
        titleAr: "تفريغ بيانات العملاء (FSF#31-07)",
        titleEn: "Customer Data Extraction & Onboarding (FSF#31-07)",
        descriptionAr:
          "النموذج الرسمي لتفريغ بيانات العميل (FSF#31-07,rev.0) شاملاً 25 بنداً والعنوان الوطني الكامل.",
        descriptionEn:
          "Official 25-item Customer Data Extraction form (FSF#31-07,rev.0) with CR, VAT, Owner/Agent & full National Address.",
        fields: [
          {
            fieldKey: "branch",
            labelAr: "1. الفرع",
            labelEn: "1. Branch",
            fieldType: "text",
            isRequired: true,
          },
          {
            fieldKey: "sales_rep_name",
            labelAr: "2. اسم المندوب",
            labelEn: "2. Sales Representative Name",
            fieldType: "text",
            isRequired: true,
          },
          {
            fieldKey: "customer_target_no",
            labelAr: "3. رقم العميل / الاستهداف",
            labelEn: "3. Customer / Target Number",
            fieldType: "text",
            isRequired: true,
          },
          {
            fieldKey: "target_date",
            labelAr: "4. تاريخ الاستهداف",
            labelEn: "4. Target Date",
            fieldType: "date",
            isRequired: true,
          },
          {
            fieldKey: "trade_shop_name",
            labelAr: "5. اسم المحل التجاري",
            labelEn: "5. Commercial / Shop Name",
            fieldType: "text",
            isRequired: true,
          },
          {
            fieldKey: "commercial_reg_no",
            labelAr: "6. رقم السجل التجاري",
            labelEn: "6. Commercial Registration (CR) No.",
            fieldType: "text",
            isRequired: true,
          },
          {
            fieldKey: "municipality_license_no",
            labelAr: "7. رقم رخصة البلدية",
            labelEn: "7. Municipality License No.",
            fieldType: "text",
            isRequired: false,
          },
          {
            fieldKey: "vat_tax_no",
            labelAr: "8. الرقم الضريبي",
            labelEn: "8. VAT / Tax Number",
            fieldType: "text",
            isRequired: true,
          },
          {
            fieldKey: "owner_name",
            labelAr: "9. اسم المالك",
            labelEn: "9. Owner Name",
            fieldType: "text",
            isRequired: true,
          },
          {
            fieldKey: "owner_id_no",
            labelAr: "10. رقم هوية المالك",
            labelEn: "10. Owner ID / Iqama Number",
            fieldType: "text",
            isRequired: true,
          },
          {
            fieldKey: "owner_mobile",
            labelAr: "11. رقم جوال المالك",
            labelEn: "11. Owner Mobile Number",
            fieldType: "text",
            isRequired: true,
          },
          {
            fieldKey: "recipient_agent_name",
            labelAr: "12. اسم المستلم / الوكيل",
            labelEn: "12. Recipient / Agent Name",
            fieldType: "text",
            isRequired: false,
          },
          {
            fieldKey: "recipient_agent_id",
            labelAr: "13. رقم هوية المستلم / الوكيل",
            labelEn: "13. Recipient / Agent ID Number",
            fieldType: "text",
            isRequired: false,
          },
          {
            fieldKey: "recipient_agent_mobile",
            labelAr: "14. رقم جوال المستلم / الوكيل",
            labelEn: "14. Recipient / Agent Mobile",
            fieldType: "text",
            isRequired: false,
          },
          {
            fieldKey: "credit_limit",
            labelAr: "15. حد الدين",
            labelEn: "15. Credit Limit",
            fieldType: "currency",
            isRequired: false,
          },
          {
            fieldKey: "credit_period",
            labelAr: "16. الفترة الائتمانية (بالأيام)",
            labelEn: "16. Credit Period (Days)",
            fieldType: "integer",
            isRequired: false,
          },
          {
            fieldKey: "national_address",
            labelAr: "17. العنوان الوطني",
            labelEn: "17. National Address",
            fieldType: "text",
            isRequired: true,
          },
          {
            fieldKey: "building_no",
            labelAr: "18. رقم المبنى",
            labelEn: "18. Building Number",
            fieldType: "text",
            isRequired: true,
          },
          {
            fieldKey: "street_name",
            labelAr: "19. الشارع",
            labelEn: "19. Street",
            fieldType: "text",
            isRequired: true,
          },
          {
            fieldKey: "district_name",
            labelAr: "20. الحي",
            labelEn: "20. District",
            fieldType: "text",
            isRequired: true,
          },
          {
            fieldKey: "city_name",
            labelAr: "21. المدينة",
            labelEn: "21. City",
            fieldType: "text",
            isRequired: true,
          },
          {
            fieldKey: "postal_code",
            labelAr: "22. الرمز البريدي",
            labelEn: "22. Postal Code",
            fieldType: "text",
            isRequired: true,
          },
          {
            fieldKey: "secondary_no",
            labelAr: "23. الرقم الإضافي / الرقم الثانوي",
            labelEn: "23. Additional / Secondary Number",
            fieldType: "text",
            isRequired: false,
          },
          {
            fieldKey: "short_address",
            labelAr: "24. العنوان المختصر",
            labelEn: "24. Short Address",
            fieldType: "text",
            isRequired: true,
          },
          {
            fieldKey: "identifier_code",
            labelAr: "25. المعرف",
            labelEn: "25. Identifier",
            fieldType: "text",
            isRequired: false,
          },
          {
            fieldKey: "notes",
            labelAr: "ملاحظات عامة",
            labelEn: "General Notes",
            fieldType: "textarea",
            isRequired: false,
          },
        ],
        approvalSteps: [
          {
            stepOrder: 1,
            nameAr: "مراجعة مشرف الفرع",
            nameEn: "Branch Supervisor Verification",
            approverType: "BRANCH_SUPERVISOR",
            slaHours: 12,
          },
          {
            stepOrder: 2,
            nameAr: "اعتماد مدير المبيعات وتسجيل العميل بالنظام",
            nameEn: "Sales Director Approval & ERP Registration",
            approverType: "DEPARTMENT_HEAD",
            slaHours: 24,
          },
        ],
      },
      {
        code: "SALES_DISCOUNT_REQ",
        category: "Sales",
        titleAr: "طلب اعتماد خصم تجاري استثنائي",
        titleEn: "Special Commercial Discount Approval",
        descriptionAr:
          "تقديم طلب خصم إضافي لعميل مع تصعيد تلقائي لمدير المبيعات عند تجاوز 10%.",
        descriptionEn:
          "Request an exceptional commercial discount with automatic director escalation above 10%.",
        fields: [
          {
            fieldKey: "customerName",
            labelAr: "اسم العميل",
            labelEn: "Customer Name",
            type: "text",
            required: true,
          },
          {
            fieldKey: "discountPct",
            labelAr: "نسبة الخصم المطلوبة (%)",
            labelEn: "Requested Discount (%)",
            type: "number",
            required: true,
          },
          {
            fieldKey: "orderValue",
            labelAr: "قيمة الطلب التقديرية",
            labelEn: "Estimated Order Value",
            type: "number",
            required: true,
          },
          {
            fieldKey: "justification",
            labelAr: "المبرر التجاري",
            labelEn: "Commercial Justification",
            type: "textarea",
            required: true,
          },
        ],
        approvalSteps: [
          {
            stepOrder: 1,
            nameAr: "اعتماد مشرف المبيعات",
            nameEn: "Sales Supervisor Approval",
            approverType: "DIRECT_MANAGER",
            slaHours: 12,
          },
          {
            stepOrder: 2,
            nameAr: "اعتماد مدير المبيعات (خصم أعلى من 10%)",
            nameEn: "Sales Director Approval (> 10%)",
            approverType: "DEPARTMENT_HEAD",
            slaHours: 24,
            condition: {
              fieldKey: "discountPct",
              operator: "gt",
              value: 10,
            },
          },
        ],
      },
      {
        code: "SALES_NEW_CUSTOMER",
        category: "Sales",
        titleAr: "طلب فتح حساب عميل جديد",
        titleEn: "New Customer Onboarding Request",
        descriptionAr: "توثيق بيانات عميل جديد واعتماد ضمه لقائمة الفروع.",
        descriptionEn: "Register a new customer account for branch approval.",
        fields: [
          {
            fieldKey: "companyName",
            labelAr: "اسم المنشأة / العميل",
            labelEn: "Company / Outlet Name",
            type: "text",
            required: true,
          },
          {
            fieldKey: "city",
            labelAr: "المدينة / المنطقة",
            labelEn: "City / Region",
            type: "text",
            required: true,
          },
          {
            fieldKey: "contactPhone",
            labelAr: "رقم التواصل",
            labelEn: "Contact Phone",
            type: "text",
            required: true,
          },
          {
            fieldKey: "expectedMonthlyVolume",
            labelAr: "الحجم الشهري المتوقع",
            labelEn: "Expected Monthly Volume",
            type: "number",
            required: false,
          },
        ],
        approvalSteps: [
          {
            stepOrder: 1,
            nameAr: "اعتماد مدير الفرع / المبيعات",
            nameEn: "Sales Manager Approval",
            approverType: "DIRECT_MANAGER",
            slaHours: 24,
          },
        ],
      },
    ],
    biAlertRule: {
      ruleId: "PACK_SALES_OVERDUE",
      nameAr: "تراكم طلبات المبيعات المتأخرة عن المهلة",
      nameEn: "Sales Overdue Workflows Above 5",
      metricType: "OVERDUE_WORKFLOWS_ABOVE",
      threshold: 5,
      cooldownHours: 12,
    },
    announcement: {
      announcementId: "PACK_ANN_SALES",
      titleAr: "سياسة الموافقات التجارية والخصومات",
      titleEn: "Commercial Discounts & Approvals Policy",
      bodyAr:
        "تخضع جميع طلبات الخصم الاستثنائية وفتح حسابات العملاء الجدد لدورة الاعتماد الرقمية داخل البوابة لضمان سرعة الاستجابة والشفافية.",
      bodyEn:
        "All special discount and new customer requests follow the digital approval workflow inside the portal for fast turnaround and transparency.",
      category: "SALES",
      priority: "INFO",
      requireAcknowledgement: false,
    },
  },

  IT_ADMIN_PACK: {
    id: "IT_ADMIN_PACK",
    nameAr: "حزمة تقنية المعلومات والخدمات الإدارية",
    nameEn: "IT & General Services Pack",
    department: {
      code: "IT_ADMIN",
      nameAr: "تقنية المعلومات والخدمات الإدارية",
      nameEn: "IT & General Services",
      descriptionAr: "طلبات الأجهزة والصلاحيات والصيانة والخدمات الداخلية.",
      descriptionEn: "IT equipment, access provisioning, and facility support.",
      sortOrder: 40,
    },
    roles: [
      {
        code: "IT_MANAGER",
        nameAr: "مدير تقنية المعلومات",
        nameEn: "IT Manager",
        descriptionAr: "اعتماد طلبات الأجهزة والصلاحيات الفنية.",
        descriptionEn: "Approves IT equipment and system access requests.",
        scope: "DEPARTMENT",
        permissions: {
          canApproveDepartment: true,
          canManageProcedures: true,
        },
      },
    ],
    procedures: [
      {
        code: "IT_ASSET_REQ",
        category: "IT",
        titleAr: "طلب جهاز أو صلاحية نظام",
        titleEn: "IT Equipment & System Access Request",
        descriptionAr: "طلب حاسب محمول، هاتف عمل، أو صلاحية دخول لنظام داخلي.",
        descriptionEn:
          "Request hardware, work devices, or internal system access.",
        fields: [
          {
            fieldKey: "requestType",
            labelAr: "نوع الطلب",
            labelEn: "Request Type",
            type: "select",
            required: true,
            options: [
              { value: "laptop", labelAr: "حاسب محمول", labelEn: "Laptop" },
              {
                value: "mobile",
                labelAr: "هاتف / جهاز لوحي ميداني",
                labelEn: "Field Mobile / Tablet",
              },
              {
                value: "access",
                labelAr: "صلاحية نظام / بريد إلكتروني",
                labelEn: "System Access / Email",
              },
            ],
          },
          {
            fieldKey: "urgency",
            labelAr: "الأولوية",
            labelEn: "Urgency",
            type: "select",
            required: true,
            options: [
              { value: "Normal", labelAr: "عادي", labelEn: "Normal" },
              { value: "High", labelAr: "عاجل", labelEn: "High" },
            ],
          },
          {
            fieldKey: "businessJustification",
            labelAr: "مبرر الاحتياج",
            labelEn: "Business Justification",
            type: "textarea",
            required: true,
          },
        ],
        approvalSteps: [
          {
            stepOrder: 1,
            nameAr: "موافقة المدير المباشر",
            nameEn: "Direct Manager Approval",
            approverType: "DIRECT_MANAGER",
            slaHours: 24,
          },
          {
            stepOrder: 2,
            nameAr: "اعتماد وتنفيذ تقنية المعلومات",
            nameEn: "IT Provisioning Approval",
            approverType: "DEPARTMENT_HEAD",
            slaHours: 24,
          },
        ],
      },
      {
        code: "ADMIN_MAINT_REQ",
        category: "Operations",
        titleAr: "طلب صيانة أو خدمات إدارية",
        titleEn: "Facility Maintenance & Admin Request",
        descriptionAr:
          "الإبلاغ عن احتياج صيانة أو تجهيز في المكتب أو المستودع.",
        descriptionEn: "Log an office or warehouse maintenance/admin request.",
        fields: [
          {
            fieldKey: "location",
            labelAr: "الموقع / الفرع",
            labelEn: "Location / Branch",
            type: "text",
            required: true,
          },
          {
            fieldKey: "issueSummary",
            labelAr: "ملخص الطلب",
            labelEn: "Summary",
            type: "text",
            required: true,
          },
          {
            fieldKey: "details",
            labelAr: "التفاصيل",
            labelEn: "Details",
            type: "textarea",
            required: false,
          },
        ],
        approvalSteps: [
          {
            stepOrder: 1,
            nameAr: "اعتماد الخدمات الإدارية",
            nameEn: "General Services Approval",
            approverType: "DEPARTMENT_HEAD",
            slaHours: 48,
          },
        ],
      },
    ],
    biAlertRule: {
      ruleId: "PACK_IT_SLA",
      nameAr: "انخفاض التزام SLA في تقنية المعلومات عن 90%",
      nameEn: "IT Support SLA Below 90%",
      metricType: "SLA_COMPLIANCE_BELOW",
      threshold: 90,
      cooldownHours: 12,
    },
    announcement: {
      announcementId: "PACK_ANN_IT",
      titleAr: "سياسة أمن المعلومات وطلبات الدعم الفني",
      titleEn: "IT Security & Support Guidelines",
      bodyAr:
        "يرجى تقديم جميع طلبات الأجهزة الجديدة أو صلاحيات الأنظمة عبر بوابة العمليات لضمان التوثيق والسرعة في التنفيذ.",
      bodyEn:
        "Please submit all new hardware and system access requests through the Operations Portal for fast, audited fulfillment.",
      category: "IT",
      priority: "INFO",
      requireAcknowledgement: true,
    },
  },
};

function checkStarterPackAdmin(context: CallableContextCompat) {
  if (!context.auth) {
    throw new HttpsError("unauthenticated", "Authentication required.");
  }
  const token = context.auth.token;
  if (token.role !== USER_ROLES.ADMIN && token.canManageOrg !== true) {
    throw new HttpsError(
      "permission-denied",
      "صلاحية مدير النظام مطلوبة لتفعيل حزم التجهيز السريع. | Admin privileges required to deploy starter packs.",
    );
  }
}

/**
 * deployDepartmentStarterPack — Idempotent 1-click company setup engine.
 * Safely creates departments, custom roles, published/draft procedures,
 * BI alert rules, and onboarding circulars without overwriting customized docs.
 */
export const deployDepartmentStarterPack = onCallGen2(async (data, context) => {
  checkStarterPackAdmin(context);

  const rawPackIds: unknown[] = Array.isArray(data?.packIds)
    ? data.packIds
    : [];
  const validPackIds: StarterPackId[] = Array.from(
    new Set<StarterPackId>(
      rawPackIds.filter(
        (id): id is StarterPackId =>
          typeof id === "string" && id in STARTER_PACKS,
      ),
    ),
  );

  if (validPackIds.length === 0) {
    throw new HttpsError(
      "invalid-argument",
      "يرجى اختيار حزمة قسم واحدة على الأقل. | Select at least one valid starter pack.",
    );
  }

  const publishProcedures = data?.publishProcedures !== false;
  const includeAnnouncements = data?.includeAnnouncements !== false;
  const includeBiAlerts = data?.includeBiAlerts !== false;

  const uid = context.auth!.uid;
  const nowIso = new Date().toISOString();
  const nowTs = FieldValue.serverTimestamp();

  const created = {
    departments: 0,
    roles: 0,
    procedures: 0,
    biAlerts: 0,
    announcements: 0,
  };
  const skipped = {
    departments: 0,
    roles: 0,
    procedures: 0,
    biAlerts: 0,
    announcements: 0,
  };

  for (const packId of validPackIds) {
    const pack = STARTER_PACKS[packId];

    // 1. Department (idempotent)
    const deptRef = db.collection("departments").doc(pack.department.code);
    const deptSnap = await deptRef.get();
    if (!deptSnap.exists) {
      await deptRef.set({
        departmentId: pack.department.code,
        code: pack.department.code,
        nameAr: pack.department.nameAr,
        nameEn: pack.department.nameEn,
        descriptionAr: pack.department.descriptionAr,
        descriptionEn: pack.department.descriptionEn,
        parentDepartmentId: null,
        headUserId: uid,
        sortOrder: pack.department.sortOrder,
        isActive: true,
        createdBy: uid,
        createdAt: nowIso,
        updatedAt: nowTs,
      });
      created.departments++;
    } else {
      skipped.departments++;
    }

    // 2. Custom Roles (idempotent)
    for (const role of pack.roles) {
      const roleRef = db.collection("roles").doc(role.code);
      const roleSnap = await roleRef.get();
      if (!roleSnap.exists) {
        await roleRef.set({
          roleId: role.code,
          code: role.code,
          nameAr: role.nameAr,
          nameEn: role.nameEn,
          descriptionAr: role.descriptionAr,
          descriptionEn: role.descriptionEn,
          scope: role.scope,
          permissions: sanitizeRolePermissions(role.permissions),
          isSystem: false,
          isActive: true,
          createdBy: uid,
          createdAt: nowIso,
          updatedAt: nowTs,
        });
        created.roles++;
      } else {
        skipped.roles++;
      }
    }

    // 3. Procedures (idempotent)
    for (const proc of pack.procedures) {
      const procRef = db.collection("procedures").doc(proc.code);
      const procSnap = await procRef.get();
      if (!procSnap.exists) {
        await procRef.set({
          procedureId: proc.code,
          code: proc.code,
          departmentId: pack.department.code,
          category: proc.category,
          titleAr: proc.titleAr,
          titleEn: proc.titleEn,
          descriptionAr: proc.descriptionAr,
          descriptionEn: proc.descriptionEn,
          status: publishProcedures ? "Published" : "Draft",
          schemaVersion: 1,
          fields: sanitizeProcedureFields(proc.fields),
          approvalSteps: sanitizeApprovalSteps(proc.approvalSteps),
          visibility: { departmentIds: [], branchIds: [], roleIds: [] },
          createdBy: uid,
          createdAt: nowIso,
          publishedAt: publishProcedures ? nowIso : null,
          updatedAt: nowTs,
        });
        created.procedures++;
      } else {
        skipped.procedures++;
      }
    }

    // 4. BI KPI Alert Rule (idempotent)
    if (includeBiAlerts) {
      const alertRef = db
        .collection("biAlertRules")
        .doc(pack.biAlertRule.ruleId);
      const alertSnap = await alertRef.get();
      if (!alertSnap.exists) {
        await alertRef.set({
          ruleId: pack.biAlertRule.ruleId,
          nameAr: pack.biAlertRule.nameAr,
          nameEn: pack.biAlertRule.nameEn,
          metricType: pack.biAlertRule.metricType,
          threshold: pack.biAlertRule.threshold,
          fieldKey: null,
          departmentId: pack.department.code,
          branchId: null,
          requestId: null,
          cooldownHours: pack.biAlertRule.cooldownHours,
          recipientUserIds: [uid],
          notifyDepartmentHead: true,
          isActive: true,
          lastTriggeredAt: null,
          lastEvaluatedValue: null,
          createdBy: uid,
          createdAt: nowIso,
          updatedAt: nowTs,
        });
        created.biAlerts++;
      } else {
        skipped.biAlerts++;
      }
    }

    // 5. Onboarding Circular / Announcement (idempotent)
    if (includeAnnouncements) {
      const annRef = db
        .collection("announcements")
        .doc(pack.announcement.announcementId);
      const annSnap = await annRef.get();
      if (!annSnap.exists) {
        await annRef.set({
          announcementId: pack.announcement.announcementId,
          titleAr: pack.announcement.titleAr,
          titleEn: pack.announcement.titleEn,
          bodyAr: pack.announcement.bodyAr,
          bodyEn: pack.announcement.bodyEn,
          category: pack.announcement.category,
          priority: pack.announcement.priority,
          status: "Published",
          isPinned: false,
          requireAcknowledgement: pack.announcement.requireAcknowledgement,
          attachmentUrl: null,
          attachmentName: null,
          visibility: { departmentIds: [], branchIds: [], roleIds: [] },
          expiresAt: null,
          ackCount: 0,
          createdBy: uid,
          createdByNameAr: "إدارة النظام",
          createdByNameEn: "System Admin",
          createdAt: nowIso,
          publishedAt: nowIso,
          updatedAt: nowTs,
        });
        created.announcements++;
      } else {
        skipped.announcements++;
      }
    }
  }

  await logAuditSafe({
    userId: uid,
    userRole: context.auth!.token.role || "ADMIN",
    action: "STARTER_PACKS_DEPLOYED",
    entityType: "SYSTEM",
    entityId: validPackIds.join(","),
    details: { validPackIds, created, skipped },
  });

  return {
    success: true,
    deployedPacks: validPackIds,
    created,
    skipped,
  };
});
