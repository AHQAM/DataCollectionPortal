import 'package:cloud_firestore/cloud_firestore.dart';

DateTime? _parseTimestamp(dynamic value) {
  if (value is Timestamp) return value.toDate();
  if (value is String && value.isNotEmpty) return DateTime.tryParse(value);
  return null;
}

class ProcedureFieldOption {
  final String id;
  final String labelAr;
  final String labelEn;
  final String value;

  const ProcedureFieldOption({
    required this.id,
    required this.labelAr,
    required this.labelEn,
    required this.value,
  });

  factory ProcedureFieldOption.fromMap(Map<String, dynamic> map) {
    final val = (map['value'] ?? map['labelEn'] ?? map['labelAr'] ?? '')
        .toString();
    final ar = (map['labelAr'] ?? val).toString();
    final en = (map['labelEn'] ?? ar).toString();
    return ProcedureFieldOption(
      id: (map['id'] ?? val).toString(),
      labelAr: ar,
      labelEn: en,
      value: val,
    );
  }
}

class ProcedureFieldModel {
  final String fieldKey;
  final String labelAr;
  final String labelEn;
  final String fieldType;
  final bool isRequired;
  final List<ProcedureFieldOption> options;
  final int sortOrder;

  const ProcedureFieldModel({
    required this.fieldKey,
    required this.labelAr,
    required this.labelEn,
    required this.fieldType,
    required this.isRequired,
    this.options = const [],
    this.sortOrder = 0,
  });

  factory ProcedureFieldModel.fromMap(Map<String, dynamic> map) {
    final rawOpts = map['options'];
    final opts = rawOpts is List
        ? rawOpts
              .whereType<Map>()
              .map(
                (o) =>
                    ProcedureFieldOption.fromMap(Map<String, dynamic>.from(o)),
              )
              .toList()
        : <ProcedureFieldOption>[];
    final key = (map['fieldKey'] ?? '').toString();
    final ar = (map['labelAr'] ?? key).toString();
    return ProcedureFieldModel(
      fieldKey: key,
      labelAr: ar,
      labelEn: (map['labelEn'] ?? ar).toString(),
      fieldType: (map['fieldType'] ?? 'text').toString(),
      isRequired: map['isRequired'] == true,
      options: opts,
      sortOrder: map['sortOrder'] is int ? map['sortOrder'] as int : 0,
    );
  }

  String localizedLabel(bool isArabic) =>
      isArabic ? labelAr : (labelEn.isNotEmpty ? labelEn : labelAr);
}

class ApprovalStepModel {
  final int stepOrder;
  final String nameAr;
  final String nameEn;
  final String approverType;
  final int? slaHours;
  final bool allowReturnForEdit;
  final bool requireCommentOnReject;

  const ApprovalStepModel({
    required this.stepOrder,
    required this.nameAr,
    required this.nameEn,
    required this.approverType,
    this.slaHours,
    this.allowReturnForEdit = true,
    this.requireCommentOnReject = true,
  });

  factory ApprovalStepModel.fromMap(Map<String, dynamic> map) {
    return ApprovalStepModel(
      stepOrder: map['stepOrder'] is int ? map['stepOrder'] as int : 1,
      nameAr: (map['nameAr'] ?? 'مرحلة').toString(),
      nameEn: (map['nameEn'] ?? 'Step').toString(),
      approverType: (map['approverType'] ?? 'DIRECT_MANAGER').toString(),
      slaHours: map['slaHours'] is num
          ? (map['slaHours'] as num).toInt()
          : null,
      allowReturnForEdit: map['allowReturnForEdit'] != false,
      requireCommentOnReject: map['requireCommentOnReject'] != false,
    );
  }

  String localizedName(bool isArabic) =>
      isArabic ? nameAr : (nameEn.isNotEmpty ? nameEn : nameAr);
}

class ProcedureModel {
  final String procedureId;
  final String code;
  final String? departmentId;
  final String category;
  final String titleAr;
  final String titleEn;
  final String descriptionAr;
  final String descriptionEn;
  final String status;
  final List<ProcedureFieldModel> fields;
  final List<ApprovalStepModel> approvalSteps;

  const ProcedureModel({
    required this.procedureId,
    required this.code,
    this.departmentId,
    required this.category,
    required this.titleAr,
    required this.titleEn,
    this.descriptionAr = '',
    this.descriptionEn = '',
    required this.status,
    required this.fields,
    required this.approvalSteps,
  });

  factory ProcedureModel.fromFirestore(String id, Map<String, dynamic> data) {
    final rawFields = data['fields'] is List ? data['fields'] as List : [];
    final rawSteps = data['approvalSteps'] is List
        ? data['approvalSteps'] as List
        : [];
    final titleAr = (data['titleAr'] ?? id).toString();
    return ProcedureModel(
      procedureId: (data['procedureId'] ?? id).toString(),
      code: (data['code'] ?? id).toString(),
      departmentId: data['departmentId']?.toString(),
      category: (data['category'] ?? 'General').toString(),
      titleAr: titleAr,
      titleEn: (data['titleEn'] ?? titleAr).toString(),
      descriptionAr: (data['descriptionAr'] ?? '').toString(),
      descriptionEn: (data['descriptionEn'] ?? '').toString(),
      status: (data['status'] ?? 'Draft').toString(),
      fields:
          rawFields
              .whereType<Map>()
              .map(
                (f) =>
                    ProcedureFieldModel.fromMap(Map<String, dynamic>.from(f)),
              )
              .toList()
            ..sort((a, b) => a.sortOrder.compareTo(b.sortOrder)),
      approvalSteps: rawSteps
          .whereType<Map>()
          .map((s) => ApprovalStepModel.fromMap(Map<String, dynamic>.from(s)))
          .toList(),
    );
  }

  String localizedTitle(bool isArabic) =>
      isArabic ? titleAr : (titleEn.isNotEmpty ? titleEn : titleAr);

  String localizedDescription(bool isArabic) => isArabic
      ? descriptionAr
      : (descriptionEn.isNotEmpty ? descriptionEn : descriptionAr);
}

class ApprovalActionEntryModel {
  final int stepIndex;
  final String stepNameAr;
  final String stepNameEn;
  final String actorId;
  final String actorNameAr;
  final String actorNameEn;
  final String action;
  final String comment;
  final DateTime? timestamp;

  const ApprovalActionEntryModel({
    required this.stepIndex,
    required this.stepNameAr,
    required this.stepNameEn,
    required this.actorId,
    required this.actorNameAr,
    required this.actorNameEn,
    required this.action,
    this.comment = '',
    this.timestamp,
  });

  factory ApprovalActionEntryModel.fromMap(Map<String, dynamic> map) {
    return ApprovalActionEntryModel(
      stepIndex: map['stepIndex'] is int ? map['stepIndex'] as int : 0,
      stepNameAr: (map['stepNameAr'] ?? '').toString(),
      stepNameEn: (map['stepNameEn'] ?? '').toString(),
      actorId: (map['actorId'] ?? '').toString(),
      actorNameAr: (map['actorNameAr'] ?? '').toString(),
      actorNameEn: (map['actorNameEn'] ?? '').toString(),
      action: (map['action'] ?? 'SUBMITTED').toString(),
      comment: (map['comment'] ?? '').toString(),
      timestamp: _parseTimestamp(map['timestamp']),
    );
  }
}

class WorkflowCommentModel {
  final String commentId;
  final String authorId;
  final String authorNameAr;
  final String authorNameEn;
  final String text;
  final DateTime? createdAt;

  const WorkflowCommentModel({
    required this.commentId,
    required this.authorId,
    required this.authorNameAr,
    required this.authorNameEn,
    required this.text,
    this.createdAt,
  });

  factory WorkflowCommentModel.fromMap(Map<String, dynamic> map) {
    final ar = (map['authorNameAr'] ?? map['authorId'] ?? '').toString();
    return WorkflowCommentModel(
      commentId: (map['commentId'] ?? '').toString(),
      authorId: (map['authorId'] ?? '').toString(),
      authorNameAr: ar,
      authorNameEn: (map['authorNameEn'] ?? ar).toString(),
      text: (map['text'] ?? '').toString(),
      createdAt: _parseTimestamp(map['createdAt']),
    );
  }
}

class WorkflowInstanceModel {
  final String instanceId;
  final String referenceNo;
  final String procedureId;
  final String procedureCode;
  final String procedureTitleAr;
  final String procedureTitleEn;
  final String requesterId;
  final String requesterNameAr;
  final String requesterNameEn;
  final String status;
  final Map<String, dynamic> formData;
  final List<ProcedureFieldModel> fieldsSnapshot;
  final List<ApprovalStepModel> approvalStepsSnapshot;
  final int currentStepIndex;
  final List<String> currentApproverIds;
  final DateTime? slaDueAt;
  final int escalationCount;
  final List<ApprovalActionEntryModel> approvalHistory;
  final List<WorkflowCommentModel> comments;
  final DateTime? submittedAt;

  const WorkflowInstanceModel({
    required this.instanceId,
    required this.referenceNo,
    required this.procedureId,
    required this.procedureCode,
    required this.procedureTitleAr,
    required this.procedureTitleEn,
    required this.requesterId,
    required this.requesterNameAr,
    required this.requesterNameEn,
    required this.status,
    required this.formData,
    required this.fieldsSnapshot,
    required this.approvalStepsSnapshot,
    required this.currentStepIndex,
    required this.currentApproverIds,
    this.slaDueAt,
    this.escalationCount = 0,
    required this.approvalHistory,
    this.comments = const [],
    this.submittedAt,
  });

  factory WorkflowInstanceModel.fromFirestore(
    String id,
    Map<String, dynamic> data,
  ) {
    final rawFields = data['fieldsSnapshot'] is List
        ? data['fieldsSnapshot'] as List
        : [];
    final rawSteps = data['approvalStepsSnapshot'] is List
        ? data['approvalStepsSnapshot'] as List
        : [];
    final rawHistory = data['approvalHistory'] is List
        ? data['approvalHistory'] as List
        : [];
    final rawComments = data['comments'] is List
        ? data['comments'] as List
        : [];
    final rawApprovers = data['currentApproverIds'] is List
        ? data['currentApproverIds'] as List
        : [];
    final titleAr = (data['procedureTitleAr'] ?? id).toString();
    final reqAr = (data['requesterNameAr'] ?? '').toString();

    return WorkflowInstanceModel(
      instanceId: (data['instanceId'] ?? id).toString(),
      referenceNo: (data['referenceNo'] ?? id).toString(),
      procedureId: (data['procedureId'] ?? '').toString(),
      procedureCode: (data['procedureCode'] ?? '').toString(),
      procedureTitleAr: titleAr,
      procedureTitleEn: (data['procedureTitleEn'] ?? titleAr).toString(),
      requesterId: (data['requesterId'] ?? '').toString(),
      requesterNameAr: reqAr,
      requesterNameEn: (data['requesterNameEn'] ?? reqAr).toString(),
      status: (data['status'] ?? 'PendingApproval').toString(),
      formData: data['formData'] is Map
          ? Map<String, dynamic>.from(data['formData'] as Map)
          : <String, dynamic>{},
      fieldsSnapshot: rawFields
          .whereType<Map>()
          .map((f) => ProcedureFieldModel.fromMap(Map<String, dynamic>.from(f)))
          .toList(),
      approvalStepsSnapshot: rawSteps
          .whereType<Map>()
          .map((s) => ApprovalStepModel.fromMap(Map<String, dynamic>.from(s)))
          .toList(),
      currentStepIndex: data['currentStepIndex'] is int
          ? data['currentStepIndex'] as int
          : 0,
      currentApproverIds: rawApprovers.map((e) => e.toString()).toList(),
      slaDueAt: _parseTimestamp(data['slaDueAt']),
      escalationCount: data['escalationCount'] is int
          ? data['escalationCount'] as int
          : 0,
      approvalHistory: rawHistory
          .whereType<Map>()
          .map(
            (h) =>
                ApprovalActionEntryModel.fromMap(Map<String, dynamic>.from(h)),
          )
          .toList(),
      comments: rawComments
          .whereType<Map>()
          .map(
            (c) => WorkflowCommentModel.fromMap(Map<String, dynamic>.from(c)),
          )
          .toList(),
      submittedAt: _parseTimestamp(data['submittedAt'] ?? data['createdAt']),
    );
  }

  bool isPendingFor(String uid) =>
      status == 'PendingApproval' && currentApproverIds.contains(uid);

  bool get isOverdue =>
      status == 'PendingApproval' &&
      slaDueAt != null &&
      slaDueAt!.isBefore(DateTime.now());

  ApprovalStepModel? get currentStep =>
      currentStepIndex >= 0 && currentStepIndex < approvalStepsSnapshot.length
      ? approvalStepsSnapshot[currentStepIndex]
      : null;

  String localizedTitle(bool isArabic) => isArabic
      ? procedureTitleAr
      : (procedureTitleEn.isNotEmpty ? procedureTitleEn : procedureTitleAr);

  String localizedRequester(bool isArabic) => isArabic
      ? requesterNameAr
      : (requesterNameEn.isNotEmpty ? requesterNameEn : requesterNameAr);
}
