import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../../components/ui/PrimaryButton';
import type { RootStackParamList } from '../../core/navigation/RootNavigator';
import { colors } from '../../core/theme/colors';
import { supabase } from '../../core/supabase/client';
import { useAuthStore } from '../../store/authStore';
import { COMPANY_ROLES, ROLE_LABELS, normalizeCompanyRole, type CompanyRole, type UserProfile } from '../../types/auth';

type MemberItem = UserProfile & {
  email: string;
};

function RoleSelector({
  selected,
  onChange,
}: {
  selected: CompanyRole;
  onChange: (nextRole: CompanyRole) => void;
}) {
  return (
    <View style={styles.roleSelector}>
      {COMPANY_ROLES.map((role) => {
        const isActive = role === selected;
        return (
          <Pressable
            key={role}
            onPress={() => onChange(role)}
            style={({ pressed }) => [styles.roleChip, isActive && styles.roleChipActive, pressed && styles.pressed]}
          >
            <Text style={[styles.roleChipText, isActive && styles.roleChipTextActive]}>{ROLE_LABELS[role]}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function AdminMembersScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const queryClient = useQueryClient();
  const currentUser = useAuthStore((state) => state.user);
  const companyId = useAuthStore((state) => state.company_id);

  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [editingRole, setEditingRole] = useState<CompanyRole>('designer');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const membersQuery = useQuery({
    queryKey: ['company-members', companyId],
    enabled: Boolean(companyId),
    queryFn: async (): Promise<MemberItem[]> => {
      const { data, error } = await supabase
        .from('user_profiles')
        .select('id,user_id,email,full_name,company_id,role,is_active,created_at')
        .eq('company_id', companyId)
        .order('created_at', { ascending: false });

      if (error) {
        throw error;
      }

      return (data ?? []).map((row) => {
        const resolvedRole = normalizeCompanyRole(row.role) ?? 'designer';
        const currentUserEmail = currentUser?.email ?? 'Email non disponible';
        return {
          ...row,
          email: row.email ?? (row.user_id === currentUser?.id ? currentUserEmail : 'Email non disponible'),
          full_name: row.full_name ?? null,
          role: resolvedRole,
        };
      });
    },
  });

  const updateMemberMutation = useMutation({
    mutationFn: async (payload: { id: string; role: CompanyRole; is_active: boolean }) => {
      const { error } = await supabase
        .from('user_profiles')
        .update({
          role: payload.role,
          is_active: payload.is_active,
        })
        .eq('id', payload.id)
        .eq('company_id', companyId ?? '');

      if (error) {
        throw error;
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['company-members', companyId] });
      setErrorMessage(null);
    },
    onError: (error) => {
      setErrorMessage(error instanceof Error ? error.message : 'Mise a jour impossible.');
    },
  });

  const members = useMemo(() => membersQuery.data ?? [], [membersQuery.data]);

  const handleStartEdit = (member: MemberItem) => {
    setEditingMemberId(member.id);
    setEditingRole(member.role);
  };

  const handleSaveRole = (member: MemberItem) => {
    updateMemberMutation.mutate({
      id: member.id,
      role: editingRole,
      is_active: member.is_active,
    });
    setEditingMemberId(null);
  };

  const handleToggleStatus = (member: MemberItem) => {
    updateMemberMutation.mutate({
      id: member.id,
      role: member.role,
      is_active: !member.is_active,
    });
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.title}>Gestion des membres</Text>
      <Pressable onPress={() => navigation.navigate('RolesManagement')} style={({ pressed }) => [styles.linkButton, pressed && styles.pressed]}>
        <Text style={styles.linkText}>Gerer roles et permissions</Text>
      </Pressable>

      {membersQuery.isLoading ? <Text style={styles.info}>Chargement des membres...</Text> : null}
      {members.length === 0 && !membersQuery.isLoading ? (
        <Text style={styles.info}>Aucun membre trouve pour votre entreprise.</Text>
      ) : null}

      {members.map((member) => {
        const isEditing = editingMemberId === member.id;
        return (
          <View key={member.id} style={styles.memberCard}>
            <Text style={styles.memberEmail}>{member.email}</Text>
            <Text style={styles.meta}>Utilisateur: {member.user_id}</Text>
            <Text style={styles.meta}>Role: {ROLE_LABELS[member.role]}</Text>
            <Text style={styles.meta}>Statut: {member.is_active ? 'Actif' : 'Inactif'}</Text>

            {isEditing ? (
              <>
                <RoleSelector onChange={setEditingRole} selected={editingRole} />
                <PrimaryButton
                  label={updateMemberMutation.isPending ? 'Enregistrement...' : 'Enregistrer le role'}
                  loading={updateMemberMutation.isPending}
                  onPress={() => handleSaveRole(member)}
                />
                <Pressable onPress={() => setEditingMemberId(null)} style={({ pressed }) => [styles.linkButton, pressed && styles.pressed]}>
                  <Text style={styles.linkText}>Annuler</Text>
                </Pressable>
              </>
            ) : (
              <>
                <Pressable onPress={() => handleStartEdit(member)} style={({ pressed }) => [styles.linkButton, pressed && styles.pressed]}>
                  <Text style={styles.linkText}>Changer le role</Text>
                </Pressable>
                <Pressable onPress={() => handleToggleStatus(member)} style={({ pressed }) => [styles.linkButton, pressed && styles.pressed]}>
                  <Text style={styles.linkText}>{member.is_active ? 'Desactiver' : 'Activer'} l'utilisateur</Text>
                </Pressable>
              </>
            )}
          </View>
        );
      })}

      {errorMessage ? <Text style={styles.error}>{errorMessage}</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 12,
    paddingBottom: 16,
  },
  title: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '700',
  },
  info: {
    color: colors.mutedText,
    fontSize: 14,
    fontWeight: '500',
  },
  memberCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
    padding: 14,
  },
  memberEmail: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  meta: {
    color: colors.mutedText,
    fontSize: 13,
    fontWeight: '500',
  },
  roleSelector: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  roleChip: {
    backgroundColor: '#F8FAFC',
    borderColor: colors.border,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  roleChipActive: {
    backgroundColor: '#DBEAFE',
    borderColor: '#93C5FD',
  },
  roleChipText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '600',
  },
  roleChipTextActive: {
    color: colors.primary,
  },
  linkButton: {
    alignSelf: 'flex-start',
    backgroundColor: '#EEF2FF',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  linkText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  error: {
    color: colors.danger,
    fontSize: 14,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.8,
  },
});
