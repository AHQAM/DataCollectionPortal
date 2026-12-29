import 'package:go_router/go_router.dart';
import 'package:riverpod_annotation/riverpod_annotation.dart';

import '../../features/auth/presentation/login_screen.dart';
import '../../features/auth/presentation/change_password_screen.dart';
import '../../features/auth/presentation/auth_controller.dart';
import '../../features/auth/presentation/admin_portal_screen.dart';
import '../../features/requests/presentation/my_requests_screen.dart';
import '../../features/requests/presentation/request_records_screen.dart';
import '../../features/forms/presentation/dynamic_form_screen.dart';
import '../../features/notifications/presentation/notifications_screen.dart';
import '../../features/sync/presentation/failed_submissions_screen.dart';
import '../../features/workflows/presentation/workflows_hub_screen.dart';
import '../../features/workflows/presentation/workflow_detail_loader_screen.dart';
import '../../features/announcements/presentation/announcements_screen.dart';
import '../../features/merchandising/presentation/merchandising_hub_screen.dart';
import '../../features/ai_copilot/presentation/ai_copilot_screen.dart';
import '../../features/chat/presentation/chat_hub_screen.dart';
import '../../features/chat/presentation/chat_room_screen.dart';

part 'app_router.g.dart';

@riverpod
GoRouter appRouter(Ref ref) {
  final authState = ref.watch(authControllerProvider);

  return GoRouter(
    initialLocation: '/login',
    redirect: (context, state) {
      final isAuthLoading = authState.isLoading;
      if (isAuthLoading) return null; // Wait for loading

      final user = authState.value;
      final isLoggingIn = state.uri.path == '/login';

      if (user == null) {
        // Not logged in and trying to access a secure page
        if (!isLoggingIn) return '/login';
      } else {
        // Logged in
        if (user.mustChangePassword) {
          if (state.uri.path != '/change-password') return '/change-password';
        } else {
          // Logged in, no forced password change
          if (user.role == 'ADMIN' || user.role == 'SUPERVISOR') {
            if (isLoggingIn) {
              return '/admin-portal';
            }
          } else {
            if (isLoggingIn) {
              return '/requests';
            }
          }
        }
      }
      return null; // No redirect needed
    },
    routes: [
      GoRoute(path: '/login', builder: (context, state) => const LoginScreen()),
      GoRoute(
        path: '/change-password',
        builder: (context, state) => const ChangePasswordScreen(),
      ),
      GoRoute(
        path: '/admin-portal',
        builder: (context, state) => const AdminPortalScreen(),
      ),
      GoRoute(
        path: '/requests',
        builder: (context, state) => const MyRequestsScreen(),
      ),
      GoRoute(
        path: '/request/:requestId/records',
        builder: (context, state) {
          final requestId = state.pathParameters['requestId']!;
          final activityId =
              state.uri.queryParameters['activityId'] ?? requestId;
          final title = state.uri.queryParameters['title'] ?? 'Request Records';
          return RequestRecordsScreen(
            requestId: requestId,
            activityId: activityId,
            requestTitle: title,
          );
        },
      ),
      GoRoute(
        path: '/form/:requestId/:activityId',
        builder: (context, state) {
          final requestId = state.pathParameters['requestId']!;
          final activityId = state.pathParameters['activityId']!;
          return DynamicFormScreen(
            requestId: requestId,
            recordId: state.uri.queryParameters['recordId'] ?? requestId,
            activityId: activityId,
            title: state.uri.queryParameters['title'],
          );
        },
      ),
      GoRoute(
        path: '/notifications',
        builder: (context, state) => const NotificationsScreen(),
      ),
      GoRoute(
        path: '/failed-submissions',
        builder: (context, state) => const FailedSubmissionsScreen(),
      ),
      GoRoute(
        path: '/workflows',
        builder: (context, state) => const WorkflowsHubScreen(),
      ),
      GoRoute(
        path: '/workflows/:instanceId',
        builder: (context, state) => WorkflowDetailLoaderScreen(
          instanceId: state.pathParameters['instanceId']!,
        ),
      ),
      GoRoute(
        path: '/announcements',
        builder: (context, state) => const AnnouncementsScreen(),
      ),
      GoRoute(
        path: '/merchandising',
        builder: (context, state) => const MerchandisingHubScreen(),
      ),
      GoRoute(
        path: '/ai-copilot',
        builder: (context, state) => const AiCopilotScreen(),
      ),
      GoRoute(
        path: '/chat',
        builder: (context, state) => const ChatHubScreen(),
      ),
      GoRoute(
        path: '/chat/:channelId',
        builder: (context, state) => ChatRoomScreen(
          channelId: state.pathParameters['channelId']!,
          title: state.uri.queryParameters['title'],
        ),
      ),
    ],
  );
}
