import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:cloud_functions/cloud_functions.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/constants/app_constants.dart';
import '../../auth/presentation/auth_controller.dart';
import '../domain/workflow_models.dart';

class WorkflowsRepository {
  final FirebaseFirestore _firestore;
  final FirebaseFunctions _functions;

  WorkflowsRepository(this._firestore, this._functions);

  Stream<List<ProcedureModel>> watchPublishedProcedures() {
    return _firestore
        .collection(AppConstants.proceduresCollection)
        .where('status', isEqualTo: 'Published')
        .snapshots()
        .map(
          (snap) => snap.docs
              .map(
                (doc) => ProcedureModel.fromFirestore(
                  doc.id,
                  Map<String, dynamic>.from(doc.data()),
                ),
              )
              .toList(),
        );
  }

  Stream<List<WorkflowInstanceModel>> watchMyWorkflows(String uid) {
    return _firestore
        .collection(AppConstants.workflowInstancesCollection)
        .where('participantIds', arrayContains: uid)
        .snapshots()
        .map((snap) {
          final list = snap.docs
              .map(
                (doc) => WorkflowInstanceModel.fromFirestore(
                  doc.id,
                  Map<String, dynamic>.from(doc.data()),
                ),
              )
              .toList();
          list.sort((a, b) {
            final tA = a.submittedAt ?? DateTime.fromMillisecondsSinceEpoch(0);
            final tB = b.submittedAt ?? DateTime.fromMillisecondsSinceEpoch(0);
            return tB.compareTo(tA);
          });
          return list;
        });
  }

  Stream<WorkflowInstanceModel?> watchWorkflowInstanceById(String instanceId) {
    return _firestore
        .collection(AppConstants.workflowInstancesCollection)
        .doc(instanceId)
        .snapshots()
        .map((snap) {
          if (!snap.exists || snap.data() == null) return null;
          return WorkflowInstanceModel.fromFirestore(
            snap.id,
            Map<String, dynamic>.from(snap.data()!),
          );
        });
  }

  Future<Map<String, dynamic>> submitWorkflowInstance({
    required String procedureId,
    required Map<String, dynamic> formData,
    String? comment,
  }) async {
    final callable = _functions.httpsCallable('submitWorkflowInstance');
    final result = await callable.call<dynamic>({
      'procedureId': procedureId,
      'formData': formData,
      if (comment != null && comment.trim().isNotEmpty)
        'comment': comment.trim(),
    });
    return Map<String, dynamic>.from(result.data as Map);
  }

  Future<Map<String, dynamic>> actOnWorkflowInstance({
    required String instanceId,
    required String action,
    String? comment,
  }) async {
    final callable = _functions.httpsCallable('actOnWorkflowInstance');
    final result = await callable.call<dynamic>({
      'instanceId': instanceId,
      'action': action,
      if (comment != null && comment.trim().isNotEmpty)
        'comment': comment.trim(),
    });
    return Map<String, dynamic>.from(result.data as Map);
  }

  Future<Map<String, dynamic>> resubmitWorkflowInstance({
    required String instanceId,
    required Map<String, dynamic> formData,
    String? comment,
  }) async {
    final callable = _functions.httpsCallable('resubmitWorkflowInstance');
    final result = await callable.call<dynamic>({
      'instanceId': instanceId,
      'formData': formData,
      if (comment != null && comment.trim().isNotEmpty)
        'comment': comment.trim(),
    });
    return Map<String, dynamic>.from(result.data as Map);
  }

  Future<Map<String, dynamic>> cancelWorkflowInstance({
    required String instanceId,
    String? reason,
  }) async {
    final callable = _functions.httpsCallable('cancelWorkflowInstance');
    final result = await callable.call<dynamic>({
      'instanceId': instanceId,
      if (reason != null && reason.trim().isNotEmpty) 'reason': reason.trim(),
    });
    return Map<String, dynamic>.from(result.data as Map);
  }

  Future<Map<String, dynamic>> addWorkflowComment({
    required String instanceId,
    required String text,
  }) async {
    final callable = _functions.httpsCallable('addWorkflowComment');
    final result = await callable.call<dynamic>({
      'instanceId': instanceId,
      'text': text.trim(),
    });
    return Map<String, dynamic>.from(result.data as Map);
  }
}

final workflowsRepositoryProvider = Provider<WorkflowsRepository>((ref) {
  return WorkflowsRepository(
    FirebaseFirestore.instanceFor(
      app: Firebase.app(),
      databaseId: AppConstants.databaseId,
    ),
    FirebaseFunctions.instance,
  );
});

final publishedProceduresProvider = StreamProvider<List<ProcedureModel>>((ref) {
  final user = ref.watch(authControllerProvider).value;
  if (user == null) return const Stream.empty();
  return ref.watch(workflowsRepositoryProvider).watchPublishedProcedures();
});

final myWorkflowInstancesProvider = StreamProvider<List<WorkflowInstanceModel>>(
  (ref) {
    final user = ref.watch(authControllerProvider).value;
    if (user == null) return const Stream.empty();
    return ref.watch(workflowsRepositoryProvider).watchMyWorkflows(user.uid);
  },
);

final workflowInstanceByIdProvider =
    StreamProvider.family<WorkflowInstanceModel?, String>((ref, instanceId) {
      final user = ref.watch(authControllerProvider).value;
      if (user == null) return const Stream.empty();
      return ref
          .watch(workflowsRepositoryProvider)
          .watchWorkflowInstanceById(instanceId);
    });
