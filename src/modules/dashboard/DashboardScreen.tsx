import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../../core/theme/colors';
import { useAuthStore } from '../../store/authStore';
import { ROLE_LABELS } from '../../types/auth';

export function DashboardScreen() {
  const user = useAuthStore((state) => state.user);
  const role = useAuthStore((state) => state.role);
  const companyId = useAuthStore((state) => state.companyId);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Bienvenue sur WAOUH Connect</Text>
      <Text style={styles.subtitle}>Utilisateur connecte:</Text>
      <Text style={styles.email}>{user?.email ?? 'Email indisponible'}</Text>
      <Text style={styles.meta}>Role: {role ? ROLE_LABELS[role] : 'Indefini'}</Text>
      <Text style={styles.meta}>Entreprise ID: {companyId ?? 'Indefini'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    gap: 10,
    justifyContent: 'center',
    minHeight: 180,
    padding: 16,
  },
  title: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
  },
  subtitle: {
    color: colors.mutedText,
    fontSize: 14,
    fontWeight: '600',
  },
  email: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  meta: {
    color: colors.mutedText,
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
});
