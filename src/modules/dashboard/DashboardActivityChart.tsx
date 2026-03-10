import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../../core/theme/colors';

type DashboardActivityChartProps = {
  messagesToday: number;
  tasksCreatedToday: number;
};

export function DashboardActivityChart({ messagesToday, tasksCreatedToday }: DashboardActivityChartProps) {
  const maxValue = Math.max(messagesToday, tasksCreatedToday, 1);
  const messagesWidth = `${Math.round((messagesToday / maxValue) * 100)}%` as const;
  const tasksWidth = `${Math.round((tasksCreatedToday / maxValue) * 100)}%` as const;

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Activite du jour</Text>

      <View style={styles.row}>
        <Text style={styles.label}>Messages</Text>
        <View style={styles.barTrack}>
          <View style={[styles.barFill, styles.messagesFill, { width: messagesWidth }]} />
        </View>
        <Text style={styles.value}>{messagesToday}</Text>
      </View>

      <View style={styles.row}>
        <Text style={styles.label}>Taches creees</Text>
        <View style={styles.barTrack}>
          <View style={[styles.barFill, styles.tasksFill, { width: tasksWidth }]} />
        </View>
        <Text style={styles.value}>{tasksCreatedToday}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    gap: 10,
    padding: 12,
  },
  title: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  label: {
    color: colors.mutedText,
    fontSize: 12,
    fontWeight: '600',
    minWidth: 90,
  },
  barTrack: {
    backgroundColor: '#E2E8F0',
    borderRadius: 999,
    flex: 1,
    height: 10,
    overflow: 'hidden',
  },
  barFill: {
    borderRadius: 999,
    height: '100%',
  },
  messagesFill: {
    backgroundColor: '#15803D',
  },
  tasksFill: {
    backgroundColor: '#2563EB',
  },
  value: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '700',
    minWidth: 24,
    textAlign: 'right',
  },
});
