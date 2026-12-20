import { arcPath, polarPoint } from '../arc';

describe('polarPoint', () => {
  it('0 graus é à direita e 90 graus é em baixo (ecrã, sentido dos ponteiros)', () => {
    const right = polarPoint(100, 100, 50, 0);
    expect(right.x).toBeCloseTo(150);
    expect(right.y).toBeCloseTo(100);

    const bottom = polarPoint(100, 100, 50, 90);
    expect(bottom.x).toBeCloseTo(100);
    expect(bottom.y).toBeCloseTo(150);
  });
});

describe('arcPath', () => {
  it('um arco de 90 graus começa à direita e acaba em baixo, sem arco grande', () => {
    expect(arcPath(100, 100, 50, 0, 90)).toBe('M 150.00 100.00 A 50 50 0 0 1 100.00 150.00');
  });

  it('um arco de mais de 180 graus usa a bandeira de arco grande', () => {
    expect(arcPath(100, 100, 50, 135, 405)).toContain('A 50 50 0 1 1');
  });

  it('sem extensão (ou ao contrário) não desenha nada', () => {
    expect(arcPath(100, 100, 50, 135, 135)).toBe('');
    expect(arcPath(100, 100, 50, 135, 100)).toBe('');
  });

  it('uma volta inteira é limitada a menos de 360 graus', () => {
    const path = arcPath(100, 100, 50, 0, 360);
    expect(path.startsWith('M 150.00 100.00')).toBe(true);
    expect(path).toContain('A 50 50 0 1 1');
  });
});
