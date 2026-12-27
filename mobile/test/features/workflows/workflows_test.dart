import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';

import 'package:mobile/core/services/fcm_service.dart';
import 'package:mobile/features/auth/domain/user_model.dart';
import 'package:mobile/features/auth/presentation/auth_controller.dart';
import 'package:mobile/features/workflows/data/workflow_drafts_store.dart';
import 'package:mobile/features/workflows/data/workflows_repository.dart';
import 'package:mobile/features/workflows/domain/workflow_models.dart';
import 'package:mobile/features/workflows/presentation/submit_procedure_screen.dart';
import 'package:mobile/features/workflows/presentation/workflows_hub_screen.dart';

class MockWorkflowsRepository extends Mock implements WorkflowsRepository {}

class FakeAuthController extends AuthController {
  final UserModel? _user;
  FakeAuthController(this._user);

  @override
  Future<UserModel?> build() async => _user;
}

void main() {
  const mockUser = UserModel(
    uid: 'u-1',
    regionNo: '101',
    allowedRegionNos: ['101'],
    branchId: 'B1',
    role: 'REP',
    mustChangePassword: false,
    isActive: true,
    sessionVersion: '1',
  );

  final sampleProcedure = ProcedureModel.fromFirestore('HR_LEAVE', {
    'procedureId': 'HR_LEAVE',
    'code': 'HR_LEAVE',
    'category': 'HR',
    'titleAr': 'طلب إجازة سنوية',
    'titleEn': 'Annual Leave Request',
    'status': 'Published',
    'fields': [
      {
        'fieldKey': 'days',
        'labelAr': 'عدد الأيام',
        'labelEn': 'Number of Days',
        'fieldType': 'integer',
        'isRequired': true,
        'sortOrder': 0,
      },
    ],
    'approvalSteps': [
      {
        'stepOrder': 1,
        'nameAr': 'اعتماد المدير',
        'nameEn': 'Manager Approval',
        'approverType': 'DIRECT_MANAGER',
        'slaHours': 24,
      },
    ],
  });

  final sampleInstance = WorkflowInstanceModel.fromFirestore('WF-101', {
    'instanceId': 'WF-101',
    'referenceNo': 'HR_LEAVE-2026-101',
    'procedureId': 'HR_LEAVE',
    'procedureCode': 'HR_LEAVE',
    'procedureTitleAr': 'طلب إجازة سنوية',
    'procedureTitleEn': 'Annual Leave Request',
    'requesterId': 'u-2',
    'requesterNameAr': 'خالد',
    'requesterNameEn': 'Khaled',
    'status': 'PendingApproval',
    'formData': {'days': 3},
    'fieldsSnapshot': [
      {
        'fieldKey': 'days',
        'labelAr': 'عدد الأيام',
        'labelEn': 'Number of Days',
        'fieldType': 'integer',
        'isRequired': true,
      },
    ],
    'approvalStepsSnapshot': [
      {
        'stepOrder': 1,
        'nameAr': 'اعتماد المدير',
        'nameEn': 'Manager Approval',
        'approverType': 'DIRECT_MANAGER',
      },
    ],
    'currentStepIndex': 0,
    'currentApproverIds': ['u-1'],
    'slaDueAt': DateTime.now()
        .subtract(const Duration(hours: 2))
        .toIso8601String(),
    'approvalHistory': [],
  });

  group('Phase 2B Mobile Workflow Models & Screens', () {
    test('parses ProcedureModel and detects pending & overdue workflows', () {
      expect(sampleProcedure.code, 'HR_LEAVE');
      expect(sampleProcedure.fields.length, 1);
      expect(sampleInstance.isPendingFor('u-1'), isTrue);
      expect(sampleInstance.isPendingFor('u-9'), isFalse);
      expect(sampleInstance.isOverdue, isTrue);
    });

    testWidgets('WorkflowsHubScreen displays Catalog and Inbox tabs', (
      tester,
    ) async {
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            authControllerProvider.overrideWith(
              () => FakeAuthController(mockUser),
            ),
            publishedProceduresProvider.overrideWith(
              (ref) => Stream.value([sampleProcedure]),
            ),
            myWorkflowInstancesProvider.overrideWith(
              (ref) => Stream.value([sampleInstance]),
            ),
          ],
          child: const MaterialApp(
            locale: Locale('en'),
            home: WorkflowsHubScreen(),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Procedures & Approvals'), findsOneWidget);
      expect(find.text('Annual Leave Request'), findsOneWidget);

      await tester.tap(find.text('Inbox'));
      await tester.pumpAndSettle();
      expect(find.textContaining('HR_LEAVE-2026-101'), findsOneWidget);
    });

    testWidgets('SubmitProcedureScreen validates and calls repository', (
      tester,
    ) async {
      final mockRepo = MockWorkflowsRepository();
      when(
        () => mockRepo.submitWorkflowInstance(
          procedureId: any(named: 'procedureId'),
          formData: any(named: 'formData'),
          comment: any(named: 'comment'),
        ),
      ).thenAnswer(
        (_) async => {
          'success': true,
          'instanceId': 'WF-200',
          'referenceNo': 'HR_LEAVE-2026-200',
        },
      );

      await tester.pumpWidget(
        ProviderScope(
          overrides: [workflowsRepositoryProvider.overrideWithValue(mockRepo)],
          child: MaterialApp(
            locale: const Locale('en'),
            home: SubmitProcedureScreen(procedure: sampleProcedure),
          ),
        ),
      );
      await tester.pumpAndSettle();

      await tester.enterText(find.byType(TextFormField).first, '4');
      await tester.tap(find.text('Submit Request'));
      await tester.pumpAndSettle();

      verify(
        () => mockRepo.submitWorkflowInstance(
          procedureId: 'HR_LEAVE',
          formData: {'days': 4},
          comment: '',
        ),
      ).called(1);
    });

    test('resolves FCM deep-link routes for workflow notifications', () {
      expect(
        FcmService.resolveNotificationRoute({
          'instanceId': 'WF-999',
        }, 'Approval'),
        '/workflows/WF-999',
      );
      expect(
        FcmService.resolveNotificationRoute({'requestId': 'REQ-1'}, 'Campaign'),
        contains('/request/REQ-1/records'),
      );
      expect(
        FcmService.resolveNotificationRoute({}, 'General'),
        '/notifications',
      );
    });

    test('queues offline procedure drafts and flushes them on sync', () async {
      final store = WorkflowDraftsStore();
      final mockRepo = MockWorkflowsRepository();
      when(
        () => mockRepo.submitWorkflowInstance(
          procedureId: any(named: 'procedureId'),
          formData: any(named: 'formData'),
          comment: any(named: 'comment'),
        ),
      ).thenAnswer((_) async => {'success': true, 'instanceId': 'WF-SYNCED'});

      await store.saveDraft(
        procedureId: 'MERCH_OOS',
        procedureTitleAr: 'بلاغ نفاد',
        procedureTitleEn: 'OOS Alert',
        formData: {'store_name': 'Hyper 1'},
        comment: 'Saved offline',
      );
      expect(store.getAllDrafts().length, 1);

      final synced = await store.flushPendingDrafts(mockRepo);
      expect(synced, 1);
      expect(store.getAllDrafts(), isEmpty);
    });
  });
}
