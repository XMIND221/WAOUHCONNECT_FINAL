import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { RootStackParamList } from '../../core/navigation/RootNavigator';
import { colors } from '../../core/theme/colors';
import { supabase } from '../../core/supabase/client';
import { useAuthStore } from '../../store/authStore';
import { ROLE_LABELS, isCompanyRole } from '../../types/auth';

type RolesManagementProps = NativeStackScreenProps<RootStackParamList, 'RolesManagement'>;

type RoleRow = {
  id: string;
  name: string;
};

type MemberRow = {
  id: string;
  user_id: string;
  role: string;
  is_active: boolean;
};

export function RolesManagementScreen({ navigation }: RolesManagementProps) {
  const queryClient = useQueryClient();
  const companyId = useAuthStore((state) => state.company_id);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const rolesQuery = useQuery({
    queryKey: ['roles-list'],
    queryFn: async (): Promise<RoleRow[]> => {
      const { data, error } = await supabase.from('roles').select('id,name').order('name', { ascending: true });
      if (error) throw error;
      return (data ?? []) as RoleRow[];
    },
  });

  const membersQuery = useQuery({
    queryKey: ['members-role-assignment', companyId],
    enabled: Boolean(companyId),
    queryFn: async (): Promise<MemberRow[]> => {
      const { data, error } = await supabase
        .from('user_profiles')
        .select('id,user_id,role,is_active')
        .eq('company_id', companyId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as MemberRow[];
    },
  });

  const updateRoleMutation = useMutation({
    mutationFn: async (payload: { profileId: string; roleName: string }) => {
      const { error } = await supabase.from('user_profiles').update({ role: payload.roleName }).eq('id', payload.profileId);
      if (error) throw error;
    },
    onSuccess: async () => {
      setErrorMessage(null);
      await queryClient.invalidateQueries({ queryKey: ['members-role-assignment', companyId] });
      await queryClient.invalidateQueries({ queryKey: ['role-permissions'] });
    },
    onError: (error) => {
      setErrorMessage(error instanceof Error ? error.message : 'Assignation impossible.');
    },
  });

  const roles = useMemo(() => rolesQuery.data ?? [], [rolesQuery.data]);
  const members = useMemo(() => membersQuery.data ?? [], [membersQuery.data]);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Gestion des roles</Text>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Permissions des roles</Text>
        {roles.map((role) => (
          <Pressable
            key={role.id}
            onPress={() => navigation.navigate('RolePermissions', { roleId: role.id, roleName: role.name })}
            style={({ pressed }) => [styles.roleCard, pressed && styles.pressed]}
          >
            <Text style={styles.roleName}>{role.name}</Text>
            <Text style={styles.link}>Modifier permissions</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Assignation des roles aux membres</Text>
        {members.map((member) => (
          <View key={member.id} style={styles.memberCard}>
            <Text style={styles.memberUser}>{member.user_id}</Text>
            <Text style={styles.memberMeta}>
              Role actuel: {isCompanyRole(member.role) ? ROLE_LABELS[member.role] : member.role}
            </Text>
            <Text style={styles.memberMeta}>Statut: {member.is_active ? 'Actif' : 'Inactif'}</Text>

            <View style={styles.roleRow}>
              {roles.map((role) => {
                const active = member.role === role.name;
                return (
                  <Pressable
                    key={`${member.id}-${role.id}`}
                    onPress={() => updateRoleMutation.mutate({ profileId: member.id, roleName: role.name })}
                    style={({ pressed }) => [styles.roleChip, active && styles.roleChipActive, pressed && styles.pressed]}
                  >
                    <Text style={[styles.roleChipText, active && styles.roleChipTextActive]}>{role.name}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}
      </View>

      {errorMessage ? <Text style={styles.error}>{errorMessage}</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 10,
    paddingBottom: 16,
  },
  title: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '700',
  },
  section: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
    padding: 10,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  roleCard: {
    backgroundColor: '#F8FAFC',
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    gap: 2,
    padding: 8,
  },
  roleName: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  link: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '600',
  },
  memberCard: {
    backgroundColor: '#F8FAFC',
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    gap: 4,
    padding: 8,
  },
  memberUser: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  memberMeta: {
    color: colors.mutedText,
    fontSize: 12,
  },
  roleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  roleChip: {
    backgroundColor: '#EEF2FF',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  roleChipActive: {
    backgroundColor: '#DBEAFE',
  },
  roleChipText: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '600',
  },
  roleChipTextActive: {
    fontWeight: '800',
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
