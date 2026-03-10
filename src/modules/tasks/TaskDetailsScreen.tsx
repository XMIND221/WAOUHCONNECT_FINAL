import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { ScreenState } from '../../components/ui/ScreenState';
import type { RootStackParamList } from '../../core/navigation/RootNavigator';
import { canManageTasks } from '../../core/permissions/permissionService';
import { colors } from '../../core/theme/colors';
import { supabase } from '../../core/supabase/client';
import { confirmAction, showActionToast } from '../../core/ui/feedback';
import { useAuthStore } from '../../store/authStore';
import { ROLE_LABELS, isCompanyRole } from '../../types/auth';

type TaskStatus = 'todo' | 'in_progress' | 'done' | 'blocked';

type TaskDetails = {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: 'low' | 'medium' | 'high';
  assigned_to: string | null;
  assignees: string[];
  due_date: string | null;
  created_by: string;
  created_at: string;
};

type TaskComment = {
  id: string;
  user_id: string;
  content: string;
  created_at: string;
};

type MemberOption = {
  user_id: string;
  full_name: string | null;
  email: string | null;
  roleLabel: string;
};

type TaskDetailsProps = NativeStackScreenProps<RootStackParamList, 'TaskDetails'>;

const STATUS_VALUES: TaskStatus[] = ['todo', 'in_progress', 'done', 'blocked'];

export function TaskDetailsScreen({ route }: TaskDetailsProps) {
  const queryClient = useQueryClient();
  const { taskId } = route.params;
  const role = useAuthStore((state) => state.role);
  const companyId = useAuthStore((state) => state.company_id);
  const user = useAuthStore((state) => state.user);
  const canManage = canManageTasks(role);

  const [commentContent, setCommentContent] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const taskQuery = useQuery({
    queryKey: ['task-details', taskId],
    queryFn: async (): Promise<TaskDetails> => {
      const { data, error } = await supabase
        .from('tasks')
        .select('id,title,description,status,priority,assigned_to,due_date,created_by,created_at')
        .eq('id', taskId)
        .single();

      if (error || !data) {
        throw error ?? new Error('Tache introuvable.');
      }
      const baseTask = { ...(data as Omit<TaskDetails, 'assignees'>), assignees: data.assigned_to ? [data.assigned_to] : [] };

      try {
        const { data: assigneesRows, error: assigneesError } = await supabase
          .from('task_assignees')
          .select('user_id')
          .eq('task_id', taskId);
        if (assigneesError) {
          throw assigneesError;
        }
        return {
          ...baseTask,
          assignees: (assigneesRows ?? []).map((row) => row.user_id),
        };
      } catch {
        return baseTask;
      }
    },
  });

  const commentsQuery = useQuery({
    queryKey: ['task-comments', taskId],
    queryFn: async (): Promise<TaskComment[]> => {
      const { data, error } = await supabase
        .from('task_comments')
        .select('id,user_id,content,created_at')
        .eq('task_id', taskId)
        .order('created_at', { ascending: true });

      if (error) {
        throw error;
      }

      return data ?? [];
    },
  });

  const membersQuery = useQuery({
    queryKey: ['task-members', companyId],
    enabled: Boolean(companyId),
    queryFn: async (): Promise<MemberOption[]> => {
      const { data, error } = await supabase
        .from('user_profiles')
        .select('user_id,full_name,email,role')
        .eq('company_id', companyId)
        .eq('is_active', true);

      if (error) {
        throw error;
      }

      return (data ?? []).map((member) => ({
        user_id: member.user_id,
        full_name: member.full_name ?? null,
        email: member.email ?? null,
        roleLabel: isCompanyRole(member.role) ? ROLE_LABELS[member.role] : 'Role inconnu',
      }));
    },
  });

  const updateTaskMutation = useMutation({
    mutationFn: async (payload: Partial<Pick<TaskDetails, 'status' | 'assigned_to'>>) => {
      const { error } = await supabase.from('tasks').update(payload).eq('id', taskId);
      if (error) {
        throw error;
      }
    },
    onSuccess: async () => {
      setErrorMessage(null);
      setSuccessMessage('Tache mise a jour.');
      showActionToast('Tache mise a jour');
      await queryClient.invalidateQueries({ queryKey: ['task-details', taskId] });
      await queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
    onError: (error) => {
      setErrorMessage(error instanceof Error ? error.message : 'Mise a jour impossible.');
    },
  });

  const updateTaskAssigneesMutation = useMutation({
    mutationFn: async (nextAssignees: string[]) => {
      if (!companyId || !user?.id) {
        throw new Error('Contexte utilisateur/entreprise introuvable.');
      }

      const { error: deleteError } = await supabase.from('task_assignees').delete().eq('task_id', taskId);
      if (deleteError) {
        throw deleteError;
      }

      if (nextAssignees.length > 0) {
        const rows = nextAssignees.map((assigneeId) => ({
          task_id: taskId,
          user_id: assigneeId,
          company_id: companyId,
          assigned_by: user.id,
        }));
        const { error: insertError } = await supabase.from('task_assignees').insert(rows);
        if (insertError) {
          throw insertError;
        }
      }

      const { error: syncTaskError } = await supabase.from('tasks').update({ assigned_to: nextAssignees[0] ?? null }).eq('id', taskId);
      if (syncTaskError) {
        throw syncTaskError;
      }
    },
    onSuccess: async () => {
      setErrorMessage(null);
      setSuccessMessage('Assignations mises a jour.');
      showActionToast('Assignations mises a jour');
      await queryClient.invalidateQueries({ queryKey: ['task-details', taskId] });
      await queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
    onError: (error) => {
      setErrorMessage(error instanceof Error ? error.message : 'Mise a jour des assignations impossible.');
    },
  });

  const addCommentMutation = useMutation({
    mutationFn: async () => {
      if (!user?.id) {
        throw new Error('Utilisateur non authentifie.');
      }
      const content = commentContent.trim();
      if (!content) {
        throw new Error('Commentaire vide.');
      }

      const { error } = await supabase.from('task_comments').insert({
        task_id: taskId,
        user_id: user.id,
        content,
      });
      if (error) {
        throw error;
      }

      const { error: activityError } = await supabase.from('task_activity').insert({
        task_id: taskId,
        user_id: user.id,
        action: `a commente la tache`,
      });
      if (activityError) {
        throw activityError;
      }
    },
    onSuccess: async () => {
      setCommentContent('');
      setErrorMessage(null);
      setSuccessMessage('Commentaire ajoute.');
      showActionToast('Commentaire ajoute');
      await queryClient.invalidateQueries({ queryKey: ['task-comments', taskId] });
      await queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
    onError: (error) => {
      setErrorMessage(error instanceof Error ? error.message : 'Commentaire impossible.');
    },
  });

  useEffect(() => {
    const channel = supabase
      .channel(`task-details-${taskId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks', filter: `id=eq.${taskId}` }, () => {
        queryClient.invalidateQueries({ queryKey: ['task-details', taskId] }).catch(() => undefined);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'task_comments', filter: `task_id=eq.${taskId}` }, () => {
        queryClient.invalidateQueries({ queryKey: ['task-comments', taskId] }).catch(() => undefined);
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel).catch(() => undefined);
    };
  }, [queryClient, taskId]);

  const task = taskQuery.data;
  const comments = useMemo(() => commentsQuery.data ?? [], [commentsQuery.data]);
  const members = useMemo(() => membersQuery.data ?? [], [membersQuery.data]);

  if (!task) {
    return (
      <View style={styles.container}>
        <ScreenState
          variant={taskQuery.isLoading ? 'loading' : 'empty'}
          title={taskQuery.isLoading ? 'Chargement...' : 'Tache introuvable'}
        />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <ScreenHeader title={task.title} subtitle="Details, assignation et collaboration" />
      {successMessage ? <ScreenState variant="success" title={successMessage} /> : null}
      {errorMessage ? <ScreenState variant="error" title="Action impossible" description={errorMessage} /> : null}
      <Text style={styles.meta}>Statut: {task.status}</Text>
      <Text style={styles.meta}>Priorite: {task.priority}</Text>
      <Text style={styles.meta}>Assigne a: {resolveAssignedLabel(task.assignees, members)}</Text>
      <Text style={[styles.meta, isTaskOverdue(task) && styles.metaOverdue]}>
        Date limite: {task.due_date ? new Date(task.due_date).toLocaleString() : 'Aucune'}
      </Text>
      {isTaskOverdue(task) ? <Text style={styles.alertOverdue}>Alerte: cette tache est en retard.</Text> : null}
      <Text style={styles.description}>{task.description || 'Sans description'}</Text>

      {canManage ? (
        <View style={styles.manageBox}>
          <Text style={styles.sectionTitle}>Changer statut</Text>
          <View style={styles.chipsRow}>
            {STATUS_VALUES.map((status) => (
              <Pressable
                key={status}
                onPress={() => {
                  if (task.status === status || updateTaskMutation.isPending) {
                    return;
                  }
                  confirmAction({
                    title: 'Confirmer le statut',
                    message: `Passer la tache au statut "${status}" ?`,
                    confirmLabel: 'Valider',
                  })
                    .then((confirmed) => {
                      if (!confirmed) {
                        return;
                      }
                      setSuccessMessage(null);
                      updateTaskMutation.mutate({ status });
                    })
                    .catch(() => undefined);
                }}
                style={({ pressed }) => [
                  styles.chip,
                  task.status === status && styles.chipActive,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={[styles.chipText, task.status === status && styles.chipTextActive]}>{status}</Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.sectionTitle}>Assigner membre</Text>
          <View style={styles.chipsRow}>
            {members.map((member) => {
              const active = task.assignees.includes(member.user_id);
              return (
                <Pressable
                  key={member.user_id}
                  onPress={() => {
                    const nextAssignees = active
                      ? task.assignees.filter((id) => id !== member.user_id)
                      : [...task.assignees, member.user_id];
                    updateTaskAssigneesMutation.mutate(nextAssignees);
                  }}
                  style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && styles.pressed]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{resolveDisplayName(member)}</Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={styles.meta}>Selection multiple possible</Text>
        </View>
      ) : null}

      <View style={styles.manageBox}>
        <Text style={styles.sectionTitle}>Commentaires</Text>
        {comments.map((comment) => (
          <View key={comment.id} style={styles.commentCard}>
            <Text style={styles.commentContent}>{comment.content}</Text>
            <Text style={styles.commentMeta}>
              {resolveCommentAuthor(comment.user_id, members)} - {new Date(comment.created_at).toLocaleString()}
            </Text>
          </View>
        ))}

        <TextInput
          multiline
          onChangeText={setCommentContent}
          placeholder="Ajouter un commentaire..."
          style={styles.commentInput}
          value={commentContent}
        />
        <Pressable
          disabled={!commentContent.trim() || addCommentMutation.isPending}
          onPress={() => addCommentMutation.mutate()}
          style={({ pressed }) => [
            styles.sendButton,
            (!commentContent.trim() || addCommentMutation.isPending) && styles.sendButtonDisabled,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.sendLabel}>{addCommentMutation.isPending ? 'Envoi...' : 'Commenter'}</Text>
        </Pressable>
      </View>

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 10,
    paddingBottom: 16,
  },
  meta: {
    color: colors.mutedText,
    fontSize: 13,
    fontWeight: '500',
  },
  metaOverdue: {
    color: '#B91C1C',
    fontWeight: '700',
  },
  alertOverdue: {
    color: '#B91C1C',
    fontSize: 13,
    fontWeight: '700',
  },
  description: {
    color: colors.text,
    fontSize: 14,
    lineHeight: 20,
  },
  manageBox: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 10,
    borderWidth: 1,
    gap: 8,
    padding: 10,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    backgroundColor: '#F8FAFC',
    borderColor: colors.border,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  chipActive: {
    backgroundColor: '#DBEAFE',
    borderColor: '#93C5FD',
  },
  chipText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '600',
  },
  chipTextActive: {
    color: colors.primary,
  },
  commentCard: {
    backgroundColor: '#F8FAFC',
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    gap: 4,
    padding: 8,
  },
  commentContent: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '500',
  },
  commentMeta: {
    color: colors.mutedText,
    fontSize: 11,
  },
  commentInput: {
    backgroundColor: '#FFFFFF',
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    color: colors.text,
    minHeight: 72,
    padding: 10,
    textAlignVertical: 'top',
  },
  sendButton: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 8,
    justifyContent: 'center',
    minHeight: 42,
  },
  sendButtonDisabled: {
    opacity: 0.6,
  },
  sendLabel: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.85,
  },
});

function resolveDisplayName(member: MemberOption): string {
  const cleaned = (member.full_name ?? '').trim();
  if (cleaned) {
    return cleaned;
  }

  if (member.email && member.email.includes('@')) {
    return member.email.split('@')[0] ?? member.email;
  }

  return member.user_id.slice(0, 8);
}

function resolveAssignedLabel(assignedToList: string[], members: MemberOption[]): string {
  if (assignedToList.length === 0) {
    return 'Non assigne';
  }

  return assignedToList
    .map((assignedTo) => {
      const member = members.find((item) => item.user_id === assignedTo);
      if (!member) {
        return assignedTo.slice(0, 8);
      }
      return resolveDisplayName(member);
    })
    .join(', ');
}

function resolveCommentAuthor(userId: string, members: MemberOption[]): string {
  const member = members.find((item) => item.user_id === userId);
  if (!member) {
    return userId.slice(0, 8);
  }

  return resolveDisplayName(member);
}

function isTaskOverdue(task: TaskDetails): boolean {
  if (!task.due_date || task.status === 'done') {
    return false;
  }

  return new Date(task.due_date).getTime() < Date.now();
}
