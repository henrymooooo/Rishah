export type Size = { w: number; h: number };
export type Rect = Size & { x: number; y: number };

const PAGE_GAP = 32;
const CONTENT_GAP = 64;

/**
 * Stacks PDF pages in a centred column. The column goes to the right of any
 * existing drawing, or is centred on `center` when the canvas is empty.
 */
export function layoutPages(
  pages: Size[],
  existing: Rect | null,
  center: { x: number; y: number },
): Rect[] {
  if (pages.length === 0) return [];

  const columnWidth = Math.max(...pages.map((p) => p.w));
  const left = existing ? existing.x + existing.w + CONTENT_GAP : center.x - columnWidth / 2;
  let y = existing ? existing.y : center.y - pages[0].h / 2;

  return pages.map(({ w, h }) => {
    const rect = { x: left + (columnWidth - w) / 2, y, w, h };
    y += h + PAGE_GAP;
    return rect;
  });
}
