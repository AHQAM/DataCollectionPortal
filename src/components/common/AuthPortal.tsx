import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { useApp } from "../../context/AppContext";
import {
  ShieldCheck,
  Lock,
  User as UserIcon,
  AlertCircle,
  Globe,
  ArrowRight,
  ArrowLeft,
  Layers,
  ClipboardCheck,
  BarChart3,
  Megaphone,
  Network,
} from "lucide-react";

export const AuthPortal: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { lang, setLang, dir, login } = useApp();
  const isAr = lang === "ar";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!email.trim()) {
      setError(t("auth.enterEmailError"));
      return;
    }
    if (!password.trim()) {
      setError(t("auth.enterPasswordError"));
      return;
    }

    setLoading(true);
    setError(null);

    const result = await login(email.trim(), password);
    setLoading(false);

    if (!result.success) {
      setError(lang === "ar" ? result.messageAr : result.messageEn);
    }
  };

  const capabilities = [
    {
      icon: ClipboardCheck,
      ar: "محرك إجراءات واعتمادات متعدد المراحل",
      en: "Multi-step approval workflows & SLA rules",
    },
    {
      icon: BarChart3,
      ar: "ذكاء الأعمال وتحليلات الميرشندايزنج",
      en: "Merchandising BI, scorecards & BigQuery",
    },
    {
      icon: Megaphone,
      ar: "مركز التعميمات والسياسات وإقرارات القراءة",
      en: "Company policy hub & read acknowledgements",
    },
    {
      icon: Network,
      ar: "هيكل تنظيمي مرن وأدوار قابلة للتخصيص",
      en: "Configurable org hierarchy & custom RBAC",
    },
  ];

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4 sm:p-8 bg-[#f7f8fa]">
      <div className="w-full max-w-4xl bg-white rounded-3xl shadow-xl shadow-slate-900/5 border border-slate-200/80 overflow-hidden grid grid-cols-1 md:grid-cols-12">
        {/* Left / Start Brand Showcase Panel */}
        <div className="md:col-span-5 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-7 sm:p-8 text-white flex flex-col justify-between gap-8">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-600/30">
                <Layers className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-base font-extrabold tracking-tight leading-snug">
                  {t("common.appTitle")}
                </h1>
                <span className="text-[11px] font-medium text-indigo-300">
                  {t("common.version")}
                </span>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              {t("auth.portalDesc")}
            </p>
          </div>

          <div className="space-y-3">
            {capabilities.map((cap, idx) => {
              const Icon = cap.icon;
              return (
                <div
                  key={idx}
                  className="flex items-center gap-3 text-xs text-slate-200"
                >
                  <div className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                    <Icon className="w-3.5 h-3.5 text-indigo-300" />
                  </div>
                  <span className="font-medium">{isAr ? cap.ar : cap.en}</span>
                </div>
              );
            })}
          </div>

          <div className="pt-4 border-t border-white/10 flex items-center gap-2 text-[11px] text-slate-300">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{t("auth.portalEncrypted")}</span>
          </div>
        </div>

        {/* Right / End Sign-In Form Panel */}
        <div className="md:col-span-7 p-7 sm:p-10 flex flex-col justify-between">
          <div className="space-y-6">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">
                  {t("auth.login")}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {t("auth.portalSecure")}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  const next = lang === "ar" ? "en" : "ar";
                  setLang(next);
                  i18n.changeLanguage(next);
                }}
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5 text-indigo-600" />
                <span>{t("common.langToggle", { lng: lang })}</span>
              </button>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              {error && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs font-bold text-rose-800 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="portal-identifier"
                  className="block text-xs font-bold text-slate-700 mb-1.5"
                >
                  {t("auth.email")}
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-400 absolute top-3.5 start-3.5" />
                  <input
                    id="portal-identifier"
                    name="username"
                    type="text"
                    autoComplete="username"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t("auth.enterEmail")}
                    className="w-full h-11 ps-10 pe-4 rounded-xl border border-slate-300 bg-slate-50/50 focus:bg-white text-sm text-slate-900 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 outline-none transition-all"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="portal-password"
                  className="block text-xs font-bold text-slate-700 mb-1.5"
                >
                  {t("auth.password")}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute top-3.5 start-3.5" />
                  <input
                    id="portal-password"
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full h-11 ps-10 pe-4 rounded-xl border border-slate-300 bg-slate-50/50 focus:bg-white text-sm text-slate-900 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 outline-none transition-all"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-md shadow-indigo-600/20 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 mt-2"
              >
                <span>{t("auth.login")}</span>
                {dir === "rtl" ? (
                  <ArrowLeft className="w-4 h-4" />
                ) : (
                  <ArrowRight className="w-4 h-4" />
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
