import React, { useState } from "react";
import { Webhook, KeyRound, Sparkles, Plug } from "lucide-react";
import { useApp } from "../../context/AppContext";
import { WebhooksTab } from "./integrations/WebhooksTab";
import { ApiKeysTab } from "./integrations/ApiKeysTab";
import { AiConnectorsTab } from "./integrations/AiConnectorsTab";

type IntegrationsTabId = "connectors" | "apikeys" | "webhooks";

export const AdminIntegrations: React.FC = () => {
  const {
    lang,
    webhookSubscriptions,
    webhookDeliveries,
    apiKeys,
    saveWebhookSubscription,
    deleteWebhookSubscription,
    testWebhookSubscription,
    createApiKey,
    revokeApiKey,
  } = useApp();

  const isAr = lang === "ar";
  const [activeTab, setActiveTab] = useState<IntegrationsTabId>("connectors");

  const activeKeysCount = (apiKeys || []).filter((k) => k.isActive).length;
  const activeWebhooksCount = (webhookSubscriptions || []).filter(
    (w) => w.isActive,
  ).length;
  const okDeliveriesCount = (webhookDeliveries || []).filter(
    (d) => d.success,
  ).length;

  const tabs: Array<{
    id: IntegrationsTabId;
    labelAr: string;
    labelEn: string;
    icon: typeof Plug;
  }> = [
    {
      id: "connectors",
      labelAr: "أدوات الذكاء الاصطناعي و MCP",
      labelEn: "AI Tools, MCP & OpenAPI",
      icon: Sparkles,
    },
    {
      id: "apikeys",
      labelAr: "مفاتيح API الآمنة",
      labelEn: "Scoped API Keys",
      icon: KeyRound,
    },
    {
      id: "webhooks",
      labelAr: "الويب هوك الفوري (Webhooks)",
      labelEn: "Outbound Webhooks",
      icon: Webhook,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-extrabold">
            <Plug className="w-3.5 h-3.5" />
            <span>
              {isAr
                ? "بوابة التكامل المفتوح والذكاء الاصطناعي"
                : "Open Integrations & AI-Native Hub"}
            </span>
          </div>
          <h2 className="text-xl font-extrabold text-slate-900">
            {isAr ? "التكامل والذكاء الاصطناعي" : "AI & External Integrations"}
          </h2>
          <p className="text-xs text-slate-500 max-w-2xl">
            {isAr
              ? "اربط بوابة الشركة بسهولة مع أدوات الذكاء الاصطناعي (MCP، ChatGPT، Gemini، Claude)، منصات الأتمتة (n8n، Zapier، Make)، وأنظمة ذكاء الأعمال (Power BI)."
              : "Connect your portal seamlessly with AI tools (MCP, ChatGPT Actions, Gemini, Claude), automation workflows (n8n, Zapier, Make), and BI platforms (Power BI)."}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2.5 shrink-0">
          <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-center">
            <div className="text-lg font-extrabold text-indigo-700 tabular-nums">
              {activeKeysCount}
            </div>
            <div className="text-[10px] font-bold text-slate-500">
              {isAr ? "مفاتيح نشطة" : "Active Keys"}
            </div>
          </div>
          <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-center">
            <div className="text-lg font-extrabold text-purple-700 tabular-nums">
              {activeWebhooksCount}
            </div>
            <div className="text-[10px] font-bold text-slate-500">
              {isAr ? "ويب هوك نشط" : "Webhooks"}
            </div>
          </div>
          <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-center">
            <div className="text-lg font-extrabold text-emerald-700 tabular-nums">
              {okDeliveriesCount}
            </div>
            <div className="text-[10px] font-bold text-slate-500">
              {isAr ? "إرسالات ناجحة" : "OK Deliveries"}
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold border transition-all cursor-pointer ${
                isActive
                  ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
                  : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{isAr ? tab.labelAr : tab.labelEn}</span>
            </button>
          );
        })}
      </div>

      {/* Active Tab Content */}
      {activeTab === "connectors" && <AiConnectorsTab lang={lang} />}
      {activeTab === "apikeys" && (
        <ApiKeysTab
          lang={lang}
          apiKeys={apiKeys || []}
          onCreateApiKey={createApiKey}
          onRevokeApiKey={revokeApiKey}
        />
      )}
      {activeTab === "webhooks" && (
        <WebhooksTab
          lang={lang}
          webhooks={webhookSubscriptions || []}
          deliveries={webhookDeliveries || []}
          onSaveWebhook={saveWebhookSubscription}
          onDeleteWebhook={deleteWebhookSubscription}
          onTestWebhook={testWebhookSubscription}
        />
      )}
    </div>
  );
};

export default AdminIntegrations;
