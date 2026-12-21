/** Keep matching vazhipads together in first-entry order, preserving every row. */
export function groupRowsByVazhipad<T extends { Vazhipad?: unknown }>(items: readonly T[]): T[] {
  const groups = new Map<string, T[]>();

  for (const item of items) {
    const key = String(item.Vazhipad ?? '').trim();
    const group = groups.get(key);
    if (group) {
      group.push(item);
    } else {
      groups.set(key, [item]);
    }
  }

  return Array.from(groups.values()).flat();
}
