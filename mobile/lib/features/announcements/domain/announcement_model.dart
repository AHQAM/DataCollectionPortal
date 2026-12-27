import 'package:cloud_firestore/cloud_firestore.dart';

DateTime? _parseTs(dynamic value) {
  if (value is Timestamp) return value.toDate();
  if (value is String && value.isNotEmpty) return DateTime.tryParse(value);
  return null;
}

class AnnouncementModel {
  final String announcementId;
  final String titleAr;
  final String titleEn;
  final String bodyAr;
  final String bodyEn;
  final String category;
  final String priority;
  final String status;
  final bool isPinned;
  final bool requireAcknowledgement;
  final String? attachmentUrl;
  final String? attachmentName;
  final int ackCount;
  final DateTime? publishedAt;

  const AnnouncementModel({
    required this.announcementId,
    required this.titleAr,
    required this.titleEn,
    required this.bodyAr,
    required this.bodyEn,
    required this.category,
    required this.priority,
    required this.status,
    required this.isPinned,
    required this.requireAcknowledgement,
    this.attachmentUrl,
    this.attachmentName,
    this.ackCount = 0,
    this.publishedAt,
  });

  factory AnnouncementModel.fromFirestore(
    String id,
    Map<String, dynamic> data,
  ) {
    final arTitle = (data['titleAr'] ?? id).toString();
    final arBody = (data['bodyAr'] ?? '').toString();
    return AnnouncementModel(
      announcementId: (data['announcementId'] ?? id).toString(),
      titleAr: arTitle,
      titleEn: (data['titleEn'] ?? arTitle).toString(),
      bodyAr: arBody,
      bodyEn: (data['bodyEn'] ?? arBody).toString(),
      category: (data['category'] ?? 'GENERAL').toString(),
      priority: (data['priority'] ?? 'INFO').toString(),
      status: (data['status'] ?? 'Published').toString(),
      isPinned: data['isPinned'] == true,
      requireAcknowledgement: data['requireAcknowledgement'] == true,
      attachmentUrl: data['attachmentUrl']?.toString(),
      attachmentName: data['attachmentName']?.toString(),
      ackCount: data['ackCount'] is num ? (data['ackCount'] as num).toInt() : 0,
      publishedAt: _parseTs(data['publishedAt'] ?? data['createdAt']),
    );
  }

  String localizedTitle(bool isArabic) =>
      isArabic ? titleAr : (titleEn.isNotEmpty ? titleEn : titleAr);

  String localizedBody(bool isArabic) =>
      isArabic ? bodyAr : (bodyEn.isNotEmpty ? bodyEn : bodyAr);
}
