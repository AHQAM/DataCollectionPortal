class ChatDirectoryMember {
  final String userId;
  final String userNameAr;
  final String userNameEn;
  final String role;
  final String? departmentId;
  final String? branchId;
  final String? jobTitleAr;
  final String? jobTitleEn;

  const ChatDirectoryMember({
    required this.userId,
    required this.userNameAr,
    required this.userNameEn,
    required this.role,
    this.departmentId,
    this.branchId,
    this.jobTitleAr,
    this.jobTitleEn,
  });

  String localizedName(bool isArabic) =>
      isArabic ? userNameAr : (userNameEn.isNotEmpty ? userNameEn : userNameAr);

  String localizedSubtitle(bool isArabic) {
    final title = isArabic ? jobTitleAr : (jobTitleEn ?? jobTitleAr);
    return (title != null && title.isNotEmpty) ? title : role;
  }

  factory ChatDirectoryMember.fromMap(Map<String, dynamic> map) {
    return ChatDirectoryMember(
      userId: (map['userId'] ?? '').toString(),
      userNameAr: (map['userNameAr'] ?? '').toString(),
      userNameEn: (map['userNameEn'] ?? map['userNameAr'] ?? '').toString(),
      role: (map['role'] ?? 'REP').toString(),
      departmentId: map['departmentId']?.toString(),
      branchId: map['branchId']?.toString(),
      jobTitleAr: map['jobTitleAr']?.toString(),
      jobTitleEn: map['jobTitleEn']?.toString(),
    );
  }
}

class ChatDirectoryResult {
  final String generalChannelId;
  final bool canCreateChannels;
  final List<ChatDirectoryMember> directory;

  const ChatDirectoryResult({
    required this.generalChannelId,
    required this.canCreateChannels,
    required this.directory,
  });
}

class ChatChannelModel {
  final String channelId;
  final String type; // 'GENERAL' | 'CHANNEL' | 'DM'
  final String nameAr;
  final String nameEn;
  final String description;
  final List<String> memberIds;
  final Map<String, Map<String, String>> memberNames;
  final List<String> adminIds;
  final bool isArchived;
  final String lastMessageText;
  final DateTime? lastMessageAt;
  final String? lastMessageSenderName;
  final String createdBy;

  const ChatChannelModel({
    required this.channelId,
    required this.type,
    required this.nameAr,
    required this.nameEn,
    this.description = '',
    this.memberIds = const [],
    this.memberNames = const {},
    this.adminIds = const [],
    this.isArchived = false,
    this.lastMessageText = '',
    this.lastMessageAt,
    this.lastMessageSenderName,
    this.createdBy = '',
  });

  String displayName(
    String currentUid,
    bool isArabic,
    List<ChatDirectoryMember> directory,
  ) {
    if (type == 'DM') {
      final otherId = memberIds.firstWhere(
        (id) => id != currentUid,
        orElse: () => '',
      );
      if (otherId.isNotEmpty) {
        final mapped = memberNames[otherId];
        if (mapped != null) {
          final label = isArabic ? mapped['ar'] : mapped['en'];
          if (label != null && label.isNotEmpty) return label;
        }
        for (final m in directory) {
          if (m.userId == otherId) return m.localizedName(isArabic);
        }
      }
    }
    return isArabic ? nameAr : (nameEn.isNotEmpty ? nameEn : nameAr);
  }

  factory ChatChannelModel.fromFirestore(String id, Map<String, dynamic> data) {
    final rawMemberNames = data['memberNames'];
    final parsedNames = <String, Map<String, String>>{};
    if (rawMemberNames is Map) {
      rawMemberNames.forEach((k, v) {
        if (v is Map) {
          parsedNames[k.toString()] = {
            'ar': (v['ar'] ?? '').toString(),
            'en': (v['en'] ?? v['ar'] ?? '').toString(),
          };
        }
      });
    }

    DateTime? parsedAt;
    final rawAt = data['lastMessageAt'] ?? data['createdAt'];
    if (rawAt is String) parsedAt = DateTime.tryParse(rawAt);

    return ChatChannelModel(
      channelId: (data['channelId'] ?? id).toString(),
      type: (data['type'] ?? 'CHANNEL').toString(),
      nameAr: (data['nameAr'] ?? id).toString(),
      nameEn: (data['nameEn'] ?? data['nameAr'] ?? id).toString(),
      description: (data['description'] ?? '').toString(),
      memberIds: (data['memberIds'] is List)
          ? (data['memberIds'] as List).map((e) => e.toString()).toList()
          : const [],
      memberNames: parsedNames,
      adminIds: (data['adminIds'] is List)
          ? (data['adminIds'] as List).map((e) => e.toString()).toList()
          : const [],
      isArchived: data['isArchived'] == true,
      lastMessageText: (data['lastMessageText'] ?? '').toString(),
      lastMessageAt: parsedAt,
      lastMessageSenderName: data['lastMessageSenderName']?.toString(),
      createdBy: (data['createdBy'] ?? '').toString(),
    );
  }
}

class ChatMessageReply {
  final String messageId;
  final String senderName;
  final String textPreview;

  const ChatMessageReply({
    required this.messageId,
    required this.senderName,
    required this.textPreview,
  });

  Map<String, dynamic> toMap() => {
    'messageId': messageId,
    'senderName': senderName,
    'textPreview': textPreview,
  };

  factory ChatMessageReply.fromMap(Map<String, dynamic> map) {
    return ChatMessageReply(
      messageId: (map['messageId'] ?? '').toString(),
      senderName: (map['senderName'] ?? '').toString(),
      textPreview: (map['textPreview'] ?? '').toString(),
    );
  }
}

class ChatMessageModel {
  final String messageId;
  final String channelId;
  final String senderId;
  final String senderNameAr;
  final String senderNameEn;
  final String senderRole;
  final String text;
  final String? attachmentUrl;
  final String? attachmentName;
  final String? attachmentType;
  final ChatMessageReply? replyTo;
  final DateTime? createdAt;

  const ChatMessageModel({
    required this.messageId,
    required this.channelId,
    required this.senderId,
    required this.senderNameAr,
    required this.senderNameEn,
    required this.senderRole,
    required this.text,
    this.attachmentUrl,
    this.attachmentName,
    this.attachmentType,
    this.replyTo,
    this.createdAt,
  });

  String localizedSender(bool isArabic) => isArabic
      ? senderNameAr
      : (senderNameEn.isNotEmpty ? senderNameEn : senderNameAr);

  bool get isImageAttachment =>
      attachmentUrl != null &&
      attachmentUrl!.isNotEmpty &&
      (attachmentType?.startsWith('image/') ?? false);

  factory ChatMessageModel.fromFirestore(String id, Map<String, dynamic> data) {
    ChatMessageReply? reply;
    if (data['replyTo'] is Map) {
      reply = ChatMessageReply.fromMap(
        Map<String, dynamic>.from(data['replyTo'] as Map),
      );
    }

    return ChatMessageModel(
      messageId: (data['messageId'] ?? id).toString(),
      channelId: (data['channelId'] ?? '').toString(),
      senderId: (data['senderId'] ?? '').toString(),
      senderNameAr: (data['senderNameAr'] ?? '').toString(),
      senderNameEn: (data['senderNameEn'] ?? data['senderNameAr'] ?? '')
          .toString(),
      senderRole: (data['senderRole'] ?? 'REP').toString(),
      text: (data['text'] ?? '').toString(),
      attachmentUrl: data['attachmentUrl']?.toString(),
      attachmentName: data['attachmentName']?.toString(),
      attachmentType: data['attachmentType']?.toString(),
      replyTo: reply,
      createdAt: data['createdAt'] is String
          ? DateTime.tryParse(data['createdAt'] as String)
          : null,
    );
  }
}
