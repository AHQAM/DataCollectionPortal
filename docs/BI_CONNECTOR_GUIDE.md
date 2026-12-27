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

1. Install the official Firebase Extension `firebase/firestore-bigquery-export` for the `records`, `responses`, `workflowInstances`, and `analyticsSnapshots` collections pointing to Firestore database `datacollectionportal`.
2. Connect Looker Studio or Power BI directly to the BigQuery dataset views (`*_raw_latest`).
3. Because all Phase 1A/1B/1C schemas use flat top-level dimension columns (`departmentId`, `branchId`, `procedureCode`, `status`, `submittedAt`, `completedAt`), no schema migration is required.
