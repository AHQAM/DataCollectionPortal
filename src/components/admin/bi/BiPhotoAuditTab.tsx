import React, { useMemo, useState } from "react";
import { Camera, MapPin, Search, X, ZoomIn } from "lucide-react";
import { BiPhotoAuditItem } from "../../../utils/biEngine";
import { RequestItem } from "../../../types";

interface BiPhotoAuditTabProps {
  lang: "ar" | "en";
  photos: BiPhotoAuditItem[];
  requests: RequestItem[];
}

export const BiPhotoAuditTab: React.FC<BiPhotoAuditTabProps> = ({
  lang,
  photos,
  requests,
}) => {
  const isAr = lang === "ar";
  const [campaignFilter, setCampaignFilter] = useState("ALL");
  const [query, setQuery] = useState("");
  const [lightboxItem, setLightboxItem] = useState<BiPhotoAuditItem | null>(
    null,
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return photos.filter((item) => {
      if (campaignFilter !== "ALL" && item.requestId !== campaignFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.targetName.toLowerCase().includes(q) ||
        item.branchName.toLowerCase().includes(q) ||
        item.userName.toLowerCase().includes(q) ||
        item.fieldLabel.toLowerCase().includes(q) ||
        item.campaignTitle.toLowerCase().includes(q)
      );
    });
  }, [photos, campaignFilter, query]);

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-3 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
          <input
            type="search"
            aria-label={isAr ? "بحث في معرض الصور" : "Search audit photos"}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isAr
                ? "بحث بالمتجر، الفرع، المندوب أو الحقل..."
                : "Search store, branch, rep, or field..."
            }
            className="w-full ps-8 pe-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl"
          />
        </div>

        <select
          aria-label={isAr ? "تصفية حسب الحملة" : "Filter by campaign"}
          value={campaignFilter}
          onChange={(e) => setCampaignFilter(e.target.value)}
          className="h-8 px-3 text-xs bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-700"
        >
          <option value="ALL">{isAr ? "جميع الحملات" : "All Campaigns"}</option>
          {requests.map((r) => (
            <option key={r.requestId} value={r.requestId}>
              {isAr ? r.titleAr : r.titleEn || r.titleAr}
            </option>
          ))}
        </select>

        <span className="text-xs font-extrabold text-purple-900 bg-purple-50 border border-purple-200 px-2.5 py-1 rounded-lg">
          {filtered.length} {isAr ? "صورة" : "photos"}
        </span>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
          <Camera className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="font-extrabold text-sm text-slate-800">
            {isAr
              ? "لا توجد صور تدقيق ميداني مطابقة للفلتر"
              : "No field audit photos match your filter"}
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {isAr
              ? "عند رفع صور الرفوف والعروض الترويجية من تطبيق المندوبين، ستظهر هنا تلقائياً للمراجعة البصرية السريعة."
              : "Shelf displays, competitor promos, and store audit photos uploaded by merchandisers will appear here automatically."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.slice(0, 48).map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs hover:border-purple-300 transition-all flex flex-col"
            >
              <button
                type="button"
                onClick={() => setLightboxItem(item)}
                className="relative aspect-[4/3] bg-slate-100 overflow-hidden group cursor-pointer"
                aria-label={
                  isAr
                    ? `تكبير صورة ${item.targetName}`
                    : `Zoom photo for ${item.targetName}`
                }
              >
                <img
                  src={item.url}
                  alt={`${item.targetName} - ${item.fieldLabel}`}
                  loading="lazy"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                />
                <span className="absolute bottom-2 end-2 p-1.5 rounded-lg bg-black/60 text-white opacity-0 group-hover:opacity-100 transition-opacity">
                  <ZoomIn className="w-4 h-4" />
                </span>
              </button>
              <div className="p-3 space-y-1 text-xs">
                <div className="font-extrabold text-slate-900 truncate">
                  {item.targetName}
                </div>
                <div className="text-[11px] font-bold text-purple-800 truncate">
                  {item.fieldLabel}
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1 border-t border-slate-100">
                  <span className="inline-flex items-center gap-1 truncate">
                    <MapPin className="w-3 h-3 shrink-0" />
                    {item.branchName}
                  </span>
                  <span className="truncate">{item.userName}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {lightboxItem && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between p-4 border-b border-slate-100">
              <div>
                <div className="font-extrabold text-sm text-slate-900">
                  {lightboxItem.targetName} — {lightboxItem.fieldLabel}
                </div>
                <div className="text-[11px] text-slate-500">
                  {lightboxItem.campaignTitle} • {lightboxItem.branchName} •{" "}
                  {lightboxItem.userName}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLightboxItem(null)}
                aria-label={isAr ? "إغلاق" : "Close"}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-slate-950 flex items-center justify-center max-h-[75vh] overflow-auto">
              <img
                src={lightboxItem.url}
                alt={lightboxItem.targetName}
                className="max-h-[75vh] object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
