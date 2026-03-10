import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { colors } from '../../core/theme/colors';
import { metrics } from '../../core/theme/metrics';

type ScreenStateVariant = 'loading' | 'empty' | 'error' | 'success';

type ScreenStateProps = {
  variant: ScreenStateVariant;
  title: string;
  description?: string;
};

export function ScreenState({ variant, title, description }: ScreenStateProps) {
  const isLoading = variant === 'loading';
  const isError = variant === 'error';
  const isSuccess = variant === 'success';
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(6)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 180,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 180,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [opacity, translateY, title, description, variant]);

  return (
    <Animated.View
      style={[
        styles.card,
        isError && styles.cardError,
        isSuccess && styles.cardSuccess,
        { opacity, transform: [{ translateY }] },
      ]}
    >
      {isLoading ? <ActivityIndicator color={colors.primary} /> : null}
      <Text style={[styles.title, isError && styles.titleError]}>{title}</Text>
      {description ? <Text style={styles.description}>{description}</Text> : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.border,
    borderRadius: metrics.radius.md,
    borderWidth: 1,
    gap: metrics.spacing.xs,
    paddingHorizontal: metrics.spacing.sm,
    paddingVertical: metrics.spacing.sm,
  },
  cardError: {
    backgroundColor: '#FFF4F4',
    borderColor: '#FCA5A5',
  },
  cardSuccess: {
    backgroundColor: '#F0FDF4',
    borderColor: '#86EFAC',
  },
  title: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  titleError: {
    color: colors.danger,
  },
  description: {
    color: colors.mutedText,
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 18,
  },
});
