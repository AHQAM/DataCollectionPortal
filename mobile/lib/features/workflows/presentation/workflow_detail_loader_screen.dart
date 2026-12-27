import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../data/workflows_repository.dart';
import 'workflow_detail_screen.dart';

class WorkflowDetailLoaderScreen extends ConsumerWidget {
  final String instanceId;

  const WorkflowDetailLoaderScreen({super.key, required this.instanceId});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final isArabic = Localizations.localeOf(context).languageCode == 'ar';
    final asyncInst = ref.watch(workflowInstanceByIdProvider(instanceId));

    return asyncInst.when(
      loading: () => Scaffold(
        appBar: AppBar(
          title: Text(isArabic ? 'جاري التحميل...' : 'Loading...'),
        ),
        body: const Center(child: CircularProgressIndicator()),
      ),
      error: (err, _) => Scaffold(
        appBar: AppBar(title: Text(isArabic ? 'خطأ' : 'Error')),
        body: Center(child: Text('$err')),
      ),
      data: (instance) {
        if (instance == null) {
          return Scaffold(
            appBar: AppBar(title: Text(instanceId)),
            body: Center(
              child: Text(
                isArabic ? 'لم يتم العثور على الطلب.' : 'Request not found.',
              ),
            ),
          );
        }
        return WorkflowDetailScreen(instance: instance);
      },
    );
  }
}
