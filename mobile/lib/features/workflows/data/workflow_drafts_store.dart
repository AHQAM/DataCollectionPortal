import 'dart:convert';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:hive_flutter/hive_flutter.dart';
import 'package:uuid/uuid.dart';

import '../../../core/storage/hive_service.dart';
import 'workflows_repository.dart';

class OfflineWorkflowDraft {
  final String draftId;
  final String procedureId;
  final String procedureTitleAr;
  final String procedureTitleEn;
  final Map<String, dynamic> formData;
  final String comment;
  final DateTime savedAt;

  const OfflineWorkflowDraft({
    required this.draftId,
    required this.procedureId,
    required this.procedureTitleAr,
    required this.procedureTitleEn,
    required this.formData,
    required this.comment,
    required this.savedAt,
  });

  Map<String, dynamic> toJson() => {
    'draftId': draftId,
    'procedureId': procedureId,
    'procedureTitleAr': procedureTitleAr,
    'procedureTitleEn': procedureTitleEn,
    'formData': formData,
    'comment': comment,
    'savedAt': savedAt.toIso8601String(),
  };

  factory OfflineWorkflowDraft.fromJson(Map<String, dynamic> json) {
    return OfflineWorkflowDraft(
      draftId: (json['draftId'] ?? '').toString(),
      procedureId: (json['procedureId'] ?? '').toString(),
      procedureTitleAr: (json['procedureTitleAr'] ?? '').toString(),
      procedureTitleEn: (json['procedureTitleEn'] ?? '').toString(),
      formData: json['formData'] is Map
          ? Map<String, dynamic>.from(json['formData'] as Map)
          : <String, dynamic>{},
      comment: (json['comment'] ?? '').toString(),
      savedAt:
          DateTime.tryParse((json['savedAt'] ?? '').toString()) ??
          DateTime.now(),
    );
  }
}

class WorkflowDraftsStore {
  final Map<String, String> _memoryFallback = {};
  final Uuid _uuid = const Uuid();

  Box? get _box => Hive.isBoxOpen(HiveService.workflowDraftsBoxName)
      ? Hive.box(HiveService.workflowDraftsBoxName)
      : null;

  Future<OfflineWorkflowDraft> saveDraft({
    required String procedureId,
    required String procedureTitleAr,
    required String procedureTitleEn,
    required Map<String, dynamic> formData,
    String comment = '',
  }) async {
    final draft = OfflineWorkflowDraft(
      draftId: 'WFD-${_uuid.v4().substring(0, 8)}',
      procedureId: procedureId,
      procedureTitleAr: procedureTitleAr,
      procedureTitleEn: procedureTitleEn,
      formData: Map<String, dynamic>.from(formData),
      comment: comment,
      savedAt: DateTime.now(),
    );
    final encoded = jsonEncode(draft.toJson());
    final box = _box;
    if (box != null) {
      await box.put(draft.draftId, encoded);
    } else {
      _memoryFallback[draft.draftId] = encoded;
    }
    return draft;
  }

  List<OfflineWorkflowDraft> getAllDrafts() {
    final rawValues = _box != null
        ? _box!.values.toList()
        : _memoryFallback.values.toList();
    final drafts = <OfflineWorkflowDraft>[];
    for (final raw in rawValues) {
      try {
        final decoded = jsonDecode(raw.toString());
        if (decoded is Map<String, dynamic>) {
          drafts.add(OfflineWorkflowDraft.fromJson(decoded));
        }
      } catch (_) {
        // Ignore malformed entry
      }
    }
    drafts.sort((a, b) => b.savedAt.compareTo(a.savedAt));
    return drafts;
  }

  Future<void> removeDraft(String draftId) async {
    final box = _box;
    if (box != null) {
      await box.delete(draftId);
    } else {
      _memoryFallback.remove(draftId);
    }
  }

  Future<int> flushPendingDrafts(WorkflowsRepository repo) async {
    final drafts = getAllDrafts();
    int synced = 0;
    for (final draft in drafts) {
      try {
        await repo.submitWorkflowInstance(
          procedureId: draft.procedureId,
          formData: draft.formData,
          comment: draft.comment,
        );
        await removeDraft(draft.draftId);
        synced += 1;
      } catch (_) {
        // Keep in queue for next sync retry
      }
    }
    return synced;
  }
}

final workflowDraftsStoreProvider = Provider<WorkflowDraftsStore>(
  (ref) => WorkflowDraftsStore(),
);
