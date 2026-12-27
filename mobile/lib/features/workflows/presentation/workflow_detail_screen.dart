import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/constants/app_constants.dart';
import '../../../core/utils/error_formatter.dart';
import '../../auth/presentation/auth_controller.dart';
import '../data/workflows_repository.dart';
import '../domain/workflow_models.dart';
import 'submit_procedure_screen.dart';

class WorkflowDetailScreen extends ConsumerStatefulWidget {
  final WorkflowInstanceModel instance;

  const WorkflowDetailScreen({super.key, required this.instance});

  @override
  ConsumerState<WorkflowDetailScreen> createState() =>
      _WorkflowDetailScreenState();
}

class _WorkflowDetailScreenState extends ConsumerState<WorkflowDetailScreen> {
  final TextEditingController _commentController = TextEditingController();
  final TextEditingController _discussionController = TextEditingController();
  bool _busy = false;
  bool _sendingDiscussion = false;

  @override
  void dispose() {
    _commentController.dispose();
    _discussionController.dispose();
    super.dispose();
  }

  Future<void> _sendDiscussionComment(bool isArabic) async {
    final text = _discussionController.text.trim();
    if (text.isEmpty) return;
    setState(() => _sendingDiscussion = true);
    try {
      await ref
          .read(workflowsRepositoryProvider)
          .addWorkflowComment(
            instanceId: widget.instance.instanceId,
            text: text,
          );
      _discussionController.clear();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            backgroundColor: AppConstants.successColor,
            content: Text(
              isArabic ? 'تم إرسال التعليق بنجاح.' : 'Comment posted.',
            ),
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            backgroundColor: AppConstants.errorColor,
            content: Text(AppErrorFormatter.format(e, context)),
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _sendingDiscussion = false);
    }
  }

  Future<void> _performAction(String action, bool isArabic) async {
    final step = widget.instance.currentStep;
    if (action == 'REJECT' &&
        (step?.requireCommentOnReject ?? true) &&
        _commentController.text.trim().isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          backgroundColor: AppConstants.errorColor,
          content: Text(
            isArabic
                ? 'يرجى كتابة سبب الرفض في خانة الملاحظات.'
                : 'Please enter a rejection comment.',
          ),
        ),
      );
      return;
    }

    setState(() => _busy = true);
    try {
      final repo = ref.read(workflowsRepositoryProvider);
      if (action == 'CANCEL') {
        await repo.cancelWorkflowInstance(
          instanceId: widget.instance.instanceId,
          reason: _commentController.text,
        );
      } else {
        await repo.actOnWorkflowInstance(
          instanceId: widget.instance.instanceId,
          action: action,
          comment: _commentController.text,
        );
      }
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            backgroundColor: AppConstants.successColor,
            content: Text(
              isArabic ? 'تم تحديث حالة الطلب بنجاح.' : 'Request updated.',
            ),
          ),
        );
        Navigator.of(context).pop(true);
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            backgroundColor: AppConstants.errorColor,
            content: Text(AppErrorFormatter.format(e, context)),
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isArabic = Localizations.localeOf(context).languageCode == 'ar';
    final user = ref.watch(authControllerProvider).value;
    final uid = user?.uid ?? '';
    final isAdmin = user?.role == 'ADMIN';
    final inst = widget.instance;

    final canApprove =
        inst.status == 'PendingApproval' && (isAdmin || inst.isPendingFor(uid));
    final canCancel =
        (inst.status == 'PendingApproval' ||
            inst.status == 'ReturnedForEdit') &&
        (isAdmin || inst.requesterId == uid);
    final canResubmit =
        inst.status == 'ReturnedForEdit' && inst.requesterId == uid;

    return Scaffold(
      appBar: AppBar(title: Text(inst.referenceNo)),
      body: ListView(
        padding: const EdgeInsets.all(AppConstants.defaultPadding),
        children: [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    inst.localizedTitle(isArabic),
                    style: Theme.of(context).textTheme.titleMedium?.copyWith(
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    '${isArabic ? 'مقدم الطلب:' : 'Requester:'} ${inst.localizedRequester(isArabic)}',
                  ),
                  const SizedBox(height: 6),
                  Wrap(
                    spacing: 8,
                    children: [
                      Chip(label: Text(inst.status)),
                      if (inst.isOverdue)
                        Chip(
                          backgroundColor: Colors.red.shade50,
                          label: Text(
                            isArabic ? 'متأخر (SLA)' : 'SLA Overdue',
                            style: TextStyle(color: Colors.red.shade800),
                          ),
                        ),
                      if (inst.escalationCount > 0)
                        Chip(
                          backgroundColor: Colors.orange.shade50,
                          label: Text(
                            isArabic ? 'تم التصعيد' : 'Escalated',
                            style: TextStyle(color: Colors.orange.shade900),
                          ),
                        ),
                    ],
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),
          Text(
            isArabic ? 'بيانات النموذج' : 'Submitted Form Data',
            style: Theme.of(
              context,
            ).textTheme.titleSmall?.copyWith(fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 6),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: inst.fieldsSnapshot.map((f) {
                  final raw = inst.formData[f.fieldKey];
                  return Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(
                          flex: 2,
                          child: Text(
                            f.localizedLabel(isArabic),
                            style: TextStyle(color: Colors.grey.shade700),
                          ),
                        ),
                        Expanded(
                          flex: 3,
                          child: Text(
                            raw == null || raw.toString().isEmpty
                                ? '—'
                                : raw.toString(),
                            style: const TextStyle(fontWeight: FontWeight.w600),
                          ),
                        ),
                      ],
                    ),
                  );
                }).toList(),
              ),
            ),
          ),
          const SizedBox(height: 12),
          Text(
            isArabic ? 'سجل الاعتمادات' : 'Approval Timeline',
            style: Theme.of(
              context,
            ).textTheme.titleSmall?.copyWith(fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 6),
          ...inst.approvalHistory.map(
            (h) => Card(
              child: ListTile(
                leading: const Icon(Icons.history),
                title: Text(
                  '${isArabic ? h.stepNameAr : h.stepNameEn} • ${h.action}',
                  style: const TextStyle(fontWeight: FontWeight.bold),
                ),
                subtitle: Text(
                  '${isArabic ? h.actorNameAr : h.actorNameEn}'
                  '${h.comment.isNotEmpty ? '\n${h.comment}' : ''}',
                ),
              ),
            ),
          ),
          const SizedBox(height: 12),
          Text(
            isArabic
                ? 'مناقشة الطلب (${inst.comments.length})'
                : 'Request Discussion (${inst.comments.length})',
            style: Theme.of(
              context,
            ).textTheme.titleSmall?.copyWith(fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 6),
          ...inst.comments.map(
            (c) => Card(
              color: Colors.indigo.shade50,
              child: ListTile(
                leading: const Icon(Icons.chat_bubble_outline),
                title: Text(
                  isArabic ? c.authorNameAr : c.authorNameEn,
                  style: const TextStyle(fontWeight: FontWeight.bold),
                ),
                subtitle: Text(c.text),
              ),
            ),
          ),
          const SizedBox(height: 6),
          Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _discussionController,
                  decoration: InputDecoration(
                    hintText: isArabic
                        ? 'أضف استفساراً أو تعليقاً...'
                        : 'Post a clarifying comment...',
                    border: const OutlineInputBorder(),
                    isDense: true,
                  ),
                ),
              ),
              const SizedBox(width: 8),
              IconButton.filled(
                onPressed: _sendingDiscussion
                    ? null
                    : () => _sendDiscussionComment(isArabic),
                icon: const Icon(Icons.send),
              ),
            ],
          ),
          if (canApprove || canCancel || canResubmit) ...[
            const SizedBox(height: 16),
            if (canApprove || canCancel)
              TextField(
                controller: _commentController,
                maxLines: 2,
                decoration: InputDecoration(
                  labelText: isArabic
                      ? 'ملاحظات القرار / السبب'
                      : 'Decision Comment / Reason',
                  border: const OutlineInputBorder(),
                ),
              ),
            const SizedBox(height: 12),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                if (canApprove) ...[
                  ElevatedButton.icon(
                    onPressed: _busy
                        ? null
                        : () => _performAction('APPROVE', isArabic),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppConstants.successColor,
                      foregroundColor: Colors.white,
                    ),
                    icon: const Icon(Icons.check_circle),
                    label: Text(isArabic ? 'اعتماد' : 'Approve'),
                  ),
                  if (inst.currentStep?.allowReturnForEdit ?? true)
                    ElevatedButton.icon(
                      onPressed: _busy
                          ? null
                          : () => _performAction('RETURN', isArabic),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: Colors.blue.shade700,
                        foregroundColor: Colors.white,
                      ),
                      icon: const Icon(Icons.undo),
                      label: Text(isArabic ? 'إرجاع للتعديل' : 'Return'),
                    ),
                  ElevatedButton.icon(
                    onPressed: _busy
                        ? null
                        : () => _performAction('REJECT', isArabic),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppConstants.errorColor,
                      foregroundColor: Colors.white,
                    ),
                    icon: const Icon(Icons.cancel),
                    label: Text(isArabic ? 'رفض' : 'Reject'),
                  ),
                ],
                if (canResubmit)
                  ElevatedButton.icon(
                    onPressed: () {
                      Navigator.of(context).push(
                        MaterialPageRoute<void>(
                          builder: (_) =>
                              SubmitProcedureScreen(resubmitInstance: inst),
                        ),
                      );
                    },
                    icon: const Icon(Icons.edit),
                    label: Text(
                      isArabic ? 'تعديل وإعادة إرسال' : 'Edit & Resubmit',
                    ),
                  ),
                if (canCancel)
                  OutlinedButton.icon(
                    onPressed: _busy
                        ? null
                        : () => _performAction('CANCEL', isArabic),
                    icon: const Icon(Icons.block),
                    label: Text(isArabic ? 'إلغاء الطلب' : 'Cancel Request'),
                  ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}
