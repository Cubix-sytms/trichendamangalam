/**
 * Safely filters report rows by transaction mode (`TrnsMode` or `TrnMode`)
 * and sorts them numerically by `BillNo`.
 */
export function filterAndSortByPaymentMode(data: any, mode: string): any[] {
  if (!Array.isArray(data)) {
    return [];
  }
  const target = String(mode ?? '').trim().toUpperCase();
  return data
    .filter((item: any) => {
      const itemMode = String(item?.TrnsMode ?? item?.TrnMode ?? '')
        .trim()
        .toUpperCase();
      return itemMode === target;
    })
    .sort((a: any, b: any) =>
      String(a?.BillNo ?? '').localeCompare(String(b?.BillNo ?? ''), undefined, {
        numeric: true,
        sensitivity: 'base',
      })
    );
}
