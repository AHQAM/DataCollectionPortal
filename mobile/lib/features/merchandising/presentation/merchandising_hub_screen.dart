import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/constants/app_constants.dart';
import '../../announcements/data/announcements_repository.dart';
import '../../announcements/domain/announcement_model.dart';
import '../../requests/presentation/requests_controller.dart';
import '../../workflows/data/workflows_repository.dart';
import '../../workflows/domain/workflow_models.dart';
import '../../workflows/presentation/submit_procedure_screen.dart';

class MerchandisingHubScreen extends ConsumerStatefulWidget {
  const MerchandisingHubScreen({super.key});

  @override
  ConsumerState<MerchandisingHubScreen> createState() =>
      _MerchandisingHubScreenState();
}

class _MerchandisingHubScreenState extends ConsumerState<MerchandisingHubScreen>
    with SingleTickerProviderStateMixin {
  late final TabController _tabController;
  String? _busyAckId;

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 3, vsync: this);
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  bool _isMerchandisingProcedure(ProcedureModel proc) {
    final text = '${proc.code} ${proc.category} ${proc.titleAr} ${proc.titleEn}'
        .toLowerCase();
    return text.contains('merch') ||
        text.contains('oos') ||
        text.contains('store') ||
        text.contains('shelf') ||
        text.contains('promo') ||
        text.contains('planogram') ||
        text.contains('ميرش') ||
        text.contains('متجر') ||
        text.contains('رف') ||
        text.contains('مخزون');
  }

  Future<void> _ackCircular(AnnouncementModel ann, bool isArabic) async {
    setState(() => _busyAckId = ann.announcementId);
    try {
      await ref
          .read(announcementsRepositoryProvider)
          .acknowledgeAnnouncement(ann.announcementId);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          backgroundColor: AppConstants.successColor,
          content: Text(
            isArabic
                ? 'تم تأكيد استلام التعميم بنجاح.'
                : 'Planogram circular acknowledged.',
          ),
        ),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          backgroundColor: AppConstants.errorColor,
          content: Text(e.toString()),
        ),
      );
    } finally {
      if (mounted) setState(() => _busyAckId = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isArabic = Localizations.localeOf(context).languageCode == 'ar';
    final requestsAsync = ref.watch(myRequestsProvider);
    final proceduresAsync = ref.watch(publishedProceduresProvider);
    final announcementsAsync = ref.watch(publishedAnnouncementsProvider);
    final ackIds =
        ref.watch(myAcknowledgedAnnouncementIdsProvider).value ?? <String>{};

    final activeCampaignsCount =
        requestsAsync.value?.where((r) => r.status == 'Published').length ?? 0;
    final allProcs = proceduresAsync.value ?? <ProcedureModel>[];
    final merchProcs = allProcs.where(_isMerchandisingProcedure).toList();
    final quickAlertProcs = merchProcs.isNotEmpty ? merchProcs : allProcs;
    final planograms = (announcementsAsync.value ?? <AnnouncementModel>[])
        .where((a) => a.category.toUpperCase() == 'MERCHANDISING')
        .toList();

    return Scaffold(
      appBar: AppBar(
        title: Text(isArabic ? 'إدارة الميرشندايزنج' : 'Merchandising Hub'),
        backgroundColor: AppConstants.primaryColor,
        foregroundColor: Colors.white,
        actions: [
          IconButton(
            icon: const Icon(Icons.auto_awesome),
            tooltip: isArabic ? 'المساعد الذكي' : 'Ask AI Copilot',
            onPressed: () => context.push('/ai-copilot'),
          ),
        ],
        bottom: TabBar(
          controller: _tabController,
          indicatorColor: AppConstants.accentColor,
          labelColor: Colors.white,
          unselectedLabelColor: Colors.white70,
          tabs: [
            Tab(
              icon: const Icon(Icons.storefront_outlined, size: 18),
              text: isArabic ? 'زيارات المتاجر' : 'Store Visits',
            ),
            Tab(
              icon: const Icon(Icons.warning_amber_outlined, size: 18),
              text: isArabic ? 'بلاغات OOS' : 'OOS & Alerts',
            ),
            Tab(
              icon: const Icon(Icons.view_quilt_outlined, size: 18),
              text: isArabic ? 'البلانوجرام' : 'Planograms',
            ),
          ],
        ),
      ),
      body: Column(
        children: [
          // Compact KPI Strip
          Container(
            color: Colors.indigo.shade50,
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            child: Row(
              children: [
                _KpiPill(
                  label: isArabic ? 'حملات نشطة' : 'Active Visits',
                  value: '$activeCampaignsCount',
                  color: Colors.indigo,
                ),
                const SizedBox(width: 8),
                _KpiPill(
                  label: isArabic ? 'نماذج سريعة' : 'Quick Forms',
                  value: '${quickAlertProcs.length}',
                  color: Colors.amber.shade800,
                ),
                const SizedBox(width: 8),
                _KpiPill(
                  label: isArabic ? 'تعميمات' : 'Planograms',
                  value: '${planograms.length}',
                  color: Colors.teal.shade700,
                ),
              ],
            ),
          ),
          Expanded(
            child: TabBarView(
              controller: _tabController,
              children: [
                // Tab 1: Active Store Visit Campaigns
                requestsAsync.when(
                  loading: () =>
                      const Center(child: CircularProgressIndicator()),
                  error: (e, _) => Center(child: Text(e.toString())),
                  data: (requests) {
                    final active = requests
                        .where((r) => r.status == 'Published')
                        .toList();
                    if (active.isEmpty) {
                      return Center(
                        child: Text(
                          isArabic
                              ? 'لا توجد حملات زيارات متاجر نشطة حالياً.'
                              : 'No active store visit campaigns right now.',
                        ),
                      );
                    }
                    return ListView.separated(
                      padding: const EdgeInsets.all(14),
                      itemCount: active.length,
                      separatorBuilder: (_, _) => const SizedBox(height: 10),
                      itemBuilder: (context, idx) {
                        final req = active[idx];
                        final title =
                            ((isArabic
                                        ? req.metadata['titleAr']
                                        : req.metadata['titleEn']) ??
                                    req.metadata['titleAr'] ??
                                    req.activityId)
                                .toString();
                        return Card(
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(14),
                            side: BorderSide(color: Colors.grey.shade200),
                          ),
                          child: ListTile(
                            leading: CircleAvatar(
                              backgroundColor: Colors.indigo.shade50,
                              child: Icon(
                                Icons.store_mall_directory_outlined,
                                color: Colors.indigo.shade700,
                              ),
                            ),
                            title: Text(
                              title,
                              style: const TextStyle(
                                fontWeight: FontWeight.bold,
                                fontSize: 14,
                              ),
                            ),
                            subtitle: Text(
                              isArabic
                                  ? 'التقاط صور الأرفف وتوثيق الموقع GPS'
                                  : 'Capture shelf photos & GPS check-in',
                              style: const TextStyle(fontSize: 12),
                            ),
                            trailing: const Icon(Icons.chevron_right),
                            onTap: () {
                              final encodedTitle = Uri.encodeComponent(title);
                              context.push(
                                '/request/${req.id}/records?activityId=${req.activityId}&title=$encodedTitle',
                              );
                            },
                          ),
                        );
                      },
                    );
                  },
                ),

                // Tab 2: Quick OOS / Price Violation / Promo Alerts
                proceduresAsync.when(
                  loading: () =>
                      const Center(child: CircularProgressIndicator()),
                  error: (e, _) => Center(child: Text(e.toString())),
                  data: (_) {
                    if (quickAlertProcs.isEmpty) {
                      return Center(
                        child: Text(
                          isArabic
                              ? 'لا توجد نماذج بلاغات منشورة بعد. فعّل حزمة الميرشندايزنج من البوابة.'
                              : 'No published alert procedures yet. Deploy the Merchandising Starter Pack from Web.',
                          textAlign: TextAlign.center,
                        ),
                      );
                    }
                    return ListView.separated(
                      padding: const EdgeInsets.all(14),
                      itemCount: quickAlertProcs.length,
                      separatorBuilder: (_, _) => const SizedBox(height: 10),
                      itemBuilder: (context, idx) {
                        final proc = quickAlertProcs[idx];
                        return Card(
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(14),
                            side: BorderSide(color: Colors.amber.shade200),
                          ),
                          child: ListTile(
                            leading: CircleAvatar(
                              backgroundColor: Colors.amber.shade50,
                              child: Icon(
                                Icons.bolt,
                                color: Colors.amber.shade800,
                              ),
                            ),
                            title: Text(
                              proc.localizedTitle(isArabic),
                              style: const TextStyle(
                                fontWeight: FontWeight.bold,
                                fontSize: 14,
                              ),
                            ),
                            subtitle: Text(
                              proc.localizedDescription(isArabic),
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(fontSize: 12),
                            ),
                            trailing: FilledButton(
                              onPressed: () {
                                Navigator.of(context).push(
                                  MaterialPageRoute<void>(
                                    builder: (_) =>
                                        SubmitProcedureScreen(procedure: proc),
                                  ),
                                );
                              },
                              child: Text(isArabic ? 'تقديم' : 'Report'),
                            ),
                          ),
                        );
                      },
                    );
                  },
                ),

                // Tab 3: Planograms & Merchandising Circulars
                announcementsAsync.when(
                  loading: () =>
                      const Center(child: CircularProgressIndicator()),
                  error: (e, _) => Center(child: Text(e.toString())),
                  data: (_) {
                    if (planograms.isEmpty) {
                      return Center(
                        child: Text(
                          isArabic
                              ? 'لا توجد تعميمات بلانوجرام منشورة حالياً.'
                              : 'No planogram circulars published yet.',
                        ),
                      );
                    }
                    return ListView.separated(
                      padding: const EdgeInsets.all(14),
                      itemCount: planograms.length,
                      separatorBuilder: (_, _) => const SizedBox(height: 10),
                      itemBuilder: (context, idx) {
                        final ann = planograms[idx];
                        final isAcked = ackIds.contains(ann.announcementId);
                        return Card(
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(14),
                            side: BorderSide(color: Colors.teal.shade200),
                          ),
                          child: Padding(
                            padding: const EdgeInsets.all(14),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  ann.localizedTitle(isArabic),
                                  style: const TextStyle(
                                    fontWeight: FontWeight.bold,
                                    fontSize: 15,
                                  ),
                                ),
                                const SizedBox(height: 6),
                                Text(
                                  ann.localizedBody(isArabic),
                                  style: const TextStyle(
                                    fontSize: 13,
                                    height: 1.4,
                                  ),
                                ),
                                if (ann.requireAcknowledgement) ...[
                                  const SizedBox(height: 10),
                                  if (isAcked)
                                    Chip(
                                      avatar: const Icon(
                                        Icons.check_circle,
                                        color: AppConstants.successColor,
                                        size: 16,
                                      ),
                                      label: Text(
                                        isArabic
                                            ? 'تم تأكيد القراءة'
                                            : 'Acknowledged',
                                      ),
                                    )
                                  else
                                    FilledButton.icon(
                                      onPressed:
                                          _busyAckId == ann.announcementId
                                          ? null
                                          : () => _ackCircular(ann, isArabic),
                                      icon: const Icon(
                                        Icons.done_all,
                                        size: 16,
                                      ),
                                      label: Text(
                                        isArabic
                                            ? 'تأكيد قراءة البلانوجرام'
                                            : 'Acknowledge Planogram',
                                      ),
                                    ),
                                ],
                              ],
                            ),
                          ),
                        );
                      },
                    );
                  },
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _KpiPill extends StatelessWidget {
  final String label;
  final String value;
  final Color color;

  const _KpiPill({
    required this.label,
    required this.value,
    required this.color,
  });

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 10),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: color.withValues(alpha: 0.25)),
        ),
        child: Column(
          children: [
            Text(
              value,
              style: TextStyle(
                fontSize: 18,
                fontWeight: FontWeight.w800,
                color: color,
              ),
            ),
            const SizedBox(height: 2),
            Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w600,
                color: Colors.grey.shade700,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
