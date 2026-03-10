import { useQuery } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { ScreenState } from '../../components/ui/ScreenState';
import { colors } from '../../core/theme/colors';
import { supabase } from '../../core/supabase/client';
import { canViewReportsOverview } from '../../core/permissions/permissionService';
import type { RootStackParamList } from '../../core/navigation/RootNavigator';
import { useAuthStore } from '../../store/authStore';

type DailyReportRow = {
  id: string;
  report_date: string;
  tasks_done: number;
  tasks_in_progress: number;
  meetings_count: number;
  calls_count: number;
  messages_count: number;
  files_shared_count: number;
  sales_amount: number;
  summary: string;
  blockers: string;
  incidents: string;
  next_day_plan: string;
  created_at: string;
};

export function DailyReportsListScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const companyId = useAuthStore((state) => state.company_id);
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const role = useAuthStore((state) => state.role);
  const canSeeOverview = canViewReportsOverview(role);

  const reportsQuery = useQuery({
    queryKey: ['daily-reports-list', companyId, userId],
    enabled: Boolean(companyId && userId),
    queryFn: async () => {
      if (!companyId || !userId) {
        return [] as DailyReportRow[];
      }

      const { data, error } = await supabase
        .from('daily_reports')
        .select(
          'id,report_date,tasks_done,tasks_in_progress,meetings_count,calls_count,messages_count,files_shared_count,sales_amount,summary,blockers,incidents,next_day_plan,created_at',
        )
        .eq('company_id', companyId)
        .eq('user_id', userId)
        .order('report_date', { ascending: false });

      if (error) {
        throw error;
      }

      return (data ?? []) as DailyReportRow[];
    },
  });

  const reports = useMemo(() => reportsQuery.data ?? [], [reportsQuery.data]);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <ScreenHeader title="Mes rapports journaliers" subtitle="Suivi quotidien de toutes les activites" />

      <View style={styles.actions}>
        <Pressable onPress={() => navigation.navigate('DailyReportCreate')} style={({ pressed }) => [styles.actionButton, pressed && styles.pressed]}>
          <Text style={styles.actionText}>Nouveau rapport</Text>
        </Pressable>
        {canSeeOverview ? (
          <Pressable onPress={() => navigation.navigate('ReportsOverview')} style={({ pressed }) => [styles.actionButton, styles.secondaryAction, pressed && styles.pressed]}>
            <Text style={[styles.actionText, styles.secondaryActionText]}>Vue globale</Text>
          </Pressable>
        ) : null}
      </View>

      {reportsQuery.isLoading ? <ScreenState title="Chargement des rapports..." variant="loading" /> : null}
      {reportsQuery.isError ? (
        <ScreenState
          variant="error"
          title="Impossible de charger les rapports"
          description={reportsQuery.error instanceof Error ? reportsQuery.error.message : 'Erreur inconnue'}
        />
      ) : null}
      {reports.length === 0 && !reportsQuery.isLoading && !reportsQuery.isError ? (
        <ScreenState
          variant="empty"
          title="Aucun rapport trouve"
          description="Commencez par envoyer le rapport du jour."
        />
      ) : null}

      {reports.map((report) => (
        <View key={report.id} style={styles.card}>
          <Text style={styles.cardDate}>{report.report_date}</Text>
          <Text style={styles.cardLine}>Taches terminees: {report.tasks_done}</Text>
          <Text style={styles.cardLine}>Taches en cours: {report.tasks_in_progress}</Text>
          <Text style={styles.cardLine}>Reunions: {report.meetings_count}</Text>
          <Text style={styles.cardLine}>Appels: {report.calls_count}</Text>
          <Text style={styles.cardLine}>Messages: {report.messages_count}</Text>
          <Text style={styles.cardLine}>Fichiers partages: {report.files_shared_count}</Text>
          <Text style={styles.cardLine}>Ventes du jour: {formatAmount(report.sales_amount)}</Text>

          <Text style={styles.cardLabel}>Ce qui a ete fait</Text>
          <Text style={styles.cardText}>{report.summary || 'Aucun resume.'}</Text>
          <Text style={styles.cardLabel}>Blocages</Text>
          <Text style={styles.cardText}>{report.blockers || 'Aucun blocage.'}</Text>
          <Text style={styles.cardLabel}>Incidents / risques</Text>
          <Text style={styles.cardText}>{report.incidents || 'Aucun incident.'}</Text>
          <Text style={styles.cardLabel}>Plan du lendemain</Text>
          <Text style={styles.cardText}>{report.next_day_plan || 'Non renseigne.'}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

function formatAmount(value: number) {
  return `${value.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} FCFA`;
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
    paddingBottom: 20,
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  secondaryAction: {
    backgroundColor: colors.surface,
    borderColor: colors.primary,
    borderWidth: 1,
  },
  actionText: {
    color: colors.primaryText,
    fontSize: 13,
    fontWeight: '700',
  },
  secondaryActionText: {
    color: colors.primary,
  },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    gap: 4,
    padding: 12,
  },
  cardDate: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  cardLine: {
    color: colors.text,
    fontSize: 13,
  },
  cardLabel: {
    color: colors.mutedText,
    fontSize: 12,
    marginTop: 4,
  },
  cardText: {
    color: colors.text,
    fontSize: 13,
  },
  pressed: {
    opacity: 0.85,
  },
});
