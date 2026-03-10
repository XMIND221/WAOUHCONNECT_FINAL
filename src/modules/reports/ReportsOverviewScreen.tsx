import { useQuery } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { ScreenState } from '../../components/ui/ScreenState';
import { TextField } from '../../components/ui/TextField';
import { canViewReportsOverview } from '../../core/permissions/permissionService';
import { supabase } from '../../core/supabase/client';
import { colors } from '../../core/theme/colors';
import { useAuthStore } from '../../store/authStore';

type OverviewReportRow = {
  id: string;
  user_id: string;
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
};

type ProfileRow = {
  user_id: string;
  role: string;
};

export function ReportsOverviewScreen() {
  const companyId = useAuthStore((state) => state.company_id);
  const role = useAuthStore((state) => state.role);
  const canSeeAllReports = canViewReportsOverview(role);

  const [dateFilter, setDateFilter] = useState('');
  const [memberFilter, setMemberFilter] = useState('');

  const reportsQuery = useQuery({
    queryKey: ['daily-reports-overview', companyId, dateFilter, memberFilter],
    enabled: Boolean(companyId && canSeeAllReports),
    queryFn: async () => {
      if (!companyId || !canSeeAllReports) {
        return [] as OverviewReportRow[];
      }

      let query = supabase
        .from('daily_reports')
        .select(
          'id,user_id,report_date,tasks_done,tasks_in_progress,meetings_count,calls_count,messages_count,files_shared_count,sales_amount,summary,blockers,incidents,next_day_plan',
        )
        .eq('company_id', companyId)
        .order('report_date', { ascending: false });

      const dateValue = dateFilter.trim();
      if (dateValue) {
        query = query.eq('report_date', dateValue);
      }

      const memberValue = memberFilter.trim();
      if (memberValue) {
        query = query.eq('user_id', memberValue);
      }

      const { data, error } = await query;
      if (error) {
        throw error;
      }
      return (data ?? []) as OverviewReportRow[];
    },
  });

  const membersQuery = useQuery({
    queryKey: ['daily-reports-overview-members', companyId],
    enabled: Boolean(companyId && canSeeAllReports),
    queryFn: async () => {
      if (!companyId || !canSeeAllReports) {
        return [] as ProfileRow[];
      }

      const { data, error } = await supabase.from('user_profiles').select('user_id,role').eq('company_id', companyId).eq('is_active', true);

      if (error) {
        throw error;
      }

      return (data ?? []) as ProfileRow[];
    },
  });

  const reports = useMemo(() => reportsQuery.data ?? [], [reportsQuery.data]);
  const membersMap = useMemo(() => {
    const map = new Map<string, string>();
    (membersQuery.data ?? []).forEach((member) => {
      map.set(member.user_id, member.role);
    });
    return map;
  }, [membersQuery.data]);

  const statsByMember = useMemo(() => {
    const rows = new Map<
      string,
      {
        totalReports: number;
        totalDone: number;
        totalInProgress: number;
        totalMeetings: number;
        totalCalls: number;
        totalMessages: number;
        totalFiles: number;
        totalSales: number;
      }
    >();

    reports.forEach((report) => {
      const prev = rows.get(report.user_id) ?? {
        totalReports: 0,
        totalDone: 0,
        totalInProgress: 0,
        totalMeetings: 0,
        totalCalls: 0,
        totalMessages: 0,
        totalFiles: 0,
        totalSales: 0,
      };
      rows.set(report.user_id, {
        totalReports: prev.totalReports + 1,
        totalDone: prev.totalDone + report.tasks_done,
        totalInProgress: prev.totalInProgress + report.tasks_in_progress,
        totalMeetings: prev.totalMeetings + report.meetings_count,
        totalCalls: prev.totalCalls + report.calls_count,
        totalMessages: prev.totalMessages + report.messages_count,
        totalFiles: prev.totalFiles + report.files_shared_count,
        totalSales: prev.totalSales + report.sales_amount,
      });
    });
    return [...rows.entries()];
  }, [reports]);

  if (!canSeeAllReports) {
    return (
      <View style={styles.deniedContainer}>
        <ScreenState
          variant="error"
          title="Acces limite"
          description="Seuls les profils directeur/manager peuvent voir la vue globale des rapports."
        />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <ScreenHeader title="Vue globale des rapports" subtitle="Pilotage entreprise et indicateurs agrégés" />
      <TextField autoCapitalize="none" label="Filtre date (YYYY-MM-DD)" onChangeText={setDateFilter} value={dateFilter} />
      <TextField autoCapitalize="none" label="Filtre membre (user_id)" onChangeText={setMemberFilter} value={memberFilter} />

      {reportsQuery.isLoading ? <ScreenState variant="loading" title="Chargement des rapports..." /> : null}
      {reportsQuery.isError ? (
        <ScreenState
          variant="error"
          title="Impossible de charger les rapports"
          description={reportsQuery.error instanceof Error ? reportsQuery.error.message : 'Erreur inconnue'}
        />
      ) : null}
      {reports.length === 0 && !reportsQuery.isLoading && !reportsQuery.isError ? (
        <ScreenState variant="empty" title="Aucune donnee pour les filtres selectionnes" />
      ) : null}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Statistiques par membre</Text>
        {statsByMember.length === 0 && !reportsQuery.isLoading ? <Text style={styles.info}>Aucune donnee.</Text> : null}
        {statsByMember.map(([memberId, stats]) => (
          <View key={memberId} style={styles.memberCard}>
            <Text style={styles.memberId}>{memberId}</Text>
            <Text style={styles.memberRole}>Role: {membersMap.get(memberId) ?? 'inconnu'}</Text>
            <Text style={styles.memberLine}>Rapports: {stats.totalReports}</Text>
            <Text style={styles.memberLine}>Taches terminees total: {stats.totalDone}</Text>
            <Text style={styles.memberLine}>Taches en cours total: {stats.totalInProgress}</Text>
            <Text style={styles.memberLine}>Reunions: {stats.totalMeetings}</Text>
            <Text style={styles.memberLine}>Appels: {stats.totalCalls}</Text>
            <Text style={styles.memberLine}>Messages: {stats.totalMessages}</Text>
            <Text style={styles.memberLine}>Fichiers partages: {stats.totalFiles}</Text>
            <Text style={styles.memberLine}>Ventes: {formatAmount(stats.totalSales)}</Text>
          </View>
        ))}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Historique entreprise</Text>
        {reports.map((report) => (
          <View key={report.id} style={styles.reportCard}>
            <Text style={styles.reportTop}>
              {report.report_date} - {report.user_id}
            </Text>
            <Text style={styles.memberLine}>
              Taches: {report.tasks_done} terminees / {report.tasks_in_progress} en cours
            </Text>
            <Text style={styles.memberLine}>
              Reunions: {report.meetings_count} | Appels: {report.calls_count} | Messages: {report.messages_count}
            </Text>
            <Text style={styles.memberLine}>
              Fichiers: {report.files_shared_count} | Ventes: {formatAmount(report.sales_amount)}
            </Text>
            <Text style={styles.reportText}>Fait: {report.summary || 'Aucun resume.'}</Text>
            <Text style={styles.reportText}>Blocages: {report.blockers || 'Aucun blocage.'}</Text>
            <Text style={styles.reportText}>Incidents: {report.incidents || 'Aucun incident.'}</Text>
            <Text style={styles.reportText}>Plan J+1: {report.next_day_plan || 'Non renseigne.'}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

function formatAmount(value: number) {
  return `${value.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} FCFA`;
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
    paddingBottom: 24,
  },
  info: {
    color: colors.mutedText,
    fontSize: 14,
  },
  section: {
    gap: 8,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  memberCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 10,
    borderWidth: 1,
    gap: 2,
    padding: 10,
  },
  memberId: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  memberRole: {
    color: colors.mutedText,
    fontSize: 12,
  },
  memberLine: {
    color: colors.text,
    fontSize: 13,
  },
  reportCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 10,
    borderWidth: 1,
    gap: 4,
    padding: 10,
  },
  reportTop: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '700',
  },
  reportText: {
    color: colors.text,
    fontSize: 13,
  },
  deniedContainer: {
    alignItems: 'center',
    flex: 1,
    gap: 8,
    justifyContent: 'center',
    padding: 20,
  },
});
