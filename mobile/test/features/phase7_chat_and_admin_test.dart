import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:mobile/core/services/fcm_service.dart';
import 'package:mobile/features/admin_mobile/data/admin_mobile_repository.dart';
import 'package:mobile/features/auth/presentation/admin_portal_screen.dart';
import 'package:mobile/features/chat/data/chat_repository.dart';
import 'package:mobile/features/chat/domain/chat_models.dart';
import 'package:mobile/features/chat/presentation/chat_hub_screen.dart';
import 'package:mobile/features/chat/presentation/chat_room_screen.dart';
import 'package:mobile/features/requests/presentation/requests_controller.dart';
import 'package:mobile/features/workflows/data/workflows_repository.dart';
import 'package:mobile/features/announcements/data/announcements_repository.dart';

class _FakeChatRepository extends ChatRepository {
  final List<String> sentTexts = [];
  _FakeChatRepository() : super(null, null, null);

  @override
  Future<void> sendChatMessage({
    required String channelId,
    required String text,
    String? clientMessageId,
    String? attachmentUrl,
    String? attachmentName,
    String? attachmentType,
    ChatMessageReply? replyTo,
  }) async {
    sentTexts.add('$channelId:$text');
  }
}

void main() {
  group('Phase 7C & 7D — Unified Internal Chat & Mobile Admin Center', () {
    test('FcmService routes INTERNAL_CHAT push notifications to /chat/:id', () {
      expect(
        FcmService.resolveNotificationRoute({
          'type': 'INTERNAL_CHAT',
          'channelId': 'dm_a__b',
        }, 'New message'),
        '/chat/dm_a__b',
      );
    });

    test('ChatChannelModel resolves DM colleague name properly', () {
      final dm = ChatChannelModel.fromFirestore('dm_u1__u2', {
        'type': 'DM',
        'nameAr': 'أحمد ↔ سارة',
        'nameEn': 'Ahmed ↔ Sara',
        'memberIds': ['u1', 'u2'],
        'memberNames': {
          'u1': {'ar': 'أحمد', 'en': 'Ahmed'},
          'u2': {'ar': 'سارة', 'en': 'Sara'},
        },
      });

      expect(dm.displayName('u1', false, const []), 'Sara');
      expect(dm.displayName('u1', true, const []), 'سارة');
    });

    testWidgets(
      'ChatHubScreen lists #General & custom channels and opens DM colleague picker',
      (tester) async {
        final channels = [
          const ChatChannelModel(
            channelId: 'general',
            type: 'GENERAL',
            nameAr: 'القناة العامة للشركة',
            nameEn: 'General Company Channel',
            lastMessageText: 'Good morning team!',
          ),
          const ChatChannelModel(
            channelId: 'ch_merch',
            type: 'CHANNEL',
            nameAr: 'فريق الميرشندايزنج',
            nameEn: 'Merchandising Team',
            memberIds: ['u1', 'u2'],
          ),
        ];

        const dirResult = ChatDirectoryResult(
          generalChannelId: 'general',
          canCreateChannels: true,
          directory: [
            ChatDirectoryMember(
              userId: 'u2',
              userNameAr: 'سارة علي',
              userNameEn: 'Sara Ali',
              role: 'SUPERVISOR',
            ),
          ],
        );

        await tester.pumpWidget(
          ProviderScope(
            overrides: [
              myChatChannelsProvider.overrideWith(
                (ref) => Stream.value(channels),
              ),
              chatDirectoryProvider.overrideWith((ref) async => dirResult),
            ],
            child: const MaterialApp(
              locale: Locale('en'),
              home: ChatHubScreen(),
            ),
          ),
        );

        await tester.pumpAndSettle();
        expect(find.text('General Company Channel'), findsOneWidget);
        expect(find.text('Merchandising Team'), findsOneWidget);

        // Tap New Chat FAB to open colleague picker
        await tester.tap(find.text('New Chat'));
        await tester.pumpAndSettle();
        expect(find.text('Sara Ali'), findsOneWidget);
      },
    );

    testWidgets('ChatRoomScreen renders messages and sends a new message', (
      tester,
    ) async {
      final fakeRepo = _FakeChatRepository();
      final msgs = [
        const ChatMessageModel(
          messageId: 'm1',
          channelId: 'general',
          senderId: 'u2',
          senderNameAr: 'سارة',
          senderNameEn: 'Sara',
          senderRole: 'SUPERVISOR',
          text: 'Welcome to company chat!',
        ),
      ];

      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            chatRepositoryProvider.overrideWithValue(fakeRepo),
            channelMessagesProvider(
              'general',
            ).overrideWith((ref) => Stream.value(msgs)),
          ],
          child: const MaterialApp(
            locale: Locale('en'),
            home: ChatRoomScreen(
              channelId: 'general',
              title: 'General Company Channel',
            ),
          ),
        ),
      );

      await tester.pumpAndSettle();
      expect(find.text('Welcome to company chat!'), findsOneWidget);

      await tester.enterText(find.byType(TextField), 'Hello from mobile!');
      await tester.tap(find.byIcon(Icons.send));
      await tester.pumpAndSettle();

      expect(fakeRepo.sentTexts, contains('general:Hello from mobile!'));
    });

    testWidgets(
      'AdminPortalScreen renders 5-tab Mobile Command Center and switches to Manage tab',
      (tester) async {
        await tester.pumpWidget(
          ProviderScope(
            overrides: [
              adminUsersStreamProvider.overrideWith(
                (ref) => Stream.value([
                  {
                    '_id': 'u1',
                    'userId': 'u1',
                    'userNameAr': 'أحمد',
                    'userNameEn': 'Ahmed Rep',
                    'role': 'REP',
                    'isActive': true,
                  },
                ]),
              ),
              adminBranchesStreamProvider.overrideWith(
                (ref) => Stream.value([
                  {
                    '_id': 'b1',
                    'branchId': 'b1',
                    'branchNameAr': 'الرياض',
                    'branchNameEn': 'Riyadh',
                  },
                ]),
              ),
              adminDepartmentsStreamProvider.overrideWith(
                (ref) => Stream.value([
                  {'_id': 'HR', 'code': 'HR', 'nameAr': 'HR', 'nameEn': 'HR'},
                ]),
              ),
              adminRequestsStreamProvider.overrideWith(
                (ref) => Stream.value([
                  {
                    '_id': 'req1',
                    'requestId': 'req1',
                    'titleAr': 'جولة',
                    'titleEn': 'Q1 Audit',
                    'status': 'Published',
                  },
                ]),
              ),
              adminRecordsStreamProvider.overrideWith(
                (ref) => Stream.value([
                  {'_id': 'r1', 'branchId': 'b1', 'recordStatus': 'Completed'},
                ]),
              ),
              adminWorkflowsStreamProvider.overrideWith(
                (ref) => Stream.value([]),
              ),
              adminDevicesStreamProvider.overrideWith(
                (ref) => Stream.value([]),
              ),
              adminAuditLogsStreamProvider.overrideWith(
                (ref) => Stream.value([]),
              ),
              myChatChannelsProvider.overrideWith((ref) => Stream.value([])),
              chatDirectoryProvider.overrideWith(
                (ref) async => const ChatDirectoryResult(
                  generalChannelId: 'general',
                  canCreateChannels: true,
                  directory: [],
                ),
              ),
              myRequestsProvider.overrideWith((ref) => Stream.value([])),
              publishedProceduresProvider.overrideWith(
                (ref) => Stream.value([]),
              ),
              myWorkflowInstancesProvider.overrideWith(
                (ref) => Stream.value([]),
              ),
              publishedAnnouncementsProvider.overrideWith(
                (ref) => Stream.value([]),
              ),
              myAcknowledgedAnnouncementIdsProvider.overrideWith(
                (ref) => Stream.value(<String>{}),
              ),
            ],
            child: const MaterialApp(
              locale: Locale('en'),
              home: AdminPortalScreen(),
            ),
          ),
        );

        await tester.pumpAndSettle();

        // Dashboard tab shows Executive Dashboard + 100% completion + Riyadh branch
        expect(find.text('Executive Dashboard'), findsOneWidget);
        expect(find.text('100%'), findsOneWidget);
        await tester.scrollUntilVisible(
          find.text('Riyadh'),
          200,
          scrollable: find.byType(Scrollable).first,
        );
        expect(find.text('Riyadh'), findsOneWidget);

        // Switch to Manage tab
        await tester.tap(find.text('Manage'));
        await tester.pumpAndSettle();
        expect(find.text('Admin Management'), findsOneWidget);
        expect(find.text('Ahmed Rep'), findsOneWidget);
      },
    );
  });
}
