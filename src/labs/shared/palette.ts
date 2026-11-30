/** Cores e formas categóricas: cada grupo tem cor E forma, então a cor não é o único canal. */
export const GROUP_COLORS = [
  'var(--color-viz-1)',
  'var(--color-viz-2)',
  'var(--color-viz-3)',
  'var(--color-viz-4)',
  'var(--color-viz-5)',
  'var(--color-viz-6)',
] as const;
export const GROUP_SHAPES = [
  'circle',
  'square',
  'triangle',
  'diamond',
  'cross',
  'hexagon',
] as const;
export type Shape = (typeof GROUP_SHAPES)[number];

export function shapePath(shape: Shape, r: number): string {
  switch (shape) {
    case 'circle':
      return `M ${-r} 0 a ${r} ${r} 0 1 0 ${2 * r} 0 a ${r} ${r} 0 1 0 ${-2 * r} 0`;
    case 'square':
      return `M ${-r} ${-r} h ${2 * r} v ${2 * r} h ${-2 * r} Z`;
    case 'triangle':
      return `M 0 ${-r * 1.15} L ${r * 1.1} ${r * 0.85} L ${-r * 1.1} ${r * 0.85} Z`;
    case 'diamond':
      return `M 0 ${-r * 1.3} L ${r * 1.3} 0 L 0 ${r * 1.3} L ${-r * 1.3} 0 Z`;
    case 'cross':
      return `M ${-r * 0.4} ${-r} h ${r * 0.8} v ${r * 0.6} h ${r * 0.6} v ${r * 0.8} h ${-r * 0.6} v ${r * 0.6} h ${-r * 0.8} v ${-r * 0.6} h ${-r * 0.6} v ${-r * 0.8} h ${r * 0.6} Z`;
    case 'hexagon':
      return `M ${r} 0 L ${r / 2} ${r * 0.87} L ${-r / 2} ${r * 0.87} L ${-r} 0 L ${-r / 2} ${-r * 0.87} L ${r / 2} ${-r * 0.87} Z`;
  }
}
