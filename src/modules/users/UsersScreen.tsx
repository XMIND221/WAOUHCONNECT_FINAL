import { useQuery } from '@tanstack/react-query';
import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors } from '../../core/theme/colors';
import { supabase } from '../../core/supabase/client';
import { ROLE_LABELS, normalizeCompanyRole } from '../../types/auth';
import { useAuthStore } from '../../store/authStore';

type UserRow = {
  id: string;
  user_id: string;
  email: string | null;
  full_name: string | null;
  role: string;
  is_active: boolean;
  created_at: string;
};

export function UsersScreen() {
  const companyId = useAuthStore((state) => state.company_id);

  const usersQuery = useQuery({
    queryKey: ['users-module-list', companyId],
    enabled: Boolean(companyId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('user_profiles')
        .select('id,user_id,email,full_name,role,is_active,created_at')
        .eq('company_id', companyId)
        .order('created_at', { ascending: false });

      if (error) {
        throw error;
      }

      return (data ?? []) as UserRow[];
    },
  });

  const users = useMemo(() => usersQuery.data ?? [], [usersQuery.data]);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Users</Text>
      <Text style={styles.subtitle}>Gestion des utilisateurs internes</Text>

      {usersQuery.isLoading ? <Text style={styles.info}>Chargement...</Text> : null}
      {users.length === 0 && !usersQuery.isLoading ? <Text style={styles.info}>Aucun utilisateur trouve.</Text> : null}

      {users.map((user) => {
        const normalizedRole = normalizeCompanyRole(user.role);
        return (
          <View key={user.id} style={styles.card}>
            <Text style={styles.cardName}>{user.full_name || 'Utilisateur WAOUH'}</Text>
            <Text style={styles.cardEmail}>{user.email ?? 'Email non disponible'}</Text>
            <Text style={styles.meta}>Role: {normalizedRole ? ROLE_LABELS[normalizedRole] : user.role}</Text>
            <Text style={styles.meta}>Statut: {user.is_active ? 'Actif' : 'Inactif'}</Text>
          </View>
        );
      })}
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
  subtitle: {
    color: colors.mutedText,
    fontSize: 13,
    marginBottom: 4,
  },
  info: {
    color: colors.mutedText,
    fontSize: 14,
  },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    gap: 3,
    padding: 12,
  },
  cardName: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  cardEmail: {
    color: colors.text,
    fontSize: 13,
  },
  meta: {
    color: colors.mutedText,
    fontSize: 12,
  },
});
