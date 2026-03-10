import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../../components/ui/PrimaryButton';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { ScreenState } from '../../components/ui/ScreenState';
import type { RootStackParamList } from '../../core/navigation/RootNavigator';
import { canManageTasks } from '../../core/permissions/permissionService';
import { colors } from '../../core/theme/colors';
import { supabase } from '../../core/supabase/client';
import { useAuthStore } from '../../store/authStore';
import { ROLE_LABELS, isCompanyRole } from '../../types/auth';

type TaskStatus = 'todo' | 'in_progress' | 'done' | 'blocked';

type TaskItem = {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: 'low' | 'medium' | 'high';
  assigned_to: string | null;
  assignees: string[];
  due_date: string | null;
  created_at: string;
};

type MemberOption = {
  user_id: string;
  full_name: string | null;
  email: string | null;
  roleLabel: string;
};

type TasksListProps = NativeStackScreenProps<RootStackParamList, 'TasksList'>;

type StatusFilter = 'all' | TaskStatus | 'overdue';

const STATUS_OPTIONS: Array<{ value: StatusFilter; label: string }> = [
  { value: 'all', label: 'Tous' },
  { value: 'overdue', label: 'En retard' },
  { value: 'todo', label: 'A faire' },
  { value: 'in_progress', label: 'En cours' },
  { value: 'done', label: 'Termine' },
  { value: 'blocked', label: 'Bloque' },
];

export function TasksListScreen({ navigation }: TasksListProps) {
  const queryClient = useQueryClient();
  const role = useAuthStore((state) => state.role);
  const companyId = useAuthStore((state) => state.company_id);
  const userId = useAuthStore((state) => state.user?.id ?? null);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [assignedFilter, setAssignedFilter] = useState<string>('all');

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

  const tasksQuery = useQuery({
    queryKey: ['tasks', companyId, statusFilter, assignedFilter],
    enabled: Boolean(companyId),
    queryFn: async (): Promise<TaskItem[]> => {
      let request = supabase
        .from('tasks')
        .select('id,title,description,status,priority,assigned_to,due_date,created_at')
        .eq('company_id', companyId)
        .order('created_at', { ascending: false });

      if (statusFilter === 'overdue') {
        request = request.neq('status', 'done').lt('due_date', new Date().toISOString());
      } else if (statusFilter !== 'all') {
        request = request.eq('status', statusFilter);
      }

      const { data, error } = await request;
      if (error) {
        throw error;
      }

      const baseTasks = ((data ?? []) as Omit<TaskItem, 'assignees'>[]).map((task) => ({
        ...task,
        assignees: task.assigned_to ? [task.assigned_to] : [],
      }));

      if (baseTasks.length === 0) {
        return [];
      }

      try {
        const { data: assigneesRows, error: assigneesError } = await supabase
          .from('task_assignees')
          .select('task_id,user_id')
          .in(
            'task_id',
            baseTasks.map((task) => task.id),
          );

        if (assigneesError) {
          throw assigneesError;
        }

        const byTask = new Map<string, string[]>();
        (assigneesRows ?? []).forEach((row) => {
          const existing = byTask.get(row.task_id) ?? [];
          if (!existing.includes(row.user_id)) {
            existing.push(row.user_id);
          }
          byTask.set(row.task_id, existing);
        });

        return baseTasks
          .map((task) => ({
            ...task,
            assignees: byTask.get(task.id) ?? task.assignees,
          }))
          .filter((task) => (assignedFilter === 'all' ? true : task.assignees.includes(assignedFilter)));
      } catch {
        return baseTasks.filter((task) => (assignedFilter === 'all' ? true : task.assignees.includes(assignedFilter)));
      }
    },
  });

  useEffect(() => {
    if (!companyId) {
      return;
    }

    const channel = supabase
      .channel(`tasks-${companyId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks' }, () => {
        queryClient.invalidateQueries({ queryKey: ['tasks'] }).catch(() => undefined);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'task_comments' }, () => {
        queryClient.invalidateQueries({ queryKey: ['tasks'] }).catch(() => undefined);
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel).catch(() => undefined);
    };
  }, [companyId, queryClient]);

  const canCreate = canManageTasks(role);
  const tasks = useMemo(() => tasksQuery.data ?? [], [tasksQuery.data]);
  const members = useMemo(() => membersQuery.data ?? [], [membersQuery.data]);

  return (
    <View style={styles.container}>
      <ScreenHeader title="Taches WAOUH" subtitle="Pilotage des taches, priorites et echeances" />

      {canCreate ? <PrimaryButton label="Nouvelle tache" onPress={() => navigation.navigate('CreateTask')} /> : null}

      <Text style={styles.sectionLabel}>Filtre statut</Text>
      <View style={styles.filterRow}>
        {STATUS_OPTIONS.map((option) => {
          const active = option.value === statusFilter;
          return (
            <Pressable
              key={option.value}
              onPress={() => setStatusFilter(option.value)}
              style={({ pressed }) => [styles.filterChip, active && styles.filterChipActive, pressed && styles.pressed]}
            >
              <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.sectionLabel}>Filtre assigne</Text>
      <View style={styles.filterRow}>
        <Pressable
          onPress={() => setAssignedFilter('all')}
          style={({ pressed }) => [styles.filterChip, assignedFilter === 'all' && styles.filterChipActive, pressed && styles.pressed]}
        >
          <Text style={[styles.filterChipText, assignedFilter === 'all' && styles.filterChipTextActive]}>Tous</Text>
        </Pressable>
        {members.map((member) => {
          const active = assignedFilter === member.user_id;
          return (
            <Pressable
              key={member.user_id}
              onPress={() => setAssignedFilter(member.user_id)}
              style={({ pressed }) => [styles.filterChip, active && styles.filterChipActive, pressed && styles.pressed]}
            >
              <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>{resolveDisplayName(member)}</Text>
            </Pressable>
          );
        })}
      </View>

      {tasksQuery.isLoading ? <ScreenState variant="loading" title="Chargement des taches..." /> : null}
      {tasksQuery.isError ? (
        <ScreenState
          variant="error"
          title="Impossible de charger les taches"
          description={tasksQuery.error instanceof Error ? tasksQuery.error.message : 'Erreur inconnue'}
        />
      ) : null}
      {tasks.length === 0 && !tasksQuery.isLoading && !tasksQuery.isError ? (
        <ScreenState variant="empty" title="Aucune tache trouvee" />
      ) : null}

      <View style={styles.list}>
        {tasks.map((task) => (
          <Pressable
            key={task.id}
            onPress={() => navigation.navigate('TaskDetails', { taskId: task.id })}
            style={({ pressed }) => [styles.taskCard, pressed && styles.pressed]}
          >
            <Text style={styles.taskTitle}>{task.title}</Text>
            <Text style={styles.taskMeta}>Statut: {task.status}</Text>
            <Text style={styles.taskMeta}>Priorite: {task.priority}</Text>
            <Text style={styles.taskMeta}>Assigne: {resolveAssignedLabel(task.assignees, members)}</Text>
            <Text style={[styles.taskMeta, isTaskOverdue(task) && styles.taskMetaOverdue]}>
              Echeance: {task.due_date ? new Date(task.due_date).toLocaleString() : 'Aucune'}
            </Text>
            {isTaskOverdue(task) ? <Text style={styles.taskAlert}>Alerte: tache en retard</Text> : null}
            <Text style={styles.taskMeta}>Cree le: {new Date(task.created_at).toLocaleString()}</Text>
          </Pressable>
        ))}
      </View>

      {!canCreate && userId ? (
        <Text style={styles.info}>Vous pouvez consulter et commenter les taches de votre entreprise.</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 10,
  },
  sectionLabel: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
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
  info: {
    color: colors.mutedText,
    fontSize: 13,
  },
  list: {
    gap: 8,
  },
  taskCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 10,
    borderWidth: 1,
    gap: 4,
    padding: 10,
  },
  taskTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  taskMeta: {
    color: colors.mutedText,
    fontSize: 12,
    fontWeight: '500',
  },
  taskMetaOverdue: {
    color: '#B91C1C',
    fontWeight: '700',
  },
  taskAlert: {
    color: '#B91C1C',
    fontSize: 12,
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
    .map((assigneeId) => {
      const member = members.find((item) => item.user_id === assigneeId);
      if (!member) {
        return assigneeId.slice(0, 8);
      }
      return resolveDisplayName(member);
    })
    .join(', ');
}

function isTaskOverdue(task: TaskItem): boolean {
  if (!task.due_date || task.status === 'done') {
    return false;
  }

  return new Date(task.due_date).getTime() < Date.now();
}
