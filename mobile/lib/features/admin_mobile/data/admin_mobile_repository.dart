import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:cloud_functions/cloud_functions.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/constants/app_constants.dart';
import '../../auth/presentation/auth_controller.dart';

class AdminMobileRepository {
  final FirebaseFirestore? _firestore;
  final FirebaseFunctions? _functions;

  AdminMobileRepository(this._firestore, this._functions);

  Stream<List<Map<String, dynamic>>> watchCollection(
    String collectionName, {
    String? branchId,
    int limit = 250,
  }) {
    Query<Map<String, dynamic>> q = _firestore!.collection(collectionName);
    if (branchId != null && branchId.isNotEmpty) {
      q = q.where('branchId', isEqualTo: branchId);
    }
    return q
        .limit(limit)
        .snapshots()
        .map(
          (snap) => snap.docs
              .map((d) => <String, dynamic>{'_id': d.id, ...d.data()})
              .toList(),
        );
  }

  Future<Map<String, dynamic>> callFunction(
    String name,
    Map<String, dynamic> payload,
  ) async {
    final fn = _functions!.httpsCallable(name);
    final res = await fn.call<dynamic>(payload);
    if (res.data is Map) {
      return Map<String, dynamic>.from(res.data as Map);
    }
    return {'success': true};
  }

  Future<Map<String, dynamic>> createUser({
    required String username,
    required String userNameAr,
    required String userNameEn,
    required String role,
    required String branchId,
    required String regionNo,
    required String password,
  }) => callFunction('createUser', {
    'username': username,
    'userNameAr': userNameAr,
    'userNameEn': userNameEn,
    'role': role,
    'branchId': branchId,
    'regionNo': regionNo,
    'password': password,
  });

  Future<Map<String, dynamic>> toggleUserActive(String userId, bool isActive) =>
      callFunction('updateUser', {'userId': userId, 'isActive': isActive});

  Future<Map<String, dynamic>> unlockUser(String userId) =>
      callFunction('adminUnlockAccount', {'userId': userId});

  Future<Map<String, dynamic>> resetUserPassword(
    String userId,
    String newPassword,
  ) => callFunction('adminResetPassword', {
    'userId': userId,
    'newPassword': newPassword,
  });

  Future<Map<String, dynamic>> releaseDevice(String bindingId, String userId) =>
      callFunction('releaseDevice', {
        'bindingId': bindingId,
        'userId': userId,
        'reason': 'Released from Mobile Admin',
      });

  Future<Map<String, dynamic>> forceLogoutUser(String userId) =>
      callFunction('forceLogoutUser', {'userId': userId});

  Future<Map<String, dynamic>> createDepartment({
    required String code,
    required String nameAr,
    required String nameEn,
  }) => callFunction('createDepartment', {
    'code': code,
    'nameAr': nameAr,
    'nameEn': nameEn,
  });

  Future<Map<String, dynamic>> createBranch({
    required String branchNameAr,
    required String branchNameEn,
  }) => callFunction('createBranch', {
    'branchNameAr': branchNameAr,
    'branchNameEn': branchNameEn,
  });

  Future<Map<String, dynamic>> deployStarterPacks(List<String> packIds) =>
      callFunction('deployDepartmentStarterPack', {
        'packIds': packIds,
        'publishProcedures': true,
        'includeBiAlerts': true,
        'includeAnnouncements': true,
      });

  Future<Map<String, dynamic>> createAndPublishAnnouncement({
    required String titleAr,
    required String titleEn,
    required String bodyAr,
    required String bodyEn,
    required String category,
    required String priority,
    required bool requireAcknowledgement,
  }) async {
    final saved = await callFunction('saveAnnouncement', {
      'titleAr': titleAr,
      'titleEn': titleEn,
      'bodyAr': bodyAr,
      'bodyEn': bodyEn,
      'category': category,
      'priority': priority,
      'requireAcknowledgement': requireAcknowledgement,
    });
    final annId = (saved['announcementId'] ?? '').toString();
    if (annId.isNotEmpty) {
      return callFunction('publishAnnouncement', {
        'announcementId': annId,
        'notifyUsers': true,
      });
    }
    return saved;
  }

  Future<Map<String, dynamic>> sendBroadcast({
    required String titleAr,
    required String titleEn,
    required String bodyAr,
    required String bodyEn,
  }) => callFunction('sendBroadcastNotification', {
    'titleAr': titleAr,
    'titleEn': titleEn,
    'bodyAr': bodyAr,
    'bodyEn': bodyEn,
  });

  Future<Map<String, dynamic>> createCampaign({
    required String titleAr,
    required String titleEn,
    required String requestType,
  }) => callFunction('createRequest', {
    'titleAr': titleAr,
    'titleEn': titleEn,
    'requestType': requestType,
    'targetBranches': <String>[],
    'targetRegions': <String>[],
  });

  Future<Map<String, dynamic>> changeCampaignStatus(
    String requestId,
    String action,
  ) {
    final fnName = switch (action) {
      'publish' => 'publishRequest',
      'close' => 'closeRequest',
      'reopen' => 'reopenRequest',
      _ => 'publishRequest',
    };
    return callFunction(fnName, {'requestId': requestId});
  }

  Future<Map<String, dynamic>> runBiAlertSweep() =>
      callFunction('runBiAlertSweepNow', {});

  Future<Map<String, dynamic>> sendExecutiveBiDigest() =>
      callFunction('sendExecutiveBiDigestNow', {});
}

final adminMobileRepositoryProvider = Provider<AdminMobileRepository>((ref) {
  return AdminMobileRepository(
    FirebaseFirestore.instanceFor(
      app: Firebase.app(),
      databaseId: AppConstants.databaseId,
    ),
    FirebaseFunctions.instance,
  );
});

final adminUsersStreamProvider = StreamProvider<List<Map<String, dynamic>>>((
  ref,
) {
  final user = ref.watch(authControllerProvider).value;
  if (user == null) return const Stream.empty();
  final isAdmin = user.role == 'ADMIN';
  return ref
      .watch(adminMobileRepositoryProvider)
      .watchCollection(
        AppConstants.usersCollection,
        branchId: isAdmin ? null : user.branchId,
      );
});

final adminBranchesStreamProvider = StreamProvider<List<Map<String, dynamic>>>((
  ref,
) {
  final user = ref.watch(authControllerProvider).value;
  if (user == null) return const Stream.empty();
  return ref
      .watch(adminMobileRepositoryProvider)
      .watchCollection(AppConstants.branchesCollection);
});

final adminDepartmentsStreamProvider =
    StreamProvider<List<Map<String, dynamic>>>((ref) {
      final user = ref.watch(authControllerProvider).value;
      if (user == null) return const Stream.empty();
      return ref
          .watch(adminMobileRepositoryProvider)
          .watchCollection(AppConstants.departmentsCollection);
    });

final adminRequestsStreamProvider = StreamProvider<List<Map<String, dynamic>>>((
  ref,
) {
  final user = ref.watch(authControllerProvider).value;
  if (user == null) return const Stream.empty();
  final isAdmin = user.role == 'ADMIN';
  return ref
      .watch(adminMobileRepositoryProvider)
      .watchCollection(
        AppConstants.requestsCollection,
        branchId: isAdmin ? null : user.branchId,
      );
});

final adminRecordsStreamProvider = StreamProvider<List<Map<String, dynamic>>>((
  ref,
) {
  final user = ref.watch(authControllerProvider).value;
  if (user == null) return const Stream.empty();
  final isAdmin = user.role == 'ADMIN';
  return ref
      .watch(adminMobileRepositoryProvider)
      .watchCollection(
        AppConstants.recordsCollection,
        branchId: isAdmin ? null : user.branchId,
        limit: 500,
      );
});

final adminWorkflowsStreamProvider = StreamProvider<List<Map<String, dynamic>>>(
  (ref) {
    final user = ref.watch(authControllerProvider).value;
    if (user == null) return const Stream.empty();
    return ref
        .watch(adminMobileRepositoryProvider)
        .watchCollection(AppConstants.workflowInstancesCollection);
  },
);

final adminDevicesStreamProvider = StreamProvider<List<Map<String, dynamic>>>((
  ref,
) {
  final user = ref.watch(authControllerProvider).value;
  if (user == null || user.role != 'ADMIN') return const Stream.empty();
  return ref
      .watch(adminMobileRepositoryProvider)
      .watchCollection(AppConstants.deviceBindingsCollection);
});

final adminAuditLogsStreamProvider = StreamProvider<List<Map<String, dynamic>>>(
  (ref) {
    final user = ref.watch(authControllerProvider).value;
    if (user == null || user.role != 'ADMIN') return const Stream.empty();
    return ref
        .watch(adminMobileRepositoryProvider)
        .watchCollection(AppConstants.auditLogsCollection, limit: 80);
  },
);
