import { db } from "./config/db";
import { onCallGen2, HttpsError } from "./config/gen2";
import { USER_ROLES } from "./roles";

export type AiAssistantMode =
  | "general"
  | "brief"
  | "merchandising"
  | "draft_announcement"
  | "draft_procedure";

export interface AiAssistantAction {
  type: "navigate" | "copy_text";
  labelAr: string;
  labelEn: string;
  targetTab?: string;
  copyText?: string;
}

export interface PortalLiveContext {
  userRole: string;
  isOrgWide: boolean;
  myPendingApprovals: number;
  totalWorkflows: number;
  pendingWorkflows: number;
  overdueWorkflows: Array<{
    referenceNo: string;
    titleAr: string;
    titleEn: string;
    requesterNameAr: string;
    slaDueAt: string;
  }>;
  totalCampaigns: number;
  activeCampaigns: number;
  totalRecords: number;
  completedRecords: number;
  completionRatePct: number;
  lowestBranches: Array<{
    branchId: string;
    nameAr: string;
    nameEn: string;
    completionPct: number;
    total: number;
    completed: number;
  }>;
  publishedProceduresCount: number;
  publishedAnnouncementsCount: number;
}

export function detectAssistantIntent(
  prompt: string,
  explicitMode?: string,
): AiAssistantMode {
  if (
    explicitMode === "brief" ||
    explicitMode === "merchandising" ||
    explicitMode === "draft_announcement" ||
    explicitMode === "draft_procedure"
  ) {
    return explicitMode;
  }
  const p = prompt.toLowerCase();
  if (
    /تعميم|سياسة|إعلان|announcement|policy|circular|memo|اكتب إعلان|صياغة تعميم/.test(
      p,
    )
  ) {
    return "draft_announcement";
  }
  if (
    /إجراء جديد|صمم نموذج|أنشئ إجراء|procedure|create form|new workflow|form schema|بناء إجراء/.test(
      p,
    )
  ) {
    return "draft_procedure";
  }
  if (
    /ميرشندايز|متاجر|فروع|التزام|أقل فرع|merchandis|store|branch|compliance|shelf|planogram|oos|out of stock/.test(
      p,
    )
  ) {
    return "merchandising";
  }
  if (
    /متأخر|ملخص|تنفيذي|اعتماد|موافقة|تقرير|kpi|overdue|sla|summary|brief|pending|approv/.test(
      p,
    )
  ) {
    return "brief";
  }
  return "general";
}

export function buildTier1Response(
  prompt: string,
  lang: "ar" | "en",
  mode: AiAssistantMode,
  ctx: PortalLiveContext,
): { answer: string; actions: AiAssistantAction[] } {
  const isAr = lang === "ar";

  if (mode === "draft_announcement") {
    const cleanTopic = prompt.trim().slice(0, 120);
    const draftAr = `**تعميم إداري داخلي**\n\n**العنوان:** ${cleanTopic || "تحديث الإجراءات التشغيلية"}\n\n**السادة الموظفون الكرام،**\nتحية طيبة وبعد،\n\nفي إطار حرص الإدارة على رفع كفاءة العمل والالتزام بمعايير الجودة، نود إبلاغكم بالتحديث التالي المتعلق بـ (${cleanTopic || "سير العمل الداخلي"}):\n- يُرجى الالتزام بالتعليمات المحدثة اعتباراً من تاريخه.\n- في حال وجود أي استفسارات، يُرجى التواصل مع مدير القسم المباشر عبر بوابة العمليات الداخلية.\n- يُرجى تأكيد قراءة هذا التعميم عبر زر «تأكيد القراءة» في مركز التعميمات.\n\nوتفضلوا بقبول فائق الاحترام،\nإدارة العمليات والموارد البشرية`;
    const draftEn = `**Internal Company Circular**\n\n**Subject:** ${cleanTopic || "Operational Policy Update"}\n\n**Dear Team,**\n\nAs part of our commitment to operational excellence and compliance, please note the following update regarding (${cleanTopic || "internal procedures"}):\n- Please follow the updated guidelines effective immediately.\n- For any questions, coordinate with your department manager via the Company Operations Portal.\n- Please confirm you have reviewed this circular using the "Acknowledge Read" button in the Announcements Hub.\n\nBest regards,\nOperations & HR Management`;

    const chosenDraft = isAr ? draftAr : draftEn;
    return {
      answer: chosenDraft,
      actions: [
        {
          type: "copy_text",
          labelAr: "نسخ مسودة التعميم",
          labelEn: "Copy Circular Draft",
          copyText: chosenDraft,
        },
        {
          type: "navigate",
          labelAr: "فتح مركز التعميمات",
          labelEn: "Open Announcements Hub",
          targetTab: "announcements",
        },
      ],
    };
  }

  if (mode === "draft_procedure") {
    const topic =
      prompt.trim().slice(0, 100) || (isAr ? "طلب داخلي" : "Internal Request");
    const isHr = /إجازة|موارد|موظف|hr|leave|vacation|salary/.test(
      topic.toLowerCase(),
    );
    const isMerch = /ميرشندايز|متجر|رف|سعر|merchandis|store|promo|display/.test(
      topic.toLowerCase(),
    );

    const fieldsAr = isHr
      ? "- نوع الطلب (قائمة اختيار: إجازة سنوية / طارئة / استئذان)\n- تاريخ البداية (تاريخ — إلزامي)\n- تاريخ النهاية (تاريخ — إلزامي)\n- الملاحظات والمبررات (نص طويل)\n- المرفقات الداعمة (ملف)"
      : isMerch
        ? "- كود المتجر / العميل (نص — إلزامي)\n- نوع المخالفة أو التحديث (قائمة اختيار: نفاد مخزون / تسعير / عرض ترويجي)\n- صورة الرف الحالية (صورة — إلزامي)\n- الإحداثيات الجغرافية (GPS)\n- الإجراء المقترح (نص طويل)"
        : "- عنوان الطلب (نص — إلزامي)\n- القسم المعني (قائمة اختيار)\n- الأولوية (قائمة اختيار: عادي / مهم / عاجل)\n- تفاصيل الطلب والتكلفة التقديرية (نص ورقم)\n- المستندات المرفقة (ملف)";

    const fieldsEn = isHr
      ? "- Request Type (Select: Annual Leave / Emergency / Permission)\n- Start Date (Date — Required)\n- End Date (Date — Required)\n- Justification & Notes (Textarea)\n- Supporting Document (File)"
      : isMerch
        ? "- Store / Outlet Code (Text — Required)\n- Issue Type (Select: Out of Stock / Pricing / Promo Display)\n- Shelf Photo Evidence (Photo — Required)\n- Store GPS Location (GPS)\n- Recommended Action (Textarea)"
        : "- Request Title (Text — Required)\n- Target Department (Select)\n- Priority (Select: Normal / High / Urgent)\n- Details & Estimated Value (Text / Number)\n- Supporting Attachments (File)";

    const stepsAr =
      "1. **اعتماد المدير المباشر** (`DIRECT_MANAGER` — مهلة SLA: 24 ساعة)\n2. **اعتماد مدير القسم** (`DEPARTMENT_HEAD` — مهلة SLA: 48 ساعة، شرط اختياري للمبالغ أو الحالات العاجلة)";
    const stepsEn =
      "1. **Direct Manager Approval** (`DIRECT_MANAGER` — SLA: 24h)\n2. **Department Head Approval** (`DEPARTMENT_HEAD` — SLA: 48h, optional conditional rule for urgent/high-value items)";

    const answer = isAr
      ? `### مقترح هيكل إجراء جديد: ${topic}\n\n**الحقول المقترحة للنموذج:**\n${fieldsAr}\n\n**مسار الاعتمادات المقترح:**\n${stepsAr}\n\nيمكنك الانتقال مباشرة إلى «الإجراءات والاعتمادات» ثم الضغط على «إجراء جديد» لتطبيق هذا الهيكل خلال دقيقة.`
      : `### Suggested Procedure Blueprint: ${topic}\n\n**Recommended Form Fields:**\n${fieldsEn}\n\n**Recommended Approval Chain:**\n${stepsEn}\n\nOpen **Procedures & Approvals** and click **New Procedure** to configure and publish this template in under a minute.`;

    return {
      answer,
      actions: [
        {
          type: "copy_text",
          labelAr: "نسخ الهيكل المقترح",
          labelEn: "Copy Blueprint",
          copyText: answer,
        },
        {
          type: "navigate",
          labelAr: "فتح الإجراءات والاعتمادات",
          labelEn: "Open Procedures & Approvals",
          targetTab: "workflows",
        },
      ],
    };
  }

  if (mode === "merchandising") {
    const branchLines =
      ctx.lowestBranches.length > 0
        ? ctx.lowestBranches
            .map((b, i) =>
              isAr
                ? `${i + 1}. **${b.nameAr}** — نسبة الإنجاز **${b.completionPct}%** (${b.completed} / ${b.total} متجر)`
                : `${i + 1}. **${b.nameEn || b.nameAr}** — Completion **${b.completionPct}%** (${b.completed} / ${b.total} stores)`,
            )
            .join("\n")
        : isAr
          ? "لا توجد بيانات فروع مسجلة بعد."
          : "No branch records available yet.";

    const answer = isAr
      ? `### تحليل أداء الميرشندايزنج والالتزام الميداني\n\n- **الحملات النشطة:** ${ctx.activeCampaigns} من أصل ${ctx.totalCampaigns}\n- **إجمالي السجلات / المتاجر:** ${ctx.totalRecords} (مكتمل ${ctx.completedRecords} بنسبة **${ctx.completionRatePct}%**)\n\n**الفروع التي تحتاج متابعة عاجلة (الأقل التزاماً):**\n${branchLines}`
      : `### Merchandising & Field Compliance Snapshot\n\n- **Active Campaigns:** ${ctx.activeCampaigns} of ${ctx.totalCampaigns}\n- **Total Store Records:** ${ctx.totalRecords} (${ctx.completedRecords} completed — **${ctx.completionRatePct}%**)\n\n**Branches Needing Immediate Attention (Lowest Completion):**\n${branchLines}`;

    return {
      answer,
      actions: [
        {
          type: "navigate",
          labelAr: "فتح إدارة الميرشندايزنج",
          labelEn: "Open Merchandising Hub",
          targetTab: "merchandising",
        },
        {
          type: "navigate",
          labelAr: "فتح لوحة ذكاء الأعمال BI",
          labelEn: "Open BI & Reports",
          targetTab: "bi",
        },
      ],
    };
  }

  // Executive Brief or General Pulse
  const overdueBlock =
    ctx.overdueWorkflows.length > 0
      ? ctx.overdueWorkflows
          .slice(0, 5)
          .map((w) =>
            isAr
              ? `- **${w.referenceNo}** — ${w.titleAr} (مقدم الطلب: ${w.requesterNameAr})`
              : `- **${w.referenceNo}** — ${w.titleEn || w.titleAr} (Requester: ${w.requesterNameAr})`,
          )
          .join("\n")
      : isAr
        ? "لا توجد طلبات متأخرة عن مهلة SLA حالياً. ممتاز!"
        : "No overdue SLA workflows right now. Great job!";

  const answer = isAr
    ? `### الملخص التنفيذي الفوري للبوابة\n\n- **الاعتمادات المعلقة بانتظارك:** ${ctx.myPendingApprovals}\n- **إجمالي الطلبات الداخلية:** ${ctx.totalWorkflows} (قيد الانتظار: ${ctx.pendingWorkflows} | متأخرة SLA: **${ctx.overdueWorkflows.length}**)\n- **إنجاز الحملات الميدانية والميرشندايزنج:** **${ctx.completionRatePct}%** (${ctx.completedRecords}/${ctx.totalRecords})\n- **الإجراءات المنشورة:** ${ctx.publishedProceduresCount} | **التعميمات المنشورة:** ${ctx.publishedAnnouncementsCount}\n\n**أبرز الطلبات المتأخرة عن SLA:**\n${overdueBlock}`
    : `### Live Portal Executive Brief\n\n- **Approvals Awaiting Your Action:** ${ctx.myPendingApprovals}\n- **Internal Workflows:** ${ctx.totalWorkflows} total (${ctx.pendingWorkflows} pending | **${ctx.overdueWorkflows.length}** overdue SLA)\n- **Field & Merchandising Completion:** **${ctx.completionRatePct}%** (${ctx.completedRecords}/${ctx.totalRecords})\n- **Published Procedures:** ${ctx.publishedProceduresCount} | **Published Circulars:** ${ctx.publishedAnnouncementsCount}\n\n**Top Overdue SLA Requests:**\n${overdueBlock}`;

  return {
    answer,
    actions: [
      {
        type: "navigate",
        labelAr: "مراجعة الاعتمادات المعلقة",
        labelEn: "Review Pending Approvals",
        targetTab: "workflows",
      },
      {
        type: "navigate",
        labelAr: "فتح تقارير BI",
        labelEn: "Open BI Dashboard",
        targetTab: "bi",
      },
    ],
  };
}

async function tryGeminiGenerateContent(
  geminiKey: string,
  model: string,
  systemPrompt: string,
  prompt: string,
  signal: AbortSignal,
): Promise<{ ok: boolean; status: number; text?: string; error?: string }> {
  const cleanModel = model.replace(/^models\//, "");
  const resp = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cleanModel)}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": geminiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
      }),
      signal,
    },
  );
  if (resp.ok) {
    const json = (await resp.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const text = (json.candidates?.[0]?.content?.parts || [])
      .map((p) => p.text || "")
      .filter(Boolean)
      .join("\n")
      .trim();
    if (text) return { ok: true, status: resp.status, text };
  }
  const errBody = await resp.text().catch(() => "");
  return {
    ok: false,
    status: resp.status,
    error: `HTTP ${resp.status}${errBody ? `: ${errBody.slice(0, 140)}` : ""}`,
  };
}

async function discoverAvailableFlashModel(
  geminiKey: string,
  signal: AbortSignal,
): Promise<string | null> {
  try {
    const resp = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models?pageSize=100",
      {
        method: "GET",
        headers: { "x-goog-api-key": geminiKey },
        signal,
      },
    );
    if (!resp.ok) return null;
    const json = (await resp.json()) as {
      models?: Array<{
        name?: string;
        supportedGenerationMethods?: string[];
      }>;
    };
    const candidates = (json.models || [])
      .filter((m) => {
        const name = (m.name || "").toLowerCase();
        const methods = m.supportedGenerationMethods || [];
        return (
          name.includes("gemini") &&
          name.includes("flash") &&
          !name.includes("image") &&
          !name.includes("tts") &&
          !name.includes("audio") &&
          !name.includes("embedding") &&
          !name.includes("robotics") &&
          !name.includes("computer-use") &&
          methods.includes("generateContent")
        );
      })
      .map((m) => (m.name || "").replace(/^models\//, ""))
      .filter(Boolean);

    if (candidates.length === 0) return null;
    // Prefer latest stable/flash model (highest version number descending, prefer non-lite/non-exp first)
    candidates.sort((a, b) => {
      const score = (n: string) => {
        const verMatch = n.match(/gemini-(\d+(?:\.\d+)?)/);
        const ver = verMatch ? parseFloat(verMatch[1]) : 0;
        const penalty =
          (n.includes("lite") ? 0.05 : 0) +
          (n.includes("exp") ? 0.02 : 0) +
          (n.includes("001") ? 0.01 : 0);
        return ver - penalty;
      };
      return score(b) - score(a);
    });
    return candidates[0];
  } catch {
    return null;
  }
}

async function callExternalLlmIfConfigured(
  prompt: string,
  lang: "ar" | "en",
  ctx: PortalLiveContext,
): Promise<{
  provider?: string;
  model?: string;
  text?: string;
  diagnostic?: string;
}> {
  const systemPrompt = `You are the smart AI Copilot inside the Company Operations & BI Portal.
Respond concisely in ${lang === "ar" ? "Arabic" : "English"} using clean Markdown bullets.
Strictly ground all numbers in this live RBAC-scoped JSON snapshot (never invent numbers):
${JSON.stringify(ctx)}`;

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  let lastDiagnostic = "GEMINI_API_KEY not configured on Cloud Functions";

  if (geminiKey) {
    const preferredModel =
      process.env.GEMINI_MODEL?.trim() || "gemini-3.8-flash";
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);
    try {
      // 1. Primary: Gemini Interactions API (v1beta/interactions)
      const resp = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/interactions",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": geminiKey,
          },
          body: JSON.stringify({
            model: preferredModel,
            input: prompt,
            system_instruction: systemPrompt,
            store: false,
          }),
          signal: controller.signal,
        },
      );
      if (resp.ok) {
        const json = (await resp.json()) as {
          output_text?: string;
          outputs?: Array<{ text?: string }>;
          steps?: Array<{
            type?: string;
            content?: Array<{ type?: string; text?: string }>;
          }>;
        };
        const fromSteps = Array.isArray(json.steps)
          ? json.steps
              .filter((s) => s.type === "model_output" || !s.type)
              .flatMap((s) => s.content || [])
              .map((c) => c.text || "")
              .filter(Boolean)
              .join("\n")
          : "";
        const text =
          json.output_text ||
          (Array.isArray(json.outputs)
            ? json.outputs
                .map((o) => o.text || "")
                .filter(Boolean)
                .join("\n")
            : "") ||
          fromSteps;
        if (text.trim()) {
          return {
            provider: "gemini",
            model: preferredModel,
            text: text.trim(),
          };
        }
      }

      // 2. Secondary: standard generateContent on preferredModel
      const directAttempt = await tryGeminiGenerateContent(
        geminiKey,
        preferredModel,
        systemPrompt,
        prompt,
        controller.signal,
      );
      if (directAttempt.ok && directAttempt.text) {
        return {
          provider: "gemini",
          model: preferredModel,
          text: directAttempt.text,
        };
      }
      lastDiagnostic = `Gemini ${preferredModel} failed (${directAttempt.error || "unknown"})`;

      // 3. Auto-discover the newest available Flash model on this exact API key (e.g. if 404)
      if (directAttempt.status === 404 || directAttempt.status === 400) {
        const discovered = await discoverAvailableFlashModel(
          geminiKey,
          controller.signal,
        );
        if (discovered && discovered !== preferredModel) {
          const discoveredAttempt = await tryGeminiGenerateContent(
            geminiKey,
            discovered,
            systemPrompt,
            prompt,
            controller.signal,
          );
          if (discoveredAttempt.ok && discoveredAttempt.text) {
            return {
              provider: "gemini",
              model: discovered,
              text: discoveredAttempt.text,
            };
          }
          lastDiagnostic = `Gemini ${discovered} failed (${discoveredAttempt.error || "unknown"})`;
        }
      }
    } catch (err) {
      lastDiagnostic =
        err instanceof Error ? `Gemini error: ${err.message}` : "Gemini error";
      console.warn("[portalAiAssistant] Gemini call fell back to Tier 1:", err);
    } finally {
      clearTimeout(timer);
    }
  }

  const aiUrl = process.env.AI_API_URL?.trim();
  const aiKey = process.env.AI_API_KEY?.trim();
  if (aiUrl && aiKey) {
    const model = process.env.AI_MODEL?.trim() || "gpt-4o-mini";
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const resp = await fetch(aiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${aiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: prompt },
          ],
          temperature: 0.3,
        }),
        signal: controller.signal,
      });
      if (resp.ok) {
        const json = (await resp.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const text = json.choices?.[0]?.message?.content?.trim();
        if (text) {
          return { provider: "openai-compatible", model, text };
        }
      }
    } catch (err) {
      console.warn(
        "[portalAiAssistant] External LLM call fell back to Tier 1:",
        err,
      );
    } finally {
      clearTimeout(timer);
    }
  }

  return { diagnostic: lastDiagnostic };
}

async function gatherLiveContext(
  uid: string,
  token: Record<string, unknown>,
): Promise<PortalLiveContext> {
  const userRole = String(token.role || "REP");
  const isOrgWide =
    userRole === USER_ROLES.ADMIN ||
    token.canViewAllDepartments === true ||
    token.canViewBi === true;
  const branchId = typeof token.branchId === "string" ? token.branchId : null;

  const [
    workflowsSnap,
    requestsSnap,
    recordsSnap,
    branchesSnap,
    procsSnap,
    annsSnap,
  ] = await Promise.all([
    db.collection("workflowInstances").limit(500).get(),
    db.collection("requests").limit(200).get(),
    db.collection("records").limit(1500).get(),
    db.collection("branches").limit(100).get(),
    db
      .collection("procedures")
      .where("status", "==", "Published")
      .limit(100)
      .get(),
    db
      .collection("announcements")
      .where("status", "==", "Published")
      .limit(100)
      .get(),
  ]);

  const nowMs = Date.now();
  const allWfs = workflowsSnap.docs.map((d) => d.data());
  const visibleWfs = isOrgWide
    ? allWfs
    : allWfs.filter((w) => {
        const participants = Array.isArray(w.participantIds)
          ? w.participantIds
          : [];
        const approvers = Array.isArray(w.currentApproverIds)
          ? w.currentApproverIds
          : [];
        return (
          w.requesterId === uid ||
          participants.includes(uid) ||
          approvers.includes(uid)
        );
      });

  const pendingWfs = visibleWfs.filter((w) => w.status === "PendingApproval");
  const myPendingApprovals = pendingWfs.filter(
    (w) =>
      Array.isArray(w.currentApproverIds) && w.currentApproverIds.includes(uid),
  ).length;
  const overdueWorkflows = pendingWfs
    .filter(
      (w) => typeof w.slaDueAt === "string" && Date.parse(w.slaDueAt) < nowMs,
    )
    .slice(0, 10)
    .map((w) => ({
      referenceNo: String(w.referenceNo || w.instanceId || ""),
      titleAr: String(w.procedureTitleAr || ""),
      titleEn: String(w.procedureTitleEn || w.procedureTitleAr || ""),
      requesterNameAr: String(w.requesterNameAr || w.requesterId || ""),
      slaDueAt: String(w.slaDueAt || ""),
    }));

  const visibleRecords = recordsSnap.docs
    .map((d) => d.data())
    .filter((r) => isOrgWide || !branchId || r.branchId === branchId);

  const totalRecords = visibleRecords.length;
  const completedRecords = visibleRecords.filter(
    (r) => r.recordStatus === "Completed" || r.recordStatus === "Submitted",
  ).length;

  const branchNameMap = new Map<string, { nameAr: string; nameEn: string }>();
  for (const b of branchesSnap.docs) {
    const bd = b.data();
    branchNameMap.set(b.id, {
      nameAr: String(bd.branchNameAr || bd.nameAr || b.id),
      nameEn: String(bd.branchNameEn || bd.nameEn || bd.branchNameAr || b.id),
    });
  }

  const branchTotals = new Map<string, { total: number; completed: number }>();
  for (const r of visibleRecords) {
    const bid = String(r.branchId || "unassigned");
    const entry = branchTotals.get(bid) || { total: 0, completed: 0 };
    entry.total += 1;
    if (r.recordStatus === "Completed" || r.recordStatus === "Submitted") {
      entry.completed += 1;
    }
    branchTotals.set(bid, entry);
  }

  const lowestBranches = Array.from(branchTotals.entries())
    .map(([bid, stats]) => {
      const names = branchNameMap.get(bid) || { nameAr: bid, nameEn: bid };
      return {
        branchId: bid,
        nameAr: names.nameAr,
        nameEn: names.nameEn,
        total: stats.total,
        completed: stats.completed,
        completionPct:
          stats.total > 0
            ? Math.round((stats.completed / stats.total) * 100)
            : 0,
      };
    })
    .sort((a, b) => a.completionPct - b.completionPct)
    .slice(0, 5);

  return {
    userRole,
    isOrgWide,
    myPendingApprovals,
    totalWorkflows: visibleWfs.length,
    pendingWorkflows: pendingWfs.length,
    overdueWorkflows,
    totalCampaigns: requestsSnap.size,
    activeCampaigns: requestsSnap.docs.filter(
      (d) => d.data().status === "Published",
    ).length,
    totalRecords,
    completedRecords,
    completionRatePct:
      totalRecords > 0
        ? Math.round((completedRecords / totalRecords) * 100)
        : 0,
    lowestBranches,
    publishedProceduresCount: procsSnap.size,
    publishedAnnouncementsCount: annsSnap.size,
  };
}

/**
 * askPortalAssistant — Provider-agnostic, RBAC-grounded smart AI copilot callable.
 * Works immediately out-of-the-box with zero API keys (Tier 1) and automatically upgrades
 * to Gemini 3.8 Flash or any OpenAI-compatible LLM when configured via environment secrets (Tier 2).
 */
export const askPortalAssistant = onCallGen2(async (data, context) => {
  if (!context.auth) {
    throw new HttpsError("unauthenticated", "Authentication required.");
  }

  const rawPrompt = typeof data?.prompt === "string" ? data.prompt.trim() : "";
  if (!rawPrompt) {
    throw new HttpsError(
      "invalid-argument",
      "يرجى كتابة سؤالك أو طلبك أولاً. | Prompt is required.",
    );
  }

  const prompt = rawPrompt.slice(0, 2000);
  const lang: "ar" | "en" = data?.lang === "en" ? "en" : "ar";
  const mode = detectAssistantIntent(
    prompt,
    typeof data?.mode === "string" ? data.mode : undefined,
  );

  const liveContext = await gatherLiveContext(
    context.auth.uid,
    context.auth.token || {},
  );

  const tier1 = buildTier1Response(prompt, lang, mode, liveContext);

  const external = await callExternalLlmIfConfigured(prompt, lang, liveContext);
  if (external.text && external.provider) {
    return {
      ok: true,
      provider: external.provider,
      model: external.model || "gemini",
      mode,
      answer: external.text,
      actions: tier1.actions,
      generatedAt: new Date().toISOString(),
    };
  }

  const isAdmin = context.auth.token?.role === USER_ROLES.ADMIN;
  return {
    ok: true,
    provider: "portal-smart-engine",
    model: "built-in-v4",
    mode,
    answer: tier1.answer,
    actions: tier1.actions,
    ...(isAdmin && external.diagnostic
      ? { diagnostic: external.diagnostic }
      : {}),
    generatedAt: new Date().toISOString(),
  };
});
