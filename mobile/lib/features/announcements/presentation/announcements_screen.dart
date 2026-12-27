import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/constants/app_constants.dart';
import '../data/announcements_repository.dart';
import '../domain/announcement_model.dart';

class AnnouncementsScreen extends ConsumerStatefulWidget {
  const AnnouncementsScreen({super.key});

  @override
  ConsumerState<AnnouncementsScreen> createState() =>
      _AnnouncementsScreenState();
}

class _AnnouncementsScreenState extends ConsumerState<AnnouncementsScreen> {
  String? _busyId;

  Future<void> _acknowledge(AnnouncementModel ann, bool isArabic) async {
    setState(() => _busyId = ann.announcementId);
    try {
      await ref
          .read(announcementsRepositoryProvider)
          .acknowledgeAnnouncement(ann.announcementId);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            backgroundColor: AppConstants.successColor,
            content: Text(
              isArabic
                  ? 'تم تسجيل إقرار القراءة بنجاح.'
                  : 'Read acknowledgement recorded.',
            ),
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            backgroundColor: AppConstants.errorColor,
            content: Text(e.toString()),
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _busyId = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isArabic = Localizations.localeOf(context).languageCode == 'ar';
    final annAsync = ref.watch(publishedAnnouncementsProvider);
    final ackIds =
        ref.watch(myAcknowledgedAnnouncementIdsProvider).value ?? <String>{};

    return Scaffold(
      appBar: AppBar(
        title: Text(isArabic ? 'التعميمات والسياسات' : 'Company Hub'),
        backgroundColor: AppConstants.primaryColor,
        foregroundColor: Colors.white,
      ),
      body: annAsync.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (err, _) => Center(child: Text(err.toString())),
        data: (items) {
          if (items.isEmpty) {
            return Center(
              child: Text(
                isArabic
                    ? 'لا توجد تعميمات منشورة حالياً.'
                    : 'No published announcements yet.',
              ),
            );
          }
          return ListView.separated(
            padding: const EdgeInsets.all(16),
            itemCount: items.length,
            separatorBuilder: (_, _) => const SizedBox(height: 12),
            itemBuilder: (context, idx) {
              final ann = items[idx];
              final isAcked = ackIds.contains(ann.announcementId);
              final isUrgent = ann.priority == 'URGENT';

              return Card(
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(14),
                  side: BorderSide(
                    color: isUrgent
                        ? Colors.red.shade300
                        : ann.isPinned
                        ? Colors.purple.shade200
                        : Colors.grey.shade200,
                  ),
                ),
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Wrap(
                        spacing: 6,
                        children: [
                          if (ann.isPinned)
                            Chip(
                              label: Text(
                                isArabic ? 'مثبّت' : 'Pinned',
                                style: const TextStyle(fontSize: 11),
                              ),
                              backgroundColor: Colors.purple.shade50,
                            ),
                          Chip(
                            label: Text(
                              ann.priority,
                              style: const TextStyle(fontSize: 11),
                            ),
                            backgroundColor: isUrgent
                                ? Colors.red.shade50
                                : Colors.blue.shade50,
                          ),
                          Chip(
                            label: Text(
                              ann.category,
                              style: const TextStyle(fontSize: 11),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      Text(
                        ann.localizedTitle(isArabic),
                        style: const TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        ann.localizedBody(isArabic),
                        style: TextStyle(color: Colors.grey.shade800),
                      ),
                      if (ann.requireAcknowledgement) ...[
                        const SizedBox(height: 12),
                        if (isAcked)
                          Row(
                            children: [
                              const Icon(
                                Icons.check_circle,
                                color: AppConstants.successColor,
                                size: 18,
                              ),
                              const SizedBox(width: 6),
                              Text(
                                isArabic ? 'تم تأكيد القراءة' : 'Acknowledged',
                                style: const TextStyle(
                                  color: AppConstants.successColor,
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                            ],
                          )
                        else
                          ElevatedButton.icon(
                            onPressed: _busyId == ann.announcementId
                                ? null
                                : () => _acknowledge(ann, isArabic),
                            style: ElevatedButton.styleFrom(
                              backgroundColor: AppConstants.primaryColor,
                              foregroundColor: Colors.white,
                            ),
                            icon: const Icon(Icons.done_all, size: 18),
                            label: Text(
                              isArabic
                                  ? 'أقرّ بأنني قرأت هذا التعميم'
                                  : 'I have read and understood',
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
    );
  }
}
