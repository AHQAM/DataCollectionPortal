import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:mobile/features/ai_copilot/data/ai_copilot_repository.dart';
import 'package:mobile/features/ai_copilot/domain/ai_copilot_models.dart';
import 'package:mobile/features/ai_copilot/presentation/ai_copilot_screen.dart';
import 'package:mobile/features/announcements/data/announcements_repository.dart';
import 'package:mobile/features/announcements/domain/announcement_model.dart';
import 'package:mobile/features/merchandising/presentation/merchandising_hub_screen.dart';
import 'package:mobile/features/requests/domain/request_model.dart';
import 'package:mobile/features/requests/presentation/requests_controller.dart';
import 'package:mobile/features/workflows/data/workflows_repository.dart';
import 'package:mobile/features/workflows/domain/workflow_models.dart';

class _FakeAiCopilotRepository extends AiCopilotRepository {
  _FakeAiCopilotRepository() : super(null);

  @override
  Future<AiCopilotReply> askAssistant({
    required String prompt,
    required String lang,
    String? mode,
  }) async {
    return const AiCopilotReply(
      ok: true,
      provider: 'portal-smart-engine',
      model: 'built-in-v4',
      mode: 'merchandising',
      answer:
          'Jeddah branch completion is 50% and needs immediate shelf audit.',
      actions: [
        AiCopilotAction(
          type: 'navigate',
          labelAr: 'فتح الميرشندايزنج',
          labelEn: 'Open Merchandising Hub',
          targetTab: 'merchandising',
        ),
      ],
    );
  }
}

void main() {
  group('Phase 6B — Flutter Mobile v4.0 (Merchandising Hub & Smart AI)', () {
    test('AiCopilotReply.fromMap parses response and actions cleanly', () {
      final reply = AiCopilotReply.fromMap({
        'ok': true,
        'provider': 'gemini',
        'model': 'gemini-3.8-flash',
        'mode': 'brief',
        'answer': '2 approvals overdue.',
        'actions': [
          {
            'type': 'navigate',
            'labelAr': 'مراجعة الاعتمادات',
            'labelEn': 'Review Approvals',
            'targetTab': 'workflows',
          },
        ],
      });

      expect(reply.ok, isTrue);
      expect(reply.provider, 'gemini');
      expect(reply.actions.length, 1);
      expect(reply.actions.first.localizedLabel(false), 'Review Approvals');
    });

    testWidgets(
      'AiCopilotScreen sends quick prompt and renders live AI answer + action',
      (tester) async {
        await tester.pumpWidget(
          ProviderScope(
            overrides: [
              aiCopilotRepositoryProvider.overrideWithValue(
                _FakeAiCopilotRepository(),
              ),
            ],
            child: const MaterialApp(
              locale: Locale('en'),
              home: AiCopilotScreen(),
            ),
          ),
        );

        expect(find.text('Merchandising Compliance'), findsOneWidget);
        await tester.tap(find.text('Merchandising Compliance'));
        await tester.pumpAndSettle();

        expect(
          find.textContaining('Jeddah branch completion is 50%'),
          findsOneWidget,
        );
        expect(find.text('Open Merchandising Hub'), findsOneWidget);
      },
    );

    testWidgets(
      'MerchandisingHubScreen displays store campaigns, OOS alerts, and planograms',
      (tester) async {
        final sampleReq = RequestModel(
          id: 'REQ-100',
          activityId: 'ACT-100',
          branchId: 'b1',
          regionNo: '101',
          status: 'Published',
          assignedAt: DateTime(2026, 12, 28),
          metadata: const {
            'titleAr': 'جولة فروع الرياض',
            'titleEn': 'Riyadh Shelf Audit Campaign',
          },
        );

        final sampleProc = ProcedureModel(
          procedureId: 'MERCH_OOS_ALERT',
          code: 'MERCH_OOS_ALERT',
          category: 'Merchandising',
          titleAr: 'بلاغ نفاد مخزون',
          titleEn: 'Out-of-Stock Alert',
          descriptionAr: 'بلاغ سريع',
          descriptionEn: 'Fast OOS alert',
          status: 'Published',
          fields: const [],
          approvalSteps: const [],
        );

        final samplePlanogram = AnnouncementModel(
          announcementId: 'PACK_ANN_MERCH',
          titleAr: 'معايير البلانوجرام',
          titleEn: 'Planogram Standards Q1',
          bodyAr: 'التزم بالصور',
          bodyEn: 'Capture shelf photos on every visit.',
          category: 'MERCHANDISING',
          priority: 'IMPORTANT',
          status: 'Published',
          isPinned: false,
          requireAcknowledgement: true,
        );

        await tester.pumpWidget(
          ProviderScope(
            overrides: [
              myRequestsProvider.overrideWith(
                (ref) => Stream.value([sampleReq]),
              ),
              publishedProceduresProvider.overrideWith(
                (ref) => Stream.value([sampleProc]),
              ),
              publishedAnnouncementsProvider.overrideWith(
                (ref) => Stream.value([samplePlanogram]),
              ),
              myAcknowledgedAnnouncementIdsProvider.overrideWith(
                (ref) => Stream.value(<String>{}),
              ),
            ],
            child: const MaterialApp(
              locale: Locale('en'),
              home: MerchandisingHubScreen(),
            ),
          ),
        );

        await tester.pumpAndSettle();

        // Tab 1: Store Visits
        expect(find.text('Riyadh Shelf Audit Campaign'), findsOneWidget);

        // Tab 2: OOS & Alerts
        await tester.tap(find.text('OOS & Alerts'));
        await tester.pumpAndSettle();
        expect(find.text('Out-of-Stock Alert'), findsOneWidget);

        // Tab 3: Planograms
        await tester.tap(find.widgetWithText(Tab, 'Planograms'));
        await tester.pumpAndSettle();
        expect(find.text('Planogram Standards Q1'), findsOneWidget);
        expect(find.text('Acknowledge Planogram'), findsOneWidget);
      },
    );
  });
}
