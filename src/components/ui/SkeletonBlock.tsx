import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { metrics } from '../../core/theme/metrics';

type SkeletonBlockProps = {
  height?: number;
  width?: number | string;
};

export function SkeletonBlock({ height = 16, width = '100%' }: SkeletonBlockProps) {
  const opacity = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.85,
          duration: 700,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.45,
          duration: 700,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
    ).start();
  }, [opacity]);

  return <Animated.View style={[styles.block, { height, width, opacity }]} />;
}

const styles = StyleSheet.create({
  block: {
    backgroundColor: '#F8DADF',
    borderRadius: metrics.radius.sm,
  },
});
