export type UserRole = "ADMIN" | "SUPERVISOR" | "REP";

export type RoleScope = "OWN" | "TEAM" | "DEPARTMENT" | "BRANCH" | "ALL";

export interface RolePermissions {
  canSubmitProcedures: boolean;
  canApproveRequests: boolean;
  canManageProcedures: boolean;
  canManageDepartments: boolean;
  canManageRoles: boolean;
  canManageUsers: boolean;
  canManageFieldCampaigns: boolean;
  canViewBi: boolean;
  canExportReports: boolean;
  canViewAllDepartments: boolean;
  canViewAllBranches: boolean;
  canCreateChannels?: boolean;
}

export interface Department {
  departmentId: string;
  code: string;
  nameAr: string;
  nameEn: string;
  descriptionAr?: string;
  descriptionEn?: string;
  parentDepartmentId?: string | null;
  headUserId?: string | null;
  sortOrder?: number;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CustomRole {
  roleId: string;
  code: string;
  nameAr: string;
  nameEn: string;
  descriptionAr?: string;
  descriptionEn?: string;
  scope: RoleScope;
  permissions: RolePermissions;
  isSystem?: boolean;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export type ProcedureStatus = "Draft" | "Published" | "Archived";

export type ApproverType =
  | "DIRECT_MANAGER"
  | "DEPARTMENT_HEAD"
  | "BRANCH_SUPERVISOR"
  | "SPECIFIC_USER"
  | "CUSTOM_ROLE";

export type EscalationActionType =
  | "NOTIFY_ONLY"
  | "ESCALATE_TO_MANAGER"
  | "ESCALATE_TO_DEPT_HEAD"
  | "ESCALATE_TO_USER";

export type ConditionOperator =
  "eq" | "neq" | "gt" | "gte" | "lt" | "lte" | "in" | "contains";

export interface StepConditionRule {
  fieldKey: string;
  operator: ConditionOperator;
  value: string | number | boolean;
}

export interface StepConditionGroup {
  combinator: "ALL" | "ANY";
  rules: StepConditionRule[];
}

export interface ProcedureField {
  fieldKey: string;
  labelAr: string;
  labelEn: string;
  fieldType: string;
  isRequired: boolean;
  placeholderAr?: string;
  placeholderEn?: string;
  helpTextAr?: string;
  helpTextEn?: string;
  options?: FieldOption[];
  sortOrder: number;
}

export interface ApprovalStepDefinition {
  stepOrder: number;
  nameAr: string;
  nameEn: string;
  approverType: ApproverType;
  approverUserId?: string | null;
  approverDepartmentId?: string | null;
  approverRoleId?: string | null;
  slaHours?: number | null;
  escalateAfterHours?: number | null;
  escalationAction?: EscalationActionType;
  escalationUserId?: string | null;
  condition?: StepConditionGroup | null;
  allowReturnForEdit: boolean;
  requireCommentOnReject: boolean;
}

export interface ProcedureVisibility {
  departmentIds: string[];
  branchIds: string[];
  roleIds: string[];
}

export interface ProcedureDefinition {
  procedureId: string;
  code: string;
  departmentId?: string | null;
  category: string;
  titleAr: string;
  titleEn: string;
  descriptionAr?: string;
  descriptionEn?: string;
  status: ProcedureStatus;
  schemaVersion: number;
  fields: ProcedureField[];
  approvalSteps: ApprovalStepDefinition[];
  visibility?: ProcedureVisibility;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
  publishedAt?: string | null;
}

export type WorkflowStatus =
  "PendingApproval" | "ReturnedForEdit" | "Approved" | "Rejected" | "Cancelled";

export type WorkflowActionType =
  | "SUBMITTED"
  | "APPROVED"
  | "REJECTED"
  | "RETURNED"
  | "REASSIGNED"
  | "RESUBMITTED"
  | "ESCALATED"
  | "AUTO_SKIPPED"
  | "CANCELLED";

export interface ApprovalDelegation {
  delegationId: string;
  delegatorUserId: string;
  delegatorNameAr?: string;
  delegatorNameEn?: string;
  delegateUserId: string;
  delegateNameAr?: string;
  delegateNameEn?: string;
  startsAt: string;
  endsAt: string;
  procedureIds: string[];
  reason?: string;
  isActive: boolean;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type AnnouncementCategory =
  "HR" | "SALES" | "MERCHANDISING" | "IT" | "OPERATIONS" | "GENERAL";

export type AnnouncementPriority = "INFO" | "IMPORTANT" | "URGENT";
export type AnnouncementStatus = "Draft" | "Published" | "Archived";

export interface CompanyAnnouncement {
  announcementId: string;
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  category: AnnouncementCategory;
  priority: AnnouncementPriority;
  status: AnnouncementStatus;
  isPinned: boolean;
  requireAcknowledgement: boolean;
  attachmentUrl?: string | null;
  attachmentName?: string | null;
  visibility?: ProcedureVisibility;
  expiresAt?: string | null;
  ackCount: number;
  createdBy: string;
  createdByNameAr?: string;
  createdByNameEn?: string;
  createdAt: string;
  publishedAt?: string | null;
  updatedAt?: string;
}

export interface AnnouncementAcknowledgement {
  ackId: string;
  announcementId: string;
  userId: string;
  userNameAr?: string;
  userNameEn?: string;
  departmentId?: string | null;
  branchId?: string | null;
  acknowledgedAt: string;
}

export interface WorkflowAttachment {
  id: string;
  name: string;
  url: string;
  contentType: string;
  sizeBytes?: number;
  uploadedAt?: string;
}

export interface ApprovalActionEntry {
  stepIndex: number;
  stepNameAr: string;
  stepNameEn: string;
  actorId: string;
  actorNameAr: string;
  actorNameEn: string;
  action: WorkflowActionType;
  comment?: string;
  signatureDataUrl?: string | null;
  delegatedFromUserId?: string | null;
  timestamp: string;
}

export interface WorkflowComment {
  commentId: string;
  authorId: string;
  authorNameAr: string;
  authorNameEn: string;
  text: string;
  createdAt: string;
}

export interface WorkflowInstance {
  instanceId: string;
  referenceNo: string;
  procedureId: string;
  procedureCode: string;
  procedureTitleAr: string;
  procedureTitleEn: string;
  procedureVersion: number;
  departmentId?: string | null;
  branchId?: string | null;
  requesterId: string;
  requesterNameAr: string;
  requesterNameEn: string;
  requesterDepartmentId?: string | null;
  status: WorkflowStatus;
  formData: Record<string, unknown>;
  attachments?: WorkflowAttachment[];
  fieldsSnapshot: ProcedureField[];
  approvalStepsSnapshot: ApprovalStepDefinition[];
  currentStepIndex: number;
  currentApproverIds: string[];
  delegatedFromMap?: Record<string, string>;
  participantIds: string[];
  slaDueAt?: string | null;
  isOverdue?: boolean;
  lastReminderAt?: string | null;
  escalatedAt?: string | null;
  escalationCount?: number;
  approvalHistory: ApprovalActionEntry[];
  comments?: WorkflowComment[];
  createdAt: string;
  submittedAt: string;
  completedAt?: string | null;
  updatedAt?: string;
}

export type BiDataSource = "FIELD_CAMPAIGNS" | "WORKFLOWS" | "COMBINED";
export type BiChartType = "BAR" | "TREND" | "DONUT" | "PIVOT";
export type BiGroupBy =
  "branch" | "department" | "region" | "status" | "user" | "date";
export type BiMetricAggregation = "count" | "sum" | "avg" | "min" | "max";
export type BiReportVisibility = "PRIVATE" | "DEPARTMENT" | "COMPANY";

export type BiAlertMetricType =
  | "SLA_COMPLIANCE_BELOW"
  | "OVERDUE_WORKFLOWS_ABOVE"
  | "CAMPAIGN_COMPLETION_BELOW"
  | "FIELD_NUMERIC_ABOVE"
  | "FIELD_NUMERIC_BELOW";

export interface BiAlertRule {
  ruleId: string;
  nameAr: string;
  nameEn: string;
  metricType: BiAlertMetricType;
  threshold: number;
  fieldKey?: string | null;
  departmentId?: string | null;
  branchId?: string | null;
  requestId?: string | null;
  cooldownHours: number;
  recipientUserIds: string[];
  notifyDepartmentHead: boolean;
  isActive: boolean;
  lastTriggeredAt?: string | null;
  lastEvaluatedValue?: number | null;
  createdBy: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface SavedBiReport {
  reportId: string;
  titleAr: string;
  titleEn: string;
  descriptionAr?: string;
  descriptionEn?: string;
  dataSource: BiDataSource;
  chartType: BiChartType;
  sourceId?: string | null;
  groupBy: BiGroupBy;
  metricFieldKey?: string | null;
  metricAggregation: BiMetricAggregation;
  dateRangeDays: number;
  departmentId?: string | null;
  branchId?: string | null;
  visibility: BiReportVisibility;
  createdBy: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AnalyticsSnapshot {
  snapshotId: string;
  dateKey: string;
  generatedAt: string;
  generatedBy: string;
  fieldMetrics: {
    activeCampaigns: number;
    totalRecords: number;
    completedRecords: number;
    submittedRecords: number;
    pendingRecords: number;
    completionPercent: number;
  };
  workflowMetrics: {
    publishedProcedures: number;
    totalWorkflows: number;
    approvedWorkflows: number;
    pendingWorkflows: number;
    rejectedWorkflows: number;
    returnedWorkflows: number;
    overdueWorkflows: number;
    slaCompliancePercent: number;
    avgTurnaroundHours: number;
  };
  byBranch: Array<{ branchId: string; total: number; completed: number }>;
  byDepartment: Array<{
    departmentId: string;
    total: number;
    approved: number;
    pending: number;
  }>;
}

export interface UserPermissions {
  canManageUsers: boolean;
  canManageRequests: boolean;
  canManageRegions: boolean;
  canViewAllBranches: boolean;
}

export type RequestStatus =
  | "Draft"
  | "ReadyForReview"
  | "Published"
  | "Closed"
  | "Archived"
  | "Cancelled";
export type RequestPriority = "Low" | "Normal" | "High" | "Urgent";
export type RequestType =
  "per_record" | "per_rep" | "per_region" | "per_branch";

export type RecordStatus =
  | "Pending"
  | "InProgress"
  | "DraftSaved"
  | "Submitted"
  | "Completed"
  | "Rejected"
  | "Reopened";
export type AssignmentStatus =
  "Active" | "Completed" | "Pending" | "Reassigned";

export type DynamicFieldType =
  | "text"
  | "textarea"
  | "integer"
  | "decimal"
  | "currency"
  | "percentage"
  | "date"
  | "time"
  | "datetime"
  | "yes_no"
  | "select"
  | "multi_select"
  | "searchable_dropdown"
  | "radio"
  | "single_choice"
  | "checkbox"
  | "multi_choice"
  | "rating"
  | "photo"
  | "multi_photo"
  | "barcode_scan"
  | "qr_scan"
  | "file"
  | "file_attachment"
  | "gps"
  | "signature"
  | "readonly_imported"
  | "readonly_calculated"
  | "calculated_field"
  | "hidden_system"
  | "static_heading"
  | "static_instruction"
  | "divider";

export type FieldType = DynamicFieldType;

export interface FieldOption {
  id: string;
  labelAr: string;
  labelEn: string;
  value: string;
}

export interface ConditionalRule {
  targetFieldKey: string;
  operator:
    | "equals"
    | "not_equals"
    | "contains"
    | "greater_than"
    | "less_than"
    | "is_empty"
    | "is_not_empty";
  value: string;
}

export interface RequestField {
  fieldId: string;
  requestId: string;
  schemaVersion: number;
  fieldKey: string;
  fieldLabelAr: string;
  fieldLabelEn: string;
  helpTextAr?: string;
  helpTextEn?: string;
  placeholderAr?: string;
  placeholderEn?: string;
  fieldType: DynamicFieldType;
  isRequired: boolean;
  defaultValue?: any;
  options?: FieldOption[];
  validationRule?: {
    min?: number;
    max?: number;
    minLength?: number;
    maxLength?: number;
    regex?: string;
    allowedExtensions?: string[];
  };
  visibilityRule?: ConditionalRule;
  requiredRule?: ConditionalRule;
  readOnlyRule?: boolean;
  isReadOnly?: boolean;
  calculationExpression?: string;
  sectionNameAr?: string;
  sectionNameEn?: string;
  sortOrder: number;
  isActive: boolean;
  importedSourceKey?: string;
  createdAt: string;
  updatedAt: string;
}

export interface User {
  userId: string;
  username: string; // Region number (e.g., '101') or 'ADMIN'
  regionNo: string;
  allowedRegionNos: string[];
  userNo: string;
  userNameAr: string;
  userNameEn?: string;
  email?: string;
  mobile?: string;
  mobileNo?: string;
  branchId: string;
  branchNameAr?: string;
  branchNameEn?: string;
  departmentId?: string | null;
  managerId?: string | null;
  jobTitleAr?: string | null;
  jobTitleEn?: string | null;
  customRoleIds?: string[];
  role: UserRole;
  permissions?: UserPermissions;
  mustChangePassword: boolean;
  isActive: boolean;
  failedLoginCount: number;
  failedLoginAttempts?: number;
  passwordHash?: string;
  lockedUntil?: string | null;
  lastLoginAt?: string;
  passwordChangedAt?: string;
  sessionVersion: number;
  deviceBindingStatus: "UNBOUND" | "BOUND" | "RELEASE_REQUESTED";
  boundDeviceId?: string;
  boundDeviceIdHash?: string | null;
  boundDevicePlatform?: "Android" | "iOS" | "Web";
  boundDeviceLabel?: string;
  maxAllowedDevices: number;
  createdAt: string;
  updatedAt: string;
}

export interface Branch {
  branchId: string;
  branchNameAr: string;
  branchNameEn: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Region {
  regionId: string;
  regionNo: string;
  regionNameAr: string;
  regionNameEn: string;
  branchId: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RequestItem {
  requestId: string;
  requestCode: string;
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  requestType: RequestType;
  status: RequestStatus;
  priority: RequestPriority;
  category: string;
  tags: string[];
  startAt: string;
  dueAt: string;
  dueDate?: string;
  allowEditAfterSubmit: boolean;
  allowEditAfterDueDate: boolean;
  requireSupervisorApproval: boolean;
  completionRule: string;
  formSchemaVersion: number;
  coverImagePath?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
  closedAt?: string;
  archivedAt?: string;
  cancelledAt?: string;
  totalRecords: number;
  totalAssignments: number;
  branchId?: string;
  targetBranches?: string[];
  targetRegions?: string[];
  activityId?: string;
  targetEntityLabelAr?: string;
  targetEntityLabelEn?: string;
  creatorName?: string;
  creatorRole?: string;
  creatorBranchId?: string;
  creatorBranchNameAr?: string;
  creatorBranchNameEn?: string;
}

export interface RequestTemplate {
  templateId: string;
  templateNameAr: string;
  templateNameEn: string;
  category: string;
  tags: string[];
  requestSchemaSnapshot: {
    request: Partial<RequestItem>;
    fields: RequestField[];
  };
  createdBy: string;
  createdAt: string;
  isActive: boolean;
}

export interface Assignment {
  assignmentId: string;
  requestId: string;
  userId: string;
  regionNo: string;
  branchId: string;
  assignmentStatus: AssignmentStatus;
  assignedAt: string;
  assignedBy: string;
  totalRecords: number;
  completedRecords: number;
  pendingRecords: number;
  progressPercent: number;
  completedAt?: string;
  lastActivityAt?: string;
  reassignedFromUserId?: string;
  reassignmentReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RecordItem {
  recordId: string;
  requestId: string;
  assignmentId: string;
  assignedUserId: string;
  assignedRegionNo: string;
  targetId?: string;
  targetName?: string;
  branchId: string;
  branchName: string;
  regionNo: string;
  userNo: string;
  userName: string;
  area?: string;
  rawData: Record<string, any>;
  recordStatus: RecordStatus;
  completionPercent: number;
  startedAt?: string;
  draftSavedAt?: string;
  submittedAt?: string;
  completedAt?: string;
  rejectedAt?: string;
  reopenedAt?: string;
  lastSavedAt?: string;
  lastSavedBy?: string;
  rejectionReasonAr?: string;
  rejectionReasonEn?: string;
  activityId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ResponseValue {
  responseId: string;
  requestId: string;
  recordId: string;
  fieldId: string;
  fieldKey: string;
  schemaVersion: number;
  value: any;
  storageFilePath?: string;
  downloadUrl?: string;
  latitude?: number;
  longitude?: number;
  submittedBy: string;
  submittedAt: string;
  updatedAt: string;
}

export interface ImportLog {
  importId: string;
  requestId: string;
  sourceFileName: string;
  sourceStoragePath?: string;
  importedBy: string;
  importedAt: string;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  duplicateRows: number;
  unmatchedRows: number;
  mappingJson: Record<string, string>;
  errorReportPath?: string;
  importStatus: "SUCCESS" | "FAILED" | "PARTIAL";
  notes?: string;
}

export interface NotificationItem {
  notificationId: string;
  userId: string;
  requestId?: string;
  assignmentId?: string;
  notificationType:
    | "NEW_REQUEST"
    | "DUE_REMINDER"
    | "COMPLETION"
    | "PASSWORD_RESET"
    | "DEVICE_BIND"
    | "RECORD_REOPENED";
  channel: "PUSH" | "IN_APP" | "SMS" | "WHATSAPP_PLACEHOLDER";
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  status: "PENDING" | "SENT" | "FAILED" | "READ";
  sentAt: string;
  readAt?: string;
  errorMessage?: string;
  createdAt: string;
}

export interface DeviceBinding {
  bindingId: string;
  userId: string;
  userNameAr: string;
  userName?: string;
  regionNo: string;
  deviceIdHash: string;
  devicePlatform: "Android" | "iOS" | "Web";
  platform?: string;
  deviceLabel: string;
  appVersion: string;
  status:
    "ACTIVE" | "RELEASED" | "REPLACED" | "REJECTED" | "PENDING_REPLACEMENT";
  bindingStatus?: "Bound" | "Unbound" | "ReplacementPending" | string;
  installationDeviceId?: string;
  boundAt: string;
  releasedAt?: string;
  releasedBy?: string;
  releaseReason?: string;
  lastActiveAt: string;
  fcmTokenHash?: string;
  fcmTokenUpdatedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PasswordResetRequest {
  resetRequestId: string;
  userId: string;
  regionNo: string;
  userNameAr?: string;
  requestNotes?: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  requestedAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
  resetAt?: string;
  resetMethod?: string;
  createdAt: string;
}

export interface AuditLog {
  logId: string;
  userId: string;
  userRole: UserRole;
  userName: string;
  action: string;
  entityType: string;
  entityId: string;
  requestId?: string;
  recordId?: string;
  detailsJson?: string;
  details?: any;
  createdAt: string;
  sessionIdentifier?: string;
  deviceBindingId?: string;
  deviceId?: string;
}

export interface AppSettings {
  defaultLanguage: "ar" | "en";
  defaultPasswordPolicy: {
    minLength: number;
    preventImmediateReuse: boolean;
  };
  securityPolicy?: {
    maxFailedAttempts: number;
    lockoutDurationMinutes: number;
  };
  maxLoginAttempts: number;
  lockoutMinutes: number;
  maxDevicesPerUser: number;
  googleDriveSyncEnabled: boolean;
  googleDriveFolder: string;
  supportContact: {
    phone: string;
    email: string;
    whatsapp: string;
  };
}

export interface OfflineQueueItem {
  id: string;
  recordId: string;
  requestId: string;
  responses: Record<string, any>;
  isDraft: boolean;
  queuedAt: string;
  status: "QUEUED" | "SYNCING" | "SYNCED" | "FAILED";
  error?: string;
}

export type WebhookEventType =
  | "workflow.submitted"
  | "workflow.approved"
  | "workflow.rejected"
  | "announcement.published"
  | "bi.alert_triggered"
  | "system.ping";

export interface WebhookSubscription {
  webhookId: string;
  name: string;
  url: string;
  events: WebhookEventType[];
  isActive: boolean;
  secretHint: string;
  description?: string;
  createdBy: string;
  createdAt: string;
  lastDeliveryAt?: string | null;
  lastStatusCode?: number | null;
  lastDeliveryOk?: boolean | null;
}

export interface WebhookDelivery {
  deliveryId: string;
  webhookId: string;
  webhookName: string;
  eventType: WebhookEventType;
  targetUrl: string;
  statusCode: number | null;
  success: boolean;
  durationMs: number;
  errorMessage: string | null;
  createdAt: string;
}

export type ApiKeyScope =
  | "read:bi"
  | "read:merchandising"
  | "read:workflows"
  | "write:workflows"
  | "read:announcements"
  | "read:org";

export interface ApiKeyRecord {
  keyId: string;
  name: string;
  keyPrefix: string;
  scopes: ApiKeyScope[];
  isActive: boolean;
  expiresAt?: string | null;
  createdBy: string;
  createdAt: string;
  lastUsedAt?: string | null;
  revokedAt?: string | null;
  revokedBy?: string | null;
}

export interface AiAssistantAction {
  type: "navigate" | "copy_text";
  labelAr: string;
  labelEn: string;
  targetTab?: string;
  copyText?: string;
}

export interface AiAssistantResponse {
  ok: boolean;
  provider: string;
  model: string;
  mode: string;
  answer: string;
  actions: AiAssistantAction[];
  diagnostic?: string;
  generatedAt: string;
}

export type ChatChannelType = "GENERAL" | "CHANNEL" | "DM";

export interface ChatDirectoryMember {
  userId: string;
  userNameAr: string;
  userNameEn: string;
  role: string;
  departmentId?: string | null;
  branchId?: string | null;
  jobTitleAr?: string | null;
  jobTitleEn?: string | null;
}

export interface ChatChannel {
  channelId: string;
  type: ChatChannelType;
  nameAr: string;
  nameEn: string;
  description?: string;
  memberIds: string[];
  memberNames?: Record<string, { ar: string; en: string }>;
  adminIds: string[];
  isArchived?: boolean;
  lastMessageText?: string;
  lastMessageAt?: string;
  lastMessageSenderId?: string | null;
  lastMessageSenderName?: string | null;
  createdBy: string;
  createdAt: string;
}

export interface ChatMessageReply {
  messageId: string;
  senderName: string;
  textPreview: string;
}

export interface ChatMessage {
  messageId: string;
  channelId: string;
  senderId: string;
  senderNameAr: string;
  senderNameEn: string;
  senderRole: string;
  text: string;
  attachmentUrl?: string | null;
  attachmentName?: string | null;
  attachmentType?: string | null;
  replyTo?: ChatMessageReply | null;
  createdAt: string;
}
