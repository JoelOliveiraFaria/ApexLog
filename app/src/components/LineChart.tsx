import React, { useMemo, useState } from 'react';
import { Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';
import type { ChartPoint } from '../domain/downsample';
import { useTheme } from '../theme';
import { Glass } from './Glass';
import { PLOT_HEIGHT, createStyles } from './LineChart.styles';

const PADDING = 6;

interface LineChartProps {
  title: string;
  unit: string;
  points: ChartPoint[];
  /** Cor da linha: `accent` (azul-gelo), `live` (ciano) ou `ink`. */
  tone?: 'accent' | 'live' | 'ink';
}

/** Gráfico de linha com área suave por baixo, em SVG. Pontos null abrem um buraco (não se inventam dados). */
export function LineChart({ title, unit, points, tone = 'accent' }: LineChartProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [width, setWidth] = useState(0);
  const lineColor = tone === 'accent' ? colors.accent : tone === 'live' ? colors.live : colors.inkSoft;

  const { line, area, min, max } = useMemo(() => {
    const values = points.filter((p) => p.y !== null).map((p) => p.y as number);
    if (values.length === 0 || width === 0) return { line: '', area: '', min: 0, max: 0 };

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
    const baseY = PADDING + innerHeight;

    // Segmentos contínuos: um ponto null corta a linha e a área.
    const segments: { x: number; y: number }[][] = [];
    let current: { x: number; y: number }[] = [];
    for (const p of points) {
      if (p.y === null) {
        if (current.length > 0) segments.push(current);
        current = [];
        continue;
      }
      current.push({
        x: PADDING + ((p.x - firstX) / xSpan) * innerWidth,
        y: PADDING + (1 - (p.y - lo) / ySpan) * innerHeight,
      });
    }
    if (current.length > 0) segments.push(current);

    let lineD = '';
    let areaD = '';
    for (const seg of segments) {
      lineD += seg.map((pt, i) => `${i === 0 ? 'M' : 'L'}${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(' ') + ' ';
      if (seg.length > 1) {
        const first = seg[0];
        const last = seg[seg.length - 1];
        areaD +=
          `M${first.x.toFixed(1)} ${baseY.toFixed(1)} ` +
          seg.map((pt) => `L${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(' ') +
          ` L${last.x.toFixed(1)} ${baseY.toFixed(1)} Z `;
      }
    }
    return { line: lineD, area: areaD, min: lo, max: hi };
  }, [points, width]);

  const hasData = points.some((p) => p.y !== null);

  const handleLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);

  return (
    <View style={styles.wrap}>
      <Glass variant="tile">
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
              <Svg width={width} height={PLOT_HEIGHT} accessibilityLabel={`Gráfico: ${title}`}>
                {[1 / 3, 2 / 3].map((fraction) => (
                  <Line
                    key={fraction}
                    x1={PADDING}
                    y1={PADDING + fraction * (PLOT_HEIGHT - PADDING * 2)}
                    x2={width - PADDING}
                    y2={PADDING + fraction * (PLOT_HEIGHT - PADDING * 2)}
                    stroke={colors.divider}
                    strokeWidth={1}
                  />
                ))}
                {area !== '' && <Path d={area} fill={lineColor} fillOpacity={0.14} />}
                <Path d={line} stroke={lineColor} strokeWidth={2.5} fill="none" strokeLinejoin="round" strokeLinecap="round" />
              </Svg>
            )}
          </View>
        ) : (
          <Text style={styles.empty}>Sem leituras nesta viagem.</Text>
        )}

        {hasData && (
          <View style={styles.axis}>
            <Text style={styles.axisLabel}>mín {Math.round(min)}</Text>
            <Text style={styles.axisLabel}>{unit}</Text>
          </View>
        )}
      </Glass>
    </View>
  );
}
