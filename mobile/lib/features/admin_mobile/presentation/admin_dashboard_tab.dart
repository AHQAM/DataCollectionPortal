import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/constants/app_constants.dart';
import '../../auth/presentation/auth_controller.dart';
import '../data/admin_mobile_repository.dart';

class AdminDashboardTab extends ConsumerStatefulWidget {
  final void Function(int tabIndex) onSwitchTab;

  const AdminDashboardTab({super.key, required this.onSwitchTab});

  @override
  ConsumerState<AdminDashboardTab> createState() => _AdminDashboardTabState();
}

class _AdminDashboardTabState extends ConsumerState<AdminDashboardTab> {
  bool _busy = false;

  Future<void> _runAction(
    Future<Map<String, dynamic>> Function() action,
    String successMsg,
  ) async {
    setState(() => _busy = true);
    try {
      await action();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          backgroundColor: AppConstants.successColor,
          content: Text(successMsg),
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
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isArabic = Localizations.localeOf(context).languageCode == 'ar';
    final user = ref.watch(authControllerProvider).value;
    final isAdmin = user?.role == 'ADMIN';

    final users = ref.watch(adminUsersStreamProvider).value ?? const [];
    final branches = ref.watch(adminBranchesStreamProvider).value ?? const [];
    final departments =
        ref.watch(adminDepartmentsStreamProvider).value ?? const [];
    final requests = ref.watch(adminRequestsStreamProvider).value ?? const [];
    final records = ref.watch(adminRecordsStreamProvider).value ?? const [];
    final workflows = ref.watch(adminWorkflowsStreamProvider).value ?? const [];

    final activeCampaigns = requests
        .where((r) => r['status'] == 'Published')
        .length;
    final completedRecords = records
        .where(
          (r) =>
              r['recordStatus'] == 'Completed' ||
              r['recordStatus'] == 'Submitted',
        )
        .length;
    final completionPct = records.isNotEmpty
        ? ((completedRecords / records.length) * 100).round()
        : 0;
    final pendingApprovals = workflows
        .where((w) => w['status'] == 'PendingApproval')
        .length;
    final activeUsers = users.where((u) => u['isActive'] != false).length;

    final meDoc = users.cast<Map<String, dynamic>?>().firstWhere(
      (u) => u != null && (u['userId'] == user?.uid || u['_id'] == user?.uid),
      orElse: () => null,
    );
    final displayName = isArabic
        ? (meDoc?['userNameAr'] ?? 'المدير').toString()
        : (meDoc?['userNameEn'] ?? meDoc?['userNameAr'] ?? 'Admin').toString();

    return RefreshIndicator(
      onRefresh: () async {
        ref.invalidate(adminRequestsStreamProvider);
        ref.invalidate(adminWorkflowsStreamProvider);
      },
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          // Executive Welcome Card
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              gradient: LinearGradient(
                colors: [Colors.indigo.shade700, Colors.deepPurple.shade700],
              ),
              borderRadius: BorderRadius.circular(18),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  isArabic ? 'مرحباً، $displayName' : 'Welcome, $displayName',
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 18,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  isArabic
                      ? 'إدارة العمليات والموافقات والميرشندايزنج والمراسلات بالكامل من هاتفك.'
                      : 'Run approvals, merchandising BI, users, and team chat directly from your phone.',
                  style: const TextStyle(color: Colors.white70, fontSize: 12.5),
                ),
                const SizedBox(height: 12),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    FilledButton.tonalIcon(
                      onPressed: () => context.push('/ai-copilot'),
                      icon: const Icon(Icons.auto_awesome, size: 16),
                      label: Text(isArabic ? 'المساعد الذكي' : 'Ask AI'),
                    ),
                    FilledButton.tonalIcon(
                      onPressed: () => context.push('/announcements'),
                      icon: const Icon(Icons.campaign_outlined, size: 16),
                      label: Text(isArabic ? 'التعميمات' : 'Notices'),
                    ),
                  ],
                ),
              ],
            ),
          ),

          const SizedBox(height: 16),

          // 1-Click Starter Packs Callout when org is not set up yet
          if (isAdmin && departments.isEmpty)
            Card(
              color: Colors.amber.shade50,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(14),
                side: BorderSide(color: Colors.amber.shade300),
              ),
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      isArabic
                          ? 'تجهيز الشركة بضغطة واحدة (حزم الأقسام)'
                          : '1-Click Company Setup (Starter Packs)',
                      style: const TextStyle(
                        fontWeight: FontWeight.bold,
                        fontSize: 14,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      isArabic
                          ? 'فعّل أقسام الميرشندايزنج والموارد البشرية والمبيعات وتقنية المعلومات بنماذجها وتنبيهاتها الآن.'
                          : 'Deploy Merchandising, HR, Sales & IT packs with bilingual procedures & BI alerts now.',
                      style: const TextStyle(fontSize: 12),
                    ),
                    const SizedBox(height: 10),
                    FilledButton.icon(
                      onPressed: _busy
                          ? null
                          : () => _runAction(
                              () => ref
                                  .read(adminMobileRepositoryProvider)
                                  .deployStarterPacks([
                                    'MERCHANDISING_PACK',
                                    'HR_PACK',
                                    'SALES_PACK',
                                    'IT_ADMIN_PACK',
                                  ]),
                              isArabic
                                  ? 'تم تفعيل جميع حزم الأقسام بنجاح!'
                                  : 'All 4 department starter packs deployed!',
                            ),
                      icon: const Icon(Icons.rocket_launch, size: 16),
                      label: Text(
                        isArabic ? 'تفعيل جميع الحزم الآن' : 'Deploy All Packs',
                      ),
                    ),
                  ],
                ),
              ),
            ),

          if (isAdmin && departments.isEmpty) const SizedBox(height: 12),

          // KPI Grid
          GridView.count(
            crossAxisCount: 2,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            crossAxisSpacing: 10,
            mainAxisSpacing: 10,
            childAspectRatio: 1.55,
            children: [
              _StatCard(
                label: isArabic ? 'نسبة الإنجاز الميداني' : 'Field Completion',
                value: '$completionPct%',
                sub: '$completedRecords / ${records.length}',
                icon: Icons.trending_up,
                color: const Color(0xFF059669),
                onTap: () => widget.onSwitchTab(3),
              ),
              _StatCard(
                label: isArabic ? 'اعتمادات معلقة' : 'Pending Approvals',
                value: '$pendingApprovals',
                sub: isArabic ? 'اضغط للمراجعة' : 'Tap to review',
                icon: Icons.fact_check_outlined,
                color: Colors.amber.shade800,
                onTap: () => widget.onSwitchTab(2),
              ),
              _StatCard(
                label: isArabic ? 'الحملات النشطة' : 'Active Campaigns',
                value: '$activeCampaigns',
                sub: '${requests.length} ${isArabic ? "إجمالي" : "total"}',
                icon: Icons.campaign_outlined,
                color: Colors.indigo,
                onTap: () => widget.onSwitchTab(4),
              ),
              _StatCard(
                label: isArabic ? 'الموظفون النشطون' : 'Active Employees',
                value: '$activeUsers',
                sub: '${departments.length} ${isArabic ? "أقسام" : "depts"}',
                icon: Icons.groups_outlined,
                color: Colors.purple.shade700,
                onTap: () => widget.onSwitchTab(4),
              ),
            ],
          ),

          const SizedBox(height: 16),

          // Branch Progress
          Text(
            isArabic ? 'تقدم الفروع' : 'Branch Progress',
            style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 15),
          ),
          const SizedBox(height: 8),
          if (branches.isEmpty)
            Card(
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Text(
                  isArabic ? 'لا توجد فروع مسجلة بعد.' : 'No branches yet.',
                  style: TextStyle(color: Colors.grey.shade600, fontSize: 13),
                ),
              ),
            )
          else
            ...branches.take(6).map((b) {
              final bid = (b['branchId'] ?? b['_id'] ?? '').toString();
              final bName = isArabic
                  ? (b['branchNameAr'] ?? bid).toString()
                  : (b['branchNameEn'] ?? b['branchNameAr'] ?? bid).toString();
              final bRecs = records.where((r) => r['branchId'] == bid).toList();
              final bDone = bRecs
                  .where(
                    (r) =>
                        r['recordStatus'] == 'Completed' ||
                        r['recordStatus'] == 'Submitted',
                  )
                  .length;
              final ratio = bRecs.isNotEmpty ? bDone / bRecs.length : 0.0;
              return Card(
                margin: const EdgeInsets.only(bottom: 8),
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            bName,
                            style: const TextStyle(
                              fontWeight: FontWeight.bold,
                              fontSize: 13.5,
                            ),
                          ),
                          Text(
                            '${(ratio * 100).round()}% ($bDone/${bRecs.length})',
                            style: TextStyle(
                              fontSize: 12,
                              color: Colors.indigo.shade700,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 6),
                      LinearProgressIndicator(
                        value: ratio,
                        minHeight: 7,
                        borderRadius: BorderRadius.circular(8),
                      ),
                    ],
                  ),
                ),
              );
            }),

          const SizedBox(height: 16),

          // Quick BI & Executive Controls
          Text(
            isArabic ? 'أوامر تنفيذية سريعة' : 'Quick Executive Actions',
            style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 15),
          ),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              OutlinedButton.icon(
                onPressed: _busy
                    ? null
                    : () => _runAction(
                        () => ref
                            .read(adminMobileRepositoryProvider)
                            .runBiAlertSweep(),
                        isArabic
                            ? 'تم فحص تنبيهات BI الاستباقية.'
                            : 'BI KPI alert sweep completed.',
                      ),
                icon: const Icon(Icons.notifications_active_outlined, size: 18),
                label: Text(
                  isArabic ? 'فحص تنبيهات BI الآن' : 'Run BI Alert Sweep',
                ),
              ),
              OutlinedButton.icon(
                onPressed: _busy
                    ? null
                    : () => _runAction(
                        () => ref
                            .read(adminMobileRepositoryProvider)
                            .sendExecutiveBiDigest(),
                        isArabic
                            ? 'تم إرسال الملخص التنفيذي الأسبوعي.'
                            : 'Executive BI digest sent.',
                      ),
                icon: const Icon(Icons.summarize_outlined, size: 18),
                label: Text(
                  isArabic ? 'إرسال الملخص التنفيذي' : 'Send Executive Digest',
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _StatCard extends StatelessWidget {
  final String label;
  final String value;
  final String sub;
  final IconData icon;
  final Color color;
  final VoidCallback onTap;

  const _StatCard({
    required this.label,
    required this.value,
    required this.sub,
    required this.icon,
    required this.color,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(14),
      child: Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: Colors.grey.shade200),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Expanded(
                  child: Text(
                    label,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 11.5,
                      fontWeight: FontWeight.bold,
                      color: Colors.grey.shade600,
                    ),
                  ),
                ),
                Icon(icon, size: 18, color: color),
              ],
            ),
            Text(
              value,
              style: TextStyle(
                fontSize: 22,
                fontWeight: FontWeight.w800,
                color: color,
              ),
            ),
            Text(
              sub,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(fontSize: 11, color: Colors.grey.shade500),
            ),
          ],
        ),
      ),
    );
  }
}
