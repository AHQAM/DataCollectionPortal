import { useUserOps } from "./useUserOps";
import { logAudit } from "../utils/audit";
import { useRequestOps } from "./useRequestOps";
import { useRecordOps } from "./useRecordOps";
import { useBranchOps } from "./useBranchOps";
import { useSystemOps } from "./useSystemOps";
import { useOrgOps } from "./useOrgOps";
import { useWorkflowOps } from "./useWorkflowOps";

export { logAudit };

export const useAppOperations = () => {
  const userOps = useUserOps();
  const requestOps = useRequestOps();
  const recordOps = useRecordOps();
  const branchOps = useBranchOps();
  const systemOps = useSystemOps();
  const orgOps = useOrgOps();
  const workflowOps = useWorkflowOps();

  return {
    ...userOps,
    ...requestOps,
    ...recordOps,
    ...branchOps,
    ...systemOps,
    ...orgOps,
    ...workflowOps,
  };
};
