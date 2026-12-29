import { getApps, initializeApp } from "firebase-admin/app";

if (getApps().length === 0) {
  initializeApp();
}

// Authentication
export { authenticateWithRegionPassword } from "./auth";
export { createAdminSupervisorUser, auditPrivilegedUsers } from "./adminAuth";

// Password Management
export {
  changePassword,
  requestPasswordReset,
  adminResetPassword,
  adminUnlockAccount,
} from "./passwordManagement";

// User Management
export {
  createUser,
  updateUser,
  deleteUser,
  importUsersBatch,
  updateUserProfile,
} from "./userManagement";

// Device Binding
export {
  releaseDevice,
  releaseDevice as releaseDeviceBinding,
  replaceDevice,
  rejectDeviceReplacement,
  forceLogoutUser,
} from "./deviceBinding";

// Branch & Region Management
export {
  createBranch,
  updateBranch,
  deleteBranch,
  createRegion,
  updateRegion,
  deleteRegion,
  importBranchesAndRegions,
} from "./branchRegionManagement";

// Request Management
export {
  createRequest,
  updateDraftRequest,
  publishRequest,
  closeRequest,
  archiveRequest,
  reopenRequest,
  cloneRequest,
  deleteRequest,
} from "./requestManagement";

// Form Management
export { saveRequestFields } from "./formManagement";

// Assignment Management
export { reassignRecords } from "./assignmentManagement";

// Import Wizard
export { importDataPreview, commitImport } from "./importWizard";

// External Integration Adapter
export { exportDataToExternalSystem } from "./externalIntegrationAdapter";

// Notification Service
export { sendBroadcastNotification } from "./notificationService";

// Report Export
export { exportReport } from "./reportExport";

// Response submission
export { submitResponse, saveDraftResponse } from "./responseManagement";

// System Maintenance
export { wipeDemoData } from "./systemMaintenance";

// Monitoring
export { getSystemHealth } from "./monitoring";

// Organization, Configurable Roles & Employee Hierarchy
export {
  createDepartment,
  updateDepartment,
  deleteDepartment,
  createRole,
  updateRole,
  deleteRole,
  updateUserOrgAssignment,
} from "./orgManagement";

// Configurable Procedure Catalog & Multi-Step Approval Engine
export {
  saveProcedure,
  publishProcedure,
  archiveProcedure,
  deleteProcedure,
} from "./procedureManagement";
export {
  submitWorkflowInstance,
  actOnWorkflowInstance,
  resubmitWorkflowInstance,
  cancelWorkflowInstance,
  addWorkflowComment,
  bulkApproveWorkflowInstances,
} from "./workflowEngine";
export { runWorkflowSlaCheckNow } from "./workflowSlaEngine";
export {
  saveApprovalDelegation,
  revokeApprovalDelegation,
} from "./delegationManagement";

// BI Reporting Hub & Analytics Snapshots
export {
  saveBiReport,
  deleteBiReport,
  rebuildAnalyticsSnapshot,
} from "./biManagement";
export { exportBiDataset } from "./biConnector";
export { sendExecutiveBiDigestNow } from "./biDigestEngine";
export {
  saveBiAlertRule,
  deleteBiAlertRule,
  runBiAlertSweepNow,
} from "./biAlertEngine";

// Company Announcements, Policy Hub & Read Acknowledgements
export {
  saveAnnouncement,
  publishAnnouncement,
  archiveAnnouncement,
  acknowledgeAnnouncement,
} from "./announcementManagement";

// Open Integrations Hub: Webhooks, Scoped API Keys & OpenAPI 3.1 REST Gateway
export {
  saveWebhookSubscription,
  deleteWebhookSubscription,
  testWebhookSubscription,
} from "./webhookEngine";
export { createApiKey, revokeApiKey } from "./apiKeyManagement";
export { portalApi } from "./portalApiGateway";
export { askPortalAssistant } from "./portalAiAssistant";
export { deployDepartmentStarterPack } from "./starterPacksEngine";

// Unified Internal Company Messaging (Web & Flutter)
export {
  listChatDirectory,
  startDirectChat,
  createChatChannel,
  updateChatChannelMembers,
  sendChatMessage,
} from "./chatEngine";
