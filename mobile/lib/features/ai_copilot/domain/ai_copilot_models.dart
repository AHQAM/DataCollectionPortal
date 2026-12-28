class AiCopilotAction {
  final String type; // 'navigate' | 'copy_text'
  final String labelAr;
  final String labelEn;
  final String? targetTab;
  final String? copyText;

  const AiCopilotAction({
    required this.type,
    required this.labelAr,
    required this.labelEn,
    this.targetTab,
    this.copyText,
  });

  String localizedLabel(bool isArabic) => isArabic ? labelAr : labelEn;

  factory AiCopilotAction.fromMap(Map<String, dynamic> map) {
    return AiCopilotAction(
      type: (map['type'] ?? 'navigate').toString(),
      labelAr: (map['labelAr'] ?? '').toString(),
      labelEn: (map['labelEn'] ?? '').toString(),
      targetTab: map['targetTab']?.toString(),
      copyText: map['copyText']?.toString(),
    );
  }
}

class AiCopilotReply {
  final bool ok;
  final String provider;
  final String model;
  final String mode;
  final String answer;
  final List<AiCopilotAction> actions;

  const AiCopilotReply({
    required this.ok,
    required this.provider,
    required this.model,
    required this.mode,
    required this.answer,
    this.actions = const [],
  });

  factory AiCopilotReply.fromMap(Map<String, dynamic> map) {
    final rawActions = map['actions'];
    final parsedActions = rawActions is List
        ? rawActions
              .whereType<Map>()
              .map(
                (item) =>
                    AiCopilotAction.fromMap(Map<String, dynamic>.from(item)),
              )
              .toList()
        : <AiCopilotAction>[];

    return AiCopilotReply(
      ok: map['ok'] == true,
      provider: (map['provider'] ?? 'portal-smart-engine').toString(),
      model: (map['model'] ?? 'built-in-v4').toString(),
      mode: (map['mode'] ?? 'general').toString(),
      answer: (map['answer'] ?? '').toString(),
      actions: parsedActions,
    );
  }
}

class AiChatMessage {
  final String id;
  final bool isUser;
  final String text;
  final String? provider;
  final String? model;
  final List<AiCopilotAction> actions;

  const AiChatMessage({
    required this.id,
    required this.isUser,
    required this.text,
    this.provider,
    this.model,
    this.actions = const [],
  });
}
