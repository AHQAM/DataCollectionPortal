import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/constants/app_constants.dart';
import '../../auth/presentation/auth_controller.dart';
import '../data/chat_repository.dart';
import '../domain/chat_models.dart';
import 'chat_room_screen.dart';

class ChatHubScreen extends ConsumerStatefulWidget {
  final bool embedded;
  const ChatHubScreen({super.key, this.embedded = false});

  @override
  ConsumerState<ChatHubScreen> createState() => _ChatHubScreenState();
}

class _ChatHubScreenState extends ConsumerState<ChatHubScreen> {
  String _search = '';

  Future<void> _openDmPicker(
    BuildContext context,
    bool isArabic,
    String currentUid,
    List<ChatDirectoryMember> directory,
  ) async {
    final colleagues = directory.where((m) => m.userId != currentUid).toList();
    String query = '';

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (sheetCtx) {
        return StatefulBuilder(
          builder: (ctx, setModalState) {
            final filtered = colleagues.where((c) {
              if (query.trim().isEmpty) return true;
              final q = query.trim().toLowerCase();
              return c.userNameAr.toLowerCase().contains(q) ||
                  c.userNameEn.toLowerCase().contains(q) ||
                  c.role.toLowerCase().contains(q);
            }).toList();

            return DraggableScrollableSheet(
              initialChildSize: 0.72,
              minChildSize: 0.45,
              maxChildSize: 0.92,
              expand: false,
              builder: (_, scrollCtrl) => Column(
                children: [
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
                    child: Row(
                      children: [
                        const Icon(Icons.person_search, color: Colors.indigo),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            isArabic
                                ? 'اختر موظفاً للمحادثة المباشرة'
                                : 'Pick a Colleague for Direct Chat',
                            style: const TextStyle(
                              fontWeight: FontWeight.bold,
                              fontSize: 15,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 16,
                      vertical: 6,
                    ),
                    child: TextField(
                      onChanged: (v) => setModalState(() => query = v),
                      decoration: InputDecoration(
                        prefixIcon: const Icon(Icons.search, size: 18),
                        hintText: isArabic
                            ? 'ابحث بالاسم...'
                            : 'Search name...',
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                        isDense: true,
                      ),
                    ),
                  ),
                  Expanded(
                    child: filtered.isEmpty
                        ? Center(
                            child: Text(
                              isArabic
                                  ? 'لا يوجد موظفون متاحون.'
                                  : 'No colleagues available.',
                            ),
                          )
                        : ListView.separated(
                            controller: scrollCtrl,
                            itemCount: filtered.length,
                            separatorBuilder: (_, _) =>
                                const Divider(height: 1),
                            itemBuilder: (_, idx) {
                              final col = filtered[idx];
                              return ListTile(
                                leading: CircleAvatar(
                                  backgroundColor: Colors.indigo.shade50,
                                  child: Text(
                                    col
                                        .localizedName(isArabic)
                                        .substring(0, 1)
                                        .toUpperCase(),
                                    style: TextStyle(
                                      color: Colors.indigo.shade800,
                                      fontWeight: FontWeight.bold,
                                    ),
                                  ),
                                ),
                                title: Text(
                                  col.localizedName(isArabic),
                                  style: const TextStyle(
                                    fontWeight: FontWeight.bold,
                                    fontSize: 14,
                                  ),
                                ),
                                subtitle: Text(col.localizedSubtitle(isArabic)),
                                trailing: const Icon(Icons.chat_bubble_outline),
                                onTap: () async {
                                  Navigator.of(sheetCtx).pop();
                                  final chId = await ref
                                      .read(chatRepositoryProvider)
                                      .startDirectChat(col.userId);
                                  if (context.mounted && chId.isNotEmpty) {
                                    Navigator.of(context).push(
                                      MaterialPageRoute<void>(
                                        builder: (_) => ChatRoomScreen(
                                          channelId: chId,
                                          title: col.localizedName(isArabic),
                                        ),
                                      ),
                                    );
                                  }
                                },
                              );
                            },
                          ),
                  ),
                ],
              ),
            );
          },
        );
      },
    );
  }

  Future<void> _openCreateChannelSheet(
    BuildContext context,
    bool isArabic,
    String currentUid,
    List<ChatDirectoryMember> directory,
  ) async {
    final nameArCtrl = TextEditingController();
    final nameEnCtrl = TextEditingController();
    final descCtrl = TextEditingController();
    final selectedIds = <String>{};
    bool creating = false;

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (sheetCtx) {
        return StatefulBuilder(
          builder: (ctx, setModalState) {
            final others = directory
                .where((m) => m.userId != currentUid)
                .toList();
            return Padding(
              padding: EdgeInsets.fromLTRB(
                16,
                16,
                16,
                MediaQuery.of(ctx).viewInsets.bottom + 16,
              ),
              child: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      isArabic
                          ? 'إنشاء قناة عمل جديدة'
                          : 'Create Team Chat Channel',
                      style: const TextStyle(
                        fontWeight: FontWeight.bold,
                        fontSize: 16,
                      ),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: nameArCtrl,
                      decoration: InputDecoration(
                        labelText: isArabic
                            ? 'اسم القناة (عربي)'
                            : 'Channel Name (Arabic)',
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                        isDense: true,
                      ),
                    ),
                    const SizedBox(height: 10),
                    TextField(
                      controller: nameEnCtrl,
                      decoration: InputDecoration(
                        labelText: isArabic
                            ? 'اسم القناة (إنجليزي - اختياري)'
                            : 'Channel Name (English)',
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                        isDense: true,
                      ),
                    ),
                    const SizedBox(height: 10),
                    TextField(
                      controller: descCtrl,
                      decoration: InputDecoration(
                        labelText: isArabic ? 'وصف مختصر' : 'Description',
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                        isDense: true,
                      ),
                    ),
                    const SizedBox(height: 12),
                    Text(
                      isArabic
                          ? 'أعضاء القناة (${selectedIds.length} محدد)'
                          : 'Channel Members (${selectedIds.length} selected)',
                      style: const TextStyle(
                        fontWeight: FontWeight.bold,
                        fontSize: 13,
                      ),
                    ),
                    const SizedBox(height: 6),
                    ConstrainedBox(
                      constraints: const BoxConstraints(maxHeight: 200),
                      child: ListView.builder(
                        shrinkWrap: true,
                        itemCount: others.length,
                        itemBuilder: (_, idx) {
                          final m = others[idx];
                          final checked = selectedIds.contains(m.userId);
                          return CheckboxListTile(
                            dense: true,
                            value: checked,
                            title: Text(m.localizedName(isArabic)),
                            subtitle: Text(m.localizedSubtitle(isArabic)),
                            onChanged: (val) {
                              setModalState(() {
                                if (val == true) {
                                  selectedIds.add(m.userId);
                                } else {
                                  selectedIds.remove(m.userId);
                                }
                              });
                            },
                          );
                        },
                      ),
                    ),
                    const SizedBox(height: 12),
                    SizedBox(
                      width: double.infinity,
                      child: FilledButton.icon(
                        onPressed: creating
                            ? null
                            : () async {
                                if (nameArCtrl.text.trim().isEmpty) return;
                                setModalState(() => creating = true);
                                try {
                                  final chId = await ref
                                      .read(chatRepositoryProvider)
                                      .createChatChannel(
                                        nameAr: nameArCtrl.text.trim(),
                                        nameEn: nameEnCtrl.text.trim(),
                                        description: descCtrl.text.trim(),
                                        memberIds: selectedIds.toList(),
                                      );
                                  if (sheetCtx.mounted) {
                                    Navigator.of(sheetCtx).pop();
                                  }
                                  if (context.mounted && chId.isNotEmpty) {
                                    Navigator.of(context).push(
                                      MaterialPageRoute<void>(
                                        builder: (_) => ChatRoomScreen(
                                          channelId: chId,
                                          title: nameArCtrl.text.trim(),
                                        ),
                                      ),
                                    );
                                  }
                                } finally {
                                  if (sheetCtx.mounted) {
                                    setModalState(() => creating = false);
                                  }
                                }
                              },
                        icon: const Icon(Icons.add),
                        label: Text(
                          isArabic ? 'إنشاء القناة' : 'Create Channel',
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            );
          },
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final isArabic = Localizations.localeOf(context).languageCode == 'ar';
    final user = ref.watch(authControllerProvider).value;
    final currentUid = user?.uid ?? '';
    final isAdmin = user?.role == 'ADMIN';
    final dirAsync = ref.watch(chatDirectoryProvider);
    final channelsAsync = ref.watch(myChatChannelsProvider);

    final directory =
        dirAsync.value?.directory ?? const <ChatDirectoryMember>[];
    final canCreate = isAdmin || (dirAsync.value?.canCreateChannels ?? false);

    return Scaffold(
      appBar: AppBar(
        automaticallyImplyLeading: !widget.embedded,
        title: Text(isArabic ? 'المراسلات الداخلية' : 'Internal Chat'),
        backgroundColor: AppConstants.primaryColor,
        foregroundColor: Colors.white,
        actions: [
          IconButton(
            icon: const Icon(Icons.person_add_alt_1_outlined),
            tooltip: isArabic ? 'محادثة مع موظف' : 'New Direct Chat',
            onPressed: () =>
                _openDmPicker(context, isArabic, currentUid, directory),
          ),
          if (canCreate)
            IconButton(
              icon: const Icon(Icons.group_add_outlined),
              tooltip: isArabic ? 'إنشاء قناة جديدة' : 'Create Channel',
              onPressed: () => _openCreateChannelSheet(
                context,
                isArabic,
                currentUid,
                directory,
              ),
            ),
          IconButton(
            icon: const Icon(Icons.auto_awesome),
            tooltip: isArabic ? 'المساعد الذكي' : 'Ask AI',
            onPressed: () => context.push('/ai-copilot'),
          ),
        ],
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 10, 12, 8),
            child: TextField(
              onChanged: (v) => setState(() => _search = v),
              decoration: InputDecoration(
                prefixIcon: const Icon(Icons.search, size: 18),
                hintText: isArabic
                    ? 'ابحث في القنوات والرسائل المباشرة...'
                    : 'Search channels & direct messages...',
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                ),
                isDense: true,
              ),
            ),
          ),
          Expanded(
            child: channelsAsync.when(
              loading: () => const Center(child: CircularProgressIndicator()),
              error: (e, _) => Center(child: Text(e.toString())),
              data: (channels) {
                final list = channels.isNotEmpty
                    ? channels
                    : [
                        ChatChannelModel(
                          channelId: 'general',
                          type: 'GENERAL',
                          nameAr: 'القناة العامة للشركة',
                          nameEn: 'General Company Channel',
                          description: isArabic
                              ? 'تواصل جميع موظفي الشركة'
                              : 'Company-wide channel',
                        ),
                      ];

                final q = _search.trim().toLowerCase();
                final filtered = q.isEmpty
                    ? list
                    : list
                          .where(
                            (ch) => ch
                                .displayName(currentUid, isArabic, directory)
                                .toLowerCase()
                                .contains(q),
                          )
                          .toList();

                return ListView.separated(
                  itemCount: filtered.length,
                  separatorBuilder: (_, _) => const Divider(height: 1),
                  itemBuilder: (context, idx) {
                    final ch = filtered[idx];
                    final title = ch.displayName(
                      currentUid,
                      isArabic,
                      directory,
                    );
                    final isGeneral = ch.type == 'GENERAL';
                    final isDm = ch.type == 'DM';

                    return ListTile(
                      leading: CircleAvatar(
                        backgroundColor: isGeneral
                            ? Colors.indigo.shade600
                            : isDm
                            ? Colors.teal.shade50
                            : Colors.purple.shade50,
                        foregroundColor: isGeneral
                            ? Colors.white
                            : isDm
                            ? Colors.teal.shade800
                            : Colors.purple.shade800,
                        child: Icon(
                          isGeneral
                              ? Icons.public
                              : isDm
                              ? Icons.person
                              : Icons.tag,
                          size: 20,
                        ),
                      ),
                      title: Text(
                        title,
                        style: const TextStyle(
                          fontWeight: FontWeight.bold,
                          fontSize: 14.5,
                        ),
                      ),
                      subtitle: Text(
                        ch.lastMessageText.isNotEmpty
                            ? ch.lastMessageText
                            : (isGeneral
                                  ? (isArabic
                                        ? 'القناة العامة لجميع الموظفين'
                                        : 'Open company-wide channel')
                                  : isDm
                                  ? (isArabic
                                        ? 'محادثة مباشرة خاصة'
                                        : 'Private direct message')
                                  : '${ch.memberIds.length} ${isArabic ? "أعضاء" : "members"}'),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                      trailing: const Icon(Icons.chevron_right, size: 18),
                      onTap: () {
                        Navigator.of(context).push(
                          MaterialPageRoute<void>(
                            builder: (_) => ChatRoomScreen(
                              channelId: ch.channelId,
                              title: title,
                              channel: ch,
                            ),
                          ),
                        );
                      },
                    );
                  },
                );
              },
            ),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () =>
            _openDmPicker(context, isArabic, currentUid, directory),
        icon: const Icon(Icons.chat),
        label: Text(isArabic ? 'محادثة جديدة' : 'New Chat'),
      ),
    );
  }
}
