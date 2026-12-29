import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/constants/app_constants.dart';
import '../../admin_mobile/presentation/admin_dashboard_tab.dart';
import '../../admin_mobile/presentation/admin_manage_tab.dart';
import '../../chat/presentation/chat_hub_screen.dart';
import '../../merchandising/presentation/merchandising_hub_screen.dart';
import '../../workflows/presentation/workflows_hub_screen.dart';
import 'auth_controller.dart';

/// Full Native Mobile Command Center for Admins & Supervisors.
/// Provides smartphone parity with the Web Operations & BI Portal across
/// Executive Dashboard, Unified Internal Chat, Procedures/Approvals,
/// Merchandising Hub, and Full Admin Operations (Users, Campaigns, Devices, Org, Audit).
class AdminPortalScreen extends ConsumerStatefulWidget {
  const AdminPortalScreen({super.key});

  @override
  ConsumerState<AdminPortalScreen> createState() => _AdminPortalScreenState();
}

class _AdminPortalScreenState extends ConsumerState<AdminPortalScreen> {
  int _currentIndex = 0;

  Widget _buildAdminShellScaffold({
    required bool isArabic,
    required String title,
    required Widget body,
  }) {
    return Scaffold(
      appBar: AppBar(
        title: Text(title),
        backgroundColor: AppConstants.primaryColor,
        foregroundColor: Colors.white,
        actions: [
          IconButton(
            icon: const Icon(Icons.auto_awesome),
            tooltip: isArabic ? 'المساعد الذكي' : 'Ask AI',
            onPressed: () => context.push('/ai-copilot'),
          ),
          IconButton(
            icon: const Icon(Icons.notifications_outlined),
            tooltip: isArabic ? 'الإشعارات' : 'Notifications',
            onPressed: () => context.push('/notifications'),
          ),
          IconButton(
            icon: const Icon(Icons.lock_reset),
            tooltip: isArabic ? 'تغيير كلمة المرور' : 'Change Password',
            onPressed: () => context.push('/change-password'),
          ),
          IconButton(
            icon: const Icon(Icons.logout),
            tooltip: isArabic ? 'تسجيل الخروج' : 'Logout',
            onPressed: () => ref.read(authControllerProvider.notifier).logout(),
          ),
        ],
      ),
      body: body,
    );
  }

  @override
  Widget build(BuildContext context) {
    final isArabic = Localizations.localeOf(context).languageCode == 'ar';

    final pages = <Widget>[
      _buildAdminShellScaffold(
        isArabic: isArabic,
        title: isArabic ? 'لوحة القيادة التنفيذية' : 'Executive Dashboard',
        body: AdminDashboardTab(
          onSwitchTab: (idx) => setState(() => _currentIndex = idx),
        ),
      ),
      const ChatHubScreen(embedded: true),
      const WorkflowsHubScreen(),
      const MerchandisingHubScreen(),
      _buildAdminShellScaffold(
        isArabic: isArabic,
        title: isArabic ? 'إدارة المنظومة' : 'Admin Management',
        body: const AdminManageTab(),
      ),
    ];

    return Scaffold(
      body: IndexedStack(index: _currentIndex, children: pages),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _currentIndex,
        onDestinationSelected: (idx) => setState(() => _currentIndex = idx),
        destinations: [
          NavigationDestination(
            icon: const Icon(Icons.dashboard_outlined),
            selectedIcon: const Icon(Icons.dashboard),
            label: isArabic ? 'الرئيسية' : 'Dashboard',
          ),
          NavigationDestination(
            icon: const Icon(Icons.chat_bubble_outline),
            selectedIcon: const Icon(Icons.chat_bubble),
            label: isArabic ? 'المراسلات' : 'Chat',
          ),
          NavigationDestination(
            icon: const Icon(Icons.fact_check_outlined),
            selectedIcon: const Icon(Icons.fact_check),
            label: isArabic ? 'الاعتمادات' : 'Approvals',
          ),
          NavigationDestination(
            icon: const Icon(Icons.storefront_outlined),
            selectedIcon: const Icon(Icons.storefront),
            label: isArabic ? 'المتاجر' : 'Stores',
          ),
          NavigationDestination(
            icon: const Icon(Icons.admin_panel_settings_outlined),
            selectedIcon: const Icon(Icons.admin_panel_settings),
            label: isArabic ? 'الإدارة' : 'Manage',
          ),
        ],
      ),
    );
  }
}
