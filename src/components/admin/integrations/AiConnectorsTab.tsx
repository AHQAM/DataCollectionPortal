import React, { useState } from "react";
import { Copy, Check, Cpu, Globe2, Workflow, Database } from "lucide-react";

interface AiConnectorsTabProps {
  lang: "ar" | "en";
}

const PORTAL_API_BASE =
  "https://us-central1-landsurvey-ebb3b.cloudfunctions.net/portalApi";

export const AiConnectorsTab: React.FC<AiConnectorsTabProps> = ({ lang }) => {
  const isAr = lang === "ar";
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copySnippet = async (id: string, text: string) => {
    await navigator.clipboard?.writeText(text);
    setCopiedKey(id);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const mcpSnippet = JSON.stringify(
    {
      mcpServers: {
        "company-portal": {
          command: "node",
          args: ["c:/DataCollectionPortal/mcp-server/index.mjs"],
          env: {
            PORTAL_API_URL: PORTAL_API_BASE,
            PORTAL_API_KEY: "dcp_live_PASTE_YOUR_KEY_HERE",
          },
        },
      },
    },
    null,
    2,
  );

  const openApiUrl = `${PORTAL_API_BASE}/v1/openapi.json`;

  const curlExample = `curl -H "Authorization: Bearer dcp_live_YOUR_KEY" \\
  "${PORTAL_API_BASE}/v1/kpi-summary"`;

  const n8nSnippet = `// Verify X-Portal-Signature (HMAC-SHA256)
const crypto = require('crypto');
const expected = 'sha256=' + crypto
  .createHmac('sha256', 'whsec_YOUR_SECRET')
  .update(headers['x-portal-timestamp'] + '.' + rawBody)
  .digest('hex');`;

  const cards = [
    {
      id: "mcp",
      icon: Cpu,
      tone: "bg-indigo-50 text-indigo-700 border-indigo-200",
      title: isAr
        ? "خادم MCP لأدوات الذكاء الاصطناعي (Antigravity / Claude / Cursor / Gemini CLI)"
        : "MCP Server (Antigravity, Claude Desktop, Cursor, Gemini CLI)",
      desc: isAr
        ? "انسخ هذا الإعداد إلى ملف mcp_config.json لتتمكن أدوات الذكاء الاصطناعي من قراءة مؤشرات BI والميرشندايزنج وتقديم الإجراءات مباشرة."
        : "Paste into your MCP client config so AI tools can query live BI KPIs, merchandising scorecards, announcements, and submit workflows.",
      code: mcpSnippet,
    },
    {
      id: "openapi",
      icon: Globe2,
      tone: "bg-purple-50 text-purple-700 border-purple-200",
      title: isAr
        ? "مواصفات OpenAPI 3.1 (ChatGPT Actions / Power Automate / Postman)"
        : "OpenAPI 3.1 Specification (ChatGPT Actions, Power Automate, Swagger)",
      desc: isAr
        ? "استورد هذا الرابط المباشر في Custom GPT Actions أو Power Automate أو Postman للتعرف التلقائي على جميع نقاط النهاية."
        : "Import this live OpenAPI 3.1 URL into ChatGPT Custom GPT Actions, Power Automate, or Postman for instant schema discovery.",
      code: `${openApiUrl}\n\n${curlExample}`,
    },
    {
      id: "automation",
      icon: Workflow,
      tone: "bg-emerald-50 text-emerald-700 border-emerald-200",
      title: isAr
        ? "الأتمتة الخارجية (n8n / Zapier / Make / Slack / Teams)"
        : "Automation & ChatOps (n8n, Zapier, Make, Slack, Microsoft Teams)",
      desc: isAr
        ? "استقبل الأحداث الفورية (تقديم/اعتماد طلب، نشر تعميم، تنبيه BI) وتحقق من التوقيع الأمني HMAC-SHA256."
        : "Subscribe to real-time portal events from the Webhooks tab and verify payloads with HMAC-SHA256.",
      code: n8nSnippet,
    },
    {
      id: "bi",
      icon: Database,
      tone: "bg-amber-50 text-amber-700 border-amber-200",
      title: isAr
        ? "ربط ذكاء الأعمال الخارجي (Power BI / Looker Studio / Excel Web)"
        : "External BI Connectors (Power BI, Looker Studio, Excel Web Query)",
      desc: isAr
        ? "استخدم نقطة /v1/kpi-summary أو /v1/merchandising/scorecard مع ترويسة Bearer لجلب الجداول الحية تلقائياً في Power BI أو Excel."
        : "Connect Power BI Web Source or Looker Studio to /v1/kpi-summary or /v1/merchandising/scorecard using a read-only Bearer API key.",
      code: `GET ${PORTAL_API_BASE}/v1/merchandising/scorecard\nAuthorization: Bearer dcp_live_YOUR_KEY`,
    },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {cards.map((card) => {
        const Icon = card.icon;
        const isCopied = copiedKey === card.id;
        return (
          <div
            key={card.id}
            className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-4 shadow-xs"
          >
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${card.tone}`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-extrabold text-slate-900 leading-snug">
                    {card.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => void copySnippet(card.id, card.code)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 text-[11px] font-bold shrink-0 cursor-pointer"
                >
                  {isCopied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {isCopied
                      ? isAr
                        ? "تم النسخ"
                        : "Copied"
                      : isAr
                        ? "نسخ"
                        : "Copy"}
                  </span>
                </button>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                {card.desc}
              </p>
            </div>

            <pre
              dir="ltr"
              className="bg-slate-950 text-slate-100 rounded-xl p-3.5 text-[11px] font-mono overflow-x-auto leading-relaxed"
            >
              <code>{card.code}</code>
            </pre>
          </div>
        );
      })}
    </div>
  );
};
