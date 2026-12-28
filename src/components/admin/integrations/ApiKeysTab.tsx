import React, { useState } from "react";
import {
  KeyRound,
  Plus,
  Copy,
  Check,
  ShieldAlert,
  Ban,
  Loader2,
} from "lucide-react";
import { ApiKeyRecord, ApiKeyScope } from "../../../types";

interface ApiKeysTabProps {
  lang: "ar" | "en";
  apiKeys: ApiKeyRecord[];
  onCreateApiKey: (payload: {
    name: string;
    scopes: ApiKeyScope[];
    expiresInDays?: number | null;
  }) => Promise<{
    success: boolean;
    keyId?: string;
    keyPrefix?: string;
    rawKey?: string;
    message?: string;
  }>;
  onRevokeApiKey: (
    keyId: string,
  ) => Promise<{ success: boolean; message?: string }>;
}

const SCOPE_OPTIONS: Array<{
  id: ApiKeyScope;
  labelAr: string;
  labelEn: string;
}> = [
  { id: "read:bi", labelAr: "قراءة مؤشرات BI", labelEn: "Read BI KPIs" },
  {
    id: "read:merchandising",
    labelAr: "قراءة التزام الميرشندايزنج",
    labelEn: "Read Merchandising Scorecard",
  },
  {
    id: "read:workflows",
    labelAr: "قراءة الإجراءات والاعتمادات",
    labelEn: "Read Workflows & Procedures",
  },
  {
    id: "write:workflows",
    labelAr: "تقديم طلبات إجراءات عبر API",
    labelEn: "Submit Workflows via API",
  },
  {
    id: "read:announcements",
    labelAr: "قراءة التعميمات والسياسات",
    labelEn: "Read Announcements",
  },
  {
    id: "read:org",
    labelAr: "قراءة الهيكل والأقسام",
    labelEn: "Read Org Structure",
  },
];

export const ApiKeysTab: React.FC<ApiKeysTabProps> = ({
  lang,
  apiKeys,
  onCreateApiKey,
  onRevokeApiKey,
}) => {
  const isAr = lang === "ar";
  const [name, setName] = useState("");
  const [expiresInDays, setExpiresInDays] = useState("90");
  const [scopes, setScopes] = useState<ApiKeyScope[]>([
    "read:bi",
    "read:merchandising",
    "read:workflows",
  ]);
  const [creating, setCreating] = useState(false);
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const toggleScope = (scope: ApiKeyScope) => {
    setScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope],
    );
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!name.trim() || scopes.length === 0) {
      setErrorMsg(
        isAr
          ? "يرجى إدخال اسم المفتاح واختيار صلاحية واحدة على الأقل."
          : "Please provide a key name and at least one scope.",
      );
      return;
    }
    setCreating(true);
    const daysNum = Number(expiresInDays);
    const res = await onCreateApiKey({
      name: name.trim(),
      scopes,
      expiresInDays: Number.isFinite(daysNum) && daysNum > 0 ? daysNum : null,
    });
    setCreating(false);
    if (res.success && res.rawKey) {
      setRevealedKey(res.rawKey);
      setName("");
    } else {
      setErrorMsg(
        res.message || (isAr ? "تعذر إنشاء المفتاح." : "Failed to create key."),
      );
    }
  };

  const handleCopy = async () => {
    if (!revealedKey) return;
    await navigator.clipboard?.writeText(revealedKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      {revealedKey && (
        <div className="bg-emerald-50 border border-emerald-300 rounded-2xl p-4 space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 text-emerald-900 font-extrabold text-sm">
              <ShieldAlert className="w-4 h-4 text-emerald-600" />
              <span>
                {isAr
                  ? "مفتاح API السري الجديد (انسخه الآن — لن يظهر مجدداً)"
                  : "New Scoped API Key (Copy Now — Shown Once Only)"}
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>
                {copied
                  ? isAr
                    ? "تم النسخ"
                    : "Copied"
                  : isAr
                    ? "نسخ المفتاح"
                    : "Copy Key"}
              </span>
            </button>
          </div>
          <code className="block w-full bg-white border border-emerald-200 rounded-xl px-3 py-2 text-xs font-mono text-slate-900 break-all">
            {revealedKey}
          </code>
        </div>
      )}

      {errorMsg && (
        <div className="px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
          {errorMsg}
        </div>
      )}

      <form
        onSubmit={handleCreate}
        className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-xs"
      >
        <div className="flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-indigo-600" />
          <h3 className="text-sm font-extrabold text-slate-900">
            {isAr
              ? "إصدار مفتاح API بصلاحيات محددة"
              : "Issue New Scoped API Key"}
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2">
            <label
              htmlFor="apikey-name"
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              {isAr ? "اسم التطبيق أو الأداة" : "Client / AI Tool Name"}
            </label>
            <input
              id="apikey-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={
                isAr
                  ? "مثال: Antigravity MCP أو Power BI Connector"
                  : "e.g. Antigravity MCP / ChatGPT Action / Power BI"
              }
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
          </div>
          <div>
            <label
              htmlFor="apikey-expiry"
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              {isAr ? "الصلاحية (أيام)" : "Expiry (Days)"}
            </label>
            <select
              id="apikey-expiry"
              value={expiresInDays}
              onChange={(e) => setExpiresInDays(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none"
            >
              <option value="30">{isAr ? "30 يوماً" : "30 days"}</option>
              <option value="90">{isAr ? "90 يوماً" : "90 days"}</option>
              <option value="365">{isAr ? "سنة واحدة" : "1 year"}</option>
              <option value="0">{isAr ? "بدون انتهاء" : "No expiry"}</option>
            </select>
          </div>
        </div>

        <div>
          <span className="block text-xs font-bold text-slate-700 mb-2">
            {isAr ? "الصلاحيات المسموحة (Scopes)" : "Allowed Scopes"}
          </span>
          <div className="flex flex-wrap gap-2">
            {SCOPE_OPTIONS.map((sc) => {
              const active = scopes.includes(sc.id);
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => toggleScope(sc.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    active
                      ? "bg-indigo-600 text-white border-indigo-600"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {isAr ? sc.labelAr : sc.labelEn}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={creating}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-bold shadow-xs cursor-pointer"
          >
            {creating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Plus className="w-3.5 h-3.5" />
            )}
            <span>{isAr ? "توليد مفتاح API" : "Generate API Key"}</span>
          </button>
        </div>
      </form>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="px-5 py-3.5 border-b border-slate-100">
          <h4 className="text-sm font-extrabold text-slate-900">
            {isAr ? "المفاتيح المصدرة" : "Issued API Keys"} ({apiKeys.length})
          </h4>
        </div>
        {apiKeys.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            {isAr ? "لا توجد مفاتيح API بعد." : "No API keys issued yet."}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {apiKeys.map((k) => (
              <div
                key={k.keyId}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-extrabold text-slate-900">
                      {k.name}
                    </span>
                    <code className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-mono">
                      {k.keyPrefix}••••
                    </code>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        k.isActive
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {k.isActive
                        ? isAr
                          ? "نشط"
                          : "Active"
                        : isAr
                          ? "ملغى"
                          : "Revoked"}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {k.scopes.map((sc) => (
                      <span
                        key={sc}
                        className="px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 text-[10px] font-bold font-mono"
                      >
                        {sc}
                      </span>
                    ))}
                  </div>
                </div>
                {k.isActive && (
                  <button
                    type="button"
                    onClick={() => void onRevokeApiKey(k.keyId)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold cursor-pointer self-start sm:self-center"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>{isAr ? "إلغاء المفتاح" : "Revoke"}</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
