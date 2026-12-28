import React, { useState } from "react";
import {
  Webhook,
  Plus,
  Trash2,
  Send,
  Copy,
  Check,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Loader2,
  Activity,
} from "lucide-react";
import {
  WebhookSubscription,
  WebhookDelivery,
  WebhookEventType,
} from "../../../types";

interface WebhooksTabProps {
  lang: "ar" | "en";
  webhooks: WebhookSubscription[];
  deliveries: WebhookDelivery[];
  onSaveWebhook: (payload: {
    webhookId?: string;
    name: string;
    url: string;
    events: WebhookEventType[];
    isActive?: boolean;
    description?: string;
  }) => Promise<{
    success: boolean;
    webhookId?: string;
    signingSecret?: string;
    message?: string;
  }>;
  onDeleteWebhook: (
    webhookId: string,
  ) => Promise<{ success: boolean; message?: string }>;
  onTestWebhook: (webhookId: string) => Promise<{
    success: boolean;
    statusCode?: number | null;
    durationMs?: number;
    errorMessage?: string | null;
    message?: string;
  }>;
}

const EVENT_OPTIONS: Array<{
  id: WebhookEventType;
  labelAr: string;
  labelEn: string;
}> = [
  {
    id: "workflow.submitted",
    labelAr: "تقديم طلب إجراء جديد",
    labelEn: "Workflow Submitted",
  },
  {
    id: "workflow.approved",
    labelAr: "اعتماد طلب نهائياً",
    labelEn: "Workflow Approved",
  },
  {
    id: "workflow.rejected",
    labelAr: "رفض طلب إجراء",
    labelEn: "Workflow Rejected",
  },
  {
    id: "announcement.published",
    labelAr: "نشر تعميم أو سياسة جديدة",
    labelEn: "Announcement Published",
  },
  {
    id: "bi.alert_triggered",
    labelAr: "تفعيل تنبيه مؤشر BI",
    labelEn: "BI KPI Alert Triggered",
  },
];

export const WebhooksTab: React.FC<WebhooksTabProps> = ({
  lang,
  webhooks,
  deliveries,
  onSaveWebhook,
  onDeleteWebhook,
  onTestWebhook,
}) => {
  const isAr = lang === "ar";
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [description, setDescription] = useState("");
  const [selectedEvents, setSelectedEvents] = useState<WebhookEventType[]>([
    "workflow.submitted",
    "workflow.approved",
  ]);
  const [saving, setSaving] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [revealedSecret, setRevealedSecret] = useState<string | null>(null);
  const [copiedSecret, setCopiedSecret] = useState(false);

  const toggleEvent = (ev: WebhookEventType) => {
    setSelectedEvents((prev) =>
      prev.includes(ev) ? prev.filter((e) => e !== ev) : [...prev, ev],
    );
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!name.trim() || !url.trim() || selectedEvents.length === 0) {
      setFeedback({
        type: "err",
        text: isAr
          ? "يرجى إدخال الاسم والرابط الآمن HTTPS واختيار حدث واحد على الأقل."
          : "Please enter a name, HTTPS URL, and select at least one event.",
      });
      return;
    }

    setSaving(true);
    const res = await onSaveWebhook({
      name: name.trim(),
      url: url.trim(),
      description: description.trim(),
      events: selectedEvents,
      isActive: true,
    });
    setSaving(false);

    if (res.success) {
      setName("");
      setUrl("");
      setDescription("");
      if (res.signingSecret) {
        setRevealedSecret(res.signingSecret);
      }
      setFeedback({
        type: "ok",
        text: isAr
          ? "تم إنشاء الويب هوك بنجاح. احفظ مفتاح التوقيع HMAC أدناه الآن."
          : "Webhook created successfully. Copy the HMAC signing secret below now.",
      });
    } else {
      setFeedback({
        type: "err",
        text: res.message || (isAr ? "تعذر حفظ الويب هوك." : "Failed to save."),
      });
    }
  };

  const handlePing = async (webhookId: string) => {
    setTestingId(webhookId);
    setFeedback(null);
    const res = await onTestWebhook(webhookId);
    setTestingId(null);
    if (res.success) {
      setFeedback({
        type: "ok",
        text: isAr
          ? `تم إرسال اختبار Ping بنجاح (HTTP ${res.statusCode ?? 200} خلال ${res.durationMs ?? 0}ms).`
          : `Test ping succeeded (HTTP ${res.statusCode ?? 200} in ${res.durationMs ?? 0}ms).`,
      });
    } else {
      setFeedback({
        type: "err",
        text:
          res.errorMessage ||
          res.message ||
          (isAr ? "فشل اختبار الاتصال." : "Test ping failed."),
      });
    }
  };

  const handleCopySecret = async () => {
    if (!revealedSecret) return;
    await navigator.clipboard?.writeText(revealedSecret);
    setCopiedSecret(true);
    setTimeout(() => setCopiedSecret(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Revealed HMAC Secret Once Banner */}
      {revealedSecret && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 text-amber-900 font-extrabold text-sm">
              <ShieldCheck className="w-4 h-4 text-amber-600" />
              <span>
                {isAr
                  ? "مفتاح توقيع HMAC-SHA256 (يُعرض مرة واحدة فقط)"
                  : "HMAC-SHA256 Signing Secret (Shown Once Only)"}
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopySecret}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer"
            >
              {copiedSecret ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>
                {copiedSecret
                  ? isAr
                    ? "تم النسخ"
                    : "Copied"
                  : isAr
                    ? "نسخ المفتاح"
                    : "Copy Secret"}
              </span>
            </button>
          </div>
          <code className="block w-full bg-white border border-amber-200 rounded-xl px-3 py-2 text-xs font-mono text-slate-900 break-all">
            {revealedSecret}
          </code>
          <p className="text-[11px] text-amber-800">
            {isAr
              ? "استخدم هذا المفتاح للتحقق من ترويسة X-Portal-Signature في n8n أو Zapier أو Make أو خادمك الداخلي."
              : "Use this secret to verify the X-Portal-Signature header in n8n, Zapier, Make, or your backend."}
          </p>
        </div>
      )}

      {feedback && (
        <div
          className={`px-4 py-3 rounded-xl text-xs font-bold border ${
            feedback.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Create Webhook Form */}
      <form
        onSubmit={handleCreate}
        className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-xs"
      >
        <div className="flex items-center gap-2">
          <Webhook className="w-4 h-4 text-indigo-600" />
          <h3 className="text-sm font-extrabold text-slate-900">
            {isAr ? "إضافة ويب هوك صادر جديد" : "Create Outbound Webhook"}
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="wh-name"
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              {isAr ? "اسم التكامل" : "Webhook Name"}
            </label>
            <input
              id="wh-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={
                isAr
                  ? "مثال: ربط n8n لتنبيهات الاعتمادات"
                  : "e.g. n8n Approvals Flow"
              }
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
          </div>
          <div>
            <label
              htmlFor="wh-url"
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              {isAr
                ? "رابط الاستقبال الآمن (HTTPS فقط)"
                : "Target URL (HTTPS only)"}
            </label>
            <input
              id="wh-url"
              type="url"
              dir="ltr"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://hooks.n8n.example.com/webhook/portal"
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 font-mono"
            />
          </div>
        </div>

        <div>
          <span className="block text-xs font-bold text-slate-700 mb-2">
            {isAr ? "الأحداث المشترك بها" : "Subscribed Events"}
          </span>
          <div className="flex flex-wrap gap-2">
            {EVENT_OPTIONS.map((ev) => {
              const active = selectedEvents.includes(ev.id);
              return (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => toggleEvent(ev.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    active
                      ? "bg-indigo-600 text-white border-indigo-600"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {isAr ? ev.labelAr : ev.labelEn}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-bold shadow-xs cursor-pointer"
          >
            {saving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Plus className="w-3.5 h-3.5" />
            )}
            <span>
              {isAr ? "حفظ وتوليد مفتاح التوقيع" : "Save & Generate Secret"}
            </span>
          </button>
        </div>
      </form>

      {/* Active Webhooks List */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <h4 className="text-sm font-extrabold text-slate-900">
            {isAr ? "الروابط المفعلة" : "Configured Webhooks"} (
            {webhooks.length})
          </h4>
        </div>
        {webhooks.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            {isAr
              ? "لا توجد روابط ويب هوك بعد. أضف أول رابط للربط مع n8n أو Zapier أو Make أو Slack/Teams."
              : "No webhooks configured yet. Add one to integrate with n8n, Zapier, Make, or Slack/Teams."}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {webhooks.map((wh) => (
              <div
                key={wh.webhookId}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-extrabold text-slate-900">
                      {wh.name}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 font-mono">
                      {wh.secretHint}
                    </span>
                    {wh.lastDeliveryOk !== null &&
                      wh.lastDeliveryOk !== undefined && (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            wh.lastDeliveryOk
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          {wh.lastDeliveryOk ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : (
                            <XCircle className="w-3 h-3" />
                          )}
                          HTTP {wh.lastStatusCode ?? "ERR"}
                        </span>
                      )}
                  </div>
                  <div
                    dir="ltr"
                    className="text-xs font-mono text-slate-500 truncate"
                  >
                    {wh.url}
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {wh.events.map((ev) => (
                      <span
                        key={ev}
                        className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-[10px] font-bold font-mono"
                      >
                        {ev}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handlePing(wh.webhookId)}
                    disabled={testingId === wh.webhookId}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 text-xs font-bold cursor-pointer"
                  >
                    {testingId === wh.webhookId ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    <span>{isAr ? "اختبار Ping" : "Test Ping"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDeleteWebhook(wh.webhookId)}
                    aria-label={isAr ? "حذف الويب هوك" : "Delete webhook"}
                    className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recent Delivery Log */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center gap-2">
          <Activity className="w-4 h-4 text-slate-500" />
          <h4 className="text-sm font-extrabold text-slate-900">
            {isAr ? "سجل التسليم الأخير" : "Recent Webhook Deliveries"} (
            {deliveries.length})
          </h4>
        </div>
        {deliveries.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            {isAr ? "لم يتم تسجيل إرسالات بعد." : "No deliveries recorded yet."}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-100">
                <tr>
                  <th className="px-4 py-2.5 text-start">
                    {isAr ? "الحدث" : "Event"}
                  </th>
                  <th className="px-4 py-2.5 text-start">
                    {isAr ? "الاسم" : "Webhook"}
                  </th>
                  <th className="px-4 py-2.5 text-start">
                    {isAr ? "الحالة" : "Status"}
                  </th>
                  <th className="px-4 py-2.5 text-start">
                    {isAr ? "الزمن" : "Latency"}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {deliveries.slice(0, 15).map((d) => (
                  <tr key={d.deliveryId}>
                    <td className="px-4 py-2.5 font-mono text-indigo-700 font-bold">
                      {d.eventType}
                    </td>
                    <td className="px-4 py-2.5 font-bold text-slate-800">
                      {d.webhookName}
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          d.success
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {d.success
                          ? `OK ${d.statusCode}`
                          : d.errorMessage || "Failed"}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 tabular-nums text-slate-500">
                      {d.durationMs}ms
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
