import { useUserOps } from "./useUserOps";
import { logAudit } from "../utils/audit";
import { useRequestOps } from "./useRequestOps";
import { useRecordOps } from "./useRecordOps";
import { useBranchOps } from "./useBranchOps";
import { useSystemOps } from "./useSystemOps";
import { useOrgOps } from "./useOrgOps";
import { useWorkflowOps } from "./useWorkflowOps";
import { useBiOps } from "./useBiOps";
import { useAnnouncementOps } from "./useAnnouncementOps";
import { useIntegrationOps } from "./useIntegrationOps";

export { logAudit };

export const useAppOperations = () => {
  const userOps = useUserOps();
  const requestOps = useRequestOps();
  const recordOps = useRecordOps();
  const branchOps = useBranchOps();
  const systemOps = useSystemOps();
  const orgOps = useOrgOps();
  const workflowOps = useWorkflowOps();
  const biOps = useBiOps();
  const announcementOps = useAnnouncementOps();
  const integrationOps = useIntegrationOps();

  return {
    ...userOps,
    ...requestOps,
    ...recordOps,
    ...branchOps,
    ...systemOps,
    ...orgOps,
    ...workflowOps,
    ...biOps,
    ...announcementOps,
    ...integrationOps,
  };
};
