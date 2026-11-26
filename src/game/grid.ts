import { ITEMS } from './catalog';
import { GridInventoryItem } from './types';

export const PLAYER_GRID_COLS = 8;
export const PLAYER_GRID_ROWS = 8;
export const SHOP_GRID_COLS = 8;
export const SHOP_GRID_ROWS = 15;

export function getItemFootprint(itemId: string): { w: number; h: number } {
  const def = ITEMS[itemId];
  return { w: def?.gridW ?? 1, h: def?.gridH ?? 1 };
}

export function canPlaceInGrid(
  items: GridInventoryItem[],
  cols: number,
  rows: number,
  gx: number,
  gy: number,
  w: number,
  h: number,
  ignoreUid?: string
): boolean {
  if (gx < 0 || gy < 0 || gx + w > cols || gy + h > rows) {
    return false;
  }

  for (const entry of items) {
    if (ignoreUid && entry.uid === ignoreUid) continue;
    const fp = getItemFootprint(entry.itemId);
    const overlapX = gx < entry.gx + fp.w && gx + w > entry.gx;
    const overlapY = gy < entry.gy + fp.h && gy + h > entry.gy;
    if (overlapX && overlapY) return false;
  }

  return true;
}

export function findFirstFreeCell(
  items: GridInventoryItem[],
  cols: number,
  rows: number,
  w: number,
  h: number
): { gx: number; gy: number } | null {
  for (let y = 0; y <= rows - h; y++) {
    for (let x = 0; x <= cols - w; x++) {
      if (canPlaceInGrid(items, cols, rows, x, y, w, h)) {
        return { gx: x, gy: y };
      }
    }
  }
  return null;
}

export function moveItemInGrid(
  items: GridInventoryItem[],
  cols: number,
  rows: number,
  uid: string,
  targetX: number,
  targetY: number
): { ok: boolean; items: GridInventoryItem[] } {
  const entry = items.find((i) => i.uid === uid);
  if (!entry) return { ok: false, items };
  const fp = getItemFootprint(entry.itemId);
  if (!canPlaceInGrid(items, cols, rows, targetX, targetY, fp.w, fp.h, uid)) {
    return { ok: false, items };
  }
  return {
    ok: true,
    items: items.map((i) =>
      i.uid === uid ? { ...i, gx: targetX, gy: targetY } : i
    ),
  };
}
