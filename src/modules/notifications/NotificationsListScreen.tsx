import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../../components/ui/PrimaryButton';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { ScreenState } from '../../components/ui/ScreenState';
import { colors } from '../../core/theme/colors';
import { supabase } from '../../core/supabase/client';
import { confirmAction, showActionToast } from '../../core/ui/feedback';
import { useAuthStore } from '../../store/authStore';

type NotificationRow = {
  id: string;
  type: string;
  title: string;
  content: string;
  entity_type: string | null;
  entity_id: string | null;
  is_read: boolean;
  created_at: string;
};

type NotificationFilter = 'all' | 'unread' | 'alerts' | 'reminders';

export function NotificationsListScreen() {
  const queryClient = useQueryClient();
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const companyId = useAuthStore((state) => state.company_id);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<NotificationFilter>('unread');

  const notificationsQuery = useQuery({
    queryKey: ['notifications-list', userId, companyId],
    enabled: Boolean(userId && companyId),
    queryFn: async (): Promise<NotificationRow[]> => {
      const { data, error } = await supabase
        .from('notifications')
        .select('id,type,title,content,entity_type,entity_id,is_read,created_at')
        .eq('user_id', userId)
        .eq('company_id', companyId)
        .order('created_at', { ascending: false });

      if (error) {
        throw error;
      }

      return (data ?? []) as NotificationRow[];
    },
  });

  const markAsReadMutation = useMutation({
    mutationFn: async (notificationId: string) => {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', notificationId)
        .eq('user_id', userId ?? '');

      if (error) {
        throw error;
      }
    },
    onSuccess: async () => {
      setErrorMessage(null);
      setSuccessMessage('Notification marquee comme lue.');
      showActionToast('Notification mise a jour');
      await queryClient.invalidateQueries({ queryKey: ['notifications-list', userId, companyId] });
      await queryClient.invalidateQueries({ queryKey: ['notifications-unread-count', userId] });
    },
    onError: (error) => {
      setErrorMessage(error instanceof Error ? error.message : 'Mise a jour impossible.');
    },
  });

  const markAllAsReadMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', userId ?? '')
        .eq('company_id', companyId ?? '')
        .eq('is_read', false);

      if (error) {
        throw error;
      }
    },
    onSuccess: async () => {
      setErrorMessage(null);
      setSuccessMessage('Toutes les notifications sont marquees comme lues.');
      showActionToast('Notifications mises a jour');
      await queryClient.invalidateQueries({ queryKey: ['notifications-list', userId, companyId] });
      await queryClient.invalidateQueries({ queryKey: ['notifications-unread-count', userId] });
    },
    onError: (error) => {
      setErrorMessage(error instanceof Error ? error.message : 'Mise a jour impossible.');
    },
  });

  useEffect(() => {
    if (!userId) {
      return;
    }

    const channel = supabase
      .channel(`notifications-list-${userId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
        () => {
          queryClient.invalidateQueries({ queryKey: ['notifications-list', userId, companyId] }).catch(() => undefined);
          queryClient.invalidateQueries({ queryKey: ['notifications-unread-count', userId] }).catch(() => undefined);
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel).catch(() => undefined);
    };
  }, [companyId, queryClient, userId]);

  const notifications = useMemo(() => notificationsQuery.data ?? [], [notificationsQuery.data]);
  const unreadCount = notifications.filter((notification) => !notification.is_read).length;
  const alertCount = notifications.filter((notification) => isAlertType(notification.type)).length;
  const reminderCount = notifications.filter((notification) => isReminderType(notification.type)).length;

  const filteredNotifications = useMemo(() => {
    if (activeFilter === 'all') {
      return notifications;
    }

    if (activeFilter === 'unread') {
      return notifications.filter((item) => !item.is_read);
    }

    if (activeFilter === 'reminders') {
      return notifications.filter((item) => isReminderType(item.type));
    }

    return notifications.filter((item) => isAlertType(item.type));
  }, [activeFilter, notifications]);

  const prioritizedGroups = useMemo(() => {
    const urgent = filteredNotifications.filter((item) => getPriorityBucket(item) === 'Urgent');
    const today = filteredNotifications.filter((item) => getPriorityBucket(item) === "Aujourd'hui");
    const info = filteredNotifications.filter((item) => getPriorityBucket(item) === 'Info');

    return [
      { label: 'Urgent', rows: urgent },
      { label: "Aujourd'hui", rows: today },
      { label: 'Info', rows: info },
    ].filter((group) => group.rows.length > 0);
  }, [filteredNotifications]);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <ScreenHeader title="Centre de notifications" subtitle="Priorisees: Urgent / Aujourd'hui / Info" />
      <Text style={styles.info}>
        Non lues: {unreadCount} | Alertes: {alertCount} | Rappels: {reminderCount}
      </Text>

      <View style={styles.filterRow}>
        <FilterChip active={activeFilter === 'unread'} label="Non lues" onPress={() => setActiveFilter('unread')} />
        <FilterChip active={activeFilter === 'alerts'} label="Alertes" onPress={() => setActiveFilter('alerts')} />
        <FilterChip active={activeFilter === 'reminders'} label="Rappels" onPress={() => setActiveFilter('reminders')} />
        <FilterChip active={activeFilter === 'all'} label="Toutes" onPress={() => setActiveFilter('all')} />
      </View>

      <PrimaryButton
        disabled={unreadCount === 0}
        label={markAllAsReadMutation.isPending ? 'Mise a jour...' : 'Tout marquer comme lu'}
        loading={markAllAsReadMutation.isPending}
        onPress={() => {
          confirmAction({
            title: 'Confirmer la mise a jour',
            message: 'Toutes les notifications non lues seront marquees comme lues.',
            confirmLabel: 'Tout marquer',
          })
            .then((confirmed) => {
              if (!confirmed) {
                return;
              }
              markAllAsReadMutation.mutate();
            })
            .catch(() => undefined);
        }}
      />

      {notificationsQuery.isLoading ? <ScreenState title="Chargement des notifications..." variant="loading" /> : null}
      {notificationsQuery.isError ? (
        <ScreenState
          variant="error"
          title="Impossible de charger les notifications"
          description={notificationsQuery.error instanceof Error ? notificationsQuery.error.message : 'Erreur inconnue'}
        />
      ) : null}
      {successMessage ? <ScreenState variant="success" title={successMessage} /> : null}
      {filteredNotifications.length === 0 && !notificationsQuery.isLoading && !notificationsQuery.isError ? (
        <ScreenState variant="empty" title="Aucune notification pour ce filtre" />
      ) : null}

      <View style={styles.list}>
        {prioritizedGroups.map((group) => (
          <View key={group.label} style={styles.groupBlock}>
            <Text style={styles.groupTitle}>{group.label}</Text>
            <Text style={styles.groupSubTitle}>Notifications: {group.rows.length}</Text>
            {group.rows.map((notification) => (
              <View
                key={notification.id}
                style={[
                  styles.card,
                  !notification.is_read && styles.cardUnread,
                  isAlertType(notification.type) && styles.cardAlert,
                  isReminderType(notification.type) && styles.cardReminder,
                ]}
              >
                <Text style={styles.cardTitle}>{notification.title}</Text>
                <Text style={styles.cardContent}>{notification.content}</Text>
                <Text style={styles.cardMeta}>Type: {notification.type}</Text>
                <Text style={styles.cardMeta}>Date: {formatDateGroupLabel(new Date(notification.created_at).toLocaleDateString())}</Text>
                <Text style={styles.cardMeta}>Statut: {notification.is_read ? 'Lu' : 'Non lu'}</Text>
                {!notification.is_read ? (
                  <Pressable
                    onPress={() => markAsReadMutation.mutate(notification.id)}
                    style={({ pressed }) => [styles.markReadButton, pressed && styles.pressed]}
                  >
                    <Text style={styles.markReadText}>Marquer comme lu</Text>
                  </Pressable>
                ) : null}
              </View>
            ))}
          </View>
        ))}
      </View>

      {errorMessage ? <Text style={styles.error}>{errorMessage}</Text> : null}
    </ScrollView>
  );
}

function FilterChip({ active, label, onPress }: { active: boolean; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.filterChip, active && styles.filterChipActive, pressed && styles.pressed]}>
      <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>{label}</Text>
    </Pressable>
  );
}

function isAlertType(type: string) {
  return type === 'task_overdue' || type === 'task_blocked' || type === 'system_alert' || type === 'daily_report_reminder';
}

function isReminderType(type: string) {
  return type === 'daily_report_reminder' || type === 'daily_report_submitted';
}

function formatDateGroupLabel(dateKey: string) {
  const today = new Date().toLocaleDateString();
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = yesterdayDate.toLocaleDateString();

  if (dateKey === today) {
    return `Aujourd'hui - ${dateKey}`;
  }

  if (dateKey === yesterday) {
    return `Hier - ${dateKey}`;
  }

  return dateKey;
}

function getPriorityBucket(notification: NotificationRow): 'Urgent' | "Aujourd'hui" | 'Info' {
  if (isAlertType(notification.type)) {
    return 'Urgent';
  }

  const isToday = new Date(notification.created_at).toDateString() === new Date().toDateString();
  if (isToday || isReminderType(notification.type)) {
    return "Aujourd'hui";
  }

  return 'Info';
}

const styles = StyleSheet.create({
  container: {
    gap: 10,
    paddingBottom: 16,
  },
  info: {
    color: colors.mutedText,
    fontSize: 13,
    fontWeight: '500',
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterChip: {
    backgroundColor: '#F8FAFC',
    borderColor: colors.border,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  filterChipActive: {
    backgroundColor: '#DBEAFE',
    borderColor: '#93C5FD',
  },
  filterChipText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '600',
  },
  filterChipTextActive: {
    color: colors.primary,
  },
  list: {
    gap: 10,
  },
  groupBlock: {
    gap: 8,
  },
  groupTitle: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  groupSubTitle: {
    color: colors.mutedText,
    fontSize: 12,
  },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 10,
    borderWidth: 1,
    gap: 4,
    padding: 10,
  },
  cardUnread: {
    borderColor: '#93C5FD',
    borderWidth: 2,
  },
  cardAlert: {
    backgroundColor: '#FFF7F7',
    borderColor: '#FCA5A5',
  },
  cardReminder: {
    backgroundColor: '#FFFBEA',
    borderColor: '#FCD34D',
  },
  cardTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  cardContent: {
    color: colors.mutedText,
    fontSize: 13,
    fontWeight: '500',
  },
  cardMeta: {
    color: colors.mutedText,
    fontSize: 12,
  },
  markReadButton: {
    alignSelf: 'flex-start',
    backgroundColor: '#E0E7FF',
    borderRadius: 8,
    marginTop: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  markReadText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  error: {
    color: colors.danger,
    fontSize: 13,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.8,
  },
});
