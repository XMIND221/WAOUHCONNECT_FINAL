import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AnimatedStaggerItem } from '../../components/ui/AnimatedStaggerItem';
import { AppIcon } from '../../components/ui/AppIcon';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { SkeletonBlock } from '../../components/ui/SkeletonBlock';
import { ScalePressable } from '../../components/ui/ScalePressable';
import { ScreenState } from '../../components/ui/ScreenState';
import { TextField } from '../../components/ui/TextField';
import type { RootStackParamList } from '../../core/navigation/RootNavigator';
import { canAccessModule } from '../../core/permissions/permissionService';
import { colors } from '../../core/theme/colors';
import { metrics } from '../../core/theme/metrics';
import { supabase } from '../../core/supabase/client';
import { useAuthStore } from '../../store/authStore';

type ActivityType = 'message' | 'task_assigned' | 'task_completed' | 'file_uploaded' | 'notification';

type ActivityRow = {
  id: string;
  type: ActivityType;
  user_id: string;
  related_id: string | null;
  message: string;
  created_at: string;
};

const ACTIVITY_LABELS: Record<ActivityType, string> = {
  message: 'Nouveau message',
  task_assigned: 'Tache assignee',
  task_completed: 'Tache terminee',
  file_uploaded: 'Fichier ajoute',
  notification: 'Notification',
};

type ActivityFilter = 'all' | ActivityType;
type LeadershipSnapshot = {
  missingReports: Array<{ user_id: string; label: string }>;
  overdueByUser: Array<{ user_id: string; label: string; overdueCount: number }>;
  blockers: Array<{ user_id: string; label: string; blockers: string }>;
};

export function WorkHubScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const queryClient = useQueryClient();
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const companyId = useAuthStore((state) => state.company_id);
  const role = useAuthStore((state) => state.role);
  const [activeFilter, setActiveFilter] = useState<ActivityFilter>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const feedOpacity = React.useRef(new Animated.Value(1)).current;
  const todayDate = new Date().toISOString().slice(0, 10);
  const leadershipMode = role === 'directeur' || role === 'super_admin' || role === 'admin';

  const activitiesQuery = useQuery({
    queryKey: ['workhub-activities', userId],
    enabled: Boolean(userId),
    queryFn: async (): Promise<ActivityRow[]> => {
      const { data, error } = await supabase
        .from('activities')
        .select('id,type,user_id,related_id,message,created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) {
        throw error;
      }

      return (data ?? []) as ActivityRow[];
    },
  });

  useEffect(() => {
    if (!userId) {
      return;
    }

    const channel = supabase
      .channel(`workhub-${userId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'activities', filter: `user_id=eq.${userId}` },
        () => {
          queryClient.invalidateQueries({ queryKey: ['workhub-activities', userId] }).catch(() => undefined);
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel).catch(() => undefined);
    };
  }, [queryClient, userId]);

  const activities = useMemo(() => activitiesQuery.data ?? [], [activitiesQuery.data]);
  const unreadNotificationsQuery = useQuery({
    queryKey: ['workhub-unread-notifications', userId, companyId],
    enabled: Boolean(userId && companyId),
    queryFn: async () => {
      const { count, error } = await supabase
        .from('notifications')
        .select('id', { head: true, count: 'exact' })
        .eq('user_id', userId)
        .eq('company_id', companyId)
        .eq('is_read', false);

      if (error) {
        throw error;
      }
      return count ?? 0;
    },
  });
  const urgentTasksQuery = useQuery({
    queryKey: ['workhub-urgent-tasks', companyId, userId],
    enabled: Boolean(companyId && userId),
    queryFn: async (): Promise<Array<{ id: string; title: string; due_date: string | null; status: string }>> => {
      const nowIso = new Date().toISOString();
      const { data, error } = await supabase
        .from('tasks')
        .select('id,title,due_date,status,assigned_to,created_by')
        .eq('company_id', companyId)
        .neq('status', 'done')
        .lt('due_date', nowIso)
        .or(`assigned_to.eq.${userId},created_by.eq.${userId}`)
        .order('due_date', { ascending: true })
        .limit(5);

      if (error) {
        throw error;
      }
      return (data ?? []) as Array<{ id: string; title: string; due_date: string | null; status: string }>;
    },
  });
  const dailyReportRequiredQuery = useQuery({
    queryKey: ['workhub-daily-report-required', companyId, userId, role, todayDate],
    enabled: Boolean(companyId && userId && role && role !== 'super_admin' && role !== 'directeur'),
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

  const unreadCount = unreadNotificationsQuery.data ?? 0;
  const myOpenTasksQuery = useQuery({
    queryKey: ['workhub-my-open-tasks', companyId, userId],
    enabled: Boolean(companyId && userId),
    queryFn: async () => {
      const { count, error } = await supabase
        .from('tasks')
        .select('id', { head: true, count: 'exact' })
        .eq('company_id', companyId)
        .neq('status', 'done')
        .or(`assigned_to.eq.${userId},created_by.eq.${userId}`);
      if (error) {
        throw error;
      }
      return count ?? 0;
    },
  });
  const myConversationsQuery = useQuery({
    queryKey: ['workhub-my-conversations', userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const { count, error } = await supabase
        .from('conversation_participants')
        .select('conversation_id', { head: true, count: 'exact' })
        .eq('user_id', userId);
      if (error) {
        throw error;
      }
      return count ?? 0;
    },
  });
  const leadershipSnapshotQuery = useQuery({
    queryKey: ['workhub-leadership-snapshot', companyId, todayDate],
    enabled: Boolean(companyId && leadershipMode),
    queryFn: async (): Promise<LeadershipSnapshot> => {
      if (!companyId) {
        return { missingReports: [], overdueByUser: [], blockers: [] };
      }

      const { data: members, error: membersError } = await supabase
        .from('user_profiles')
        .select('user_id,full_name,email,role')
        .eq('company_id', companyId)
        .eq('is_active', true);
      if (membersError) {
        throw membersError;
      }

      const { data: overdueTasks, error: overdueTasksError } = await supabase
        .from('tasks')
        .select('id,assigned_to,due_date,status')
        .eq('company_id', companyId)
        .neq('status', 'done')
        .lt('due_date', new Date().toISOString());
      if (overdueTasksError) {
        throw overdueTasksError;
      }

      const { data: reports, error: reportsError } = await supabase
        .from('daily_reports')
        .select('user_id,blockers')
        .eq('company_id', companyId)
        .eq('report_date', todayDate);
      if (reportsError) {
        throw reportsError;
      }

      const labelByUserId = new Map<string, string>();
      (members ?? []).forEach((member) => {
        labelByUserId.set(member.user_id, resolveMemberLabel(member.full_name, member.email, member.user_id));
      });

      const reportUserIds = new Set((reports ?? []).map((row) => row.user_id));
      const missingReports = (members ?? [])
        .filter((member) => member.role !== 'super_admin' && member.role !== 'directeur')
        .filter((member) => !reportUserIds.has(member.user_id))
        .map((member) => ({
          user_id: member.user_id,
          label: labelByUserId.get(member.user_id) ?? member.user_id.slice(0, 8),
        }))
        .sort((a, b) => a.label.localeCompare(b.label));

      const overdueMap = new Map<string, number>();
      (overdueTasks ?? []).forEach((task) => {
        const assignee = task.assigned_to ?? 'unassigned';
        overdueMap.set(assignee, (overdueMap.get(assignee) ?? 0) + 1);
      });

      const overdueByUser = [...overdueMap.entries()]
        .map(([userId, overdueCount]) => ({
          user_id: userId,
          label: userId === 'unassigned' ? 'Non assigne' : (labelByUserId.get(userId) ?? userId.slice(0, 8)),
          overdueCount,
        }))
        .sort((a, b) => b.overdueCount - a.overdueCount)
        .slice(0, 8);

      const blockers = (reports ?? [])
        .filter((row) => (row.blockers ?? '').trim().length > 0)
        .map((row) => ({
          user_id: row.user_id,
          label: labelByUserId.get(row.user_id) ?? row.user_id.slice(0, 8),
          blockers: row.blockers.trim(),
        }))
        .slice(0, 8);

      return { missingReports, overdueByUser, blockers };
    },
  });
  const urgentTasks = urgentTasksQuery.data ?? [];
  const mustSubmitDailyReport = dailyReportRequiredQuery.data === true;
  const myOpenTasksCount = myOpenTasksQuery.data ?? 0;
  const myConversationsCount = myConversationsQuery.data ?? 0;
  const leadershipSnapshot = leadershipSnapshotQuery.data;
  const topCardsLoading =
    unreadNotificationsQuery.isLoading ||
    urgentTasksQuery.isLoading ||
    myOpenTasksQuery.isLoading ||
    myConversationsQuery.isLoading;
  const urgentActivitiesCount = activities.filter((row) => row.type === 'task_assigned' || row.type === 'notification').length;
  const filterCounts = useMemo(
    () => ({
      all: activities.length,
      message: activities.filter((row) => row.type === 'message').length,
      task_assigned: activities.filter((row) => row.type === 'task_assigned').length,
      task_completed: activities.filter((row) => row.type === 'task_completed').length,
      file_uploaded: activities.filter((row) => row.type === 'file_uploaded').length,
      notification: activities.filter((row) => row.type === 'notification').length,
    }),
    [activities],
  );
  const filteredActivities = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase();
    return activities.filter((activity) => {
      const matchesFilter = activeFilter === 'all' ? true : activity.type === activeFilter;
      const matchesSearch =
        normalizedSearch.length === 0
          ? true
          : activity.message.toLowerCase().includes(normalizedSearch) ||
            ACTIVITY_LABELS[activity.type].toLowerCase().includes(normalizedSearch);
      return matchesFilter && matchesSearch;
    });
  }, [activities, activeFilter, searchTerm]);

  const groupedByDate = useMemo(() => {
    const groups = new Map<string, ActivityRow[]>();
    filteredActivities.forEach((activity) => {
      const key = new Date(activity.created_at).toLocaleDateString();
      const list = groups.get(key) ?? [];
      list.push(activity);
      groups.set(key, list);
    });
    return [...groups.entries()];
  }, [filteredActivities]);

  const lastRefreshAt = useMemo(() => {
    if (activities.length === 0) {
      return null;
    }
    return new Date(activities[0].created_at).toLocaleString();
  }, [activities]);

  useEffect(() => {
    feedOpacity.setValue(0.68);
    Animated.timing(feedOpacity, {
      toValue: 1,
      duration: 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [activeFilter, feedOpacity, searchTerm]);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <ScreenHeader title="Work Hub Central" subtitle="Cockpit quotidien: priorites, actions rapides et flux temps reel" />
      {topCardsLoading ? (
        <AnimatedStaggerItem index={0}>
          <View style={styles.skeletonGrid}>
            <SkeletonBlock height={72} />
            <SkeletonBlock height={72} />
          </View>
        </AnimatedStaggerItem>
      ) : null}
      <AnimatedStaggerItem index={1}>
        <View style={styles.kpiGrid}>
          <KpiCard iconName="pulse-outline" label="Activites" tone="info" value={String(filterCounts.all)} />
          <KpiCard
            iconName="alert-circle-outline"
            label="Urgences"
            pulse={urgentTasks.length + urgentActivitiesCount > 0}
            tone="danger"
            value={String(urgentTasks.length + urgentActivitiesCount)}
          />
          <KpiCard iconName="notifications-outline" label="Non lues" pulse={unreadCount > 0} tone="warning" value={String(unreadCount)} />
          <KpiCard
            iconName="document-text-outline"
            label="Rapport du jour"
            tone={mustSubmitDailyReport ? 'danger' : 'success'}
            value={mustSubmitDailyReport ? 'A envoyer' : 'OK'}
          />
        </View>
      </AnimatedStaggerItem>

      <AnimatedStaggerItem index={2}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Vue centralisee des modules</Text>
          <View style={styles.moduleGrid}>
            <ModuleCard
              count={myConversationsCount}
              disabled={!canAccessModule(role, 'messages')}
              iconName="chatbubble-ellipses-outline"
              label="Messagerie"
              onPress={() => navigation.navigate('MessagesList')}
              subtitle="Conversations actives"
            />
            <ModuleCard
              count={myOpenTasksCount}
              disabled={!canAccessModule(role, 'tasks')}
              iconName="checkbox-outline"
              label="Taches"
              onPress={() => navigation.navigate('TasksList')}
              subtitle="Taches ouvertes"
            />
            <ModuleCard
              count={unreadCount}
              iconName="notifications-outline"
              label="Notifications"
              onPress={() => navigation.navigate('NotificationsList')}
              subtitle="A traiter"
            />
            <ModuleCard
              count={mustSubmitDailyReport ? 1 : 0}
              disabled={!canAccessModule(role, 'reports')}
              iconName="document-text-outline"
              label="Rapports"
              onPress={() => navigation.navigate(mustSubmitDailyReport ? 'DailyReportCreate' : 'DailyReportsList')}
              subtitle={mustSubmitDailyReport ? 'Envoi requis aujourd hui' : 'A jour'}
            />
          </View>
        </View>
      </AnimatedStaggerItem>

      {leadershipMode ? (
        <AnimatedStaggerItem index={3}>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Mode direction: pilotage equipe</Text>
            {leadershipSnapshotQuery.isLoading ? <ScreenState variant="loading" title="Chargement pilotage equipe..." /> : null}
            {leadershipSnapshotQuery.isError ? (
              <ScreenState
                variant="error"
                title="Impossible de charger les indicateurs equipe"
                description={leadershipSnapshotQuery.error instanceof Error ? leadershipSnapshotQuery.error.message : 'Erreur inconnue'}
              />
            ) : null}
            {leadershipSnapshot ? (
              <>
                <View style={styles.leadershipGrid}>
                  <KpiCard label="Rapports manquants" tone={leadershipSnapshot.missingReports.length > 0 ? 'danger' : 'success'} value={String(leadershipSnapshot.missingReports.length)} />
                  <KpiCard
                    iconName="alert-circle-outline"
                    label="Personnes en retard taches"
                    tone={leadershipSnapshot.overdueByUser.length > 0 ? 'warning' : 'success'}
                    value={String(leadershipSnapshot.overdueByUser.length)}
                  />
                  <KpiCard iconName="warning-outline" label="Blocages declares" tone={leadershipSnapshot.blockers.length > 0 ? 'warning' : 'success'} value={String(leadershipSnapshot.blockers.length)} />
                </View>

                <View style={styles.leadershipBlock}>
                  <Text style={styles.leadershipTitle}>Rapports non envoyes aujourd hui</Text>
                  {leadershipSnapshot.missingReports.length === 0 ? (
                    <Text style={styles.info}>Tous les collaborateurs concernes ont envoye leur rapport.</Text>
                  ) : (
                    leadershipSnapshot.missingReports.map((row) => (
                      <Text key={row.user_id} style={styles.leadershipItem}>
                        - {row.label}
                      </Text>
                    ))
                  )}
                </View>

                <View style={styles.leadershipBlock}>
                  <Text style={styles.leadershipTitle}>Top urgences taches par collaborateur</Text>
                  {leadershipSnapshot.overdueByUser.length === 0 ? (
                    <Text style={styles.info}>Aucune urgence en retard en ce moment.</Text>
                  ) : (
                    leadershipSnapshot.overdueByUser.map((row) => (
                      <Text key={row.user_id} style={styles.leadershipItem}>
                        - {row.label}: {row.overdueCount} tache(s) en retard
                      </Text>
                    ))
                  )}
                </View>

                <View style={styles.leadershipBlock}>
                  <Text style={styles.leadershipTitle}>Blocages declares aujourd hui</Text>
                  {leadershipSnapshot.blockers.length === 0 ? (
                    <Text style={styles.info}>Aucun blocage declare.</Text>
                  ) : (
                    leadershipSnapshot.blockers.map((row) => (
                      <View key={`${row.user_id}-${row.blockers.slice(0, 18)}`} style={styles.blockerCard}>
                        <Text style={styles.blockerUser}>{row.label}</Text>
                        <Text style={styles.blockerText}>{row.blockers}</Text>
                      </View>
                    ))
                  )}
                </View>
              </>
            ) : null}
          </View>
        </AnimatedStaggerItem>
      ) : null}

      <AnimatedStaggerItem index={4}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Actions rapides</Text>
          <View style={styles.quickRow}>
            <QuickActionCard
              disabled={!canAccessModule(role, 'messages')}
              iconName="chatbubble-ellipses-outline"
              label="Nouveau message"
              onPress={() => navigation.navigate('NewConversation')}
            />
            <QuickActionCard
              disabled={!canAccessModule(role, 'tasks')}
              iconName="add-circle-outline"
              label="Nouvelle tache"
              onPress={() => navigation.navigate('CreateTask')}
            />
            <QuickActionCard
              disabled={!canAccessModule(role, 'files')}
              iconName="cloud-upload-outline"
              label="Uploader fichier"
              onPress={() => navigation.navigate('UploadFile')}
            />
            <QuickActionCard
              disabled={!canAccessModule(role, 'reports')}
              iconName="document-text-outline"
              label={mustSubmitDailyReport ? 'Envoyer rapport' : 'Voir rapports'}
              onPress={() => navigation.navigate(mustSubmitDailyReport ? 'DailyReportCreate' : 'DailyReportsList')}
            />
            <QuickActionCard iconName="notifications-outline" label="Notifications" onPress={() => navigation.navigate('NotificationsList')} />
          </View>
        </View>
      </AnimatedStaggerItem>

      <AnimatedStaggerItem index={5}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Priorites immediates</Text>
          {mustSubmitDailyReport ? (
            <ScalePressable
              accessibilityLabel="Rapport journalier obligatoire non envoye. Ouvrir formulaire d'envoi."
              onPress={() => navigation.navigate('DailyReportCreate')}
              pressedStyle={styles.pressed}
              style={styles.alertCard}
            >
              <Text style={styles.alertTitle}>Rapport journalier obligatoire non envoye</Text>
              <Text style={styles.alertText}>Cliquez pour envoyer le rapport et debloquer totalement les modules.</Text>
            </ScalePressable>
          ) : null}
          {urgentTasks.length === 0 ? (
            <Text style={styles.info}>Aucune tache en retard dans votre perimetre.</Text>
          ) : (
            urgentTasks.map((task) => (
              <ScalePressable
                key={task.id}
                accessibilityLabel={`Urgence tache ${task.title}. Statut ${task.status}. Ouvrir le detail.`}
                onPress={() => navigation.navigate('TaskDetails', { taskId: task.id })}
                pressedStyle={styles.pressed}
                style={styles.priorityCard}
              >
                <Text style={styles.priorityTitle}>{task.title}</Text>
                <Text style={styles.priorityMeta}>Echeance: {task.due_date ? new Date(task.due_date).toLocaleString() : 'Aucune'}</Text>
                <Text style={styles.priorityMeta}>Statut: {task.status}</Text>
              </ScalePressable>
            ))
          )}
        </View>
      </AnimatedStaggerItem>

      <AnimatedStaggerItem index={6}>
        <Text style={styles.info}>
          Activites: {filterCounts.all} {lastRefreshAt ? `| Derniere activite: ${lastRefreshAt}` : ''}
        </Text>
      </AnimatedStaggerItem>
      <AnimatedStaggerItem index={7}>
        <TextField
          autoCapitalize="none"
          label="Recherche dans le flux"
          onChangeText={setSearchTerm}
          value={searchTerm}
        />
      </AnimatedStaggerItem>
      <AnimatedStaggerItem index={8}>
        <View style={styles.filterRow}>
        <FilterChip active={activeFilter === 'all'} label={`Tous (${filterCounts.all})`} onPress={() => setActiveFilter('all')} />
        <FilterChip
          active={activeFilter === 'message'}
          label={`Messages (${filterCounts.message})`}
          onPress={() => setActiveFilter('message')}
        />
        <FilterChip
          active={activeFilter === 'task_assigned'}
          label={`Assignees (${filterCounts.task_assigned})`}
          onPress={() => setActiveFilter('task_assigned')}
        />
        <FilterChip
          active={activeFilter === 'task_completed'}
          label={`Terminees (${filterCounts.task_completed})`}
          onPress={() => setActiveFilter('task_completed')}
        />
        <FilterChip
          active={activeFilter === 'file_uploaded'}
          label={`Fichiers (${filterCounts.file_uploaded})`}
          onPress={() => setActiveFilter('file_uploaded')}
        />
        <FilterChip
          active={activeFilter === 'notification'}
          label={`Notifications (${filterCounts.notification})`}
          onPress={() => setActiveFilter('notification')}
        />
        </View>
      </AnimatedStaggerItem>

      {activitiesQuery.isLoading ? <ScreenState variant="loading" title="Chargement du Work Hub..." /> : null}
      {activitiesQuery.isError ? (
        <ScreenState
          variant="error"
          title="Impossible de charger le Work Hub"
          description={activitiesQuery.error instanceof Error ? activitiesQuery.error.message : 'Erreur inconnue'}
        />
      ) : null}
      {!activitiesQuery.isLoading && filteredActivities.length === 0 ? (
        <ScreenState
          variant="empty"
          title="Aucune activite pour ce filtre"
          description="Ajustez le filtre ou la recherche pour afficher des activites."
        />
      ) : null}

      <Animated.View style={{ opacity: feedOpacity }}>
        {groupedByDate.map(([day, rows], groupIndex) => (
          <AnimatedStaggerItem index={9 + groupIndex} key={day}>
            <View style={styles.groupBlock}>
              <Text style={styles.groupTitle}>{formatDateGroupLabel(day)}</Text>
              {rows.map((activity) => (
                <ScalePressable
                  key={activity.id}
                  accessibilityLabel={`${ACTIVITY_LABELS[activity.type]}. ${activity.message}`}
                  onPress={() => handleActivityNavigation(activity, navigation)}
                  pressedStyle={styles.pressed}
                  style={styles.card}
                >
                  <View style={styles.cardHeader}>
                    <View style={[styles.typeBadge, getBadgeStyle(activity.type)]}>
                      <Text style={styles.typeBadgeText}>{ACTIVITY_LABELS[activity.type] ?? activity.type}</Text>
                    </View>
                    <Text style={styles.cardDate}>{new Date(activity.created_at).toLocaleString()}</Text>
                  </View>
                  <Text style={styles.cardMessage}>{activity.message}</Text>
                </ScalePressable>
              ))}
            </View>
          </AnimatedStaggerItem>
        ))}
      </Animated.View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: metrics.spacing.sm,
    paddingBottom: metrics.spacing.md,
  },
  info: {
    color: colors.mutedText,
    fontSize: 13,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: metrics.spacing.sm,
  },
  skeletonGrid: {
    gap: metrics.spacing.xs,
  },
  kpiCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: metrics.radius.md,
    borderWidth: 1,
    gap: 4,
    minWidth: 148,
    padding: metrics.spacing.sm,
    ...metrics.shadow.card,
  },
  kpiLabel: {
    color: colors.mutedText,
    fontSize: 12,
    fontWeight: '600',
  },
  kpiValue: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '800',
  },
  kpiHead: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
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
    fontSize: 14,
    fontWeight: '800',
  },
  quickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: metrics.spacing.xs,
  },
  moduleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: metrics.spacing.xs,
  },
  leadershipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: metrics.spacing.xs,
  },
  leadershipBlock: {
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.border,
    borderRadius: metrics.radius.md,
    borderWidth: 1,
    gap: 4,
    padding: metrics.spacing.sm,
  },
  leadershipTitle: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '800',
  },
  leadershipItem: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '500',
  },
  blockerCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: metrics.radius.sm,
    borderWidth: 1,
    gap: 2,
    padding: metrics.spacing.xs,
  },
  blockerUser: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  blockerText: {
    color: colors.text,
    fontSize: 12,
  },
  moduleCard: {
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.border,
    borderRadius: metrics.radius.md,
    borderWidth: 1,
    gap: 4,
    minWidth: 170,
    padding: metrics.spacing.sm,
    ...metrics.shadow.card,
  },
  moduleLabel: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  moduleCount: {
    color: colors.primary,
    fontSize: 18,
    fontWeight: '800',
  },
  moduleSubtitle: {
    color: colors.mutedText,
    fontSize: 11,
    fontWeight: '500',
  },
  moduleCardDisabled: {
    opacity: 0.5,
  },
  moduleHead: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  quickCard: {
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.border,
    borderRadius: metrics.radius.md,
    borderWidth: 1,
    minWidth: 150,
    paddingHorizontal: metrics.spacing.sm,
    paddingVertical: metrics.spacing.sm,
    ...metrics.shadow.card,
  },
  quickCardText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  quickCardHead: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  quickCardDisabled: {
    opacity: 0.5,
  },
  alertCard: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.danger,
    borderRadius: metrics.radius.md,
    borderWidth: 1,
    gap: 4,
    padding: metrics.spacing.sm,
    ...metrics.shadow.card,
  },
  alertTitle: {
    color: colors.danger,
    fontSize: 13,
    fontWeight: '800',
  },
  alertText: {
    color: colors.mutedText,
    fontSize: 12,
  },
  priorityCard: {
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.border,
    borderRadius: metrics.radius.md,
    borderWidth: 1,
    gap: 3,
    padding: metrics.spacing.sm,
    ...metrics.shadow.card,
  },
  priorityTitle: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  priorityMeta: {
    color: colors.mutedText,
    fontSize: 12,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterChip: {
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.border,
    borderRadius: metrics.radius.pill,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  filterChipActive: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.primary,
  },
  filterChipText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '600',
  },
  filterChipTextActive: {
    color: colors.primary,
  },
  groupBlock: {
    gap: 8,
  },
  groupTitle: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: metrics.radius.md,
    borderWidth: 1,
    gap: 6,
    padding: metrics.spacing.sm,
    ...metrics.shadow.card,
  },
  cardHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  typeBadge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  typeBadgeText: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '700',
  },
  cardDate: {
    color: colors.mutedText,
    fontSize: 11,
    fontWeight: '500',
  },
  cardMessage: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '500',
  },
  pressed: {
    opacity: 0.85,
  },
});

function FilterChip({ active, label, onPress }: { active: boolean; label: string; onPress: () => void }) {
  return (
    <ScalePressable
      accessibilityLabel={`Filtre ${label}`}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      pressedStyle={{ opacity: 0.85 }}
      style={[styles.filterChip, active && styles.filterChipActive]}
    >
      <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>{label}</Text>
    </ScalePressable>
  );
}

function formatDateGroupLabel(dateKey: string) {
  const today = new Date().toLocaleDateString();
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = yesterdayDate.toLocaleDateString();
  if (dateKey === today) return `Aujourd'hui - ${dateKey}`;
  if (dateKey === yesterday) return `Hier - ${dateKey}`;
  return dateKey;
}

function getBadgeStyle(type: ActivityType) {
  if (type === 'message') return { backgroundColor: colors.dangerSoft };
  if (type === 'task_assigned') return { backgroundColor: colors.warningSoft };
  if (type === 'task_completed') return { backgroundColor: colors.successSoft };
  if (type === 'file_uploaded') return { backgroundColor: colors.infoSoft };
  return { backgroundColor: colors.neutralSoft };
}

function QuickActionCard({
  label,
  onPress,
  iconName,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  iconName: string;
  disabled?: boolean;
}) {
  return (
    <ScalePressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      pressedStyle={!disabled ? styles.pressed : undefined}
      style={[styles.quickCard, disabled && styles.quickCardDisabled]}
    >
      <View style={styles.quickCardHead}>
        <AppIcon name={iconName} tone="primary" />
        <Text style={styles.quickCardText}>{label}</Text>
      </View>
    </ScalePressable>
  );
}

function KpiCard({
  label,
  value,
  tone,
  iconName,
  pulse = false,
}: {
  label: string;
  value: string;
  tone: 'info' | 'warning' | 'danger' | 'success';
  iconName?: string;
  pulse?: boolean;
}) {
  const color = tone === 'danger' ? colors.danger : tone === 'warning' ? colors.warning : tone === 'success' ? colors.success : colors.info;
  const pulseScale = React.useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!pulse) {
      pulseScale.setValue(1);
      return;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseScale, {
          toValue: 1.06,
          duration: 700,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(pulseScale, {
          toValue: 1,
          duration: 700,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();

    return () => {
      loop.stop();
    };
  }, [pulse, pulseScale]);

  return (
    <Animated.View style={[styles.kpiCard, { transform: [{ scale: pulseScale }] }]}>
      <View style={styles.kpiHead}>
        <Text style={styles.kpiLabel}>{label}</Text>
        {iconName ? <AppIcon name={iconName} tone={tone} /> : null}
      </View>
      <Text style={[styles.kpiValue, { color }]}>{value}</Text>
    </Animated.View>
  );
}

function ModuleCard({
  label,
  iconName,
  subtitle,
  count,
  onPress,
  disabled = false,
}: {
  label: string;
  iconName: string;
  subtitle: string;
  count: number;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <ScalePressable
      accessibilityLabel={`Ouvrir module ${label}`}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      pressedStyle={!disabled ? styles.pressed : undefined}
      style={[styles.moduleCard, disabled && styles.moduleCardDisabled]}
    >
      <View style={styles.moduleHead}>
        <Text style={styles.moduleLabel}>{label}</Text>
        <AppIcon name={iconName} tone="primary" />
      </View>
      <Text style={styles.moduleCount}>{count}</Text>
      <Text style={styles.moduleSubtitle}>{subtitle}</Text>
    </ScalePressable>
  );
}

function handleActivityNavigation(activity: ActivityRow, navigation: NativeStackNavigationProp<RootStackParamList>) {
  if ((activity.type === 'task_assigned' || activity.type === 'task_completed') && activity.related_id) {
    navigation.navigate('TaskDetails', { taskId: activity.related_id });
    return;
  }

  if (activity.type === 'message' && activity.related_id) {
    navigation.navigate('Chat', { conversationId: activity.related_id });
    return;
  }

  if (activity.type === 'file_uploaded' && activity.related_id) {
    navigation.navigate('FilePreview', { fileId: activity.related_id });
    return;
  }

  navigation.navigate('NotificationsList');
}

function resolveMemberLabel(fullName: string | null, email: string | null, userId: string) {
  const cleanName = (fullName ?? '').trim();
  if (cleanName) {
    return cleanName;
  }

  if (email && email.includes('@')) {
    return email.split('@')[0] ?? email;
  }

  return userId.slice(0, 8);
}
