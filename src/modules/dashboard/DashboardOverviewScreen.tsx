import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useEffect, useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { AnimatedStaggerItem } from '../../components/ui/AnimatedStaggerItem';
import { AppIcon } from '../../components/ui/AppIcon';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { SkeletonBlock } from '../../components/ui/SkeletonBlock';
import { ScalePressable } from '../../components/ui/ScalePressable';
import type { RootStackParamList } from '../../core/navigation/RootNavigator';
import { canAccessModule, canViewDashboardAnalytics } from '../../core/permissions/permissionService';
import { colors } from '../../core/theme/colors';
import { metrics } from '../../core/theme/metrics';
import { supabase } from '../../core/supabase/client';
import { useAuthStore } from '../../store/authStore';
import { DashboardActivityChart } from './DashboardActivityChart';
import { DashboardStatsCard } from './DashboardStatsCard';
import { DashboardTasksByUser } from './DashboardTasksByUser';
import { DashboardTrendChart } from './DashboardTrendChart';

type DashboardStats = {
  company_id: string;
  total_members: number;
  total_tasks: number;
  tasks_done: number;
  tasks_in_progress: number;
  tasks_overdue: number;
  messages_today: number;
};

type ActivityToday = {
  company_id: string;
  messages_today: number;
  tasks_created_today: number;
};

type TasksByUserRow = {
  company_id: string;
  user_id: string;
  tasks_assigned: number;
  tasks_done: number;
};

type TaskRow = {
  id: string;
  title: string;
  status: string;
  due_date: string | null;
};

type MessagesTrendRow = {
  company_id: string;
  day: string;
  messages_count: number;
};

type TasksTrendRow = {
  company_id: string;
  day: string;
  tasks_created_count: number;
};

export function DashboardOverviewScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const queryClient = useQueryClient();
  const role = useAuthStore((state) => state.role);
  const companyId = useAuthStore((state) => state.company_id);
  const user = useAuthStore((state) => state.user);
  const canViewAnalytics = canViewDashboardAnalytics(role);

  const statsQuery = useQuery({
    queryKey: ['dashboard-stats', companyId],
    enabled: Boolean(companyId && canViewAnalytics),
    queryFn: async (): Promise<DashboardStats | null> => {
      const { data, error } = await supabase
        .from('dashboard_stats')
        .select('company_id,total_members,total_tasks,tasks_done,tasks_in_progress,tasks_overdue,messages_today')
        .eq('company_id', companyId)
        .maybeSingle();

      if (error) {
        throw error;
      }
      return data as DashboardStats | null;
    },
  });

  const activityQuery = useQuery({
    queryKey: ['dashboard-activity-today', companyId],
    enabled: Boolean(companyId && canViewAnalytics),
    queryFn: async (): Promise<ActivityToday | null> => {
      const { data, error } = await supabase
        .from('activity_today')
        .select('company_id,messages_today,tasks_created_today')
        .eq('company_id', companyId)
        .maybeSingle();

      if (error) {
        throw error;
      }
      return data as ActivityToday | null;
    },
  });

  const tasksByUserQuery = useQuery({
    queryKey: ['dashboard-tasks-by-user', companyId],
    enabled: Boolean(companyId && canViewAnalytics),
    queryFn: async (): Promise<TasksByUserRow[]> => {
      const { data, error } = await supabase
        .from('tasks_by_user')
        .select('company_id,user_id,tasks_assigned,tasks_done')
        .eq('company_id', companyId);

      if (error) {
        throw error;
      }
      return (data ?? []) as TasksByUserRow[];
    },
  });

  const overdueTasksQuery = useQuery({
    queryKey: ['dashboard-overdue-tasks', companyId],
    enabled: Boolean(companyId && canViewAnalytics),
    queryFn: async (): Promise<TaskRow[]> => {
      const { data, error } = await supabase
        .from('tasks')
        .select('id,title,status,due_date')
        .eq('company_id', companyId)
        .neq('status', 'done')
        .lt('due_date', new Date().toISOString())
        .order('due_date', { ascending: true });

      if (error) {
        throw error;
      }
      return (data ?? []) as TaskRow[];
    },
  });

  const messagesTrendQuery = useQuery({
    queryKey: ['dashboard-messages-trend-7d', companyId],
    enabled: Boolean(companyId && canViewAnalytics),
    queryFn: async (): Promise<MessagesTrendRow[]> => {
      const { data, error } = await supabase
        .from('dashboard_messages_trend_7d')
        .select('company_id,day,messages_count')
        .eq('company_id', companyId)
        .order('day', { ascending: true });

      if (error) {
        throw error;
      }

      return (data ?? []) as MessagesTrendRow[];
    },
  });

  const tasksTrendQuery = useQuery({
    queryKey: ['dashboard-tasks-trend-7d', companyId],
    enabled: Boolean(companyId && canViewAnalytics),
    queryFn: async (): Promise<TasksTrendRow[]> => {
      const { data, error } = await supabase
        .from('dashboard_tasks_trend_7d')
        .select('company_id,day,tasks_created_count')
        .eq('company_id', companyId)
        .order('day', { ascending: true });

      if (error) {
        throw error;
      }

      return (data ?? []) as TasksTrendRow[];
    },
  });

  const myTasksQuery = useQuery({
    queryKey: ['dashboard-my-tasks', user?.id, companyId],
    enabled: Boolean(user?.id && companyId && !canViewAnalytics),
    queryFn: async (): Promise<TaskRow[]> => {
      const { data, error } = await supabase
        .from('tasks')
        .select('id,title,status,due_date')
        .eq('company_id', companyId)
        .eq('assigned_to', user?.id ?? '')
        .order('created_at', { ascending: false });

      if (error) {
        throw error;
      }
      return (data ?? []) as TaskRow[];
    },
  });

  useEffect(() => {
    if (!companyId) {
      return;
    }

    const channel = supabase
      .channel(`dashboard-overview-${companyId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks' }, () => {
        queryClient.invalidateQueries({ queryKey: ['dashboard-stats', companyId] }).catch(() => undefined);
        queryClient.invalidateQueries({ queryKey: ['dashboard-activity-today', companyId] }).catch(() => undefined);
        queryClient.invalidateQueries({ queryKey: ['dashboard-tasks-by-user', companyId] }).catch(() => undefined);
        queryClient.invalidateQueries({ queryKey: ['dashboard-overdue-tasks', companyId] }).catch(() => undefined);
        queryClient.invalidateQueries({ queryKey: ['dashboard-messages-trend-7d', companyId] }).catch(() => undefined);
        queryClient.invalidateQueries({ queryKey: ['dashboard-tasks-trend-7d', companyId] }).catch(() => undefined);
        queryClient.invalidateQueries({ queryKey: ['dashboard-my-tasks', user?.id, companyId] }).catch(() => undefined);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, () => {
        queryClient.invalidateQueries({ queryKey: ['dashboard-stats', companyId] }).catch(() => undefined);
        queryClient.invalidateQueries({ queryKey: ['dashboard-activity-today', companyId] }).catch(() => undefined);
        queryClient.invalidateQueries({ queryKey: ['dashboard-messages-trend-7d', companyId] }).catch(() => undefined);
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel).catch(() => undefined);
    };
  }, [companyId, queryClient, user?.id]);

  const stats = statsQuery.data;
  const activity = activityQuery.data;
  const tasksByUser = useMemo(() => tasksByUserQuery.data ?? [], [tasksByUserQuery.data]);
  const overdueTasks = useMemo(() => overdueTasksQuery.data ?? [], [overdueTasksQuery.data]);
  const myTasks = useMemo(() => myTasksQuery.data ?? [], [myTasksQuery.data]);
  const messagesTrendPoints = useMemo(
    () => (messagesTrendQuery.data ?? []).map((row) => ({ day: row.day, value: row.messages_count })),
    [messagesTrendQuery.data],
  );
  const tasksTrendPoints = useMemo(
    () => (tasksTrendQuery.data ?? []).map((row) => ({ day: row.day, value: row.tasks_created_count })),
    [tasksTrendQuery.data],
  );
  const analyticsLoading =
    statsQuery.isLoading ||
    activityQuery.isLoading ||
    tasksByUserQuery.isLoading ||
    overdueTasksQuery.isLoading ||
    messagesTrendQuery.isLoading ||
    tasksTrendQuery.isLoading;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <ScreenHeader title="Dashboard entreprise" subtitle="Vue synthese des performances et priorites" />

      <AnimatedStaggerItem index={0}>
        <View style={styles.quickActions}>
          {canAccessModule(role, 'tasks') ? (
            <ScalePressable
              accessibilityLabel="Creer une nouvelle tache"
              onPress={() => navigation.navigate('CreateTask')}
              pressedStyle={styles.pressed}
              style={styles.quickAction}
            >
              <View style={styles.quickActionInner}>
                <AppIcon name="add-circle-outline" tone="muted" />
                <Text style={styles.quickActionText}>Nouvelle tache</Text>
              </View>
            </ScalePressable>
          ) : null}
          {canAccessModule(role, 'messages') ? (
            <ScalePressable
              accessibilityLabel="Demarrer une nouvelle conversation"
              onPress={() => navigation.navigate('NewConversation')}
              pressedStyle={styles.pressed}
              style={styles.quickAction}
            >
              <View style={styles.quickActionInner}>
                <AppIcon name="chatbubble-ellipses-outline" tone="muted" />
                <Text style={styles.quickActionText}>Nouveau message</Text>
              </View>
            </ScalePressable>
          ) : null}
          {canAccessModule(role, 'files') ? (
            <ScalePressable
              accessibilityLabel="Uploader un nouveau fichier"
              onPress={() => navigation.navigate('UploadFile')}
              pressedStyle={styles.pressed}
              style={styles.quickAction}
            >
              <View style={styles.quickActionInner}>
                <AppIcon name="cloud-upload-outline" tone="muted" />
                <Text style={styles.quickActionText}>Uploader fichier</Text>
              </View>
            </ScalePressable>
          ) : null}
        </View>
      </AnimatedStaggerItem>

      {canViewAnalytics ? (
        <>
          {analyticsLoading ? (
            <AnimatedStaggerItem index={1}>
              <View style={styles.skeletonGrid}>
                <SkeletonBlock height={74} />
                <SkeletonBlock height={74} />
                <SkeletonBlock height={74} />
              </View>
            </AnimatedStaggerItem>
          ) : null}
          <AnimatedStaggerItem index={1}>
            <View style={styles.statsGrid}>
              <DashboardStatsCard iconName="people-outline" label="Membres" tone="ok" value={stats?.total_members ?? 0} />
              <DashboardStatsCard iconName="list-outline" label="Taches total" tone="neutral" value={stats?.total_tasks ?? 0} />
              <DashboardStatsCard iconName="checkmark-done-circle-outline" label="Taches terminees" tone="ok" value={stats?.tasks_done ?? 0} />
              <DashboardStatsCard
                iconName="time-outline"
                label="En cours"
                tone="warning"
                value={stats?.tasks_in_progress ?? 0}
              />
              <DashboardStatsCard
                iconName="alert-circle-outline"
                label="En retard"
                tone={((stats?.tasks_overdue ?? 0) > 0 ? 'danger' : 'ok')}
                value={stats?.tasks_overdue ?? 0}
              />
              <DashboardStatsCard iconName="mail-unread-outline" label="Messages aujourd'hui" tone="ok" value={stats?.messages_today ?? 0} />
            </View>
          </AnimatedStaggerItem>

          <AnimatedStaggerItem index={2}>
            <DashboardActivityChart
              messagesToday={activity?.messages_today ?? 0}
              tasksCreatedToday={activity?.tasks_created_today ?? 0}
            />
          </AnimatedStaggerItem>

          <AnimatedStaggerItem index={3}>
            <DashboardTasksByUser rows={tasksByUser} />
          </AnimatedStaggerItem>

          <AnimatedStaggerItem index={4}>
            <DashboardTrendChart title="Messages (7 jours)" points={messagesTrendPoints} tone="green" />
          </AnimatedStaggerItem>
          <AnimatedStaggerItem index={5}>
            <DashboardTrendChart title="Taches creees (7 jours)" points={tasksTrendPoints} tone="orange" />
          </AnimatedStaggerItem>

          <AnimatedStaggerItem index={6}>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Taches en retard</Text>
              {overdueTasks.length === 0 ? <Text style={styles.info}>Aucune tache en retard.</Text> : null}
              {overdueTasks.map((task) => (
                <ScalePressable
                  accessibilityLabel={`Ouvrir la tache en retard ${task.title}`}
                  key={task.id}
                  onPress={() => navigation.navigate('TaskDetails', { taskId: task.id })}
                  pressedStyle={styles.pressed}
                  style={styles.taskRow}
                >
                  <Text style={styles.taskTitle}>{task.title}</Text>
                  <Text style={styles.taskMeta}>
                    Echeance: {task.due_date ? new Date(task.due_date).toLocaleString() : 'Aucune'}
                  </Text>
                </ScalePressable>
              ))}
            </View>
          </AnimatedStaggerItem>
        </>
      ) : (
        <AnimatedStaggerItem index={1}>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Mes taches</Text>
            {myTasksQuery.isLoading ? <Text style={styles.info}>Chargement...</Text> : null}
            {myTasks.length === 0 && !myTasksQuery.isLoading ? <Text style={styles.info}>Aucune tache assignee.</Text> : null}
            {myTasks.map((task) => (
              <ScalePressable
                accessibilityLabel={`Ouvrir ma tache ${task.title}`}
                key={task.id}
                onPress={() => navigation.navigate('TaskDetails', { taskId: task.id })}
                pressedStyle={styles.pressed}
                style={styles.taskRow}
              >
                <Text style={styles.taskTitle}>{task.title}</Text>
                <Text style={styles.taskMeta}>Statut: {task.status}</Text>
                <Text style={styles.taskMeta}>
                  Echeance: {task.due_date ? new Date(task.due_date).toLocaleString() : 'Aucune'}
                </Text>
              </ScalePressable>
            ))}
          </View>
        </AnimatedStaggerItem>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: metrics.spacing.sm,
    paddingBottom: metrics.spacing.md,
  },
  quickActions: {
    flexDirection: 'row',
    gap: metrics.spacing.xs,
  },
  quickAction: {
    backgroundColor: colors.primary,
    borderRadius: metrics.radius.md,
    paddingHorizontal: metrics.spacing.sm,
    paddingVertical: metrics.spacing.sm,
    ...metrics.shadow.card,
  },
  quickActionInner: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  quickActionText: {
    color: colors.primaryText,
    fontSize: 12,
    fontWeight: '700',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: metrics.spacing.xs,
  },
  skeletonGrid: {
    gap: metrics.spacing.xs,
  },
  section: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: metrics.radius.md,
    borderWidth: 1,
    gap: metrics.spacing.xs,
    padding: metrics.spacing.sm,
    ...metrics.shadow.card,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  info: {
    color: colors.mutedText,
    fontSize: 13,
  },
  taskRow: {
    backgroundColor: colors.surfaceNeutral,
    borderColor: colors.border,
    borderRadius: metrics.radius.sm,
    borderWidth: 1,
    gap: 3,
    padding: metrics.spacing.xs,
  },
  taskTitle: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  taskMeta: {
    color: colors.mutedText,
    fontSize: 12,
    fontWeight: '500',
  },
  pressed: {
    opacity: 0.85,
  },
});
