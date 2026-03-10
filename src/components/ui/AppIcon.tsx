import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors } from '../../core/theme/colors';
import { metrics } from '../../core/theme/metrics';

type AppIconProps = {
  name: string;
  tone?: 'primary' | 'info' | 'warning' | 'danger' | 'success' | 'muted';
  size?: number;
};

export function AppIcon({ name, tone = 'primary', size = 16 }: AppIconProps) {
  const iconColor =
    tone === 'danger'
      ? colors.danger
      : tone === 'warning'
        ? colors.warning
        : tone === 'success'
          ? colors.success
          : tone === 'info'
            ? colors.info
            : tone === 'muted'
              ? colors.mutedText
              : colors.primary;

  return (
    <View style={styles.iconWrap}>
      <Ionicons color={iconColor} name={name as never} size={size} />
    </View>
  );
}

const styles = StyleSheet.create({
  iconWrap: {
    alignItems: 'center',
    backgroundColor: '#FFFFFFAA',
    borderRadius: metrics.radius.pill,
    justifyContent: 'center',
    minHeight: 24,
    minWidth: 24,
  },
});
