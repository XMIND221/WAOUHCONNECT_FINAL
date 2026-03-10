import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AppIcon } from '../../components/ui/AppIcon';
import { colors } from '../../core/theme/colors';
import { metrics } from '../../core/theme/metrics';

type Tone = 'ok' | 'warning' | 'danger' | 'neutral';

type DashboardStatsCardProps = {
  label: string;
  value: number;
  tone?: Tone;
  iconName?: string;
};

const toneColor: Record<Tone, string> = {
  ok: colors.success,
  warning: colors.warning,
  danger: colors.danger,
  neutral: colors.primary,
};

export function DashboardStatsCard({ label, value, tone = 'neutral', iconName }: DashboardStatsCardProps) {
  return (
    <View style={styles.card}>
      <View style={styles.headRow}>
        <Text style={styles.label}>{label}</Text>
        {iconName ? <AppIcon name={iconName} tone={tone === 'danger' ? 'danger' : tone === 'warning' ? 'warning' : tone === 'ok' ? 'success' : 'primary'} /> : null}
      </View>
      <Text style={[styles.value, { color: toneColor[tone] }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: metrics.radius.md,
    borderWidth: 1,
    gap: 4,
    minWidth: 150,
    padding: metrics.spacing.sm,
    ...metrics.shadow.card,
  },
  label: {
    color: colors.mutedText,
    fontSize: 12,
    fontWeight: '600',
  },
  headRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  value: {
    fontSize: 24,
    fontWeight: '800',
  },
});
