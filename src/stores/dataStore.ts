import { create } from "zustand";
import {
  User,
  Branch,
  Region,
  Department,
  CustomRole,
  ProcedureDefinition,
  WorkflowInstance,
  ApprovalDelegation,
  CompanyAnnouncement,
  AnnouncementAcknowledgement,
  SavedBiReport,
  BiAlertRule,
  AnalyticsSnapshot,
  RequestItem,
  RequestField,
  Assignment,
  RecordItem,
  RequestTemplate,
  AuditLog,
  DeviceBinding,
  PasswordResetRequest,
  WebhookSubscription,
  WebhookDelivery,
  ApiKeyRecord,
} from "../types";

interface DataStore {
  // Collections Data
  users: User[];
  setUsers: (users: User[]) => void;

  branches: Branch[];
  setBranches: (branches: Branch[]) => void;

  regions: Region[];
  setRegions: (regions: Region[]) => void;

  departments: Department[];
  setDepartments: (departments: Department[]) => void;

  roles: CustomRole[];
  setRoles: (roles: CustomRole[]) => void;

  procedures: ProcedureDefinition[];
  setProcedures: (procedures: ProcedureDefinition[]) => void;

  workflowInstances: WorkflowInstance[];
  setWorkflowInstances: (instances: WorkflowInstance[]) => void;

  approvalDelegations: ApprovalDelegation[];
  setApprovalDelegations: (delegations: ApprovalDelegation[]) => void;

  announcements: CompanyAnnouncement[];
  setAnnouncements: (announcements: CompanyAnnouncement[]) => void;

  announcementAcks: AnnouncementAcknowledgement[];
  setAnnouncementAcks: (acks: AnnouncementAcknowledgement[]) => void;

  savedReports: SavedBiReport[];
  setSavedReports: (reports: SavedBiReport[]) => void;

  biAlertRules: BiAlertRule[];
  setBiAlertRules: (rules: BiAlertRule[]) => void;

  analyticsSnapshot: AnalyticsSnapshot | null;
  setAnalyticsSnapshot: (snapshot: AnalyticsSnapshot | null) => void;

  requests: RequestItem[];
  setRequests: (requests: RequestItem[]) => void;

  fields: RequestField[];
  setFields: (fields: RequestField[]) => void;

  assignments: Assignment[];
  setAssignments: (assignments: Assignment[]) => void;

  records: RecordItem[];
  setRecords: (records: RecordItem[]) => void;

  recordResponses: Record<string, Record<string, any>>;
  setRecordResponses: (responses: Record<string, Record<string, any>>) => void;

  templates: RequestTemplate[];
  setTemplates: (templates: RequestTemplate[]) => void;

  auditLogs: AuditLog[];
  setAuditLogs: (logs: AuditLog[]) => void;

  deviceBindings: DeviceBinding[];
  setDeviceBindings: (bindings: DeviceBinding[]) => void;

  passwordResetRequests: PasswordResetRequest[];
  setPasswordResetRequests: (requests: PasswordResetRequest[]) => void;

  webhookSubscriptions: WebhookSubscription[];
  setWebhookSubscriptions: (webhooks: WebhookSubscription[]) => void;

  webhookDeliveries: WebhookDelivery[];
  setWebhookDeliveries: (deliveries: WebhookDelivery[]) => void;

  apiKeys: ApiKeyRecord[];
  setApiKeys: (keys: ApiKeyRecord[]) => void;

  // Add Item Optimistically / Helper functions (if needed)
  addAuditLogLocal: (log: AuditLog) => void;
  updateUserLocal: (user: User) => void;
  // Others can be added as necessary for offline or optimistic UI updates
}

export const useDataStore = create<DataStore>((set) => ({
  users: [],
  setUsers: (users) => set({ users }),

  branches: [],
  setBranches: (branches) => set({ branches }),

  regions: [],
  setRegions: (regions) => set({ regions }),

  departments: [],
  setDepartments: (departments) => set({ departments }),

  roles: [],
  setRoles: (roles) => set({ roles }),

  procedures: [],
  setProcedures: (procedures) => set({ procedures }),

  workflowInstances: [],
  setWorkflowInstances: (workflowInstances) => set({ workflowInstances }),

  approvalDelegations: [],
  setApprovalDelegations: (approvalDelegations) => set({ approvalDelegations }),

  announcements: [],
  setAnnouncements: (announcements) => set({ announcements }),

  announcementAcks: [],
  setAnnouncementAcks: (announcementAcks) => set({ announcementAcks }),

  savedReports: [],
  setSavedReports: (savedReports) => set({ savedReports }),

  biAlertRules: [],
  setBiAlertRules: (biAlertRules) => set({ biAlertRules }),

  analyticsSnapshot: null,
  setAnalyticsSnapshot: (analyticsSnapshot) => set({ analyticsSnapshot }),

  requests: [],
  setRequests: (requests) => set({ requests }),

  fields: [],
  setFields: (fields) => set({ fields }),

  assignments: [],
  setAssignments: (assignments) => set({ assignments }),

  records: [],
  setRecords: (records) => set({ records }),

  recordResponses: {},
  setRecordResponses: (responses) => set({ recordResponses: responses }),

  templates: [],
  setTemplates: (templates) => set({ templates }),

  auditLogs: [],
  setAuditLogs: (auditLogs) => set({ auditLogs }),

  deviceBindings: [],
  setDeviceBindings: (deviceBindings) => set({ deviceBindings }),

  passwordResetRequests: [],
  setPasswordResetRequests: (passwordResetRequests) =>
    set({ passwordResetRequests }),

  webhookSubscriptions: [],
  setWebhookSubscriptions: (webhookSubscriptions) =>
    set({ webhookSubscriptions }),

  webhookDeliveries: [],
  setWebhookDeliveries: (webhookDeliveries) => set({ webhookDeliveries }),

  apiKeys: [],
  setApiKeys: (apiKeys) => set({ apiKeys }),

  addAuditLogLocal: (log) =>
    set((state) => ({ auditLogs: [log, ...state.auditLogs] })),

  updateUserLocal: (updatedUser) =>
    set((state) => ({
      users: state.users.map((u) =>
        u.userId === updatedUser.userId ? updatedUser : u,
      ),
    })),
}));
