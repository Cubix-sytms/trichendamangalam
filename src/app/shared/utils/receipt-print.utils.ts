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

export interface ConsolidateReceiptOptions<T> {
  isIndividual?: (item: T) => boolean;
  includeDate?: boolean;
}

/**
 * Merges duplicate entries having the same Vazhipad, Name, Star, Prathista, Rate,
 * and schedule into a single entry with summed Qty and Amount.
 */
export function consolidateReceiptItems<T extends Record<string, any>>(
  items: readonly T[],
  options: ConsolidateReceiptOptions<T> = {},
): T[] {
  if (!Array.isArray(items) || items.length === 0) {
    return [];
  }

  const { isIndividual, includeDate = false } = options;
  const result: T[] = [];
  const indexByKey = new Map<string, number>();
  const norm = (val: unknown) => String(val ?? '').trim().toLowerCase();

  for (const item of items) {
    if (!item || (isIndividual && isIndividual(item))) {
      result.push(item);
      continue;
    }

    const vazhKey = `${norm(item['Vazhid'] ?? item['VazhId'] ?? '')}|${norm(item['Vazhipad'])}`;
    const prathKey = `${norm(item['Prethista'] ?? item['Prathista'])}|${norm(item['PMid'] ?? item['PMId'] ?? '')}`;
    const fromDate = norm(item['FromDate'] ?? item['Fdate'] ?? item['VazhipadDate'] ?? item['EvazDate'] ?? '');
    const toDate = norm(item['ToDate'] ?? item['Tdate'] ?? item['VazhipadDate'] ?? item['EvazDate'] ?? '');
    const vazDate = norm(item['VazhipadDate'] ?? item['EvazDate'] ?? item['Fdate'] ?? '');
    const datePart = includeDate ? `${fromDate}|${toDate}|${vazDate}` : `${fromDate}|${toDate}`;
    const rateNum = Number(item['Rate'] ?? 0) || 0;

    const key = [
      vazhKey,
      prathKey,
      norm(item['Name']),
      norm(item['Star']),
      norm(item['Name2']),
      norm(item['Star2']),
      datePart,
      norm(item['VTime']),
      String(rateNum),
      norm(item['Remarks']),
    ].join('::');

    const existingIdx = indexByKey.get(key);
    if (existingIdx === undefined) {
      result.push({ ...item });
      indexByKey.set(key, result.length - 1);
    } else {
      const existing = result[existingIdx] as Record<string, any>;
      const prevQty = Number(existing['Qty']) || 0;
      const addQty = Number(item['Qty']) || 0;
      const nextQty = prevQty + addQty;

      const prevAmt =
        existing['Amount'] !== undefined && existing['Amount'] !== '' && existing['Amount'] !== null
          ? Number(existing['Amount'])
          : prevQty * rateNum;
      const addAmt =
        item['Amount'] !== undefined && item['Amount'] !== '' && item['Amount'] !== null
          ? Number(item['Amount'])
          : addQty * rateNum;
      const nextAmt = (isNaN(prevAmt) ? 0 : prevAmt) + (isNaN(addAmt) ? 0 : addAmt);

      existing['Qty'] = typeof existing['Qty'] === 'string' ? String(nextQty) : nextQty;
      if ('Amount' in existing || 'Amount' in item) {
        existing['Amount'] = typeof existing['Amount'] === 'string' ? String(nextAmt) : nextAmt;
      }
    }
  }

  return result;
}
