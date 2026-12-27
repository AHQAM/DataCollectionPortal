import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/constants/app_constants.dart';
import '../../auth/presentation/auth_controller.dart';
import '../data/workflow_drafts_store.dart';
import '../data/workflows_repository.dart';
import '../domain/workflow_models.dart';
import 'submit_procedure_screen.dart';
import 'workflow_detail_screen.dart';

class WorkflowsHubScreen extends ConsumerStatefulWidget {
  const WorkflowsHubScreen({super.key});

  @override
  ConsumerState<WorkflowsHubScreen> createState() => _WorkflowsHubScreenState();
}

class _WorkflowsHubScreenState extends ConsumerState<WorkflowsHubScreen> {
  bool _syncingDrafts = false;

  Future<void> _syncOfflineDrafts(bool isArabic) async {
    setState(() => _syncingDrafts = true);
    try {
      final store = ref.read(workflowDraftsStoreProvider);
      final repo = ref.read(workflowsRepositoryProvider);
      final synced = await store.flushPendingDrafts(repo);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            backgroundColor: AppConstants.successColor,
            content: Text(
              isArabic
                  ? 'تمت مزامنة $synced مسودة بنجاح.'
                  : 'Synced $synced offline draft(s).',
            ),
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _syncingDrafts = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isArabic = Localizations.localeOf(context).languageCode == 'ar';
    final user = ref.watch(authControllerProvider).value;
    final uid = user?.uid ?? '';
    final proceduresAsync = ref.watch(publishedProceduresProvider);
    final instancesAsync = ref.watch(myWorkflowInstancesProvider);
    final drafts = ref.watch(workflowDraftsStoreProvider).getAllDrafts();

    final pendingCount =
        instancesAsync.value?.where((inst) => inst.isPendingFor(uid)).length ??
        0;

    return DefaultTabController(
      length: 3,
      child: Scaffold(
        appBar: AppBar(
          title: Text(
            isArabic ? 'الإجراءات والاعتمادات' : 'Procedures & Approvals',
          ),
          bottom: TabBar(
            tabs: [
              Tab(
                icon: const Icon(Icons.apps_rounded),
                text: isArabic ? 'الكتالوج' : 'Catalog',
              ),
              Tab(
                icon: Badge(
                  isLabelVisible: pendingCount > 0,
                  label: Text('$pendingCount'),
                  child: const Icon(Icons.inbox_rounded),
                ),
                text: isArabic ? 'الاعتمادات' : 'Inbox',
              ),
              Tab(
                icon: const Icon(Icons.assignment_ind_rounded),
                text: isArabic ? 'طلباتي' : 'My Requests',
              ),
            ],
          ),
        ),
        body: Column(
          children: [
            if (drafts.isNotEmpty)
              Container(
                width: double.infinity,
                color: Colors.amber.shade50,
                padding: const EdgeInsets.symmetric(
                  horizontal: 14,
                  vertical: 8,
                ),
                child: Row(
                  children: [
                    Icon(
                      Icons.cloud_upload_outlined,
                      color: Colors.amber.shade900,
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        isArabic
                            ? 'لديك ${drafts.length} مسودة إجراءات بانتظار المزامنة'
                            : '${drafts.length} offline draft(s) queued to sync',
                        style: TextStyle(
                          color: Colors.amber.shade900,
                          fontWeight: FontWeight.bold,
                          fontSize: 12,
                        ),
                      ),
                    ),
                    TextButton(
                      onPressed: _syncingDrafts
                          ? null
                          : () => _syncOfflineDrafts(isArabic),
                      child: Text(
                        _syncingDrafts
                            ? (isArabic ? 'جاري...' : 'Syncing...')
                            : (isArabic ? 'مزامنة الآن' : 'Sync Now'),
                      ),
                    ),
                  ],
                ),
              ),
            Expanded(
              child: TabBarView(
                children: [
                  // Tab 1: Procedure Catalog
                  proceduresAsync.when(
                    loading: () =>
                        const Center(child: CircularProgressIndicator()),
                    error: (err, _) => Center(child: Text('$err')),
                    data: (procedures) {
                      if (procedures.isEmpty) {
                        return Center(
                          child: Text(
                            isArabic
                                ? 'لا توجد إجراءات منشورة حالياً.'
                                : 'No published procedures available yet.',
                          ),
                        );
                      }
                      return ListView.separated(
                        padding: const EdgeInsets.all(
                          AppConstants.defaultPadding,
                        ),
                        itemCount: procedures.length,
                        separatorBuilder: (_, _) => const SizedBox(height: 10),
                        itemBuilder: (context, index) {
                          final proc = procedures[index];
                          return Card(
                            child: ListTile(
                              leading: CircleAvatar(
                                backgroundColor: AppConstants.primaryColor
                                    .withValues(alpha: 0.1),
                                child: const Icon(
                                  Icons.description_outlined,
                                  color: AppConstants.primaryColor,
                                ),
                              ),
                              title: Text(
                                proc.localizedTitle(isArabic),
                                style: const TextStyle(
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                              subtitle: Text(
                                '${proc.code} • ${proc.approvalSteps.length} '
                                '${isArabic ? 'مراحل اعتماد' : 'approval steps'}',
                              ),
                              trailing: ElevatedButton(
                                onPressed: () {
                                  Navigator.of(context).push(
                                    MaterialPageRoute<void>(
                                      builder: (_) => SubmitProcedureScreen(
                                        procedure: proc,
                                      ),
                                    ),
                                  );
                                },
                                child: Text(isArabic ? 'تقديم' : 'Start'),
                              ),
                            ),
                          );
                        },
                      );
                    },
                  ),

                  // Tab 2: Approvals Inbox
                  _WorkflowListTab(
                    instancesAsync: instancesAsync,
                    filter: (inst) => inst.isPendingFor(uid),
                    emptyText: isArabic
                        ? 'صندوق الاعتمادات فارغ.'
                        : 'No requests awaiting your approval.',
                    isArabic: isArabic,
                  ),

                  // Tab 3: My Requests
                  _WorkflowListTab(
                    instancesAsync: instancesAsync,
                    filter: (inst) => inst.requesterId == uid,
                    emptyText: isArabic
                        ? 'لم تقم بتقديم أي طلبات بعد.'
                        : 'You have not submitted any requests yet.',
                    isArabic: isArabic,
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _WorkflowListTab extends StatelessWidget {
  final AsyncValue<List<WorkflowInstanceModel>> instancesAsync;
  final bool Function(WorkflowInstanceModel) filter;
  final String emptyText;
  final bool isArabic;

  const _WorkflowListTab({
    required this.instancesAsync,
    required this.filter,
    required this.emptyText,
    required this.isArabic,
  });

  @override
  Widget build(BuildContext context) {
    return instancesAsync.when(
      loading: () => const Center(child: CircularProgressIndicator()),
      error: (err, _) => Center(child: Text('$err')),
      data: (all) {
        final items = all.where(filter).toList();
        if (items.isEmpty) {
          return Center(child: Text(emptyText));
        }
        return ListView.separated(
          padding: const EdgeInsets.all(AppConstants.defaultPadding),
          itemCount: items.length,
          separatorBuilder: (_, _) => const SizedBox(height: 10),
          itemBuilder: (context, idx) {
            final inst = items[idx];
            return Card(
              child: ListTile(
                title: Text(
                  inst.localizedTitle(isArabic),
                  style: const TextStyle(fontWeight: FontWeight.bold),
                ),
                subtitle: Text(
                  '${inst.referenceNo} • ${inst.status}'
                  '${inst.isOverdue ? (isArabic ? ' • متأخر' : ' • Overdue') : ''}',
                ),
                trailing: const Icon(Icons.chevron_right),
                onTap: () {
                  Navigator.of(context).push(
                    MaterialPageRoute<void>(
                      builder: (_) => WorkflowDetailScreen(instance: inst),
                    ),
                  );
                },
              ),
            );
          },
        );
      },
    );
  }
}
