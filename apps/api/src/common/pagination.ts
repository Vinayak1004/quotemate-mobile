/**
 * Cursor pagination helpers.
 *
 * Cursor is the opaque base64 of the last row's `id`. We fetch `limit + 1`
 * to know whether there's another page; the +1 row is dropped from the
 * response but its id becomes `nextCursor`.
 */

export interface CursorPageArgs {
  cursor?: string | null;
  limit?: number;
}

export interface CursorPage<T> {
  data: T[];
  meta: { nextCursor: string | null };
}

export function decodeCursor(cursor: string | undefined | null): string | undefined {
  if (!cursor) return undefined;
  try {
    return Buffer.from(cursor, 'base64url').toString('utf8');
  } catch {
    return undefined;
  }
}

export function encodeCursor(id: string): string {
  return Buffer.from(id, 'utf8').toString('base64url');
}

/** Take the raw `findMany` result of `limit + 1` rows and produce a page. */
export function buildPage<T extends { id: string }>(
  rows: T[],
  limit: number,
): CursorPage<T> {
  let nextCursor: string | null = null;
  if (rows.length > limit) {
    const overflow = rows.pop()!;
    nextCursor = encodeCursor(overflow.id);
  }
  return { data: rows, meta: { nextCursor } };
}
