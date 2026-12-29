import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../core/constants/app_constants.dart';
import '../../auth/presentation/auth_controller.dart';
import '../data/admin_mobile_repository.dart';

class AdminManageTab extends ConsumerStatefulWidget {
  const AdminManageTab({super.key});

  @override
  ConsumerState<AdminManageTab> createState() => _AdminManageTabState();
}

class _AdminManageTabState extends ConsumerState<AdminManageTab>
    with SingleTickerProviderStateMixin {
  late final TabController _tabCtrl;
  String _userSearch = '';

  @override
  void initState() {
    super.initState();
    _tabCtrl = TabController(length: 5, vsync: this);
  }

  @override
  void dispose() {
    _tabCtrl.dispose();
    super.dispose();
  }

  void _snack(String msg, {bool isError = false}) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        backgroundColor: isError
            ? AppConstants.errorColor
            : AppConstants.successColor,
        content: Text(msg),
      ),
    );
  }

  Future<void> _showCreateUserDialog(
    bool isArabic,
    List<Map<String, dynamic>> branches,
  ) async {
    final usernameCtrl = TextEditingController();
    final nameArCtrl = TextEditingController();
    final nameEnCtrl = TextEditingController();
    final passwordCtrl = TextEditingController(text: 'Welcome@123');
    final regionCtrl = TextEditingController(text: '101');
    String role = 'REP';
    String branchId = branches.isNotEmpty
        ? (branches.first['branchId'] ?? branches.first['_id'] ?? 'b1')
              .toString()
        : 'b1';

    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (dCtx, setStateDialog) => AlertDialog(
          title: Text(isArabic ? 'إضافة موظف جديد' : 'Create New User'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                TextField(
                  controller: usernameCtrl,
                  decoration: InputDecoration(
                    labelText: isArabic ? 'اسم المستخدم' : 'Username',
                  ),
                ),
                TextField(
                  controller: nameArCtrl,
                  decoration: InputDecoration(
                    labelText: isArabic ? 'الاسم بالعربية' : 'Arabic Name',
                  ),
                ),
                TextField(
                  controller: nameEnCtrl,
                  decoration: InputDecoration(
                    labelText: isArabic ? 'الاسم بالإنجليزية' : 'English Name',
                  ),
                ),
                TextField(
                  controller: passwordCtrl,
                  decoration: InputDecoration(
                    labelText: isArabic
                        ? 'كلمة المرور المبدئية'
                        : 'Temp Password',
                  ),
                ),
                TextField(
                  controller: regionCtrl,
                  decoration: InputDecoration(
                    labelText: isArabic ? 'رقم المنطقة' : 'Region No',
                  ),
                ),
                const SizedBox(height: 8),
                DropdownButtonFormField<String>(
                  initialValue: role,
                  decoration: InputDecoration(
                    labelText: isArabic ? 'الدور الأساسي' : 'Base Role',
                  ),
                  items: const [
                    DropdownMenuItem(value: 'REP', child: Text('REP')),
                    DropdownMenuItem(
                      value: 'SUPERVISOR',
                      child: Text('SUPERVISOR'),
                    ),
                    DropdownMenuItem(value: 'ADMIN', child: Text('ADMIN')),
                  ],
                  onChanged: (v) => setStateDialog(() => role = v ?? 'REP'),
                ),
                if (branches.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  DropdownButtonFormField<String>(
                    initialValue: branchId,
                    decoration: InputDecoration(
                      labelText: isArabic ? 'الفرع' : 'Branch',
                    ),
                    items: branches.map((b) {
                      final id = (b['branchId'] ?? b['_id'] ?? '').toString();
                      final lbl = (b['branchNameAr'] ?? id).toString();
                      return DropdownMenuItem(value: id, child: Text(lbl));
                    }).toList(),
                    onChanged: (v) =>
                        setStateDialog(() => branchId = v ?? branchId),
                  ),
                ],
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: Text(isArabic ? 'إلغاء' : 'Cancel'),
            ),
            FilledButton(
              onPressed: () async {
                if (usernameCtrl.text.trim().isEmpty ||
                    nameArCtrl.text.trim().isEmpty) {
                  return;
                }
                Navigator.of(ctx).pop();
                try {
                  await ref
                      .read(adminMobileRepositoryProvider)
                      .createUser(
                        username: usernameCtrl.text.trim(),
                        userNameAr: nameArCtrl.text.trim(),
                        userNameEn: nameEnCtrl.text.trim().isNotEmpty
                            ? nameEnCtrl.text.trim()
                            : nameArCtrl.text.trim(),
                        role: role,
                        branchId: branchId,
                        regionNo: regionCtrl.text.trim().isNotEmpty
                            ? regionCtrl.text.trim()
                            : '101',
                        password: passwordCtrl.text.trim(),
                      );
                  _snack(isArabic ? 'تم إنشاء الحساب بنجاح.' : 'User created!');
                } catch (e) {
                  _snack(e.toString(), isError: true);
                }
              },
              child: Text(isArabic ? 'حفظ' : 'Create'),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _showPublishAnnouncementDialog(bool isArabic) async {
    final titleArCtrl = TextEditingController();
    final bodyArCtrl = TextEditingController();
    String category = 'GENERAL';
    String priority = 'IMPORTANT';
    bool requireAck = true;

    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (dCtx, setStateDialog) => AlertDialog(
          title: Text(
            isArabic ? 'نشر تعميم أو سياسة جديدة' : 'Publish Company Notice',
          ),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                TextField(
                  controller: titleArCtrl,
                  decoration: InputDecoration(
                    labelText: isArabic ? 'العنوان' : 'Title',
                  ),
                ),
                TextField(
                  controller: bodyArCtrl,
                  maxLines: 4,
                  decoration: InputDecoration(
                    labelText: isArabic ? 'نص التعميم' : 'Notice Body',
                  ),
                ),
                const SizedBox(height: 8),
                DropdownButtonFormField<String>(
                  initialValue: category,
                  decoration: InputDecoration(
                    labelText: isArabic ? 'التصنيف' : 'Category',
                  ),
                  items: const [
                    DropdownMenuItem(value: 'GENERAL', child: Text('GENERAL')),
                    DropdownMenuItem(
                      value: 'MERCHANDISING',
                      child: Text('MERCHANDISING'),
                    ),
                    DropdownMenuItem(value: 'HR', child: Text('HR')),
                    DropdownMenuItem(value: 'SALES', child: Text('SALES')),
                    DropdownMenuItem(value: 'IT', child: Text('IT')),
                  ],
                  onChanged: (v) =>
                      setStateDialog(() => category = v ?? 'GENERAL'),
                ),
                const SizedBox(height: 8),
                DropdownButtonFormField<String>(
                  initialValue: priority,
                  decoration: InputDecoration(
                    labelText: isArabic ? 'الأهمية' : 'Priority',
                  ),
                  items: const [
                    DropdownMenuItem(value: 'INFO', child: Text('INFO')),
                    DropdownMenuItem(
                      value: 'IMPORTANT',
                      child: Text('IMPORTANT'),
                    ),
                    DropdownMenuItem(value: 'URGENT', child: Text('URGENT')),
                  ],
                  onChanged: (v) =>
                      setStateDialog(() => priority = v ?? 'IMPORTANT'),
                ),
                CheckboxListTile(
                  contentPadding: EdgeInsets.zero,
                  value: requireAck,
                  title: Text(
                    isArabic ? 'يتطلب تأكيد قراءة' : 'Require Acknowledgement',
                    style: const TextStyle(fontSize: 13),
                  ),
                  onChanged: (v) =>
                      setStateDialog(() => requireAck = v ?? true),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: Text(isArabic ? 'إلغاء' : 'Cancel'),
            ),
            FilledButton(
              onPressed: () async {
                if (titleArCtrl.text.trim().isEmpty ||
                    bodyArCtrl.text.trim().isEmpty) {
                  return;
                }
                Navigator.of(ctx).pop();
                try {
                  await ref
                      .read(adminMobileRepositoryProvider)
                      .createAndPublishAnnouncement(
                        titleAr: titleArCtrl.text.trim(),
                        titleEn: titleArCtrl.text.trim(),
                        bodyAr: bodyArCtrl.text.trim(),
                        bodyEn: bodyArCtrl.text.trim(),
                        category: category,
                        priority: priority,
                        requireAcknowledgement: requireAck,
                      );
                  _snack(
                    isArabic
                        ? 'تم نشر التعميم وإرسال التنبيهات!'
                        : 'Announcement published & pushed!',
                  );
                } catch (e) {
                  _snack(e.toString(), isError: true);
                }
              },
              child: Text(isArabic ? 'نشر الآن' : 'Publish Now'),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _showCreateDeptOrBranchDialog(
    bool isArabic, {
    required bool isDept,
  }) async {
    final codeCtrl = TextEditingController();
    final nameArCtrl = TextEditingController();
    final nameEnCtrl = TextEditingController();

    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(
          isDept
              ? (isArabic ? 'إضافة قسم جديد' : 'Add Department')
              : (isArabic ? 'إضافة فرع جديد' : 'Add Branch'),
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (isDept)
              TextField(
                controller: codeCtrl,
                decoration: InputDecoration(
                  labelText: isArabic ? 'كود القسم (مثال OPS)' : 'Dept Code',
                ),
              ),
            TextField(
              controller: nameArCtrl,
              decoration: InputDecoration(
                labelText: isArabic ? 'الاسم بالعربية' : 'Arabic Name',
              ),
            ),
            TextField(
              controller: nameEnCtrl,
              decoration: InputDecoration(
                labelText: isArabic ? 'الاسم بالإنجليزية' : 'English Name',
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: Text(isArabic ? 'إلغاء' : 'Cancel'),
          ),
          FilledButton(
            onPressed: () async {
              if (nameArCtrl.text.trim().isEmpty) return;
              Navigator.of(ctx).pop();
              try {
                if (isDept) {
                  await ref
                      .read(adminMobileRepositoryProvider)
                      .createDepartment(
                        code: codeCtrl.text.trim().isNotEmpty
                            ? codeCtrl.text.trim().toUpperCase()
                            : 'DEPT_${DateTime.now().millisecondsSinceEpoch % 1000}',
                        nameAr: nameArCtrl.text.trim(),
                        nameEn: nameEnCtrl.text.trim().isNotEmpty
                            ? nameEnCtrl.text.trim()
                            : nameArCtrl.text.trim(),
                      );
                } else {
                  await ref
                      .read(adminMobileRepositoryProvider)
                      .createBranch(
                        branchNameAr: nameArCtrl.text.trim(),
                        branchNameEn: nameEnCtrl.text.trim().isNotEmpty
                            ? nameEnCtrl.text.trim()
                            : nameArCtrl.text.trim(),
                      );
                }
                _snack(isArabic ? 'تم الحفظ بنجاح.' : 'Saved successfully.');
              } catch (e) {
                _snack(e.toString(), isError: true);
              }
            },
            child: Text(isArabic ? 'حفظ' : 'Save'),
          ),
        ],
      ),
    );
  }

  Future<void> _showCreateCampaignDialog(bool isArabic) async {
    final titleArCtrl = TextEditingController();
    final titleEnCtrl = TextEditingController();
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(isArabic ? 'إنشاء حملة ميدانية جديدة' : 'Create Campaign'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: titleArCtrl,
              decoration: InputDecoration(
                labelText: isArabic ? 'عنوان الحملة (عربي)' : 'Arabic Title',
              ),
            ),
            TextField(
              controller: titleEnCtrl,
              decoration: InputDecoration(
                labelText: isArabic
                    ? 'عنوان الحملة (إنجليزي)'
                    : 'English Title',
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: Text(isArabic ? 'إلغاء' : 'Cancel'),
          ),
          FilledButton(
            onPressed: () async {
              if (titleArCtrl.text.trim().isEmpty) return;
              Navigator.of(ctx).pop();
              try {
                await ref
                    .read(adminMobileRepositoryProvider)
                    .createCampaign(
                      titleAr: titleArCtrl.text.trim(),
                      titleEn: titleEnCtrl.text.trim().isNotEmpty
                          ? titleEnCtrl.text.trim()
                          : titleArCtrl.text.trim(),
                      requestType: 'per_record',
                    );
                _snack(
                  isArabic ? 'تم إنشاء المسودة.' : 'Campaign draft created.',
                );
              } catch (e) {
                _snack(e.toString(), isError: true);
              }
            },
            child: Text(isArabic ? 'إنشاء' : 'Create'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final isArabic = Localizations.localeOf(context).languageCode == 'ar';
    final isAdmin = ref.watch(authControllerProvider).value?.role == 'ADMIN';

    final users = ref.watch(adminUsersStreamProvider).value ?? const [];
    final devices = ref.watch(adminDevicesStreamProvider).value ?? const [];
    final requests = ref.watch(adminRequestsStreamProvider).value ?? const [];
    final depts = ref.watch(adminDepartmentsStreamProvider).value ?? const [];
    final branches = ref.watch(adminBranchesStreamProvider).value ?? const [];
    final auditLogs = ref.watch(adminAuditLogsStreamProvider).value ?? const [];

    return Column(
      children: [
        Material(
          color: AppConstants.primaryColor,
          child: TabBar(
            controller: _tabCtrl,
            isScrollable: true,
            indicatorColor: AppConstants.accentColor,
            labelColor: Colors.white,
            unselectedLabelColor: Colors.white70,
            tabs: [
              Tab(text: isArabic ? 'الموظفون' : 'Users'),
              Tab(text: isArabic ? 'الحملات' : 'Campaigns'),
              Tab(text: isArabic ? 'الأجهزة' : 'Devices'),
              Tab(text: isArabic ? 'الهيكل والتعميمات' : 'Org & Notices'),
              Tab(text: isArabic ? 'سجل التدقيق' : 'Audit Logs'),
            ],
          ),
        ),
        Expanded(
          child: TabBarView(
            controller: _tabCtrl,
            children: [
              // 1. Users & Security
              Column(
                children: [
                  Padding(
                    padding: const EdgeInsets.all(12),
                    child: Row(
                      children: [
                        Expanded(
                          child: TextField(
                            onChanged: (v) => setState(() => _userSearch = v),
                            decoration: InputDecoration(
                              prefixIcon: const Icon(Icons.search, size: 18),
                              hintText: isArabic
                                  ? 'بحث عن موظف...'
                                  : 'Search users...',
                              border: OutlineInputBorder(
                                borderRadius: BorderRadius.circular(12),
                              ),
                              isDense: true,
                            ),
                          ),
                        ),
                        if (isAdmin) ...[
                          const SizedBox(width: 8),
                          FilledButton.icon(
                            onPressed: () =>
                                _showCreateUserDialog(isArabic, branches),
                            icon: const Icon(Icons.person_add, size: 16),
                            label: Text(isArabic ? 'جديد' : 'Add'),
                          ),
                        ],
                      ],
                    ),
                  ),
                  Expanded(
                    child: ListView.separated(
                      padding: const EdgeInsets.symmetric(horizontal: 12),
                      itemCount: users.where((u) {
                        if (_userSearch.trim().isEmpty) return true;
                        final q = _userSearch.toLowerCase();
                        return '${u['userNameAr']} ${u['userNameEn']} ${u['username']} ${u['role']}'
                            .toLowerCase()
                            .contains(q);
                      }).length,
                      separatorBuilder: (_, _) => const SizedBox(height: 6),
                      itemBuilder: (context, idx) {
                        final filtered = users.where((u) {
                          if (_userSearch.trim().isEmpty) return true;
                          final q = _userSearch.toLowerCase();
                          return '${u['userNameAr']} ${u['userNameEn']} ${u['username']} ${u['role']}'
                              .toLowerCase()
                              .contains(q);
                        }).toList();
                        final u = filtered[idx];
                        final uid = (u['userId'] ?? u['_id'] ?? '').toString();
                        final isActive = u['isActive'] != false;
                        return Card(
                          child: ListTile(
                            title: Text(
                              (isArabic
                                      ? u['userNameAr']
                                      : (u['userNameEn'] ?? u['userNameAr']))
                                  .toString(),
                              style: const TextStyle(
                                fontWeight: FontWeight.bold,
                                fontSize: 14,
                              ),
                            ),
                            subtitle: Text(
                              '${u['role'] ?? 'REP'} • ${isActive ? (isArabic ? "نشط" : "Active") : (isArabic ? "موقوف" : "Disabled")}',
                            ),
                            trailing: isAdmin
                                ? PopupMenuButton<String>(
                                    onSelected: (action) async {
                                      try {
                                        final repo = ref.read(
                                          adminMobileRepositoryProvider,
                                        );
                                        if (action == 'unlock') {
                                          await repo.unlockUser(uid);
                                          _snack(
                                            isArabic
                                                ? 'تم فك قفل الحساب.'
                                                : 'Account unlocked.',
                                          );
                                        } else if (action == 'toggle') {
                                          await repo.toggleUserActive(
                                            uid,
                                            !isActive,
                                          );
                                          _snack(
                                            isArabic
                                                ? 'تم تحديث حالة الحساب.'
                                                : 'User status updated.',
                                          );
                                        } else if (action == 'logout') {
                                          await repo.forceLogoutUser(uid);
                                          _snack(
                                            isArabic
                                                ? 'تم إنهاء جلسة الموظف.'
                                                : 'User forced to logout.',
                                          );
                                        }
                                      } catch (e) {
                                        _snack(e.toString(), isError: true);
                                      }
                                    },
                                    itemBuilder: (_) => [
                                      PopupMenuItem(
                                        value: 'unlock',
                                        child: Text(
                                          isArabic
                                              ? 'فك قفل الحساب'
                                              : 'Unlock Account',
                                        ),
                                      ),
                                      PopupMenuItem(
                                        value: 'toggle',
                                        child: Text(
                                          isActive
                                              ? (isArabic
                                                    ? 'إيقاف الحساب'
                                                    : 'Disable Account')
                                              : (isArabic
                                                    ? 'تفعيل الحساب'
                                                    : 'Activate Account'),
                                        ),
                                      ),
                                      PopupMenuItem(
                                        value: 'logout',
                                        child: Text(
                                          isArabic
                                              ? 'إنهاء الجلسة فوراً'
                                              : 'Force Logout',
                                        ),
                                      ),
                                    ],
                                  )
                                : null,
                          ),
                        );
                      },
                    ),
                  ),
                ],
              ),

              // 2. Campaigns Manager
              Column(
                children: [
                  if (isAdmin)
                    Padding(
                      padding: const EdgeInsets.all(12),
                      child: SizedBox(
                        width: double.infinity,
                        child: FilledButton.icon(
                          onPressed: () => _showCreateCampaignDialog(isArabic),
                          icon: const Icon(Icons.add),
                          label: Text(
                            isArabic
                                ? 'إنشاء حملة ميدانية جديدة'
                                : 'New Field Campaign',
                          ),
                        ),
                      ),
                    ),
                  Expanded(
                    child: ListView.separated(
                      padding: const EdgeInsets.symmetric(horizontal: 12),
                      itemCount: requests.length,
                      separatorBuilder: (_, _) => const SizedBox(height: 6),
                      itemBuilder: (_, idx) {
                        final r = requests[idx];
                        final rid = (r['requestId'] ?? r['_id'] ?? '')
                            .toString();
                        final status = (r['status'] ?? 'Draft').toString();
                        return Card(
                          child: ListTile(
                            title: Text(
                              (isArabic
                                      ? r['titleAr']
                                      : (r['titleEn'] ?? r['titleAr']))
                                  .toString(),
                              style: const TextStyle(
                                fontWeight: FontWeight.bold,
                                fontSize: 14,
                              ),
                            ),
                            subtitle: Text(status),
                            trailing: isAdmin
                                ? Wrap(
                                    spacing: 4,
                                    children: [
                                      if (status == 'Draft')
                                        TextButton(
                                          onPressed: () async {
                                            try {
                                              await ref
                                                  .read(
                                                    adminMobileRepositoryProvider,
                                                  )
                                                  .changeCampaignStatus(
                                                    rid,
                                                    'publish',
                                                  );
                                              _snack(
                                                isArabic
                                                    ? 'تم نشر الحملة.'
                                                    : 'Campaign published.',
                                              );
                                            } catch (e) {
                                              _snack(
                                                e.toString(),
                                                isError: true,
                                              );
                                            }
                                          },
                                          child: Text(
                                            isArabic ? 'نشر' : 'Publish',
                                          ),
                                        ),
                                      if (status == 'Published')
                                        TextButton(
                                          onPressed: () async {
                                            try {
                                              await ref
                                                  .read(
                                                    adminMobileRepositoryProvider,
                                                  )
                                                  .changeCampaignStatus(
                                                    rid,
                                                    'close',
                                                  );
                                              _snack(
                                                isArabic
                                                    ? 'تم إغلاق الحملة.'
                                                    : 'Campaign closed.',
                                              );
                                            } catch (e) {
                                              _snack(
                                                e.toString(),
                                                isError: true,
                                              );
                                            }
                                          },
                                          child: Text(
                                            isArabic ? 'إغلاق' : 'Close',
                                          ),
                                        ),
                                      if (status == 'Closed')
                                        TextButton(
                                          onPressed: () async {
                                            try {
                                              await ref
                                                  .read(
                                                    adminMobileRepositoryProvider,
                                                  )
                                                  .changeCampaignStatus(
                                                    rid,
                                                    'reopen',
                                                  );
                                              _snack(
                                                isArabic
                                                    ? 'تم إعادة فتح الحملة.'
                                                    : 'Campaign reopened.',
                                              );
                                            } catch (e) {
                                              _snack(
                                                e.toString(),
                                                isError: true,
                                              );
                                            }
                                          },
                                          child: Text(
                                            isArabic ? 'فتح' : 'Reopen',
                                          ),
                                        ),
                                    ],
                                  )
                                : null,
                          ),
                        );
                      },
                    ),
                  ),
                ],
              ),

              // 3. Devices & Security
              devices.isEmpty
                  ? Center(
                      child: Text(
                        isArabic
                            ? 'لا توجد أجهزة مرتبطة حالياً.'
                            : 'No device bindings found.',
                      ),
                    )
                  : ListView.separated(
                      padding: const EdgeInsets.all(12),
                      itemCount: devices.length,
                      separatorBuilder: (_, _) => const SizedBox(height: 6),
                      itemBuilder: (_, idx) {
                        final d = devices[idx];
                        final bindingId = (d['bindingId'] ?? d['_id'] ?? '')
                            .toString();
                        final uid = (d['userId'] ?? '').toString();
                        final status = (d['status'] ?? 'ACTIVE').toString();
                        return Card(
                          child: ListTile(
                            leading: const Icon(Icons.smartphone),
                            title: Text(
                              (d['deviceName'] ?? d['deviceId'] ?? bindingId)
                                  .toString(),
                              style: const TextStyle(
                                fontWeight: FontWeight.bold,
                                fontSize: 13.5,
                              ),
                            ),
                            subtitle: Text('$uid • $status'),
                            trailing: status == 'ACTIVE'
                                ? TextButton(
                                    onPressed: () async {
                                      try {
                                        await ref
                                            .read(adminMobileRepositoryProvider)
                                            .releaseDevice(bindingId, uid);
                                        _snack(
                                          isArabic
                                              ? 'تم فك ربط الجهاز.'
                                              : 'Device released.',
                                        );
                                      } catch (e) {
                                        _snack(e.toString(), isError: true);
                                      }
                                    },
                                    child: Text(
                                      isArabic ? 'فك ربط' : 'Release',
                                    ),
                                  )
                                : null,
                          ),
                        );
                      },
                    ),

              // 4. Organization, Starter Packs & Announcements Publisher
              ListView(
                padding: const EdgeInsets.all(14),
                children: [
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      FilledButton.icon(
                        onPressed: () =>
                            _showPublishAnnouncementDialog(isArabic),
                        icon: const Icon(Icons.campaign_outlined, size: 18),
                        label: Text(
                          isArabic ? 'نشر تعميم جديد' : 'Publish Notice',
                        ),
                      ),
                      if (isAdmin)
                        OutlinedButton.icon(
                          onPressed: () => _showCreateDeptOrBranchDialog(
                            isArabic,
                            isDept: true,
                          ),
                          icon: const Icon(
                            Icons.account_tree_outlined,
                            size: 18,
                          ),
                          label: Text(isArabic ? 'قسم جديد' : 'New Dept'),
                        ),
                      if (isAdmin)
                        OutlinedButton.icon(
                          onPressed: () => _showCreateDeptOrBranchDialog(
                            isArabic,
                            isDept: false,
                          ),
                          icon: const Icon(Icons.store_outlined, size: 18),
                          label: Text(isArabic ? 'فرع جديد' : 'New Branch'),
                        ),
                    ],
                  ),
                  const SizedBox(height: 16),
                  Text(
                    '${isArabic ? "الأقسام" : "Departments"} (${depts.length})',
                    style: const TextStyle(fontWeight: FontWeight.bold),
                  ),
                  const SizedBox(height: 6),
                  ...depts.map(
                    (d) => Card(
                      child: ListTile(
                        leading: const Icon(Icons.business_outlined),
                        title: Text(
                          (isArabic
                                  ? d['nameAr']
                                  : (d['nameEn'] ?? d['nameAr']))
                              .toString(),
                        ),
                        subtitle: Text(
                          (d['code'] ?? d['_id'] ?? '').toString(),
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 16),
                  OutlinedButton.icon(
                    onPressed: () async {
                      final url = Uri.parse(
                        'https://landsurvey-ebb3b.web.app/',
                      );
                      if (await canLaunchUrl(url)) {
                        await launchUrl(
                          url,
                          mode: LaunchMode.externalApplication,
                        );
                      }
                    },
                    icon: const Icon(Icons.open_in_browser),
                    label: Text(
                      isArabic
                          ? 'فتح النسخة الكاملة على الويب (Excel / Pivot)'
                          : 'Open Full Web Portal (Excel / Pivot)',
                    ),
                  ),
                ],
              ),

              // 5. Audit Logs
              auditLogs.isEmpty
                  ? Center(
                      child: Text(
                        isArabic
                            ? 'لا توجد سجلات تدقيق متاحة.'
                            : 'No audit logs available.',
                      ),
                    )
                  : ListView.separated(
                      padding: const EdgeInsets.all(12),
                      itemCount: auditLogs.length,
                      separatorBuilder: (_, _) => const Divider(height: 1),
                      itemBuilder: (_, idx) {
                        final log = auditLogs[idx];
                        return ListTile(
                          dense: true,
                          leading: const Icon(
                            Icons.shield_outlined,
                            size: 18,
                            color: Colors.indigo,
                          ),
                          title: Text(
                            (log['action'] ?? '').toString(),
                            style: const TextStyle(
                              fontWeight: FontWeight.bold,
                              fontSize: 13,
                            ),
                          ),
                          subtitle: Text(
                            '${log['userId'] ?? ''} • ${log['entityType'] ?? ''} ${log['entityId'] ?? ''}',
                          ),
                        );
                      },
                    ),
            ],
          ),
        ),
      ],
    );
  }
}
