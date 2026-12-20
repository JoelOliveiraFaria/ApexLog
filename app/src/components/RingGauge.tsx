import React, { useMemo, useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { arcPath } from '../domain/arc';
import { useTheme } from '../theme';
import { createStyles } from './RingGauge.styles';

const START_DEG = 135;
const SWEEP_DEG = 270;
const STROKE = 16;

interface RingGaugeProps {
  /** Nível de 0 a 1; null (leitura em falta) deixa só a pista. */
  value: number | null;
  /** O que fica ao centro do anel (a velocidade). */
  children: React.ReactNode;
}

/** Anel aberto em baixo cujo arco enche com o nível (o conta-rotações); a velocidade vive lá dentro. */
export function RingGauge({ value, children }: RingGaugeProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(), []);
  const [size, setSize] = useState(0);

  const level = value === null ? 0 : Math.min(1, Math.max(0, value));
  const radius = size / 2 - STROKE;
  const center = size / 2;
  const track = size > 0 ? arcPath(center, center, radius, START_DEG, START_DEG + SWEEP_DEG) : '';
  const fill = size > 0 ? arcPath(center, center, radius, START_DEG, START_DEG + SWEEP_DEG * level) : '';

  const handleLayout = (event: LayoutChangeEvent) => setSize(event.nativeEvent.layout.width);

  return (
    <View style={styles.frame} onLayout={handleLayout}>
      {size > 0 && (
        <Svg width={size} height={size} accessibilityElementsHidden>
          <Path d={track} stroke={colors.divider} strokeWidth={STROKE} strokeLinecap="round" fill="none" />
          {fill !== '' && (
            <Path d={fill} stroke={colors.live} strokeWidth={STROKE} strokeLinecap="round" fill="none" />
          )}
        </Svg>
      )}
      <View style={styles.center}>{children}</View>
    </View>
  );
}
