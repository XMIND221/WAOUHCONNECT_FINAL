import React from 'react';
import { type DimensionValue, StyleSheet, Text, View } from 'react-native';
import { colors } from '../../core/theme/colors';

type TasksByUserRow = {
  company_id: string;
  user_id: string;
  tasks_assigned: number;
  tasks_done: number;
};

type DashboardTasksByUserProps = {
  rows: TasksByUserRow[];
};

export function DashboardTasksByUser({ rows }: DashboardTasksByUserProps) {
  const orderedRows = [...rows].sort((a, b) => b.tasks_assigned - a.tasks_assigned).slice(0, 8);

  return (
    <View style={styles.section}>
      <Text style={styles.title}>Taches par utilisateur</Text>
      {orderedRows.length === 0 ? <Text style={styles.info}>Aucune donnee disponible.</Text> : null}

      {orderedRows.map((row) => {
        const doneRate = row.tasks_assigned > 0 ? Math.round((row.tasks_done / row.tasks_assigned) * 100) : 0;
        const progressWidth: DimensionValue = `${Math.max(0, Math.min(100, doneRate))}%`;

        return (
          <View key={`${row.user_id}-${row.company_id}`} style={styles.row}>
            <View style={styles.rowTop}>
              <Text style={styles.userLabel}>{row.user_id.slice(0, 8)}</Text>
              <Text style={styles.meta}>
                {row.tasks_done}/{row.tasks_assigned} ({doneRate}%)
              </Text>
            </View>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: progressWidth }]} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
    padding: 12,
  },
  title: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  info: {
    color: colors.mutedText,
    fontSize: 13,
  },
  row: {
    gap: 6,
  },
  rowTop: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  userLabel: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '700',
  },
  meta: {
    color: colors.mutedText,
    fontSize: 12,
    fontWeight: '600',
  },
  progressTrack: {
    backgroundColor: '#E5E7EB',
    borderRadius: 999,
    height: 8,
    overflow: 'hidden',
  },
  progressFill: {
    backgroundColor: '#10B981',
    borderRadius: 999,
    height: 8,
  },
});
