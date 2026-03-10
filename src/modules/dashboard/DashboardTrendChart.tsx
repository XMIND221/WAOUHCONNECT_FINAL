import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../../core/theme/colors';

type TrendPoint = {
  day: string;
  value: number;
};

type DashboardTrendChartProps = {
  title: string;
  points: TrendPoint[];
  tone: 'green' | 'orange';
};

export function DashboardTrendChart({ title, points, tone }: DashboardTrendChartProps) {
  const maxValue = Math.max(...points.map((point) => point.value), 1);
  const fillColor = tone === 'green' ? '#15803D' : '#C2410C';

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{title}</Text>

      <View style={styles.barsRow}>
        {points.map((point) => {
          const height = Math.max(8, Math.round((point.value / maxValue) * 64));
          const dayLabel = new Date(point.day).toLocaleDateString('fr-FR', {
            day: '2-digit',
            month: '2-digit',
          });

          return (
            <View key={point.day} style={styles.barContainer}>
              <View style={[styles.bar, { height, backgroundColor: fillColor }]} />
              <Text style={styles.valueLabel}>{point.value}</Text>
              <Text style={styles.dayLabel}>{dayLabel}</Text>
            </View>
          );
        })}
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
  barsRow: {
    alignItems: 'flex-end',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  barContainer: {
    alignItems: 'center',
    gap: 4,
    width: 38,
  },
  bar: {
    borderRadius: 6,
    width: 20,
  },
  valueLabel: {
    color: colors.text,
    fontSize: 11,
    fontWeight: '700',
  },
  dayLabel: {
    color: colors.mutedText,
    fontSize: 10,
  },
});
