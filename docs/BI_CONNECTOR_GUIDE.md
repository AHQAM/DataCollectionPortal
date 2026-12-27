# BI Warehouse & Looker Studio / Power BI Connector Guide

This portal supports two complementary BI integration tiers:

## Tier 1 — Built-in On-Demand Warehouse Exports (Active Now)

From **BI & Analytics Hub → BI Connector**, authorized users (`ADMIN`, `canViewBi` + `canExportReports`, or `canViewAllDepartments`) can export normalized datasets via `exportBiDataset`:

| Dataset               | Source Collection    | Formats                   | Primary Use Case                                      |
| --------------------- | -------------------- | ------------------------- | ----------------------------------------------------- |
| `FIELD_RECORDS`       | `records`            | BigQuery `NDJSON` / `CSV` | Merchandiser visit compliance, branch & region KPIs   |
| `WORKFLOW_INSTANCES`  | `workflowInstances`  | BigQuery `NDJSON` / `CSV` | Approval SLA turnaround, department procedure volumes |
| `ANALYTICS_SNAPSHOTS` | `analyticsSnapshots` | BigQuery `NDJSON` / `CSV` | Daily historical executive KPI time series            |

- **Automated Daily Snapshots:** `.github/workflows/scheduled-portal-jobs.yml` runs every day at **02:00 (`Asia/Riyadh`)** (plus hourly SLA sweeps) and persists both `analyticsSnapshots/latest` and `analyticsSnapshots/daily_YYYY-MM-DD`.
- **BigQuery CLI Load Example:**
  ```bash
  bq load --source_format=NEWLINE_DELIMITED_JSON \
    your_project:portal_bi.workflow_instances \
    workflow_instances_2026-12-27.ndjson \
    workflow_instances_schema.json
  ```
- **Power BI / Looker Studio CSV:** Download the UTF-8 BOM CSV (automatically sanitized against spreadsheet formula injection) and connect directly in Power BI Desktop or Looker Studio.

## Tier 2 — Real-Time BigQuery Streaming (Optional Firebase Extension)

To stream every Firestore change into BigQuery in near real time:

1. Review the starter parameters in [bigquery-streaming.env.example](../firebase/extensions/bigquery-streaming.env.example) and install `firebase/firestore-bigquery-export` for `records`, `responses`, `workflowInstances`, and `analyticsSnapshots` targeting database `datacollectionportal`.
2. Create ready-made Looker Studio / Power BI SQL views:
   ```sql
   CREATE OR REPLACE VIEW `landsurvey-ebb3b.portal_bi.v_portal_workflow_sla` AS
   SELECT
     JSON_VALUE(data, '$.referenceNo') AS reference_no,
     JSON_VALUE(data, '$.procedureCode') AS procedure_code,
     JSON_VALUE(data, '$.departmentId') AS department_id,
     JSON_VALUE(data, '$.status') AS status,
     CAST(JSON_VALUE(data, '$.escalationCount') AS INT64) AS escalation_count,
     TIMESTAMP(JSON_VALUE(data, '$.submittedAt')) AS submitted_at,
     TIMESTAMP(JSON_VALUE(data, '$.completedAt')) AS completed_at
   FROM `landsurvey-ebb3b.portal_bi.workflow_instances_raw_latest`;
   ```
3. **Weekly Executive KPI Digest:** Every Sunday at **08:00 (`Asia/Riyadh`)**, `.github/workflows/scheduled-portal-jobs.yml` dispatches a bilingual KPI digest notification to all Admins, Supervisors, and `canViewBi` role holders (also triggerable on demand from **BI Hub → BI Connector**).
