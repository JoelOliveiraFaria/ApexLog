/** Ponto num círculo: 0 graus é a posição das 3 horas e os ângulos crescem no sentido dos ponteiros do relógio. */
export function polarPoint(cx: number, cy: number, radius: number, angleDeg: number): { x: number; y: number } {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: cx + radius * Math.cos(rad), y: cy + radius * Math.sin(rad) };
}

/**
 * Caminho SVG de um arco no sentido dos ponteiros, de `startDeg` a `endDeg`. Devolve texto vazio
 * para um arco sem extensão e limita os arcos de volta inteira (um arco SVG não desenha 360 graus).
 */
export function arcPath(cx: number, cy: number, radius: number, startDeg: number, endDeg: number): string {
  const sweep = Math.min(endDeg - startDeg, 359.99);
  if (sweep <= 0) return '';

  const start = polarPoint(cx, cy, radius, startDeg);
  const end = polarPoint(cx, cy, radius, startDeg + sweep);
  const largeArc = sweep > 180 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}
