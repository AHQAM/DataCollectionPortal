const { initializeApp, getApps } = require("firebase-admin/app");

async function main() {
  const job = process.argv[2];
  if (!job || !["sla", "bi-snapshot", "bi-digest", "bi-alerts"].includes(job)) {
    console.error(
      "Usage: node scripts/run-scheduled-job.js <sla|bi-snapshot|bi-digest|bi-alerts>",
    );
    process.exit(1);
  }

  if (getApps().length === 0) {
    initializeApp({
      projectId: process.env.GCLOUD_PROJECT || "landsurvey-ebb3b",
    });
  }

  if (job === "sla") {
    const { processWorkflowSlaSweep } = require("../lib/workflowSlaEngine");
    const summary = await processWorkflowSlaSweep();
    console.log("[ScheduledJob:SLA] Completed:", JSON.stringify(summary));
  } else if (job === "bi-snapshot") {
    const { buildAndPersistAnalyticsSnapshot } = require("../lib/biManagement");
    const summary = await buildAndPersistAnalyticsSnapshot("SYSTEM_SCHEDULER");
    console.log(
      "[ScheduledJob:BI-Snapshot] Completed:",
      JSON.stringify(summary),
    );
  } else if (job === "bi-digest") {
    const {
      generateAndSendExecutiveBiDigest,
    } = require("../lib/biDigestEngine");
    const summary = await generateAndSendExecutiveBiDigest("SYSTEM_SCHEDULER");
    console.log("[ScheduledJob:BI-Digest] Completed:", JSON.stringify(summary));
  } else if (job === "bi-alerts") {
    const { evaluateBiAlertRulesInternal } = require("../lib/biAlertEngine");
    const summary = await evaluateBiAlertRulesInternal();
    console.log("[ScheduledJob:BI-Alerts] Completed:", JSON.stringify(summary));
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("[ScheduledJob] Failed:", err);
    process.exit(1);
  });
