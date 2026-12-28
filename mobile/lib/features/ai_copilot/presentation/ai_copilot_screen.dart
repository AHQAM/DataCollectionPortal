import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/constants/app_constants.dart';
import '../data/ai_copilot_repository.dart';
import '../domain/ai_copilot_models.dart';

class AiCopilotScreen extends ConsumerStatefulWidget {
  const AiCopilotScreen({super.key});

  @override
  ConsumerState<AiCopilotScreen> createState() => _AiCopilotScreenState();
}

class _AiCopilotScreenState extends ConsumerState<AiCopilotScreen> {
  final TextEditingController _controller = TextEditingController();
  final ScrollController _scrollController = ScrollController();
  final List<AiChatMessage> _messages = [];
  bool _loading = false;

  @override
  void dispose() {
    _controller.dispose();
    _scrollController.dispose();
    super.dispose();
  }

  Future<void> _sendPrompt(
    String text, {
    required bool isArabic,
    String? mode,
  }) async {
    final clean = text.trim();
    if (clean.isEmpty || _loading) return;

    setState(() {
      _messages.add(
        AiChatMessage(
          id: 'u-${DateTime.now().microsecondsSinceEpoch}',
          isUser: true,
          text: clean,
        ),
      );
      _loading = true;
    });
    _controller.clear();
    _scrollToBottom();

    try {
      final reply = await ref
          .read(aiCopilotRepositoryProvider)
          .askAssistant(
            prompt: clean,
            lang: isArabic ? 'ar' : 'en',
            mode: mode,
          );
      if (!mounted) return;
      setState(() {
        _messages.add(
          AiChatMessage(
            id: 'a-${DateTime.now().microsecondsSinceEpoch}',
            isUser: false,
            text: reply.answer,
            provider: reply.provider,
            model: reply.model,
            actions: reply.actions,
          ),
        );
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _messages.add(
          AiChatMessage(
            id: 'e-${DateTime.now().microsecondsSinceEpoch}',
            isUser: false,
            text: isArabic
                ? 'تعذر الاتصال بالمساعد الذكي حالياً: $e'
                : 'Unable to reach Smart Copilot right now: $e',
          ),
        );
      });
    } finally {
      if (mounted) {
        setState(() => _loading = false);
        _scrollToBottom();
      }
    }
  }

  void _scrollToBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scrollController.hasClients) {
        _scrollController.animateTo(
          _scrollController.position.maxScrollExtent,
          duration: const Duration(milliseconds: 250),
          curve: Curves.easeOut,
        );
      }
    });
  }

  Future<void> _handleAction(AiCopilotAction action, bool isArabic) async {
    if (action.type == 'copy_text' && action.copyText != null) {
      await Clipboard.setData(ClipboardData(text: action.copyText!));
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          backgroundColor: AppConstants.successColor,
          content: Text(
            isArabic ? 'تم النسخ إلى الحافظة' : 'Copied to clipboard',
          ),
        ),
      );
      return;
    }

    if (action.type == 'navigate') {
      final tab = action.targetTab ?? '';
      if (tab == 'workflows') {
        context.push('/workflows');
      } else if (tab == 'announcements') {
        context.push('/announcements');
      } else if (tab == 'merchandising' || tab == 'bi') {
        context.push('/merchandising');
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final isArabic = Localizations.localeOf(context).languageCode == 'ar';

    final quickPrompts = [
      (
        mode: 'brief',
        title: isArabic ? 'ملخص الاعتمادات و KPI' : 'Approvals & KPI Brief',
        prompt: isArabic
            ? 'لخص لي الطلبات المتأخرة ومؤشرات الأداء اليوم'
            : 'Summarize overdue approvals and key KPIs today',
        icon: Icons.insights_outlined,
      ),
      (
        mode: 'merchandising',
        title: isArabic
            ? 'تحليل التزام الميرشندايزنج'
            : 'Merchandising Compliance',
        prompt: isArabic
            ? 'ما هي الفروع الأقل التزاماً في الميرشندايزنج؟'
            : 'Which branches have the lowest merchandising compliance?',
        icon: Icons.storefront_outlined,
      ),
      (
        mode: 'draft_announcement',
        title: isArabic ? 'صياغة تعميم داخلي' : 'Draft Company Circular',
        prompt: isArabic
            ? 'اكتب تعميم داخلي قصير لتحديث معايير العمل الميداني'
            : 'Draft a short internal circular updating field standards',
        icon: Icons.campaign_outlined,
      ),
      (
        mode: 'draft_procedure',
        title: isArabic ? 'مقترح إجراء جديد' : 'Suggest New Procedure',
        prompt: isArabic
            ? 'اقترح هيكل إجراء لبلاغ نفاد المخزون في المتاجر'
            : 'Suggest a procedure schema for store out-of-stock reporting',
        icon: Icons.assignment_outlined,
      ),
    ];

    return Scaffold(
      appBar: AppBar(
        title: Row(
          children: [
            const Icon(Icons.auto_awesome, size: 20),
            const SizedBox(width: 8),
            Text(isArabic ? 'المساعد الذكي للعمليات' : 'Smart Operations AI'),
          ],
        ),
        backgroundColor: AppConstants.primaryColor,
        foregroundColor: Colors.white,
      ),
      body: Column(
        children: [
          Expanded(
            child: _messages.isEmpty
                ? ListView(
                    padding: const EdgeInsets.all(16),
                    children: [
                      Card(
                        color: Colors.indigo.shade50,
                        elevation: 0,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(14),
                          side: BorderSide(color: Colors.indigo.shade100),
                        ),
                        child: Padding(
                          padding: const EdgeInsets.all(14),
                          child: Text(
                            isArabic
                                ? 'مرحباً! أنا المساعد الذكي المدمج في بوابة الأعمال. اسألني عن الاعتمادات المعلقة، أداء الميرشندايزنج، أو اطلب صياغة تعميم أو نموذج إجراء.'
                                : 'Hi! I am your built-in Operations Copilot. Ask about pending approvals, merchandising store compliance, or draft a circular or procedure.',
                            style: TextStyle(
                              fontSize: 13,
                              color: Colors.indigo.shade900,
                              height: 1.4,
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(height: 16),
                      Text(
                        isArabic ? 'أوامر سريعة' : 'Quick Prompts',
                        style: Theme.of(context).textTheme.titleSmall?.copyWith(
                          fontWeight: FontWeight.bold,
                          color: Colors.grey.shade700,
                        ),
                      ),
                      const SizedBox(height: 8),
                      ...quickPrompts.map(
                        (qp) => Padding(
                          padding: const EdgeInsets.only(bottom: 8),
                          child: Card(
                            elevation: 0,
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(12),
                              side: BorderSide(color: Colors.grey.shade200),
                            ),
                            child: ListTile(
                              leading: CircleAvatar(
                                backgroundColor: Colors.indigo.shade50,
                                child: Icon(
                                  qp.icon,
                                  color: Colors.indigo.shade700,
                                  size: 20,
                                ),
                              ),
                              title: Text(
                                qp.title,
                                style: const TextStyle(
                                  fontWeight: FontWeight.bold,
                                  fontSize: 14,
                                ),
                              ),
                              subtitle: Text(
                                qp.prompt,
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(fontSize: 12),
                              ),
                              trailing: const Icon(Icons.chevron_right),
                              onTap: () => _sendPrompt(
                                qp.prompt,
                                isArabic: isArabic,
                                mode: qp.mode,
                              ),
                            ),
                          ),
                        ),
                      ),
                    ],
                  )
                : ListView.separated(
                    controller: _scrollController,
                    padding: const EdgeInsets.all(16),
                    itemCount: _messages.length + (_loading ? 1 : 0),
                    separatorBuilder: (_, _) => const SizedBox(height: 12),
                    itemBuilder: (context, index) {
                      if (_loading && index == _messages.length) {
                        return Row(
                          children: [
                            const SizedBox(
                              width: 18,
                              height: 18,
                              child: CircularProgressIndicator(strokeWidth: 2),
                            ),
                            const SizedBox(width: 10),
                            Text(
                              isArabic
                                  ? 'جاري تحليل البيانات الحية...'
                                  : 'Analyzing live portal data...',
                              style: TextStyle(
                                color: Colors.indigo.shade700,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ],
                        );
                      }

                      final msg = _messages[index];
                      return Align(
                        alignment: msg.isUser
                            ? AlignmentDirectional.centerEnd
                            : AlignmentDirectional.centerStart,
                        child: Container(
                          constraints: BoxConstraints(
                            maxWidth: MediaQuery.of(context).size.width * 0.84,
                          ),
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(
                            color: msg.isUser
                                ? AppConstants.primaryColor
                                : Colors.grey.shade100,
                            borderRadius: BorderRadius.circular(14),
                            border: msg.isUser
                                ? null
                                : Border.all(color: Colors.grey.shade300),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              SelectableText(
                                msg.text,
                                style: TextStyle(
                                  color: msg.isUser
                                      ? Colors.white
                                      : Colors.black87,
                                  fontSize: 13.5,
                                  height: 1.45,
                                ),
                              ),
                              if (!msg.isUser && msg.provider != null) ...[
                                const SizedBox(height: 6),
                                Text(
                                  msg.provider == 'portal-smart-engine'
                                      ? (isArabic
                                            ? 'المحرك الذكي المدمج • بيانات حية'
                                            : 'Built-in Smart Engine • Live Data')
                                      : '${msg.provider} (${msg.model ?? 'AI'})',
                                  style: TextStyle(
                                    fontSize: 10.5,
                                    color: Colors.grey.shade600,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                              ],
                              if (!msg.isUser && msg.actions.isNotEmpty) ...[
                                const SizedBox(height: 8),
                                Wrap(
                                  spacing: 6,
                                  runSpacing: 6,
                                  children: msg.actions
                                      .map(
                                        (act) => ActionChip(
                                          avatar: Icon(
                                            act.type == 'copy_text'
                                                ? Icons.copy
                                                : Icons.open_in_new,
                                            size: 14,
                                            color: Colors.indigo.shade700,
                                          ),
                                          label: Text(
                                            act.localizedLabel(isArabic),
                                            style: const TextStyle(
                                              fontSize: 11.5,
                                              fontWeight: FontWeight.bold,
                                            ),
                                          ),
                                          onPressed: () =>
                                              _handleAction(act, isArabic),
                                        ),
                                      )
                                      .toList(),
                                ),
                              ],
                            ],
                          ),
                        ),
                      );
                    },
                  ),
          ),
          SafeArea(
            top: false,
            child: Container(
              padding: const EdgeInsets.fromLTRB(12, 8, 12, 12),
              decoration: BoxDecoration(
                color: Colors.white,
                border: Border(top: BorderSide(color: Colors.grey.shade200)),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _controller,
                      textInputAction: TextInputAction.send,
                      onSubmitted: (val) =>
                          _sendPrompt(val, isArabic: isArabic),
                      decoration: InputDecoration(
                        hintText: isArabic
                            ? 'اسأل المساعد الذكي...'
                            : 'Ask Smart Copilot...',
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                        contentPadding: const EdgeInsets.symmetric(
                          horizontal: 12,
                          vertical: 10,
                        ),
                        isDense: true,
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  IconButton.filled(
                    onPressed: _loading
                        ? null
                        : () =>
                              _sendPrompt(_controller.text, isArabic: isArabic),
                    icon: const Icon(Icons.send),
                    tooltip: isArabic ? 'إرسال' : 'Send',
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
