# Company Operations & BI Portal — MCP Server

Zero-dependency Model Context Protocol (MCP) stdio server connecting **Antigravity**, **Claude Desktop**, **Cursor**, **Gemini CLI**, **Windsurf**, and any MCP-compatible AI agent to your live Company Operations & BI Portal.

## Quick Setup

1. Open your Portal → **Governance → AI & Integrations → Scoped API Keys**.
2. Create an API key with the scopes you need (`read:bi`, `read:merchandising`, `read:workflows`, `write:workflows`, `read:announcements`, `read:org`).
3. Add this block to your MCP client configuration (`mcp_config.json` / `claude_desktop_config.json` / `.cursor/mcp.json`):

```json
{
  "mcpServers": {
    "company-portal": {
      "command": "node",
      "args": ["/path/to/DataCollectionPortal/mcp-server/index.mjs"],
      "env": {
        "PORTAL_API_URL": "https://us-central1-landsurvey-ebb3b.cloudfunctions.net/portalApi",
        "PORTAL_API_KEY": "dcp_live_YOUR_SCOPED_API_KEY"
      }
    }
  }
}
```

## Available MCP Tools

| Tool                          | Required Scope       | Description                                                              |
| :---------------------------- | :------------------- | :----------------------------------------------------------------------- |
| `get_company_kpis`            | `read:bi`            | Live company completion %, pending/overdue SLA workflows, and org totals |
| `get_merchandising_scorecard` | `read:merchandising` | Per-store compliance scorecard (GPS, shelf photo, visit status)          |
| `list_workflows`              | `read:workflows`     | Query internal approval workflows by status or department                |
| `submit_workflow`             | `write:workflows`    | Programmatically submit a published procedure workflow                   |
| `list_procedures`             | `read:workflows`     | Inspect published procedures & form schemas                              |
| `list_announcements`          | `read:announcements` | Read published company circulars, policies, and planogram updates        |
| `get_org_structure`           | `read:org`           | Read departments, branches, and custom roles                             |
