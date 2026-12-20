import React, { useMemo, useState } from 'react';
import { Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';
import type { ChartPoint } from '../domain/downsample';
import { useTheme } from '../theme';
import { createStyles } from './LineChart.styles';

const PLOT_HEIGHT = 110;
const PADDING = 4;

interface LineChartProps {
  title: string;
  unit: string;
  points: ChartPoint[];
  color: string;
}

/** Gráfico de linha simples em SVG. Pontos null abrem um buraco na linha (não se inventam dados). */
export function LineChart({ title, unit, points, color }: LineChartProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [width, setWidth] = useState(0);

  const { path, min, max } = useMemo(() => {
    const values = points.filter((p) => p.y !== null).map((p) => p.y as number);
    if (values.length === 0 || width === 0) return { path: '', min: 0, max: 0 };

    let lo = values[0];
    let hi = values[0];
    for (const v of values) {
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    const ySpan = hi - lo || 1;
    const firstX = points[0].x;
    const xSpan = points[points.length - 1].x - firstX || 1;
    const innerWidth = Math.max(1, width - PADDING * 2);
    const innerHeight = PLOT_HEIGHT - PADDING * 2;

    let d = '';
    let penDown = false;
    for (const p of points) {
      if (p.y === null) {
        penDown = false;
        continue;
      }
      const x = PADDING + ((p.x - firstX) / xSpan) * innerWidth;
      const y = PADDING + (1 - (p.y - lo) / ySpan) * innerHeight;
      d += `${penDown ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)} `;
      penDown = true;
    }
    return { path: d, min: lo, max: hi };
  }, [points, width]);

  const hasData = points.some((p) => p.y !== null);

  const handleLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>{title}</Text>
        {hasData && (
          <Text style={styles.peak}>
            máx {Math.round(max)} {unit}
          </Text>
        )}
      </View>

      {hasData ? (
        <View style={styles.plot} onLayout={handleLayout}>
          {width > 0 && (
            <Svg width={width} height={PLOT_HEIGHT}>
              <Line
                x1={PADDING}
                y1={PLOT_HEIGHT - PADDING}
                x2={width - PADDING}
                y2={PLOT_HEIGHT - PADDING}
                stroke={colors.border}
                strokeWidth={1}
              />
              <Path d={path} stroke={color} strokeWidth={2} fill="none" strokeLinejoin="round" />
            </Svg>
          )}
        </View>
      ) : (
        <Text style={styles.empty}>Sem dados nesta viagem</Text>
      )}

      {hasData && (
        <View style={styles.axis}>
          <Text style={styles.axisLabel}>mín {Math.round(min)}</Text>
          <Text style={styles.axisLabel}>{unit}</Text>
        </View>
      )}
    </View>
  );
}
