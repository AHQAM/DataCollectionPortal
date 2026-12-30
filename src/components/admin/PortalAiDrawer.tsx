import React, { useState, useRef, useEffect } from "react";
import {
  Sparkles,
  X,
  Send,
  Loader2,
  Copy,
  Check,
  ArrowUpRight,
  Bot,
  User as UserIcon,
} from "lucide-react";
import { AiAssistantAction, AiAssistantResponse } from "../../types";

interface PortalAiDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  lang: "ar" | "en";
  onAskAssistant: (payload: {
    prompt: string;
    lang: "ar" | "en";
    mode?:
      | "general"
      | "brief"
      | "merchandising"
      | "draft_announcement"
      | "draft_procedure";
  }) => Promise<{
    success: boolean;
    data?: AiAssistantResponse;
    message?: string;
  }>;
  onNavigate: (moduleId: string) => void;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  provider?: string;
  model?: string;
  diagnostic?: string;
  actions?: AiAssistantAction[];
}

const QUICK_PROMPTS: Array<{
  mode: "brief" | "merchandising" | "draft_announcement" | "draft_procedure";
  labelAr: string;
  labelEn: string;
  promptAr: string;
  promptEn: string;
}> = [
  {
    mode: "brief",
    labelAr: "ملخص الطلبات المتأخرة و KPI",
    labelEn: "Overdue Approvals & KPI Brief",
    promptAr: "لخص لي الطلبات المتأخرة ومؤشرات الأداء اليوم",
    promptEn: "Summarize overdue approvals and today's key KPIs",
  },
  {
    mode: "merchandising",
    labelAr: "تحليل التزام الميرشندايزنج",
    labelEn: "Merchandising Compliance Audit",
    promptAr: "ما هي الفروع الأقل التزاماً في الميرشندايزنج؟",
    promptEn: "Which branches have the lowest merchandising store compliance?",
  },
  {
    mode: "draft_announcement",
    labelAr: "صياغة تعميم داخلي",
    labelEn: "Draft Company Circular",
    promptAr: "اكتب تعميم داخلي لتحديث إجراءات الحضور والالتزام بالمعايير",
    promptEn:
      "Draft a company circular updating operational compliance standards",
  },
  {
    mode: "draft_procedure",
    labelAr: "تصميم إجراء ونموذج جديد",
    labelEn: "Design New Procedure Schema",
    promptAr: "صمم إجراء جديد لتقارير نفاد المخزون في المتاجر مع الاعتمادات",
    promptEn: "Design a new store out-of-stock procedure with approval steps",
  },
];

function renderInlineBold(line: string): React.ReactNode {
  const parts = line.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-extrabold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function FormattedAiText({ text, isUser }: { text: string; isUser: boolean }) {
  if (isUser) {
    return <div className="whitespace-pre-wrap">{text}</div>;
  }
  const lines = text.split("\n");
  return (
    <div className="space-y-1.5">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) return <div key={idx} className="h-1" />;
        if (line.startsWith("### ")) {
          return (
            <h4
              key={idx}
              className="text-[13px] font-extrabold text-slate-900 pt-0.5"
            >
              {renderInlineBold(line.slice(4))}
            </h4>
          );
        }
        if (line.startsWith("## ")) {
          return (
            <h3
              key={idx}
              className="text-sm font-extrabold text-slate-900 pt-0.5"
            >
              {renderInlineBold(line.slice(3))}
            </h3>
          );
        }
        if (line.startsWith("- ") || line.startsWith("* ")) {
          return (
            <div key={idx} className="flex items-start gap-1.5">
              <span className="text-indigo-500 font-bold leading-5">•</span>
              <span className="flex-1 leading-relaxed">
                {renderInlineBold(line.slice(2))}
              </span>
            </div>
          );
        }
        return (
          <p key={idx} className="leading-relaxed">
            {renderInlineBold(line)}
          </p>
        );
      })}
    </div>
  );
}

export const PortalAiDrawer: React.FC<PortalAiDrawerProps> = ({
  isOpen,
  onClose,
  lang,
  onAskAssistant,
  onNavigate,
}) => {
  const isAr = lang === "ar";
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      inputRef.current?.focus();
    }
  }, [isOpen]);

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ behavior: "smooth" });
  }, [messages, loading]);

  if (!isOpen) return null;

  const sendPrompt = async (
    text: string,
    mode?:
      | "general"
      | "brief"
      | "merchandising"
      | "draft_announcement"
      | "draft_procedure",
  ) => {
    const clean = text.trim();
    if (!clean || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: clean,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    const res = await onAskAssistant({ prompt: clean, lang, mode });
    setLoading(false);

    if (res.success && res.data) {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: res.data!.answer,
          provider: res.data!.provider,
          model: res.data!.model,
          diagnostic: res.data!.diagnostic,
          actions: res.data!.actions,
        },
      ]);
    } else {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: "assistant",
          text:
            res.message ||
            (isAr
              ? "تعذر الاتصال بالمساعد الذكي حالياً. حاول مرة أخرى."
              : "Could not reach the AI assistant right now. Please try again."),
        },
      ]);
    }
  };

  const handleAction = async (msgId: string, action: AiAssistantAction) => {
    if (action.type === "navigate" && action.targetTab) {
      const mapped = action.targetTab === "bi" ? "bi_hub" : action.targetTab;
      onNavigate(mapped);
      onClose();
      return;
    }
    if (action.type === "copy_text" && action.copyText) {
      await navigator.clipboard?.writeText(action.copyText);
      const key = `${msgId}-${action.labelEn}`;
      setCopiedId(key);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? "المساعد الذكي للبوابة" : "Smart Portal AI Copilot"}
      className="fixed inset-0 z-50 flex justify-end"
    >
      <button
        type="button"
        aria-label={isAr ? "إغلاق المساعد الذكي" : "Close AI Copilot"}
        onClick={onClose}
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs cursor-pointer"
      />

      <aside className="relative z-10 w-full max-w-md bg-white h-full shadow-2xl border-s border-slate-200 flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 bg-gradient-to-r from-indigo-50/80 via-white to-purple-50/70 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">
                {isAr ? "المساعد الذكي للعمليات" : "Smart Operations Copilot"}
              </h2>
              <p className="text-[11px] text-slate-500">
                {isAr
                  ? "تحليل حي للبيانات • صياغة التعميمات • بناء الإجراءات"
                  : "Live KPI Insights • Circular Drafting • Procedure Design"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? "إغلاق" : "Close"}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.length === 0 ? (
            <div className="space-y-4 pt-2">
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs text-slate-600 leading-relaxed">
                {isAr
                  ? "مرحباً! أنا المساعد الذكي المدمج في بوابة الأعمال. أقرأ بياناتك الحية وفق صلاحياتك لتلخيص الاعتمادات المتأخرة، تحليل التزام الميرشندايزنج، أو مساعدتك في صياغة التعميمات والإجراءات."
                  : "Hello! I am your built-in Operations Copilot. I analyze live portal data within your permissions to summarize overdue approvals, audit merchandising compliance, or draft circulars and procedures."}
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">
                  {isAr ? "أوامر سريعة" : "Quick Prompts"}
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {QUICK_PROMPTS.map((qp) => (
                    <button
                      key={qp.mode}
                      type="button"
                      onClick={() =>
                        void sendPrompt(
                          isAr ? qp.promptAr : qp.promptEn,
                          qp.mode,
                        )
                      }
                      className="text-start px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-indigo-50/70 hover:border-indigo-300 transition-colors cursor-pointer"
                    >
                      <div className="text-xs font-extrabold text-slate-800">
                        {isAr ? qp.labelAr : qp.labelEn}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {isAr ? qp.promptAr : qp.promptEn}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-2.5 ${
                  msg.role === "user" ? "flex-row-reverse" : "flex-row"
                }`}
              >
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                    msg.role === "user"
                      ? "bg-slate-800 text-white"
                      : "bg-indigo-100 text-indigo-700"
                  }`}
                >
                  {msg.role === "user" ? (
                    <UserIcon className="w-3.5 h-3.5" />
                  ) : (
                    <Bot className="w-3.5 h-3.5" />
                  )}
                </div>

                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed space-y-2.5 ${
                    msg.role === "user"
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-50 border border-slate-200 text-slate-800"
                  }`}
                >
                  <FormattedAiText
                    text={msg.text}
                    isUser={msg.role === "user"}
                  />

                  {msg.provider && (
                    <div className="text-[10px] font-bold text-slate-400 space-y-0.5">
                      <div>
                        {msg.provider === "portal-smart-engine"
                          ? isAr
                            ? "المحرك الذكي المدمج • بيانات حية"
                            : "Built-in Smart Engine • Live Data"
                          : `${msg.provider} (${msg.model || "AI"})`}
                      </div>
                      {msg.diagnostic && (
                        <div className="text-[10px] text-amber-600 font-mono break-all">
                          {msg.diagnostic}
                        </div>
                      )}
                    </div>
                  )}

                  {msg.actions && msg.actions.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-200/80">
                      {msg.actions.map((act) => {
                        const key = `${msg.id}-${act.labelEn}`;
                        const isCopied = copiedId === key;
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => void handleAction(msg.id, act)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-indigo-50 border border-slate-200 hover:border-indigo-300 text-indigo-700 text-[11px] font-bold cursor-pointer"
                          >
                            {act.type === "copy_text" ? (
                              isCopied ? (
                                <Check className="w-3 h-3 text-emerald-600" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )
                            ) : (
                              <ArrowUpRight className="w-3 h-3" />
                            )}
                            <span>
                              {isCopied
                                ? isAr
                                  ? "تم النسخ"
                                  : "Copied"
                                : isAr
                                  ? act.labelAr
                                  : act.labelEn}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}

          {loading && (
            <div className="flex items-center gap-2 text-xs font-bold text-indigo-600 px-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>
                {isAr
                  ? "جاري تحليل بيانات البوابة..."
                  : "Analyzing live portal data..."}
              </span>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendPrompt(input);
          }}
          className="p-3.5 border-t border-slate-100 bg-white flex items-center gap-2"
        >
          <input
            ref={inputRef}
            type="text"
            aria-label={isAr ? "اسأل المساعد الذكي" : "Ask Smart Copilot"}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              isAr
                ? "اسأل عن الاعتمادات، الميرشندايزنج، أو اطلب صياغة تعميم..."
                : "Ask about KPIs, merchandising, or draft a circular..."
            }
            className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            aria-label={isAr ? "إرسال" : "Send"}
            className="p-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </aside>
    </div>
  );
};
