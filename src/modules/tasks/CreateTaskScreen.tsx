import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../../components/ui/PrimaryButton';
import { TextField } from '../../components/ui/TextField';
import type { RootStackParamList } from '../../core/navigation/RootNavigator';
import { canManageTasks } from '../../core/permissions/permissionService';
import { colors } from '../../core/theme/colors';
import { supabase } from '../../core/supabase/client';
import { useAuthStore } from '../../store/authStore';
import { ROLE_LABELS, isCompanyRole } from '../../types/auth';

type TaskPriority = 'low' | 'medium' | 'high';

type MemberOption = {
  user_id: string;
  full_name: string | null;
  email: string | null;
  roleLabel: string;
};

type CreateTaskProps = NativeStackScreenProps<RootStackParamList, 'CreateTask'>;

const PRIORITY_OPTIONS: TaskPriority[] = ['low', 'medium', 'high'];

export function CreateTaskScreen({ navigation }: CreateTaskProps) {
  const queryClient = useQueryClient();
  const role = useAuthStore((state) => state.role);
  const companyId = useAuthStore((state) => state.company_id);
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const canCreate = canManageTasks(role);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [assignedToList, setAssignedToList] = useState<string[]>([]);
  const [dueDateInput, setDueDateInput] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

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

  const createTaskMutation = useMutation({
    mutationFn: async () => {
      if (!canCreate) {
        throw new Error('Vous ne pouvez pas creer de taches.');
      }
      if (!companyId || !userId) {
        throw new Error('Contexte entreprise/utilisateur introuvable.');
      }
      if (!title.trim()) {
        throw new Error('Le titre est obligatoire.');
      }

      const parsedDueDate = dueDateInput.trim() ? parseDueDateInput(dueDateInput.trim()) : null;
      if (parsedDueDate && Number.isNaN(parsedDueDate.getTime())) {
        throw new Error('Format date invalide. Utilisez YYYY-MM-DD HH:mm ou YYYY-MM-DDTHH:mm:ssZ.');
      }

      const { data, error } = await supabase
        .from('tasks')
        .insert({
          company_id: companyId,
          title: title.trim(),
          description: description.trim(),
          status: 'todo',
          priority,
          created_by: userId,
          assigned_to: assignedToList[0] ?? null,
          due_date: parsedDueDate ? parsedDueDate.toISOString() : null,
        })
        .select('id')
        .single();

      if (error || !data) {
        throw error ?? new Error('Creation de tache impossible.');
      }

      if (assignedToList.length > 0) {
        const taskAssigneesRows = assignedToList.map((assigneeId) => ({
          task_id: data.id,
          user_id: assigneeId,
          company_id: companyId,
          assigned_by: userId,
        }));
        const { error: assigneesError } = await supabase.from('task_assignees').insert(taskAssigneesRows);
        if (assigneesError) {
          throw assigneesError;
        }
      }

      const { error: activityError } = await supabase.from('task_activity').insert({
        task_id: data.id,
        user_id: userId,
        action: 'a cree la tache',
      });
      if (activityError) {
        throw activityError;
      }

      return data.id;
    },
    onSuccess: async (taskId) => {
      setErrorMessage(null);
      await queryClient.invalidateQueries({ queryKey: ['tasks'] });
      navigation.replace('TaskDetails', { taskId });
    },
    onError: (error) => {
      setErrorMessage(error instanceof Error ? error.message : 'Creation impossible.');
    },
  });

  const members = useMemo(() => membersQuery.data ?? [], [membersQuery.data]);

  if (!canCreate) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>Acces reserve aux profils admin/manager.</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Nouvelle tache</Text>

      <TextField autoCapitalize="sentences" label="Titre" onChangeText={setTitle} value={title} />
      <TextField autoCapitalize="sentences" label="Description" onChangeText={setDescription} value={description} />

      <Text style={styles.label}>Priorite</Text>
      <View style={styles.chipsRow}>
        {PRIORITY_OPTIONS.map((item) => {
          const active = priority === item;
          return (
            <Pressable
              key={item}
              onPress={() => setPriority(item)}
              style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && styles.pressed]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{item}</Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.label}>Assignation</Text>
      <View style={styles.chipsRow}>
        <Text style={styles.assignmentHint}>Selection multiple possible</Text>
        {members.map((member) => {
          const active = assignedToList.includes(member.user_id);
          return (
            <Pressable
              key={member.user_id}
              onPress={() =>
                setAssignedToList((prev) =>
                  prev.includes(member.user_id) ? prev.filter((id) => id !== member.user_id) : [...prev, member.user_id],
                )
              }
              style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && styles.pressed]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{resolveDisplayName(member)}</Text>
            </Pressable>
          );
        })}
      </View>

      <TextField
        autoCapitalize="none"
        label="Date limite (ex: 2026-03-12 15:00)"
        onChangeText={setDueDateInput}
        value={dueDateInput}
      />

      <PrimaryButton
        disabled={!title.trim()}
        label={createTaskMutation.isPending ? 'Creation...' : 'Creer la tache'}
        loading={createTaskMutation.isPending}
        onPress={() => createTaskMutation.mutate()}
      />

      {errorMessage ? <Text style={styles.error}>{errorMessage}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  center: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    padding: 16,
  },
  title: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '700',
  },
  label: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  assignmentHint: {
    color: colors.mutedText,
    fontSize: 12,
    width: '100%',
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
  error: {
    color: colors.danger,
    fontSize: 13,
    fontWeight: '600',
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

function parseDueDateInput(value: string): Date {
  // Accepts "YYYY-MM-DD HH:mm" in local timezone and ISO formats.
  const localMatch = value.match(/^(\d{4})-(\d{2})-(\d{2})(?:\s+(\d{2}):(\d{2}))?$/);
  if (localMatch) {
    const [, y, m, d, hh = '00', mm = '00'] = localMatch;
    return new Date(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mm), 0, 0);
  }

  return new Date(value);
}
