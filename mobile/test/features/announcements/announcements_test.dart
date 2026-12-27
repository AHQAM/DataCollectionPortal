import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:mobile/core/services/fcm_service.dart';
import 'package:mobile/features/announcements/data/announcements_repository.dart';
import 'package:mobile/features/announcements/domain/announcement_model.dart';
import 'package:mobile/features/announcements/presentation/announcements_screen.dart';
import 'package:mobile/features/workflows/domain/workflow_models.dart';

void main() {
  group('Phase 4D Mobile Parity: Announcements & Workflow Comments', () {
    test('AnnouncementModel parses Firestore data cleanly', () {
      final ann = AnnouncementModel.fromFirestore('ANN-1', {
        'titleAr': 'سياسة عرض الرفوف',
        'titleEn': 'Q1 Planogram Policy',
        'bodyAr': 'يرجى التطبيق الفوري',
        'bodyEn': 'Apply immediately across stores.',
        'category': 'MERCHANDISING',
        'priority': 'URGENT',
        'status': 'Published',
        'isPinned': true,
        'requireAcknowledgement': true,
        'ackCount': 14,
      });

      expect(ann.announcementId, 'ANN-1');
      expect(ann.localizedTitle(false), 'Q1 Planogram Policy');
      expect(ann.localizedTitle(true), 'سياسة عرض الرفوف');
      expect(ann.isPinned, isTrue);
      expect(ann.requireAcknowledgement, isTrue);
      expect(ann.ackCount, 14);
    });

    test('WorkflowInstanceModel parses discussion comments cleanly', () {
      final inst = WorkflowInstanceModel.fromFirestore('WF-10', {
        'referenceNo': 'HR-2026-0010',
        'procedureTitleAr': 'طلب إجازة',
        'procedureTitleEn': 'Leave Request',
        'status': 'PendingApproval',
        'comments': [
          {
            'commentId': 'CMT-1',
            'authorId': 'mgr_1',
            'authorNameAr': 'المدير',
            'authorNameEn': 'Manager',
            'text': 'Please confirm handover coverage.',
            'createdAt': '2026-12-27T10:00:00.000Z',
          },
        ],
      });

      expect(inst.comments.length, 1);
      expect(inst.comments.first.text, 'Please confirm handover coverage.');
    });

    test(
      'FcmService routes COMPANY_ANNOUNCEMENT notifications to /announcements',
      () {
        expect(
          FcmService.resolveNotificationRoute({
            'type': 'COMPANY_ANNOUNCEMENT',
            'announcementId': 'ANN-1',
          }, 'Urgent Notice'),
          '/announcements',
        );
      },
    );

    testWidgets('AnnouncementsScreen renders published notices and ack badge', (
      tester,
    ) async {
      final sampleAnn = AnnouncementModel(
        announcementId: 'ANN-1',
        titleAr: 'سياسة عرض الرفوف',
        titleEn: 'Q1 Planogram Policy',
        bodyAr: 'يرجى الالتزام',
        bodyEn: 'Follow new shelf display rules.',
        category: 'MERCHANDISING',
        priority: 'URGENT',
        status: 'Published',
        isPinned: true,
        requireAcknowledgement: true,
      );

      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            publishedAnnouncementsProvider.overrideWith(
              (ref) => Stream.value([sampleAnn]),
            ),
            myAcknowledgedAnnouncementIdsProvider.overrideWith(
              (ref) => Stream.value(<String>{'ANN-1'}),
            ),
          ],
          child: const MaterialApp(
            locale: Locale('en'),
            home: AnnouncementsScreen(),
          ),
        ),
      );

      await tester.pumpAndSettle();

      expect(find.text('Q1 Planogram Policy'), findsOneWidget);
      expect(find.text('Acknowledged'), findsOneWidget);
    });
  });
}
