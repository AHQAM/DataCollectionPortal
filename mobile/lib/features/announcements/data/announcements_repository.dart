import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:cloud_functions/cloud_functions.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/constants/app_constants.dart';
import '../../auth/presentation/auth_controller.dart';
import '../domain/announcement_model.dart';

class AnnouncementsRepository {
  final FirebaseFirestore _firestore;
  final FirebaseFunctions _functions;

  AnnouncementsRepository(this._firestore, this._functions);

  Stream<List<AnnouncementModel>> watchPublishedAnnouncements() {
    return _firestore
        .collection(AppConstants.announcementsCollection)
        .where('status', isEqualTo: 'Published')
        .snapshots()
        .map((snap) {
          final items = snap.docs
              .map(
                (d) => AnnouncementModel.fromFirestore(
                  d.id,
                  Map<String, dynamic>.from(d.data()),
                ),
              )
              .toList();
          items.sort((a, b) {
            if (a.isPinned != b.isPinned) return a.isPinned ? -1 : 1;
            final tA = a.publishedAt ?? DateTime.fromMillisecondsSinceEpoch(0);
            final tB = b.publishedAt ?? DateTime.fromMillisecondsSinceEpoch(0);
            return tB.compareTo(tA);
          });
          return items;
        });
  }

  Stream<Set<String>> watchMyAcknowledgedIds(String uid) {
    return _firestore
        .collection(AppConstants.announcementAcksCollection)
        .where('userId', isEqualTo: uid)
        .snapshots()
        .map(
          (snap) => snap.docs
              .map((d) => (d.data()['announcementId'] ?? '').toString())
              .where((id) => id.isNotEmpty)
              .toSet(),
        );
  }

  Future<void> acknowledgeAnnouncement(String announcementId) async {
    final callable = _functions.httpsCallable('acknowledgeAnnouncement');
    await callable.call<dynamic>({'announcementId': announcementId});
  }
}

final announcementsRepositoryProvider = Provider<AnnouncementsRepository>((
  ref,
) {
  return AnnouncementsRepository(
    FirebaseFirestore.instanceFor(
      app: Firebase.app(),
      databaseId: AppConstants.databaseId,
    ),
    FirebaseFunctions.instance,
  );
});

final publishedAnnouncementsProvider = StreamProvider<List<AnnouncementModel>>((
  ref,
) {
  final user = ref.watch(authControllerProvider).value;
  if (user == null) return const Stream.empty();
  return ref
      .watch(announcementsRepositoryProvider)
      .watchPublishedAnnouncements();
});

final myAcknowledgedAnnouncementIdsProvider = StreamProvider<Set<String>>((
  ref,
) {
  final user = ref.watch(authControllerProvider).value;
  if (user == null) return const Stream.empty();
  return ref
      .watch(announcementsRepositoryProvider)
      .watchMyAcknowledgedIds(user.uid);
});
