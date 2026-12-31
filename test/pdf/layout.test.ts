import { describe, it, expect } from 'vitest';
import { layoutPages } from '../../src/pdf/layout';

describe('layoutPages', () => {
  it('centres the first page on an empty canvas and stacks the rest below', () => {
    const rects = layoutPages([{ w: 100, h: 200 }, { w: 100, h: 200 }], null, { x: 0, y: 0 });
    expect(rects).toEqual([
      { x: -50, y: -100, w: 100, h: 200 },
      { x: -50, y: 132, w: 100, h: 200 },
    ]);
  });

  it('centres narrower pages in the column', () => {
    const rects = layoutPages([{ w: 200, h: 100 }, { w: 100, h: 100 }], null, { x: 0, y: 0 });
    expect(rects[1].x).toBe(-50);
  });

  it('places pages to the right of existing content', () => {
    const existing = { x: 10, y: 20, w: 300, h: 400 };
    const [first] = layoutPages([{ w: 100, h: 200 }], existing, { x: 0, y: 0 });
    expect(first).toEqual({ x: 374, y: 20, w: 100, h: 200 });
  });

  it('returns nothing for an empty PDF', () => {
    expect(layoutPages([], null, { x: 0, y: 0 })).toEqual([]);
  });
});
