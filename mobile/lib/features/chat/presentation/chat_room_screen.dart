import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';

import '../../../core/constants/app_constants.dart';
import '../../auth/presentation/auth_controller.dart';
import '../data/chat_repository.dart';
import '../domain/chat_models.dart';

class ChatRoomScreen extends ConsumerStatefulWidget {
  final String channelId;
  final String? title;
  final ChatChannelModel? channel;

  const ChatRoomScreen({
    super.key,
    required this.channelId,
    this.title,
    this.channel,
  });

  @override
  ConsumerState<ChatRoomScreen> createState() => _ChatRoomScreenState();
}

class _ChatRoomScreenState extends ConsumerState<ChatRoomScreen> {
  final TextEditingController _msgCtrl = TextEditingController();
  final ScrollController _scrollCtrl = ScrollController();
  final List<ChatMessageModel> _optimisticMessages = [];
  ChatMessageReply? _replyTo;
  bool _uploading = false;

  @override
  void dispose() {
    _msgCtrl.dispose();
    _scrollCtrl.dispose();
    super.dispose();
  }

  Future<void> _sendText() async {
    final text = _msgCtrl.text.trim();
    if (text.isEmpty) return;

    final user = ref.read(authControllerProvider).value;
    final uid = user?.uid ?? '';
    final clientMessageId =
        'msg_${DateTime.now().millisecondsSinceEpoch}_${text.hashCode.abs()}';
    final replySnapshot = _replyTo;

    // Instant 0ms optimistic bubble (never blocks the send button)
    setState(() {
      _optimisticMessages.add(
        ChatMessageModel(
          messageId: clientMessageId,
          channelId: widget.channelId,
          senderId: uid,
          senderNameAr: 'أنت',
          senderNameEn: 'You',
          senderRole: user?.role ?? 'REP',
          text: text,
          replyTo: replySnapshot,
          createdAt: DateTime.now(),
        ),
      );
      _replyTo = null;
    });
    _msgCtrl.clear();
    _scrollBottom();

    try {
      await ref
          .read(chatRepositoryProvider)
          .sendChatMessage(
            channelId: widget.channelId,
            clientMessageId: clientMessageId,
            text: text,
            replyTo: replySnapshot,
          );
    } catch (e) {
      if (mounted) {
        setState(() {
          _optimisticMessages.removeWhere(
            (m) => m.messageId == clientMessageId,
          );
        });
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            backgroundColor: AppConstants.errorColor,
            content: Text(e.toString()),
          ),
        );
      }
    }
  }

  Future<void> _pickAndSendPhoto(bool isArabic) async {
    final user = ref.read(authControllerProvider).value;
    if (user == null || _uploading) return;

    final picker = ImagePicker();
    final picked = await picker.pickImage(
      source: ImageSource.gallery,
      imageQuality: 75,
    );
    if (picked == null) return;

    setState(() => _uploading = true);
    try {
      final uploaded = await ref
          .read(chatRepositoryProvider)
          .uploadChatPhoto(
            channelId: widget.channelId,
            userId: user.uid,
            file: File(picked.path),
          );
      await ref
          .read(chatRepositoryProvider)
          .sendChatMessage(
            channelId: widget.channelId,
            text: _msgCtrl.text.trim(),
            attachmentUrl: uploaded['url'],
            attachmentName: uploaded['name'],
            attachmentType: uploaded['type'],
            replyTo: _replyTo,
          );
      _msgCtrl.clear();
      setState(() => _replyTo = null);
      _scrollBottom();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            backgroundColor: AppConstants.errorColor,
            content: Text(
              isArabic ? 'تعذر رفع الصورة: $e' : 'Upload failed: $e',
            ),
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _uploading = false);
    }
  }

  Future<void> _openMembersSheet(
    BuildContext context,
    bool isArabic,
    ChatChannelModel channel,
  ) async {
    final directory =
        ref.read(chatDirectoryProvider).value?.directory ??
        const <ChatDirectoryMember>[];
    final memberSet = Set<String>.from(channel.memberIds);

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (modalCtx, setModalState) => DraggableScrollableSheet(
          initialChildSize: 0.65,
          expand: false,
          builder: (_, scrollCtrl) => Column(
            children: [
              Padding(
                padding: const EdgeInsets.all(16),
                child: Text(
                  isArabic ? 'إدارة أعضاء القناة' : 'Manage Channel Members',
                  style: const TextStyle(
                    fontWeight: FontWeight.bold,
                    fontSize: 16,
                  ),
                ),
              ),
              Expanded(
                child: ListView.separated(
                  controller: scrollCtrl,
                  itemCount: directory.length,
                  separatorBuilder: (_, _) => const Divider(height: 1),
                  itemBuilder: (_, idx) {
                    final m = directory[idx];
                    final isMember = memberSet.contains(m.userId);
                    final isOwner = m.userId == channel.createdBy;
                    return ListTile(
                      title: Text(m.localizedName(isArabic)),
                      subtitle: Text(m.localizedSubtitle(isArabic)),
                      trailing: isOwner
                          ? Chip(label: Text(isArabic ? 'المنشئ' : 'Owner'))
                          : TextButton(
                              onPressed: () async {
                                if (isMember) {
                                  await ref
                                      .read(chatRepositoryProvider)
                                      .updateChatChannelMembers(
                                        channelId: channel.channelId,
                                        removeUserIds: [m.userId],
                                      );
                                  setModalState(
                                    () => memberSet.remove(m.userId),
                                  );
                                } else {
                                  await ref
                                      .read(chatRepositoryProvider)
                                      .updateChatChannelMembers(
                                        channelId: channel.channelId,
                                        addUserIds: [m.userId],
                                      );
                                  setModalState(() => memberSet.add(m.userId));
                                }
                              },
                              child: Text(
                                isMember
                                    ? (isArabic ? 'إزالة' : 'Remove')
                                    : (isArabic ? 'إضافة' : 'Add'),
                              ),
                            ),
                    );
                  },
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  void _scrollBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scrollCtrl.hasClients) {
        _scrollCtrl.animateTo(
          _scrollCtrl.position.maxScrollExtent,
          duration: const Duration(milliseconds: 220),
          curve: Curves.easeOut,
        );
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final isArabic = Localizations.localeOf(context).languageCode == 'ar';
    final user = ref.watch(authControllerProvider).value;
    final uid = user?.uid ?? '';
    final isAdmin = user?.role == 'ADMIN';
    final messagesAsync = ref.watch(channelMessagesProvider(widget.channelId));

    final ch = widget.channel;
    final canManageMembers =
        ch != null &&
        ch.type == 'CHANNEL' &&
        (isAdmin || ch.createdBy == uid || ch.adminIds.contains(uid));

    return Scaffold(
      appBar: AppBar(
        title: Text(
          widget.title ??
              (widget.channelId == 'general'
                  ? (isArabic
                        ? 'القناة العامة للشركة'
                        : 'General Company Channel')
                  : widget.channelId),
        ),
        backgroundColor: AppConstants.primaryColor,
        foregroundColor: Colors.white,
        actions: [
          if (canManageMembers)
            IconButton(
              icon: const Icon(Icons.group_add_outlined),
              tooltip: isArabic ? 'إدارة الأعضاء' : 'Manage Members',
              onPressed: () => _openMembersSheet(context, isArabic, ch),
            ),
        ],
      ),
      body: Column(
        children: [
          Expanded(
            child: messagesAsync.when(
              loading: () => const Center(child: CircularProgressIndicator()),
              error: (e, _) => Center(child: Text(e.toString())),
              data: (persistedMessages) {
                final persistedIds = persistedMessages
                    .map((m) => m.messageId)
                    .toSet();
                final pending = _optimisticMessages
                    .where((m) => !persistedIds.contains(m.messageId))
                    .toList();
                final messages = [...persistedMessages, ...pending];

                if (messages.isEmpty) {
                  return Center(
                    child: Text(
                      isArabic
                          ? 'لا توجد رسائل بعد. ابدأ المحادثة!'
                          : 'No messages yet. Say hello!',
                      style: TextStyle(color: Colors.grey.shade600),
                    ),
                  );
                }
                return ListView.separated(
                  controller: _scrollCtrl,
                  padding: const EdgeInsets.all(14),
                  itemCount: messages.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 10),
                  itemBuilder: (context, idx) {
                    final msg = messages[idx];
                    final isMine = msg.senderId == uid;
                    final sender = msg.localizedSender(isArabic);
                    return Align(
                      alignment: isMine
                          ? AlignmentDirectional.centerEnd
                          : AlignmentDirectional.centerStart,
                      child: GestureDetector(
                        onLongPress: () {
                          setState(() {
                            _replyTo = ChatMessageReply(
                              messageId: msg.messageId,
                              senderName: sender,
                              textPreview: msg.text.isNotEmpty
                                  ? msg.text
                                  : (msg.attachmentName ?? 'Attachment'),
                            );
                          });
                        },
                        child: Container(
                          constraints: BoxConstraints(
                            maxWidth: MediaQuery.of(context).size.width * 0.8,
                          ),
                          padding: const EdgeInsets.all(11),
                          decoration: BoxDecoration(
                            color: isMine
                                ? AppConstants.primaryColor
                                : Colors.grey.shade100,
                            borderRadius: BorderRadius.circular(14),
                            border: isMine
                                ? null
                                : Border.all(color: Colors.grey.shade300),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                sender,
                                style: TextStyle(
                                  fontSize: 11,
                                  fontWeight: FontWeight.bold,
                                  color: isMine
                                      ? Colors.amber.shade200
                                      : Colors.indigo.shade700,
                                ),
                              ),
                              if (msg.replyTo != null) ...[
                                const SizedBox(height: 4),
                                Container(
                                  padding: const EdgeInsets.all(6),
                                  decoration: BoxDecoration(
                                    color: isMine
                                        ? Colors.white.withValues(alpha: 0.14)
                                        : Colors.indigo.shade50,
                                    borderRadius: BorderRadius.circular(8),
                                  ),
                                  child: Text(
                                    '${msg.replyTo!.senderName}: ${msg.replyTo!.textPreview}',
                                    maxLines: 2,
                                    overflow: TextOverflow.ellipsis,
                                    style: TextStyle(
                                      fontSize: 11,
                                      color: isMine
                                          ? Colors.white70
                                          : Colors.black87,
                                    ),
                                  ),
                                ),
                              ],
                              if (msg.isImageAttachment) ...[
                                const SizedBox(height: 6),
                                ClipRRect(
                                  borderRadius: BorderRadius.circular(10),
                                  child: Image.network(
                                    msg.attachmentUrl!,
                                    height: 180,
                                    fit: BoxFit.cover,
                                  ),
                                ),
                              ],
                              if (msg.text.isNotEmpty) ...[
                                const SizedBox(height: 4),
                                Text(
                                  msg.text,
                                  style: TextStyle(
                                    color: isMine
                                        ? Colors.white
                                        : Colors.black87,
                                    fontSize: 14,
                                    height: 1.4,
                                  ),
                                ),
                              ],
                            ],
                          ),
                        ),
                      ),
                    );
                  },
                );
              },
            ),
          ),
          if (_replyTo != null)
            Container(
              color: Colors.indigo.shade50,
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
              child: Row(
                children: [
                  Expanded(
                    child: Text(
                      '${isArabic ? "رد على" : "Replying to"} ${_replyTo!.senderName}: ${_replyTo!.textPreview}',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontSize: 12),
                    ),
                  ),
                  IconButton(
                    icon: const Icon(Icons.close, size: 16),
                    onPressed: () => setState(() => _replyTo = null),
                  ),
                ],
              ),
            ),
          SafeArea(
            top: false,
            child: Container(
              padding: const EdgeInsets.fromLTRB(8, 8, 8, 10),
              decoration: BoxDecoration(
                color: Colors.white,
                border: Border(top: BorderSide(color: Colors.grey.shade200)),
              ),
              child: Row(
                children: [
                  IconButton(
                    onPressed: _uploading
                        ? null
                        : () => _pickAndSendPhoto(isArabic),
                    icon: _uploading
                        ? const SizedBox(
                            width: 18,
                            height: 18,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          )
                        : const Icon(Icons.photo_library_outlined),
                    tooltip: isArabic ? 'إرسال صورة' : 'Send photo',
                  ),
                  Expanded(
                    child: TextField(
                      controller: _msgCtrl,
                      textInputAction: TextInputAction.send,
                      onSubmitted: (_) => _sendText(),
                      decoration: InputDecoration(
                        hintText: isArabic
                            ? 'اكتب رسالة...'
                            : 'Type a message...',
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                        isDense: true,
                        contentPadding: const EdgeInsets.symmetric(
                          horizontal: 12,
                          vertical: 10,
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: 6),
                  IconButton.filled(
                    onPressed: _sendText,
                    icon: const Icon(Icons.send),
                    tooltip: isArabic ? 'إرسال' : 'Send',
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
