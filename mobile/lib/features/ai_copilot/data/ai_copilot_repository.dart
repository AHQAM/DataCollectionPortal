import 'package:cloud_functions/cloud_functions.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../domain/ai_copilot_models.dart';

class AiCopilotRepository {
  final FirebaseFunctions? _functions;

  AiCopilotRepository(this._functions);

  Future<AiCopilotReply> askAssistant({
    required String prompt,
    required String lang,
    String? mode,
  }) async {
    final fn = _functions!.httpsCallable('askPortalAssistant');
    final result = await fn.call<dynamic>({
      'prompt': prompt,
      'lang': lang,
      if (mode != null && mode.isNotEmpty) 'mode': mode,
    });
    return AiCopilotReply.fromMap(
      Map<String, dynamic>.from(result.data as Map),
    );
  }
}

final aiCopilotRepositoryProvider = Provider<AiCopilotRepository>((ref) {
  return AiCopilotRepository(FirebaseFunctions.instance);
});
