import { useQuery } from '@tanstack/react-query';
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors } from '../../core/theme/colors';
import { supabase } from '../../core/supabase/client';
import { useAuthStore } from '../../store/authStore';

type FinanceStats = {
  reports_count: number;
  total_tasks_done: number;
  total_tasks_in_progress: number;
};

export function FinanceScreen() {
  const companyId = useAuthStore((state) => state.company_id);

  const statsQuery = useQuery({
    queryKey: ['finance-overview', companyId],
    enabled: Boolean(companyId),
    queryFn: async (): Promise<FinanceStats> => {
      const { data, error } = await supabase
        .from('daily_reports')
        .select('tasks_done,tasks_in_progress')
        .eq('company_id', companyId);

      if (error) {
        throw error;
      }

      const rows = data ?? [];
      return {
        reports_count: rows.length,
        total_tasks_done: rows.reduce((sum, row) => sum + (row.tasks_done ?? 0), 0),
        total_tasks_in_progress: rows.reduce((sum, row) => sum + (row.tasks_in_progress ?? 0), 0),
      };
    },
  });

  const stats = statsQuery.data;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Finance</Text>
      <Text style={styles.subtitle}>Vue financiere interne</Text>

      <View style={styles.grid}>
        <View style={styles.card}>
          <Text style={styles.cardLabel}>Revenues</Text>
          <Text style={styles.cardValue}>{stats?.total_tasks_done ?? 0}</Text>
        </View>
        <View style={styles.card}>
          <Text style={styles.cardLabel}>Expenses</Text>
          <Text style={styles.cardValue}>{stats?.total_tasks_in_progress ?? 0}</Text>
        </View>
        <View style={styles.card}>
          <Text style={styles.cardLabel}>Reports</Text>
          <Text style={styles.cardValue}>{stats?.reports_count ?? 0}</Text>
        </View>
      </View>

      {statsQuery.isLoading ? <Text style={styles.info}>Chargement...</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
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
  },
  grid: {
    gap: 10,
  },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
  },
  cardLabel: {
    color: colors.mutedText,
    fontSize: 12,
  },
  cardValue: {
    color: colors.text,
    fontSize: 24,
    fontWeight: '700',
    marginTop: 4,
  },
  info: {
    color: colors.mutedText,
    fontSize: 13,
  },
});
