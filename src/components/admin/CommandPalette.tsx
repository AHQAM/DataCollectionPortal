import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Search,
  X,
  ClipboardCheck,
  Megaphone,
  BarChart3,
  Compass,
  ArrowRight,
} from "lucide-react";
import {
  CompanyAnnouncement,
  ProcedureDefinition,
  SavedBiReport,
  WorkflowInstance,
} from "../../types";

export interface CommandPaletteNavItem {
  id: string;
  label: string;
}

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  lang: "ar" | "en";
  navItems: CommandPaletteNavItem[];
  procedures: ProcedureDefinition[];
  workflowInstances: WorkflowInstance[];
  announcements: CompanyAnnouncement[];
  savedReports: SavedBiReport[];
  onNavigate: (moduleId: string) => void;
}

interface PaletteEntry {
  key: string;
  group: "nav" | "procedure" | "workflow" | "announcement" | "bi";
  title: string;
  subtitle: string;
  targetModule: string;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  lang,
  navItems,
  procedures,
  workflowInstances,
  announcements,
  savedReports,
  onNavigate,
}) => {
  const isAr = lang === "ar";
  const [query, setQuery] = useState("");
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery("");
      setSelectedIdx(0);
      window.setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [isOpen]);

  const results = useMemo<PaletteEntry[]>(() => {
    const q = query.trim().toLowerCase();
    const all: PaletteEntry[] = [
      ...navItems.map((n) => ({
        key: `nav-${n.id}`,
        group: "nav" as const,
        title: n.label,
        subtitle: isAr ? "انتقال إلى الوحدة" : "Navigate to module",
        targetModule: n.id,
      })),
      ...procedures
        .filter((p) => p.status === "Published")
        .map((p) => ({
          key: `proc-${p.procedureId}`,
          group: "procedure" as const,
          title: isAr ? p.titleAr : p.titleEn || p.titleAr,
          subtitle: `${p.code} • ${isAr ? "إجراء داخلي" : "Published Procedure"}`,
          targetModule: "workflows",
        })),
      ...workflowInstances.slice(0, 40).map((w) => ({
        key: `wf-${w.instanceId}`,
        group: "workflow" as const,
        title: `${w.referenceNo} — ${isAr ? w.procedureTitleAr : w.procedureTitleEn || w.procedureTitleAr}`,
        subtitle: `${isAr ? w.requesterNameAr : w.requesterNameEn} • ${w.status}`,
        targetModule: "workflows",
      })),
      ...announcements
        .filter((a) => a.status === "Published")
        .slice(0, 20)
        .map((a) => ({
          key: `ann-${a.announcementId}`,
          group: "announcement" as const,
          title: isAr ? a.titleAr : a.titleEn || a.titleAr,
          subtitle: `${a.category} • ${a.priority}`,
          targetModule: "announcements",
        })),
      ...savedReports.slice(0, 15).map((r) => ({
        key: `bi-${r.reportId}`,
        group: "bi" as const,
        title: isAr ? r.titleAr : r.titleEn || r.titleAr,
        subtitle: isAr ? "تقرير BI محفوظ" : "Saved BI Report",
        targetModule: "bi_hub",
      })),
    ];

    if (!q) return all.slice(0, 12);
    return all
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q),
      )
      .slice(0, 14);
  }, [
    query,
    navItems,
    procedures,
    workflowInstances,
    announcements,
    savedReports,
    isAr,
  ]);

  if (!isOpen) return null;

  const handleSelect = (entry: PaletteEntry) => {
    onNavigate(entry.targetModule);
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      onClose();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIdx((i) => Math.min(results.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIdx((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter" && results[selectedIdx]) {
      e.preventDefault();
      handleSelect(results[selectedIdx]);
    }
  };

  const renderIcon = (group: PaletteEntry["group"]) => {
    switch (group) {
      case "procedure":
      case "workflow":
        return <ClipboardCheck className="w-4 h-4 text-purple-700 shrink-0" />;
      case "announcement":
        return <Megaphone className="w-4 h-4 text-rose-600 shrink-0" />;
      case "bi":
        return <BarChart3 className="w-4 h-4 text-emerald-600 shrink-0" />;
      default:
        return <Compass className="w-4 h-4 text-slate-500 shrink-0" />;
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? "البحث السريع في البوابة" : "Quick Command Palette"}
      className="fixed inset-0 bg-black/50 z-50 flex items-start justify-center pt-16 p-4"
    >
      <button
        type="button"
        aria-label={isAr ? "إغلاق البحث السريع" : "Close command palette"}
        onClick={onClose}
        className="fixed inset-0 w-full h-full cursor-default"
      />
      <div className="relative z-10 bg-white w-full max-w-xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-slate-100">
          <Search className="w-4 h-4 text-purple-700 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            aria-label={
              isAr ? "البحث السريع في البوابة" : "Quick command search"
            }
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIdx(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder={
              isAr
                ? "ابحث عن إجراء، رقم طلب، تعميم، تقرير BI أو قسم..."
                : "Search procedures, REQ reference, announcements, BI reports..."
            }
            className="flex-1 text-xs font-bold text-slate-900 outline-none bg-transparent"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? "إغلاق" : "Close"}
            className="p-1 text-slate-400 hover:text-slate-600 rounded cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
          {results.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400 font-bold">
              {isAr ? "لا توجد نتائج مطابقة." : "No matching results."}
            </div>
          ) : (
            results.map((entry, idx) => (
              <button
                key={entry.key}
                type="button"
                onClick={() => handleSelect(entry)}
                onMouseEnter={() => setSelectedIdx(idx)}
                className={`w-full flex items-center justify-between gap-3 px-4 py-2.5 text-start cursor-pointer transition-colors ${
                  idx === selectedIdx ? "bg-purple-50" : "bg-white"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {renderIcon(entry.group)}
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-slate-900 truncate">
                      {entry.title}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {entry.subtitle}
                    </div>
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </button>
            ))
          )}
        </div>

        <div className="px-4 py-2 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-500 font-bold">
          <span>
            {isAr
              ? "↑↓ للتنقل • Enter للفتح • Esc للإغلاق"
              : "↑↓ Navigate • Enter Open • Esc Close"}
          </span>
          <span className="font-mono">Ctrl + K</span>
        </div>
      </div>
    </div>
  );
};
