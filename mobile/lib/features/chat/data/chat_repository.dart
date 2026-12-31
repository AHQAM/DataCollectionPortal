import 'dart:async';
import 'dart:io';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:cloud_functions/cloud_functions.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_storage/firebase_storage.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/constants/app_constants.dart';
import '../../auth/presentation/auth_controller.dart';
import '../domain/chat_models.dart';

class ChatRepository {
  final FirebaseFirestore? _firestore;
  final FirebaseFunctions? _functions;
  final FirebaseStorage? _storage;

  ChatRepository(this._firestore, this._functions, this._storage);

  Stream<List<ChatChannelModel>> watchMyChannels({
    required String uid,
    required bool isAdmin,
  }) {
    final fs = _firestore!;
    final col = fs.collection(AppConstants.chatChannelsCollection);

    if (isAdmin) {
      return col.snapshots().map((snap) => _sortChannels(snap.docs));
    }

    final controller = StreamController<List<ChatChannelModel>>();
    final Map<String, ChatChannelModel> generalMap = {};
    final Map<String, ChatChannelModel> memberMap = {};

    void emit() {
      if (controller.isClosed) return;
      final merged = <String, ChatChannelModel>{...generalMap, ...memberMap};
      final list = merged.values.where((c) => !c.isArchived).toList();
      list.sort(_compareChannels);
      controller.add(list);
    }

    final sub1 = col.where('type', isEqualTo: 'GENERAL').snapshots().listen((
      snap,
    ) {
      generalMap.clear();
      for (final d in snap.docs) {
        generalMap[d.id] = ChatChannelModel.fromFirestore(
          d.id,
          Map<String, dynamic>.from(d.data()),
        );
      }
      emit();
    }, onError: controller.addError);

    final sub2 = col.where('memberIds', arrayContains: uid).snapshots().listen((
      snap,
    ) {
      memberMap.clear();
      for (final d in snap.docs) {
        memberMap[d.id] = ChatChannelModel.fromFirestore(
          d.id,
          Map<String, dynamic>.from(d.data()),
        );
      }
      emit();
    }, onError: controller.addError);

    controller.onCancel = () async {
      await sub1.cancel();
      await sub2.cancel();
    };

    return controller.stream;
  }

  List<ChatChannelModel> _sortChannels(
    List<QueryDocumentSnapshot<Map<String, dynamic>>> docs,
  ) {
    final list = docs
        .map(
          (d) => ChatChannelModel.fromFirestore(
            d.id,
            Map<String, dynamic>.from(d.data()),
          ),
        )
        .where((c) => !c.isArchived)
        .toList();
    list.sort(_compareChannels);
    return list;
  }

  int _compareChannels(ChatChannelModel a, ChatChannelModel b) {
    if (a.type == 'GENERAL' && b.type != 'GENERAL') return -1;
    if (b.type == 'GENERAL' && a.type != 'GENERAL') return 1;
    final tA = a.lastMessageAt ?? DateTime.fromMillisecondsSinceEpoch(0);
    final tB = b.lastMessageAt ?? DateTime.fromMillisecondsSinceEpoch(0);
    return tB.compareTo(tA);
  }

  Stream<List<ChatMessageModel>> watchChannelMessages(String channelId) {
    return _firestore!
        .collection(AppConstants.chatChannelsCollection)
        .doc(channelId)
        .collection('messages')
        .orderBy('createdAt', descending: false)
        .limit(150)
        .snapshots()
        .map(
          (snap) => snap.docs
              .map(
                (d) => ChatMessageModel.fromFirestore(
                  d.id,
                  Map<String, dynamic>.from(d.data()),
                ),
              )
              .toList(),
        );
  }

  Future<ChatDirectoryResult> listChatDirectory() async {
    final fn = _functions!.httpsCallable('listChatDirectory');
    final res = await fn.call<dynamic>({});
    final data = Map<String, dynamic>.from(res.data as Map);
    final rawDir = data['directory'] is List ? data['directory'] as List : [];
    return ChatDirectoryResult(
      generalChannelId: (data['generalChannelId'] ?? 'general').toString(),
      canCreateChannels: data['canCreateChannels'] == true,
      directory: rawDir
          .whereType<Map>()
          .map((m) => ChatDirectoryMember.fromMap(Map<String, dynamic>.from(m)))
          .toList(),
    );
  }

  Future<String> startDirectChat(String targetUserId) async {
    final fn = _functions!.httpsCallable('startDirectChat');
    final res = await fn.call<dynamic>({'targetUserId': targetUserId});
    final data = Map<String, dynamic>.from(res.data as Map);
    return (data['channelId'] ?? '').toString();
  }

  Future<String> createChatChannel({
    required String nameAr,
    String? nameEn,
    String? description,
    required List<String> memberIds,
  }) async {
    final fn = _functions!.httpsCallable('createChatChannel');
    final res = await fn.call<dynamic>({
      'nameAr': nameAr,
      if (nameEn != null && nameEn.isNotEmpty) 'nameEn': nameEn,
      if (description != null && description.isNotEmpty)
        'description': description,
      'memberIds': memberIds,
    });
    final data = Map<String, dynamic>.from(res.data as Map);
    return (data['channelId'] ?? '').toString();
  }

  Future<void> updateChatChannelMembers({
    required String channelId,
    List<String>? addUserIds,
    List<String>? removeUserIds,
  }) async {
    final fn = _functions!.httpsCallable('updateChatChannelMembers');
    await fn.call<dynamic>({
      'channelId': channelId,
      'addUserIds': ?addUserIds,
      'removeUserIds': ?removeUserIds,
    });
  }

  Future<void> sendChatMessage({
    required String channelId,
    required String text,
    String? clientMessageId,
    String? attachmentUrl,
    String? attachmentName,
    String? attachmentType,
    ChatMessageReply? replyTo,
  }) async {
    final fn = _functions!.httpsCallable('sendChatMessage');
    await fn.call<dynamic>({
      'channelId': channelId,
      'text': text,
      'clientMessageId': ?clientMessageId,
      'attachmentUrl': ?attachmentUrl,
      'attachmentName': ?attachmentName,
      'attachmentType': ?attachmentType,
      if (replyTo != null) 'replyTo': replyTo.toMap(),
    });
  }

  Future<Map<String, String>> uploadChatPhoto({
    required String channelId,
    required String userId,
    required File file,
  }) async {
    final safeName =
        '${DateTime.now().millisecondsSinceEpoch}_${file.uri.pathSegments.last}';
    final storageRef = _storage!.ref().child(
      'chatAttachments/$channelId/$userId/$safeName',
    );
    await storageRef.putFile(file, SettableMetadata(contentType: 'image/jpeg'));
    final url = await storageRef.getDownloadURL();
    return {'url': url, 'name': safeName, 'type': 'image/jpeg'};
  }
}

final chatRepositoryProvider = Provider<ChatRepository>((ref) {
  return ChatRepository(
    FirebaseFirestore.instanceFor(
      app: Firebase.app(),
      databaseId: AppConstants.databaseId,
    ),
    FirebaseFunctions.instance,
    FirebaseStorage.instance,
  );
});

final chatDirectoryProvider = FutureProvider<ChatDirectoryResult>((ref) async {
  final user = ref.watch(authControllerProvider).value;
  if (user == null) {
    return const ChatDirectoryResult(
      generalChannelId: 'general',
      canCreateChannels: false,
      directory: [],
    );
  }
  return ref.watch(chatRepositoryProvider).listChatDirectory();
});

final myChatChannelsProvider = StreamProvider<List<ChatChannelModel>>((ref) {
  final user = ref.watch(authControllerProvider).value;
  if (user == null) return const Stream.empty();
  return ref
      .watch(chatRepositoryProvider)
      .watchMyChannels(uid: user.uid, isAdmin: user.role == 'ADMIN');
});

final channelMessagesProvider =
    StreamProvider.family<List<ChatMessageModel>, String>((ref, channelId) {
      final user = ref.watch(authControllerProvider).value;
      if (user == null) return const Stream.empty();
      return ref.watch(chatRepositoryProvider).watchChannelMessages(channelId);
    });
