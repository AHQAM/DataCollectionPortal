import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/constants/app_constants.dart';
import '../../../core/utils/error_formatter.dart';
import '../data/workflow_drafts_store.dart';
import '../data/workflows_repository.dart';
import '../domain/workflow_models.dart';

class SubmitProcedureScreen extends ConsumerStatefulWidget {
  final ProcedureModel? procedure;
  final WorkflowInstanceModel? resubmitInstance;

  const SubmitProcedureScreen({
    super.key,
    this.procedure,
    this.resubmitInstance,
  });

  @override
  ConsumerState<SubmitProcedureScreen> createState() =>
      _SubmitProcedureScreenState();
}

class _SubmitProcedureScreenState extends ConsumerState<SubmitProcedureScreen> {
  final _formKey = GlobalKey<FormState>();
  final Map<String, dynamic> _values = {};
  final TextEditingController _commentController = TextEditingController();
  bool _submitting = false;

  List<ProcedureFieldModel> get _fields =>
      widget.resubmitInstance?.fieldsSnapshot ?? widget.procedure?.fields ?? [];

  @override
  void initState() {
    super.initState();
    if (widget.resubmitInstance != null) {
      _values.addAll(widget.resubmitInstance!.formData);
    }
  }

  @override
  void dispose() {
    _commentController.dispose();
    super.dispose();
  }

  Future<void> _saveOfflineDraft(bool isArabic) async {
    final proc = widget.procedure;
    if (proc == null) return;
    await ref
        .read(workflowDraftsStoreProvider)
        .saveDraft(
          procedureId: proc.procedureId,
          procedureTitleAr: proc.titleAr,
          procedureTitleEn: proc.titleEn,
          formData: _values,
          comment: _commentController.text,
        );
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          backgroundColor: AppConstants.primaryColor,
          content: Text(
            isArabic
                ? 'تم حفظ المسودة محلياً للمزامنة لاحقاً.'
                : 'Saved offline draft for later sync.',
          ),
        ),
      );
      Navigator.of(context).pop(true);
    }
  }

  Future<void> _submit(bool isArabic) async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    setState(() => _submitting = true);
    try {
      final repo = ref.read(workflowsRepositoryProvider);
      if (widget.resubmitInstance != null) {
        await repo.resubmitWorkflowInstance(
          instanceId: widget.resubmitInstance!.instanceId,
          formData: _values,
          comment: _commentController.text,
        );
      } else if (widget.procedure != null) {
        await repo.submitWorkflowInstance(
          procedureId: widget.procedure!.procedureId,
          formData: _values,
          comment: _commentController.text,
        );
      }
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            backgroundColor: AppConstants.successColor,
            content: Text(
              isArabic
                  ? 'تم إرسال الطلب بنجاح.'
                  : 'Request submitted successfully.',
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
      if (mounted) setState(() => _submitting = false);
    }
  }

  Widget _buildFieldWidget(ProcedureFieldModel field, bool isArabic) {
    final label =
        '${field.localizedLabel(isArabic)}${field.isRequired ? ' *' : ''}';
    final currentVal = _values[field.fieldKey];

    if (field.fieldType == 'yes_no') {
      final strVal = currentVal?.toString() ?? '';
      return Padding(
        padding: const EdgeInsets.only(bottom: 14),
        child: DropdownButtonFormField<String>(
          initialValue: strVal.isEmpty ? null : strVal,
          decoration: InputDecoration(
            labelText: label,
            border: const OutlineInputBorder(),
          ),
          items: [
            DropdownMenuItem(
              value: 'yes',
              child: Text(isArabic ? 'نعم' : 'Yes'),
            ),
            DropdownMenuItem(value: 'no', child: Text(isArabic ? 'لا' : 'No')),
          ],
          validator: (v) => field.isRequired && (v == null || v.isEmpty)
              ? (isArabic ? 'هذا الحقل مطلوب' : 'Required')
              : null,
          onChanged: (v) => setState(() => _values[field.fieldKey] = v),
        ),
      );
    }

    if (field.fieldType == 'select' && field.options.isNotEmpty) {
      final strVal = currentVal?.toString() ?? '';
      return Padding(
        padding: const EdgeInsets.only(bottom: 14),
        child: DropdownButtonFormField<String>(
          initialValue: field.options.any((o) => o.value == strVal)
              ? strVal
              : null,
          decoration: InputDecoration(
            labelText: label,
            border: const OutlineInputBorder(),
          ),
          items: field.options
              .map(
                (o) => DropdownMenuItem(
                  value: o.value,
                  child: Text(isArabic ? o.labelAr : o.labelEn),
                ),
              )
              .toList(),
          validator: (v) => field.isRequired && (v == null || v.isEmpty)
              ? (isArabic ? 'هذا الحقل مطلوب' : 'Required')
              : null,
          onChanged: (v) => setState(() => _values[field.fieldKey] = v),
        ),
      );
    }

    if (field.fieldType == 'rating') {
      final ratingVal = int.tryParse(currentVal?.toString() ?? '') ?? 0;
      return Padding(
        padding: const EdgeInsets.only(bottom: 14),
        child: InputDecorator(
          decoration: InputDecoration(
            labelText: label,
            border: const OutlineInputBorder(),
          ),
          child: Row(
            children: List.generate(5, (i) {
              final star = i + 1;
              return IconButton(
                icon: Icon(
                  star <= ratingVal ? Icons.star : Icons.star_border,
                  color: Colors.amber.shade700,
                ),
                onPressed: () => setState(() => _values[field.fieldKey] = star),
              );
            }),
          ),
        ),
      );
    }

    final isNumeric =
        field.fieldType == 'integer' ||
        field.fieldType == 'decimal' ||
        field.fieldType == 'currency';
    final isMultiline = field.fieldType == 'textarea';

    return Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: TextFormField(
        initialValue: currentVal?.toString() ?? '',
        maxLines: isMultiline ? 4 : 1,
        keyboardType: isNumeric
            ? const TextInputType.numberWithOptions(decimal: true)
            : TextInputType.text,
        decoration: InputDecoration(
          labelText: label,
          hintText: field.fieldType == 'date' ? 'YYYY-MM-DD' : null,
          border: const OutlineInputBorder(),
        ),
        validator: (v) {
          final text = v?.trim() ?? '';
          if (field.isRequired && text.isEmpty) {
            return isArabic ? 'هذا الحقل مطلوب' : 'This field is required';
          }
          if (isNumeric && text.isNotEmpty && num.tryParse(text) == null) {
            return isArabic ? 'أدخل رقماً صحيحاً' : 'Enter a valid number';
          }
          return null;
        },
        onChanged: (v) {
          if (isNumeric && num.tryParse(v.trim()) != null) {
            _values[field.fieldKey] = num.parse(v.trim());
          } else {
            _values[field.fieldKey] = v;
          }
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final isArabic = Localizations.localeOf(context).languageCode == 'ar';
    final title = widget.resubmitInstance != null
        ? (isArabic
              ? 'تعديل وإعادة إرسال: ${widget.resubmitInstance!.localizedTitle(true)}'
              : 'Edit & Resubmit: ${widget.resubmitInstance!.localizedTitle(false)}')
        : widget.procedure?.localizedTitle(isArabic) ?? '';

    return Scaffold(
      appBar: AppBar(title: Text(title)),
      body: Form(
        key: _formKey,
        child: ListView(
          padding: const EdgeInsets.all(AppConstants.defaultPadding),
          children: [
            if (widget.procedure != null &&
                widget.procedure!.localizedDescription(isArabic).isNotEmpty)
              Padding(
                padding: const EdgeInsets.only(bottom: 16),
                child: Text(
                  widget.procedure!.localizedDescription(isArabic),
                  style: Theme.of(
                    context,
                  ).textTheme.bodyMedium?.copyWith(color: Colors.grey.shade700),
                ),
              ),
            ..._fields.map((f) => _buildFieldWidget(f, isArabic)),
            const SizedBox(height: 4),
            TextFormField(
              controller: _commentController,
              maxLines: 2,
              decoration: InputDecoration(
                labelText: isArabic
                    ? 'ملاحظات إضافية (اختياري)'
                    : 'Additional Notes (Optional)',
                border: const OutlineInputBorder(),
              ),
            ),
            const SizedBox(height: 20),
            SizedBox(
              height: 48,
              child: ElevatedButton.icon(
                onPressed: _submitting ? null : () => _submit(isArabic),
                icon: _submitting
                    ? const SizedBox(
                        width: 18,
                        height: 18,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Icon(Icons.send),
                label: Text(
                  widget.resubmitInstance != null
                      ? (isArabic ? 'إعادة إرسال الطلب' : 'Resubmit Request')
                      : (isArabic ? 'تقديم الطلب' : 'Submit Request'),
                ),
              ),
            ),
            if (widget.procedure != null &&
                widget.resubmitInstance == null) ...[
              const SizedBox(height: 10),
              SizedBox(
                height: 44,
                child: OutlinedButton.icon(
                  onPressed: _submitting
                      ? null
                      : () => _saveOfflineDraft(isArabic),
                  icon: const Icon(Icons.offline_pin_outlined),
                  label: Text(
                    isArabic ? 'حفظ كمسودة بدون اتصال' : 'Save Offline Draft',
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
