import { RolePermissions, RoleScope } from "../../../types";

export const DEFAULT_ROLE_PERMISSIONS: RolePermissions = {
  canSubmitProcedures: true,
  canApproveRequests: false,
  canManageProcedures: false,
  canManageDepartments: false,
  canManageRoles: false,
  canManageUsers: false,
  canManageFieldCampaigns: false,
  canViewBi: false,
  canExportReports: false,
  canViewAllDepartments: false,
  canViewAllBranches: false,
  canCreateChannels: false,
};

export interface PermissionMeta {
  key: keyof RolePermissions;
  labelAr: string;
  labelEn: string;
  descAr: string;
  descEn: string;
}

export const PERMISSION_METADATA: PermissionMeta[] = [
  {
    key: "canSubmitProcedures",
    labelAr: "تقديم الطلبات والإجراءات",
    labelEn: "Submit Procedures & Requests",
    descAr: "بدء وتقديم طلبات وإجراءات داخلية جديدة",
    descEn: "Initiate and submit internal procedure requests",
  },
  {
    key: "canApproveRequests",
    labelAr: "اعتماد ومراجعة الطلبات",
    labelEn: "Approve / Review Requests",
    descAr: "اعتماد أو رفض أو إرجاع الطلبات ضمن مراحل الموافقة",
    descEn: "Approve, reject, or return workflow requests",
  },
  {
    key: "canManageProcedures",
    labelAr: "إدارة كتالوج الإجراءات والنماذج",
    labelEn: "Manage Procedures & Workflows",
    descAr: "إنشاء وتعديل نماذج الإجراءات ومسارات الاعتماد",
    descEn: "Create and edit procedure forms and approval chains",
  },
  {
    key: "canManageDepartments",
    labelAr: "إدارة الأقسام والهيكل التنظيمي",
    labelEn: "Manage Departments & Hierarchy",
    descAr: "إضافة وتعديل الأقسام والتسلسل الإداري للموظفين",
    descEn: "Manage departments, sub-departments, and reporting lines",
  },
  {
    key: "canManageRoles",
    labelAr: "إدارة الأدوار والصلاحيات",
    labelEn: "Manage Custom Roles",
    descAr: "إنشاء وتخصيص الأدوار ومصفوفة الصلاحيات",
    descEn: "Create and customize roles and permission matrices",
  },
  {
    key: "canManageUsers",
    labelAr: "إدارة حسابات الموظفين",
    labelEn: "Manage Employees & Users",
    descAr: "إضافة وتحديث حسابات الموظفين وتعيينهم",
    descEn: "Create and update employee accounts and assignments",
  },
  {
    key: "canManageFieldCampaigns",
    labelAr: "إدارة الحملات والزيارات الميدانية",
    labelEn: "Manage Field Campaigns",
    descAr: "إنشاء وتوزيع حملات الميدان والميرشندايزر",
    descEn: "Create and assign sales/merchandising field campaigns",
  },
  {
    key: "canViewBi",
    labelAr: "عرض لوحات ذكاء الأعمال (BI)",
    labelEn: "View BI Dashboards",
    descAr: "الوصول إلى مؤشرات الأداء وتقارير الميرشندايزر والإدارات",
    descEn: "Access KPI dashboards and merchandising/department BI",
  },
  {
    key: "canExportReports",
    labelAr: "تصدير التقارير (Excel / CSV)",
    labelEn: "Export Reports",
    descAr: "تصدير البيانات والتقارير التحليلية",
    descEn: "Export analytics and operational reports",
  },
  {
    key: "canViewAllDepartments",
    labelAr: "عرض جميع الأقسام",
    labelEn: "Cross-Department Visibility",
    descAr: "الاطلاع على بيانات وتقارير كافة الأقسام",
    descEn: "View data and reports across all company departments",
  },
  {
    key: "canViewAllBranches",
    labelAr: "عرض جميع الفروع",
    labelEn: "All-Branch Visibility",
    descAr: "الاطلاع على بيانات كافة الفروع والمناطق",
    descEn: "View data across all geographic branches and regions",
  },
  {
    key: "canCreateChannels",
    labelAr: "إنشاء قنوات المراسلات وإدارة أعضائها",
    labelEn: "Create Chat Channels & Manage Members",
    descAr:
      "إنشاء قنوات عمل جماعية جديدة وإضافة أو إزالة الأعضاء في المراسلات الداخلية",
    descEn: "Create team/department chat channels and manage channel members",
  },
];

export const ROLE_SCOPE_OPTIONS: Array<{
  value: RoleScope;
  labelAr: string;
  labelEn: string;
}> = [
  { value: "OWN", labelAr: "سجلاته فقط", labelEn: "Own Records Only" },
  { value: "TEAM", labelAr: "فريقه المباشر", labelEn: "Direct Team" },
  { value: "DEPARTMENT", labelAr: "نطاق القسم", labelEn: "Department Scope" },
  { value: "BRANCH", labelAr: "نطاق الفرع", labelEn: "Branch Scope" },
  { value: "ALL", labelAr: "كافة الشركة", labelEn: "Company-Wide (All)" },
];

export interface RolePreset {
  code: string;
  nameAr: string;
  nameEn: string;
  scope: RoleScope;
  permissions: Partial<RolePermissions>;
}

export const STARTER_ROLE_PRESETS: RolePreset[] = [
  {
    code: "DEPT_MANAGER",
    nameAr: "مدير قسم",
    nameEn: "Department Manager",
    scope: "DEPARTMENT",
    permissions: {
      canSubmitProcedures: true,
      canApproveRequests: true,
      canManageProcedures: true,
      canViewBi: true,
      canExportReports: true,
    },
  },
  {
    code: "MERCHANDISER",
    nameAr: "منسق مبيعات (ميرشندايزر)",
    nameEn: "Merchandiser",
    scope: "OWN",
    permissions: {
      canSubmitProcedures: true,
      canViewBi: false,
    },
  },
  {
    code: "BI_ANALYST",
    nameAr: "محلل تقارير وذكاء أعمال",
    nameEn: "BI & Reporting Analyst",
    scope: "ALL",
    permissions: {
      canSubmitProcedures: true,
      canViewBi: true,
      canExportReports: true,
      canViewAllDepartments: true,
      canViewAllBranches: true,
    },
  },
  {
    code: "HR_OFFICER",
    nameAr: "أخصائي موارد بشرية",
    nameEn: "HR Specialist",
    scope: "DEPARTMENT",
    permissions: {
      canSubmitProcedures: true,
      canApproveRequests: true,
      canManageProcedures: true,
      canManageUsers: true,
      canViewBi: true,
      canExportReports: true,
    },
  },
];
