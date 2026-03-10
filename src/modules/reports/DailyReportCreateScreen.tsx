import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { PrimaryButton } from '../../components/ui/PrimaryButton';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { ScreenState } from '../../components/ui/ScreenState';
import { TextField } from '../../components/ui/TextField';
import { colors } from '../../core/theme/colors';
import { confirmAction, showActionToast } from '../../core/ui/feedback';
import { supabase } from '../../core/supabase/client';
import { useAuthStore } from '../../store/authStore';

export function DailyReportCreateScreen() {
  const queryClient = useQueryClient();
  const companyId = useAuthStore((state) => state.company_id);
  const userId = useAuthStore((state) => state.user?.id ?? null);

  const [reportDate, setReportDate] = useState(new Date().toISOString().slice(0, 10));
  const [tasksDone, setTasksDone] = useState('0');
  const [tasksInProgress, setTasksInProgress] = useState('0');
  const [meetingsCount, setMeetingsCount] = useState('0');
  const [callsCount, setCallsCount] = useState('0');
  const [messagesCount, setMessagesCount] = useState('0');
  const [filesSharedCount, setFilesSharedCount] = useState('0');
  const [salesAmount, setSalesAmount] = useState('0');
  const [summary, setSummary] = useState('');
  const [blockers, setBlockers] = useState('');
  const [incidents, setIncidents] = useState('');
  const [nextDayPlan, setNextDayPlan] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const createMutation = useMutation({
    mutationFn: async () => {
      if (!companyId || !userId) {
        throw new Error('Contexte utilisateur ou entreprise introuvable.');
      }

      const done = parseNonNegativeInt(tasksDone, 'Taches terminees');
      const inProgress = parseNonNegativeInt(tasksInProgress, 'Taches en cours');
      const meetings = parseNonNegativeInt(meetingsCount, 'Reunions');
      const calls = parseNonNegativeInt(callsCount, 'Appels');
      const messages = parseNonNegativeInt(messagesCount, 'Messages');
      const files = parseNonNegativeInt(filesSharedCount, 'Fichiers partages');
      const sales = parseNonNegativeFloat(salesAmount, 'Montant ventes');

      const { error } = await supabase.from('daily_reports').upsert(
        {
          company_id: companyId,
          user_id: userId,
          report_date: reportDate,
          tasks_done: done,
          tasks_in_progress: inProgress,
          meetings_count: meetings,
          calls_count: calls,
          messages_count: messages,
          files_shared_count: files,
          sales_amount: sales,
          summary: summary.trim(),
          blockers: blockers.trim(),
          incidents: incidents.trim(),
          next_day_plan: nextDayPlan.trim(),
        },
        { onConflict: 'company_id,user_id,report_date' },
      );

      if (error) {
        throw error;
      }
    },
    onSuccess: async () => {
      setErrorMessage(null);
      setSuccessMessage('Rapport envoye avec succes.');
      showActionToast('Rapport envoye');
      await queryClient.invalidateQueries({ queryKey: ['daily-reports-list'] });
      await queryClient.invalidateQueries({ queryKey: ['daily-reports-overview'] });
      await queryClient.invalidateQueries({ queryKey: ['daily-report-required'] });
    },
    onError: (error) => {
      setSuccessMessage(null);
      setErrorMessage(error instanceof Error ? error.message : 'Creation rapport impossible.');
    },
  });

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <ScreenHeader
        title="Nouveau rapport journalier"
        subtitle="Rapport complet activites, pas seulement taches/projets"
      />

      {createMutation.isPending ? <ScreenState variant="loading" title="Envoi du rapport..." /> : null}
      {successMessage ? <ScreenState variant="success" title={successMessage} /> : null}
      {errorMessage ? <ScreenState description={errorMessage} title="Echec envoi rapport" variant="error" /> : null}

      <TextField autoCapitalize="none" label="Date (YYYY-MM-DD)" onChangeText={setReportDate} value={reportDate} />
      <TextField autoCapitalize="none" keyboardType="number-pad" label="Taches terminees" onChangeText={setTasksDone} value={tasksDone} />
      <TextField autoCapitalize="none" keyboardType="number-pad" label="Taches en cours" onChangeText={setTasksInProgress} value={tasksInProgress} />
      <TextField autoCapitalize="none" keyboardType="number-pad" label="Reunions tenues" onChangeText={setMeetingsCount} value={meetingsCount} />
      <TextField autoCapitalize="none" keyboardType="number-pad" label="Appels effectues" onChangeText={setCallsCount} value={callsCount} />
      <TextField autoCapitalize="none" keyboardType="number-pad" label="Messages traites" onChangeText={setMessagesCount} value={messagesCount} />
      <TextField autoCapitalize="none" keyboardType="number-pad" label="Fichiers partages" onChangeText={setFilesSharedCount} value={filesSharedCount} />
      <TextField autoCapitalize="none" keyboardType="decimal-pad" label="Montant ventes (jour)" onChangeText={setSalesAmount} value={salesAmount} />
      <TextField autoCapitalize="sentences" label="Ce qui a ete fait aujourd'hui" onChangeText={setSummary} value={summary} />
      <TextField autoCapitalize="sentences" label="Blocages rencontrés" onChangeText={setBlockers} value={blockers} />
      <TextField autoCapitalize="sentences" label="Incidents / risques" onChangeText={setIncidents} value={incidents} />
      <TextField autoCapitalize="sentences" label="Plan du lendemain" onChangeText={setNextDayPlan} value={nextDayPlan} />

      <PrimaryButton
        label={createMutation.isPending ? 'Envoi...' : 'Envoyer rapport'}
        loading={createMutation.isPending}
        onPress={() => {
          if (createMutation.isPending) {
            return;
          }

          confirmAction({
            title: 'Envoyer ce rapport ?',
            message: 'Le rapport sera enregistre et notifie au directeur.',
            confirmLabel: 'Envoyer',
          })
            .then((confirmed) => {
              if (!confirmed) {
                return;
              }

              setSuccessMessage(null);
              createMutation.mutate();
            })
            .catch(() => undefined);
        }}
      />
    </ScrollView>
  );
}

function parseNonNegativeInt(value: string, fieldLabel: string): number {
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed) || parsed < 0) {
    throw new Error(`${fieldLabel}: nombre positif attendu.`);
  }
  return parsed;
}

function parseNonNegativeFloat(value: string, fieldLabel: string): number {
  const normalized = value.replace(',', '.');
  const parsed = Number.parseFloat(normalized);
  if (Number.isNaN(parsed) || parsed < 0) {
    throw new Error(`${fieldLabel}: montant positif attendu.`);
  }
  return Number(parsed.toFixed(2));
}

const styles = StyleSheet.create({
  container: {
    gap: 10,
  },
});
