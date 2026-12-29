import {
  LayoutDashboard,
  BarChart3,
  ClipboardCheck,
  FileText,
  UploadCloud,
  Users,
  Smartphone,
  Layers,
  FileSpreadsheet,
  Archive,
  ShieldCheck,
  Settings,
  Building2,
  Network,
  Megaphone,
  Store,
  Plug,
  MessageSquare,
  LucideIcon,
} from "lucide-react";

export type PortalNavSectionId =
  "workspace" | "operations" | "organization" | "governance";

export interface PortalNavItem {
  id: string;
  section: PortalNavSectionId;
  labelKey?: string;
  fallbackAr?: string;
  fallbackEn?: string;
  icon: LucideIcon;
  allowedRoles: string[];
  allowCustomPermissionKey?: "canViewBi" | "canManageOrg";
}

export interface PortalNavSectionMeta {
  id: PortalNavSectionId;
  labelAr: string;
  labelEn: string;
}

export const PORTAL_NAV_SECTIONS: PortalNavSectionMeta[] = [
  { id: "workspace", labelAr: "مساحة عملي", labelEn: "My Workspace" },
  {
    id: "operations",
    labelAr: "العمليات وذكاء الأعمال",
    labelEn: "BI & Operations",
  },
  {
    id: "organization",
    labelAr: "الهيكل والموظفون",
    labelEn: "Organization & People",
  },
  { id: "governance", labelAr: "الحوكمة والنظام", labelEn: "Governance" },
];

export const PORTAL_NAV_ITEMS: PortalNavItem[] = [
  // My Workspace
  {
    id: "dashboard",
    section: "workspace",
    labelKey: "nav.dashboard",
    icon: LayoutDashboard,
    allowedRoles: ["ADMIN", "SUPERVISOR"],
  },
  {
    id: "workflows",
    section: "workspace",
    labelKey: "nav.workflows",
    icon: ClipboardCheck,
    allowedRoles: ["ADMIN", "SUPERVISOR", "REP"],
  },
  {
    id: "chat",
    section: "workspace",
    fallbackAr: "المراسلات الداخلية",
    fallbackEn: "Internal Chat",
    icon: MessageSquare,
    allowedRoles: ["ADMIN", "SUPERVISOR", "REP"],
  },
  {
    id: "announcements",
    section: "workspace",
    fallbackAr: "التعميمات والسياسات",
    fallbackEn: "Company Hub",
    icon: Megaphone,
    allowedRoles: ["ADMIN", "SUPERVISOR", "REP"],
  },

  // BI & Field Operations
  {
    id: "merchandising",
    section: "operations",
    fallbackAr: "إدارة الميرشندايزنج",
    fallbackEn: "Merchandising Hub",
    icon: Store,
    allowedRoles: ["ADMIN", "SUPERVISOR"],
    allowCustomPermissionKey: "canViewBi",
  },
  {
    id: "bi_hub",
    section: "operations",
    labelKey: "nav.biHub",
    icon: BarChart3,
    allowedRoles: ["ADMIN", "SUPERVISOR"],
    allowCustomPermissionKey: "canViewBi",
  },
  {
    id: "requests",
    section: "operations",
    labelKey: "nav.requests",
    icon: FileText,
    allowedRoles: ["ADMIN", "SUPERVISOR"],
  },
  {
    id: "import",
    section: "operations",
    labelKey: "nav.import",
    icon: UploadCloud,
    allowedRoles: ["ADMIN"],
  },
  {
    id: "assignments",
    section: "operations",
    labelKey: "nav.assignments",
    icon: Layers,
    allowedRoles: ["ADMIN"],
  },
  {
    id: "reports",
    section: "operations",
    labelKey: "nav.reports",
    icon: FileSpreadsheet,
    allowedRoles: ["ADMIN", "SUPERVISOR"],
  },
  {
    id: "archive",
    section: "operations",
    labelKey: "nav.archive",
    icon: Archive,
    allowedRoles: ["ADMIN", "SUPERVISOR"],
  },

  // Organization & People
  {
    id: "organization",
    section: "organization",
    labelKey: "nav.organization",
    icon: Network,
    allowedRoles: ["ADMIN"],
    allowCustomPermissionKey: "canManageOrg",
  },
  {
    id: "branches",
    section: "organization",
    labelKey: "nav.branches",
    icon: Building2,
    allowedRoles: ["ADMIN"],
  },
  {
    id: "users",
    section: "organization",
    labelKey: "nav.users",
    icon: Users,
    allowedRoles: ["ADMIN"],
  },
  {
    id: "supervisor_matrix",
    section: "organization",
    labelKey: "nav.supervisorMatrix",
    icon: ShieldCheck,
    allowedRoles: ["ADMIN"],
  },
  {
    id: "devices",
    section: "organization",
    labelKey: "nav.devices",
    icon: Smartphone,
    allowedRoles: ["ADMIN"],
  },

  // Governance & System
  {
    id: "integrations",
    section: "governance",
    fallbackAr: "التكامل والذكاء الاصطناعي",
    fallbackEn: "AI & Integrations",
    icon: Plug,
    allowedRoles: ["ADMIN"],
  },
  {
    id: "audit",
    section: "governance",
    labelKey: "nav.audit",
    icon: ShieldCheck,
    allowedRoles: ["ADMIN"],
  },
  {
    id: "settings",
    section: "governance",
    labelKey: "nav.settings",
    icon: Settings,
    allowedRoles: ["ADMIN"],
  },
];
