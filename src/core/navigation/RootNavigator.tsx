import React, { useEffect } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { NavigationContainer, useNavigation, type LinkingOptions } from '@react-navigation/native';
import { createNativeStackNavigator, type NativeStackNavigationProp, type NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import { AppLayout } from '../layout/AppLayout';
import { canAccessModule, canViewReportsOverview, canWriteModule, useRolePermissions } from '../permissions/permissionService';
import { colors } from '../theme/colors';
import { supabase } from '../supabase/client';
import { LoginScreen } from '../../modules/auth/LoginScreen';
import { DashboardOverviewScreen } from '../../modules/dashboard/DashboardOverviewScreen';
import { WorkHubScreen } from '../../modules/workhub/WorkHubScreen';
import { AdminMembersScreen } from '../../modules/admin/AdminMembersScreen';
import { MessagesListScreen } from '../../modules/messages/MessagesListScreen';
import { ChatScreen } from '../../modules/messages/ChatScreen';
import { NewConversationScreen } from '../../modules/messages/NewConversationScreen';
import { TasksListScreen } from '../../modules/tasks/TasksListScreen';
import { TaskDetailsScreen } from '../../modules/tasks/TaskDetailsScreen';
import { CreateTaskScreen } from '../../modules/tasks/CreateTaskScreen';
import { FilesListScreen } from '../../modules/files/FilesListScreen';
import { UploadFileScreen } from '../../modules/files/UploadFileScreen';
import { FilePreviewScreen } from '../../modules/files/FilePreviewScreen';
import { DailyReportCreateScreen } from '../../modules/reports/DailyReportCreateScreen';
import { DailyReportsListScreen } from '../../modules/reports/DailyReportsListScreen';
import { ReportsOverviewScreen } from '../../modules/reports/ReportsOverviewScreen';
import { UsersScreen } from '../../modules/users/UsersScreen';
import { FinanceScreen } from '../../modules/finance/FinanceScreen';
import { CrmScreen } from '../../modules/crm/CrmScreen';
import { ProfileScreen } from '../../modules/profile/ProfileScreen';
import { NotificationsListScreen } from '../../modules/notifications/NotificationsListScreen';
import { RolesManagementScreen } from '../../modules/roles/RolesManagementScreen';
import { RolePermissionsScreen } from '../../modules/roles/RolePermissionsScreen';
import { useAuthStore } from '../../store/authStore';
import type { AppModuleKey } from '../../types/auth';

export type RootStackParamList = {
  Login: undefined;
  Dashboard: undefined;
  WorkHub: undefined;
  AdminMembers: undefined;
  MessagesList: undefined;
  Chat: {
    conversationId: string;
    conversationTitle?: string;
  };
  NewConversation: undefined;
  TasksList: undefined;
  TaskDetails: {
    taskId: string;
  };
  CreateTask: undefined;
  FilesList: undefined;
  UploadFile: undefined;
  FilePreview: {
    fileId: string;
  };
  DailyReportsList: undefined;
  DailyReportCreate: undefined;
  ReportsOverview: undefined;
  Users: undefined;
  Finance: undefined;
  Crm: undefined;
  Profile: undefined;
  NotificationsList: undefined;
  RolesManagement: undefined;
  RolePermissions: {
    roleId: string;
    roleName: string;
  };
};

const Stack = createNativeStackNavigator<RootStackParamList>();
const linking: LinkingOptions<RootStackParamList> = {
  prefixes: [],
  config: {
    screens: {
      Login: 'login',
      Dashboard: 'dashboard',
      WorkHub: 'workhub',
      MessagesList: 'messages',
      AdminMembers: 'admin/membres',
      Chat: 'messages/chat/:conversationId',
      NewConversation: 'messages/new',
      TasksList: 'tasks',
      TaskDetails: 'tasks/:taskId',
      CreateTask: 'tasks/new',
      FilesList: 'files',
      UploadFile: 'files/upload',
      FilePreview: 'files/:fileId',
      DailyReportsList: 'reports',
      DailyReportCreate: 'reports/new',
      ReportsOverview: 'reports/overview',
      Users: 'users',
      Finance: 'finance',
      Crm: 'crm',
      Profile: 'profile',
      NotificationsList: 'notifications',
      RolesManagement: 'roles',
      RolePermissions: 'roles/:roleId',
    },
  },
};

function DashboardShell({ navigation }: NativeStackScreenProps<RootStackParamList, 'Dashboard'>) {
  const role = useAuthStore((state) => state.role);
  const logout = useAuthStore((state) => state.logout);

  const handleNavigate = (module: AppModuleKey) => {
    if (module === 'dashboard') {
      navigation.navigate('Dashboard');
      return;
    }

    if (module === 'admin_members') {
      if (!canAccessModule(role, 'admin_members')) {
        return;
      }
      navigation.navigate('AdminMembers');
    }

    if (module === 'messages') {
      if (!canAccessModule(role, 'messages')) {
        return;
      }
      navigation.navigate('MessagesList');
      return;
    }

    if (module === 'tasks') {
      if (!canAccessModule(role, 'tasks')) {
        return;
      }
      navigation.navigate('TasksList');
      return;
    }

    if (module === 'files') {
      if (!canAccessModule(role, 'files')) {
        return;
      }
      navigation.navigate('FilesList');
      return;
    }

    if (module === 'reports') {
      if (!canAccessModule(role, 'reports')) {
        return;
      }
      navigation.navigate('DailyReportsList');
    }
  };

  return (
    <AppLayout currentModule="dashboard" onNavigate={handleNavigate}>
      <DashboardOverviewScreen />
      <View style={styles.logoutWrapper}>
        <Pressable onPress={() => void logout()} style={({ pressed }) => [styles.logoutButton, pressed && styles.pressed]}>
          <Text style={styles.logoutText}>Se deconnecter</Text>
        </Pressable>
      </View>
    </AppLayout>
  );
}

function WorkHubShell({ navigation }: NativeStackScreenProps<RootStackParamList, 'WorkHub'>) {
  const role = useAuthStore((state) => state.role);
  const logout = useAuthStore((state) => state.logout);

  const handleNavigate = (module: AppModuleKey) => {
    if (module === 'dashboard') {
      navigation.navigate('Dashboard');
      return;
    }

    if (module === 'messages' && canAccessModule(role, 'messages')) {
      navigation.navigate('MessagesList');
      return;
    }

    if (module === 'tasks' && canAccessModule(role, 'tasks')) {
      navigation.navigate('TasksList');
      return;
    }

    if (module === 'files' && canAccessModule(role, 'files')) {
      navigation.navigate('FilesList');
      return;
    }

    if (module === 'reports' && canAccessModule(role, 'reports')) {
      navigation.navigate('DailyReportsList');
      return;
    }

    if (module === 'admin_members' && canAccessModule(role, 'admin_members')) {
      navigation.navigate('Users');
    }
  };

  return (
    <AppLayout currentModule="workhub" currentSectionKey="workhub" onNavigate={handleNavigate}>
      <WorkHubScreen />
      <View style={styles.logoutWrapper}>
        <Pressable onPress={() => void logout()} style={({ pressed }) => [styles.logoutButton, pressed && styles.pressed]}>
          <Text style={styles.logoutText}>Se deconnecter</Text>
        </Pressable>
      </View>
    </AppLayout>
  );
}

function MessagesListShell({ navigation }: NativeStackScreenProps<RootStackParamList, 'MessagesList'>) {
  const role = useAuthStore((state) => state.role);
  const logout = useAuthStore((state) => state.logout);

  const handleNavigate = (module: AppModuleKey) => {
    if (module === 'dashboard') {
      navigation.navigate('Dashboard');
      return;
    }

    if (module === 'messages' && canAccessModule(role, 'messages')) {
      navigation.navigate('MessagesList');
      return;
    }

    if (module === 'tasks' && canAccessModule(role, 'tasks')) {
      navigation.navigate('TasksList');
      return;
    }

    if (module === 'files' && canAccessModule(role, 'files')) {
      navigation.navigate('FilesList');
      return;
    }

    if (module === 'reports' && canAccessModule(role, 'reports')) {
      navigation.navigate('DailyReportsList');
      return;
    }

    if (module === 'admin_members' && canAccessModule(role, 'admin_members')) {
      navigation.navigate('AdminMembers');
    }
  };

  return (
    <AppLayout currentModule="messages" onNavigate={handleNavigate}>
      <MessagesListScreen navigation={navigation} route={{ key: 'MessagesList', name: 'MessagesList', params: undefined }} />
      <View style={styles.logoutWrapper}>
        <Pressable onPress={() => void logout()} style={({ pressed }) => [styles.logoutButton, pressed && styles.pressed]}>
          <Text style={styles.logoutText}>Se deconnecter</Text>
        </Pressable>
      </View>
    </AppLayout>
  );
}

function ChatShell({ navigation, route }: NativeStackScreenProps<RootStackParamList, 'Chat'>) {
  const role = useAuthStore((state) => state.role);
  const logout = useAuthStore((state) => state.logout);

  const handleNavigate = (module: AppModuleKey) => {
    if (module === 'dashboard') {
      navigation.navigate('Dashboard');
      return;
    }

    if (module === 'messages' && canAccessModule(role, 'messages')) {
      navigation.navigate('MessagesList');
      return;
    }

    if (module === 'tasks' && canAccessModule(role, 'tasks')) {
      navigation.navigate('TasksList');
      return;
    }

    if (module === 'files' && canAccessModule(role, 'files')) {
      navigation.navigate('FilesList');
      return;
    }

    if (module === 'reports' && canAccessModule(role, 'reports')) {
      navigation.navigate('DailyReportsList');
      return;
    }

    if (module === 'admin_members' && canAccessModule(role, 'admin_members')) {
      navigation.navigate('AdminMembers');
    }
  };

  return (
    <AppLayout currentModule="messages" onNavigate={handleNavigate}>
      <ChatScreen navigation={navigation} route={route} />
      <View style={styles.logoutWrapper}>
        <Pressable onPress={() => void logout()} style={({ pressed }) => [styles.logoutButton, pressed && styles.pressed]}>
          <Text style={styles.logoutText}>Se deconnecter</Text>
        </Pressable>
      </View>
    </AppLayout>
  );
}

function NewConversationShell({ navigation }: NativeStackScreenProps<RootStackParamList, 'NewConversation'>) {
  const role = useAuthStore((state) => state.role);
  const logout = useAuthStore((state) => state.logout);

  const handleNavigate = (module: AppModuleKey) => {
    if (module === 'dashboard') {
      navigation.navigate('Dashboard');
      return;
    }

    if (module === 'messages' && canAccessModule(role, 'messages')) {
      navigation.navigate('MessagesList');
      return;
    }

    if (module === 'tasks' && canAccessModule(role, 'tasks')) {
      navigation.navigate('TasksList');
      return;
    }

    if (module === 'files' && canAccessModule(role, 'files')) {
      navigation.navigate('FilesList');
      return;
    }

    if (module === 'reports' && canAccessModule(role, 'reports')) {
      navigation.navigate('DailyReportsList');
      return;
    }

    if (module === 'admin_members' && canAccessModule(role, 'admin_members')) {
      navigation.navigate('AdminMembers');
    }
  };

  return (
    <AppLayout currentModule="messages" onNavigate={handleNavigate}>
      <NewConversationScreen navigation={navigation} route={{ key: 'NewConversation', name: 'NewConversation', params: undefined }} />
      <View style={styles.logoutWrapper}>
        <Pressable onPress={() => void logout()} style={({ pressed }) => [styles.logoutButton, pressed && styles.pressed]}>
          <Text style={styles.logoutText}>Se deconnecter</Text>
        </Pressable>
      </View>
    </AppLayout>
  );
}

function AdminMembersShell({ navigation }: NativeStackScreenProps<RootStackParamList, 'AdminMembers'>) {
  const role = useAuthStore((state) => state.role);
  const logout = useAuthStore((state) => state.logout);

  const handleNavigate = (module: AppModuleKey) => {
    if (module === 'dashboard') {
      navigation.navigate('Dashboard');
      return;
    }

    if (module === 'admin_members' && canAccessModule(role, 'admin_members')) {
      navigation.navigate('AdminMembers');
      return;
    }

    if (module === 'messages' && canAccessModule(role, 'messages')) {
      navigation.navigate('MessagesList');
      return;
    }

    if (module === 'tasks' && canAccessModule(role, 'tasks')) {
      navigation.navigate('TasksList');
      return;
    }

    if (module === 'files' && canAccessModule(role, 'files')) {
      navigation.navigate('FilesList');
      return;
    }

    if (module === 'reports' && canAccessModule(role, 'reports')) {
      navigation.navigate('DailyReportsList');
      return;
    }
  };

  return (
    <AppLayout currentModule="admin_members" onNavigate={handleNavigate}>
      <AdminMembersScreen />
      <View style={styles.logoutWrapper}>
        <Pressable onPress={() => void logout()} style={({ pressed }) => [styles.logoutButton, pressed && styles.pressed]}>
          <Text style={styles.logoutText}>Se deconnecter</Text>
        </Pressable>
      </View>
    </AppLayout>
  );
}

function TasksListShell({ navigation }: NativeStackScreenProps<RootStackParamList, 'TasksList'>) {
  const role = useAuthStore((state) => state.role);
  const logout = useAuthStore((state) => state.logout);

  const handleNavigate = (module: AppModuleKey) => {
    if (module === 'dashboard') {
      navigation.navigate('Dashboard');
      return;
    }

    if (module === 'messages' && canAccessModule(role, 'messages')) {
      navigation.navigate('MessagesList');
      return;
    }

    if (module === 'tasks' && canAccessModule(role, 'tasks')) {
      navigation.navigate('TasksList');
      return;
    }

    if (module === 'files' && canAccessModule(role, 'files')) {
      navigation.navigate('FilesList');
      return;
    }

    if (module === 'reports' && canAccessModule(role, 'reports')) {
      navigation.navigate('DailyReportsList');
      return;
    }

    if (module === 'admin_members' && canAccessModule(role, 'admin_members')) {
      navigation.navigate('AdminMembers');
    }
  };

  return (
    <AppLayout currentModule="tasks" onNavigate={handleNavigate}>
      <TasksListScreen navigation={navigation} route={{ key: 'TasksList', name: 'TasksList', params: undefined }} />
      <View style={styles.logoutWrapper}>
        <Pressable onPress={() => void logout()} style={({ pressed }) => [styles.logoutButton, pressed && styles.pressed]}>
          <Text style={styles.logoutText}>Se deconnecter</Text>
        </Pressable>
      </View>
    </AppLayout>
  );
}

function TaskDetailsShell({ navigation, route }: NativeStackScreenProps<RootStackParamList, 'TaskDetails'>) {
  const role = useAuthStore((state) => state.role);
  const logout = useAuthStore((state) => state.logout);

  const handleNavigate = (module: AppModuleKey) => {
    if (module === 'dashboard') {
      navigation.navigate('Dashboard');
      return;
    }

    if (module === 'messages' && canAccessModule(role, 'messages')) {
      navigation.navigate('MessagesList');
      return;
    }

    if (module === 'tasks' && canAccessModule(role, 'tasks')) {
      navigation.navigate('TasksList');
      return;
    }

    if (module === 'files' && canAccessModule(role, 'files')) {
      navigation.navigate('FilesList');
      return;
    }

    if (module === 'reports' && canAccessModule(role, 'reports')) {
      navigation.navigate('DailyReportsList');
      return;
    }

    if (module === 'admin_members' && canAccessModule(role, 'admin_members')) {
      navigation.navigate('AdminMembers');
    }
  };

  return (
    <AppLayout currentModule="tasks" onNavigate={handleNavigate}>
      <TaskDetailsScreen navigation={navigation} route={route} />
      <View style={styles.logoutWrapper}>
        <Pressable onPress={() => void logout()} style={({ pressed }) => [styles.logoutButton, pressed && styles.pressed]}>
          <Text style={styles.logoutText}>Se deconnecter</Text>
        </Pressable>
      </View>
    </AppLayout>
  );
}

function CreateTaskShell({ navigation }: NativeStackScreenProps<RootStackParamList, 'CreateTask'>) {
  const role = useAuthStore((state) => state.role);
  const logout = useAuthStore((state) => state.logout);

  const handleNavigate = (module: AppModuleKey) => {
    if (module === 'dashboard') {
      navigation.navigate('Dashboard');
      return;
    }

    if (module === 'messages' && canAccessModule(role, 'messages')) {
      navigation.navigate('MessagesList');
      return;
    }

    if (module === 'tasks' && canAccessModule(role, 'tasks')) {
      navigation.navigate('TasksList');
      return;
    }

    if (module === 'files' && canAccessModule(role, 'files')) {
      navigation.navigate('FilesList');
      return;
    }

    if (module === 'reports' && canAccessModule(role, 'reports')) {
      navigation.navigate('DailyReportsList');
      return;
    }

    if (module === 'admin_members' && canAccessModule(role, 'admin_members')) {
      navigation.navigate('AdminMembers');
    }
  };

  return (
    <AppLayout currentModule="tasks" onNavigate={handleNavigate}>
      <CreateTaskScreen navigation={navigation} route={{ key: 'CreateTask', name: 'CreateTask', params: undefined }} />
      <View style={styles.logoutWrapper}>
        <Pressable onPress={() => void logout()} style={({ pressed }) => [styles.logoutButton, pressed && styles.pressed]}>
          <Text style={styles.logoutText}>Se deconnecter</Text>
        </Pressable>
      </View>
    </AppLayout>
  );
}

function FilesListShell({ navigation }: NativeStackScreenProps<RootStackParamList, 'FilesList'>) {
  const role = useAuthStore((state) => state.role);
  const logout = useAuthStore((state) => state.logout);

  const handleNavigate = (module: AppModuleKey) => {
    if (module === 'dashboard') {
      navigation.navigate('Dashboard');
      return;
    }

    if (module === 'messages' && canAccessModule(role, 'messages')) {
      navigation.navigate('MessagesList');
      return;
    }

    if (module === 'tasks' && canAccessModule(role, 'tasks')) {
      navigation.navigate('TasksList');
      return;
    }

    if (module === 'files' && canAccessModule(role, 'files')) {
      navigation.navigate('FilesList');
      return;
    }

    if (module === 'reports' && canAccessModule(role, 'reports')) {
      navigation.navigate('DailyReportsList');
      return;
    }

    if (module === 'admin_members' && canAccessModule(role, 'admin_members')) {
      navigation.navigate('AdminMembers');
    }
  };

  return (
    <AppLayout currentModule="files" onNavigate={handleNavigate}>
      <FilesListScreen navigation={navigation} route={{ key: 'FilesList', name: 'FilesList', params: undefined }} />
      <View style={styles.logoutWrapper}>
        <Pressable onPress={() => void logout()} style={({ pressed }) => [styles.logoutButton, pressed && styles.pressed]}>
          <Text style={styles.logoutText}>Se deconnecter</Text>
        </Pressable>
      </View>
    </AppLayout>
  );
}

function UploadFileShell({ navigation }: NativeStackScreenProps<RootStackParamList, 'UploadFile'>) {
  const role = useAuthStore((state) => state.role);
  const logout = useAuthStore((state) => state.logout);

  const handleNavigate = (module: AppModuleKey) => {
    if (module === 'dashboard') {
      navigation.navigate('Dashboard');
      return;
    }

    if (module === 'messages' && canAccessModule(role, 'messages')) {
      navigation.navigate('MessagesList');
      return;
    }

    if (module === 'tasks' && canAccessModule(role, 'tasks')) {
      navigation.navigate('TasksList');
      return;
    }

    if (module === 'files' && canAccessModule(role, 'files')) {
      navigation.navigate('FilesList');
      return;
    }

    if (module === 'reports' && canAccessModule(role, 'reports')) {
      navigation.navigate('DailyReportsList');
      return;
    }

    if (module === 'admin_members' && canAccessModule(role, 'admin_members')) {
      navigation.navigate('AdminMembers');
    }
  };

  return (
    <AppLayout currentModule="files" onNavigate={handleNavigate}>
      <UploadFileScreen navigation={navigation} route={{ key: 'UploadFile', name: 'UploadFile', params: undefined }} />
      <View style={styles.logoutWrapper}>
        <Pressable onPress={() => void logout()} style={({ pressed }) => [styles.logoutButton, pressed && styles.pressed]}>
          <Text style={styles.logoutText}>Se deconnecter</Text>
        </Pressable>
      </View>
    </AppLayout>
  );
}

function FilePreviewShell({ navigation, route }: NativeStackScreenProps<RootStackParamList, 'FilePreview'>) {
  const role = useAuthStore((state) => state.role);
  const logout = useAuthStore((state) => state.logout);

  const handleNavigate = (module: AppModuleKey) => {
    if (module === 'dashboard') {
      navigation.navigate('Dashboard');
      return;
    }

    if (module === 'messages' && canAccessModule(role, 'messages')) {
      navigation.navigate('MessagesList');
      return;
    }

    if (module === 'tasks' && canAccessModule(role, 'tasks')) {
      navigation.navigate('TasksList');
      return;
    }

    if (module === 'files' && canAccessModule(role, 'files')) {
      navigation.navigate('FilesList');
      return;
    }

    if (module === 'reports' && canAccessModule(role, 'reports')) {
      navigation.navigate('DailyReportsList');
      return;
    }

    if (module === 'admin_members' && canAccessModule(role, 'admin_members')) {
      navigation.navigate('AdminMembers');
    }
  };

  return (
    <AppLayout currentModule="files" onNavigate={handleNavigate}>
      <FilePreviewScreen navigation={navigation} route={route} />
      <View style={styles.logoutWrapper}>
        <Pressable onPress={() => void logout()} style={({ pressed }) => [styles.logoutButton, pressed && styles.pressed]}>
          <Text style={styles.logoutText}>Se deconnecter</Text>
        </Pressable>
      </View>
    </AppLayout>
  );
}

function NotificationsListShell() {
  const role = useAuthStore((state) => state.role);
  const logout = useAuthStore((state) => state.logout);
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const handleNavigate = (module: AppModuleKey) => {
    if (module === 'dashboard') {
      navigation.navigate('Dashboard');
      return;
    }

    if (module === 'messages' && canAccessModule(role, 'messages')) {
      navigation.navigate('MessagesList');
      return;
    }

    if (module === 'tasks' && canAccessModule(role, 'tasks')) {
      navigation.navigate('TasksList');
      return;
    }

    if (module === 'files' && canAccessModule(role, 'files')) {
      navigation.navigate('FilesList');
      return;
    }

    if (module === 'reports' && canAccessModule(role, 'reports')) {
      navigation.navigate('DailyReportsList');
      return;
    }

    if (module === 'admin_members' && canAccessModule(role, 'admin_members')) {
      navigation.navigate('AdminMembers');
    }
  };

  return (
    <AppLayout currentModule="dashboard" currentSectionKey="notifications" onNavigate={handleNavigate}>
      <NotificationsListScreen />
      <View style={styles.logoutWrapper}>
        <Pressable onPress={() => void logout()} style={({ pressed }) => [styles.logoutButton, pressed && styles.pressed]}>
          <Text style={styles.logoutText}>Se deconnecter</Text>
        </Pressable>
      </View>
    </AppLayout>
  );
}

function RolesManagementShell({ navigation }: NativeStackScreenProps<RootStackParamList, 'RolesManagement'>) {
  const role = useAuthStore((state) => state.role);
  const logout = useAuthStore((state) => state.logout);

  const handleNavigate = (module: AppModuleKey) => {
    if (module === 'dashboard') {
      navigation.navigate('Dashboard');
      return;
    }
    if (module === 'messages' && canAccessModule(role, 'messages')) {
      navigation.navigate('MessagesList');
      return;
    }
    if (module === 'tasks' && canAccessModule(role, 'tasks')) {
      navigation.navigate('TasksList');
      return;
    }
    if (module === 'files' && canAccessModule(role, 'files')) {
      navigation.navigate('FilesList');
      return;
    }
    if (module === 'reports' && canAccessModule(role, 'reports')) {
      navigation.navigate('DailyReportsList');
      return;
    }
    if (module === 'admin_members' && canAccessModule(role, 'admin_members')) {
      navigation.navigate('AdminMembers');
    }
  };

  return (
    <AppLayout currentModule="admin_members" onNavigate={handleNavigate}>
      <RolesManagementScreen navigation={navigation} route={{ key: 'RolesManagement', name: 'RolesManagement', params: undefined }} />
      <View style={styles.logoutWrapper}>
        <Pressable onPress={() => void logout()} style={({ pressed }) => [styles.logoutButton, pressed && styles.pressed]}>
          <Text style={styles.logoutText}>Se deconnecter</Text>
        </Pressable>
      </View>
    </AppLayout>
  );
}

function RolePermissionsShell({ navigation, route }: NativeStackScreenProps<RootStackParamList, 'RolePermissions'>) {
  const role = useAuthStore((state) => state.role);
  const logout = useAuthStore((state) => state.logout);

  const handleNavigate = (module: AppModuleKey) => {
    if (module === 'dashboard') {
      navigation.navigate('Dashboard');
      return;
    }
    if (module === 'messages' && canAccessModule(role, 'messages')) {
      navigation.navigate('MessagesList');
      return;
    }
    if (module === 'tasks' && canAccessModule(role, 'tasks')) {
      navigation.navigate('TasksList');
      return;
    }
    if (module === 'files' && canAccessModule(role, 'files')) {
      navigation.navigate('FilesList');
      return;
    }
    if (module === 'reports' && canAccessModule(role, 'reports')) {
      navigation.navigate('DailyReportsList');
      return;
    }
    if (module === 'admin_members' && canAccessModule(role, 'admin_members')) {
      navigation.navigate('AdminMembers');
    }
  };

  return (
    <AppLayout currentModule="admin_members" onNavigate={handleNavigate}>
      <RolePermissionsScreen navigation={navigation} route={route} />
      <View style={styles.logoutWrapper}>
        <Pressable onPress={() => void logout()} style={({ pressed }) => [styles.logoutButton, pressed && styles.pressed]}>
          <Text style={styles.logoutText}>Se deconnecter</Text>
        </Pressable>
      </View>
    </AppLayout>
  );
}

function DailyReportsListShell({ navigation }: NativeStackScreenProps<RootStackParamList, 'DailyReportsList'>) {
  const role = useAuthStore((state) => state.role);
  const logout = useAuthStore((state) => state.logout);

  const handleNavigate = (module: AppModuleKey) => {
    if (module === 'dashboard') {
      navigation.navigate('Dashboard');
      return;
    }
    if (module === 'messages' && canAccessModule(role, 'messages')) {
      navigation.navigate('MessagesList');
      return;
    }
    if (module === 'tasks' && canAccessModule(role, 'tasks')) {
      navigation.navigate('TasksList');
      return;
    }
    if (module === 'files' && canAccessModule(role, 'files')) {
      navigation.navigate('FilesList');
      return;
    }
    if (module === 'reports' && canAccessModule(role, 'reports')) {
      navigation.navigate('DailyReportsList');
      return;
    }
    if (module === 'admin_members' && canAccessModule(role, 'admin_members')) {
      navigation.navigate('AdminMembers');
    }
  };

  return (
    <AppLayout currentModule="reports" currentSectionKey="reports" onNavigate={handleNavigate}>
      <DailyReportsListScreen />
      <View style={styles.logoutWrapper}>
        <Pressable onPress={() => void logout()} style={({ pressed }) => [styles.logoutButton, pressed && styles.pressed]}>
          <Text style={styles.logoutText}>Se deconnecter</Text>
        </Pressable>
      </View>
    </AppLayout>
  );
}

function DailyReportCreateShell({ navigation }: NativeStackScreenProps<RootStackParamList, 'DailyReportCreate'>) {
  const role = useAuthStore((state) => state.role);
  const logout = useAuthStore((state) => state.logout);

  const handleNavigate = (module: AppModuleKey) => {
    if (module === 'dashboard') {
      navigation.navigate('Dashboard');
      return;
    }
    if (module === 'messages' && canAccessModule(role, 'messages')) {
      navigation.navigate('MessagesList');
      return;
    }
    if (module === 'tasks' && canAccessModule(role, 'tasks')) {
      navigation.navigate('TasksList');
      return;
    }
    if (module === 'files' && canAccessModule(role, 'files')) {
      navigation.navigate('FilesList');
      return;
    }
    if (module === 'reports' && canAccessModule(role, 'reports')) {
      navigation.navigate('DailyReportsList');
      return;
    }
    if (module === 'admin_members' && canAccessModule(role, 'admin_members')) {
      navigation.navigate('AdminMembers');
    }
  };

  return (
    <AppLayout currentModule="reports" currentSectionKey="reports" onNavigate={handleNavigate}>
      <DailyReportCreateScreen />
      <View style={styles.logoutWrapper}>
        <Pressable onPress={() => void logout()} style={({ pressed }) => [styles.logoutButton, pressed && styles.pressed]}>
          <Text style={styles.logoutText}>Se deconnecter</Text>
        </Pressable>
      </View>
    </AppLayout>
  );
}

function ReportsOverviewShell({ navigation }: NativeStackScreenProps<RootStackParamList, 'ReportsOverview'>) {
  const role = useAuthStore((state) => state.role);
  const logout = useAuthStore((state) => state.logout);

  const handleNavigate = (module: AppModuleKey) => {
    if (module === 'dashboard') {
      navigation.navigate('Dashboard');
      return;
    }
    if (module === 'messages' && canAccessModule(role, 'messages')) {
      navigation.navigate('MessagesList');
      return;
    }
    if (module === 'tasks' && canAccessModule(role, 'tasks')) {
      navigation.navigate('TasksList');
      return;
    }
    if (module === 'files' && canAccessModule(role, 'files')) {
      navigation.navigate('FilesList');
      return;
    }
    if (module === 'reports' && canAccessModule(role, 'reports')) {
      navigation.navigate('DailyReportsList');
      return;
    }
    if (module === 'admin_members' && canAccessModule(role, 'admin_members')) {
      navigation.navigate('AdminMembers');
    }
  };

  return (
    <AppLayout currentModule="reports" currentSectionKey="reports" onNavigate={handleNavigate}>
      <ReportsOverviewScreen />
      <View style={styles.logoutWrapper}>
        <Pressable onPress={() => void logout()} style={({ pressed }) => [styles.logoutButton, pressed && styles.pressed]}>
          <Text style={styles.logoutText}>Se deconnecter</Text>
        </Pressable>
      </View>
    </AppLayout>
  );
}

function UsersShell({ navigation }: NativeStackScreenProps<RootStackParamList, 'Users'>) {
  const role = useAuthStore((state) => state.role);
  const logout = useAuthStore((state) => state.logout);

  const handleNavigate = (module: AppModuleKey) => {
    if (module === 'dashboard') {
      navigation.navigate('Dashboard');
      return;
    }
    if (module === 'messages' && canAccessModule(role, 'messages')) {
      navigation.navigate('MessagesList');
      return;
    }
    if (module === 'tasks' && canAccessModule(role, 'tasks')) {
      navigation.navigate('TasksList');
      return;
    }
    if (module === 'files' && canAccessModule(role, 'files')) {
      navigation.navigate('FilesList');
      return;
    }
    if (module === 'reports' && canAccessModule(role, 'reports')) {
      navigation.navigate('DailyReportsList');
      return;
    }
    if (module === 'admin_members' && canAccessModule(role, 'admin_members')) {
      navigation.navigate('Users');
    }
  };

  return (
    <AppLayout currentModule="admin_members" currentSectionKey="users" onNavigate={handleNavigate}>
      <UsersScreen />
      <View style={styles.logoutWrapper}>
        <Pressable onPress={() => void logout()} style={({ pressed }) => [styles.logoutButton, pressed && styles.pressed]}>
          <Text style={styles.logoutText}>Se deconnecter</Text>
        </Pressable>
      </View>
    </AppLayout>
  );
}

function FinanceShell({ navigation }: NativeStackScreenProps<RootStackParamList, 'Finance'>) {
  const role = useAuthStore((state) => state.role);
  const logout = useAuthStore((state) => state.logout);

  const handleNavigate = (module: AppModuleKey) => {
    if (module === 'dashboard') {
      navigation.navigate('Dashboard');
      return;
    }
    if (module === 'messages' && canAccessModule(role, 'messages')) {
      navigation.navigate('MessagesList');
      return;
    }
    if (module === 'tasks' && canAccessModule(role, 'tasks')) {
      navigation.navigate('TasksList');
      return;
    }
    if (module === 'files' && canAccessModule(role, 'files')) {
      navigation.navigate('FilesList');
      return;
    }
    if (module === 'reports' && canAccessModule(role, 'reports')) {
      navigation.navigate('Finance');
      return;
    }
    if (module === 'admin_members' && canAccessModule(role, 'admin_members')) {
      navigation.navigate('Users');
    }
  };

  return (
    <AppLayout currentModule="reports" currentSectionKey="finance" onNavigate={handleNavigate}>
      <FinanceScreen />
      <View style={styles.logoutWrapper}>
        <Pressable onPress={() => void logout()} style={({ pressed }) => [styles.logoutButton, pressed && styles.pressed]}>
          <Text style={styles.logoutText}>Se deconnecter</Text>
        </Pressable>
      </View>
    </AppLayout>
  );
}

function CrmShell({ navigation }: NativeStackScreenProps<RootStackParamList, 'Crm'>) {
  const role = useAuthStore((state) => state.role);
  const logout = useAuthStore((state) => state.logout);

  const handleNavigate = (module: AppModuleKey) => {
    if (module === 'dashboard') {
      navigation.navigate('Dashboard');
      return;
    }
    if (module === 'messages' && canAccessModule(role, 'messages')) {
      navigation.navigate('MessagesList');
      return;
    }
    if (module === 'tasks' && canAccessModule(role, 'tasks')) {
      navigation.navigate('TasksList');
      return;
    }
    if (module === 'files' && canAccessModule(role, 'files')) {
      navigation.navigate('FilesList');
      return;
    }
    if (module === 'reports' && canAccessModule(role, 'reports')) {
      navigation.navigate('Finance');
      return;
    }
    if (module === 'admin_members' && canAccessModule(role, 'admin_members')) {
      navigation.navigate('Users');
    }
  };

  return (
    <AppLayout currentModule="crm" currentSectionKey="crm" onNavigate={handleNavigate}>
      <CrmScreen />
      <View style={styles.logoutWrapper}>
        <Pressable onPress={() => void logout()} style={({ pressed }) => [styles.logoutButton, pressed && styles.pressed]}>
          <Text style={styles.logoutText}>Se deconnecter</Text>
        </Pressable>
      </View>
    </AppLayout>
  );
}

function ProfileShell({ navigation }: NativeStackScreenProps<RootStackParamList, 'Profile'>) {
  const role = useAuthStore((state) => state.role);
  const logout = useAuthStore((state) => state.logout);

  const handleNavigate = (module: AppModuleKey) => {
    if (module === 'dashboard') {
      navigation.navigate('Dashboard');
      return;
    }
    if (module === 'messages' && canAccessModule(role, 'messages')) {
      navigation.navigate('MessagesList');
      return;
    }
    if (module === 'tasks' && canAccessModule(role, 'tasks')) {
      navigation.navigate('TasksList');
      return;
    }
    if (module === 'files' && canAccessModule(role, 'files')) {
      navigation.navigate('FilesList');
      return;
    }
    if (module === 'reports' && canAccessModule(role, 'reports')) {
      navigation.navigate('Finance');
      return;
    }
    if (module === 'admin_members' && canAccessModule(role, 'admin_members')) {
      navigation.navigate('Users');
    }
  };

  return (
    <AppLayout currentModule="dashboard" currentSectionKey="profile" onNavigate={handleNavigate}>
      <ProfileScreen />
      <View style={styles.logoutWrapper}>
        <Pressable onPress={() => void logout()} style={({ pressed }) => [styles.logoutButton, pressed && styles.pressed]}>
          <Text style={styles.logoutText}>Se deconnecter</Text>
        </Pressable>
      </View>
    </AppLayout>
  );
}

export function RootNavigator() {
  const session = useAuthStore((state) => state.session);
  const profile = useAuthStore((state) => state.profile);
  const role = useAuthStore((state) => state.role);
  const companyId = useAuthStore((state) => state.company_id);
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const rolePermissionsQuery = useRolePermissions(role);
  const loading = useAuthStore((state) => state.loading);
  const restoreSession = useAuthStore((state) => state.restoreSession);
  const setSession = useAuthStore((state) => state.setSession);

  const todayDate = new Date().toISOString().slice(0, 10);
  const dailyReportRequiredQuery = useQuery({
    queryKey: ['daily-report-required', companyId, userId, todayDate],
    enabled: Boolean(session && companyId && userId && role && role !== 'super_admin' && role !== 'directeur'),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('daily_reports')
        .select('id')
        .eq('company_id', companyId)
        .eq('user_id', userId)
        .eq('report_date', todayDate)
        .maybeSingle();

      if (error) {
        throw error;
      }

      return !data;
    },
  });

  useEffect(() => {
    restoreSession().catch(() => undefined);

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession).catch(() => undefined);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [restoreSession, setSession]);

  if (loading || (role && rolePermissionsQuery.isLoading) || dailyReportRequiredQuery.isLoading) {
    return (
      <View style={styles.loaderContainer}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  const mustSubmitDailyReport = dailyReportRequiredQuery.data === true;

  return (
    <NavigationContainer linking={linking}>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
          animationDuration: 220,
        }}
      >
        {session ? (
          <>
            {mustSubmitDailyReport ? (
              <Stack.Screen component={DailyReportCreateShell} name="DailyReportCreate" options={{ animation: 'slide_from_bottom' }} />
            ) : null}
            {!mustSubmitDailyReport ? <Stack.Screen component={DashboardShell} name="Dashboard" /> : null}
            {!mustSubmitDailyReport && canAccessModule(role, 'workhub') ? <Stack.Screen component={WorkHubShell} name="WorkHub" /> : null}
            {!mustSubmitDailyReport && canAccessModule(role, 'messages') ? <Stack.Screen component={MessagesListShell} name="MessagesList" /> : null}
            {!mustSubmitDailyReport && canAccessModule(role, 'messages') ? <Stack.Screen component={ChatShell} name="Chat" /> : null}
            {!mustSubmitDailyReport && canAccessModule(role, 'messages') ? (
              <Stack.Screen component={NewConversationShell} name="NewConversation" options={{ animation: 'fade_from_bottom' }} />
            ) : null}
            {!mustSubmitDailyReport && canAccessModule(role, 'tasks') ? <Stack.Screen component={TasksListShell} name="TasksList" /> : null}
            {!mustSubmitDailyReport && canAccessModule(role, 'tasks') ? <Stack.Screen component={TaskDetailsShell} name="TaskDetails" /> : null}
            {!mustSubmitDailyReport && canAccessModule(role, 'tasks') ? (
              <Stack.Screen component={CreateTaskShell} name="CreateTask" options={{ animation: 'slide_from_bottom' }} />
            ) : null}
            {!mustSubmitDailyReport && canAccessModule(role, 'files') ? <Stack.Screen component={FilesListShell} name="FilesList" /> : null}
            {!mustSubmitDailyReport && canAccessModule(role, 'files') ? (
              <Stack.Screen component={UploadFileShell} name="UploadFile" options={{ animation: 'fade_from_bottom' }} />
            ) : null}
            {!mustSubmitDailyReport && canAccessModule(role, 'files') ? <Stack.Screen component={FilePreviewShell} name="FilePreview" /> : null}
            {!mustSubmitDailyReport && canAccessModule(role, 'reports') ? <Stack.Screen component={DailyReportsListShell} name="DailyReportsList" /> : null}
            {!mustSubmitDailyReport && canAccessModule(role, 'reports') ? (
              <Stack.Screen component={DailyReportCreateShell} name="DailyReportCreate" options={{ animation: 'slide_from_bottom' }} />
            ) : null}
            {!mustSubmitDailyReport && canViewReportsOverview(role) ? <Stack.Screen component={ReportsOverviewShell} name="ReportsOverview" /> : null}
            {!mustSubmitDailyReport && canAccessModule(role, 'admin_members') ? <Stack.Screen component={UsersShell} name="Users" /> : null}
            {!mustSubmitDailyReport && canAccessModule(role, 'reports') ? <Stack.Screen component={FinanceShell} name="Finance" /> : null}
            {!mustSubmitDailyReport && canAccessModule(role, 'crm') ? <Stack.Screen component={CrmShell} name="Crm" /> : null}
            {!mustSubmitDailyReport ? <Stack.Screen component={ProfileShell} name="Profile" /> : null}
            {!mustSubmitDailyReport ? <Stack.Screen component={NotificationsListShell} name="NotificationsList" /> : null}
            {!mustSubmitDailyReport && canAccessModule(role, 'admin_members') ? <Stack.Screen component={AdminMembersShell} name="AdminMembers" /> : null}
            {!mustSubmitDailyReport && canWriteModule(role, 'admin_members') ? <Stack.Screen component={RolesManagementShell} name="RolesManagement" /> : null}
            {!mustSubmitDailyReport && canWriteModule(role, 'admin_members') ? <Stack.Screen component={RolePermissionsShell} name="RolePermissions" /> : null}
          </>
        ) : (
          <>
            <Stack.Screen component={LoginScreen} name="Login" />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  loaderContainer: {
    alignItems: 'center',
    backgroundColor: colors.background,
    flex: 1,
    gap: 12,
    justifyContent: 'center',
    padding: 16,
  },
  logoutWrapper: {
    marginTop: 12,
  },
  logoutButton: {
    alignItems: 'center',
    backgroundColor: '#E0E7FF',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  logoutText: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.8,
  },
});
