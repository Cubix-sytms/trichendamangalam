/**
 * Pure pagination helpers shared across report components.
 */
export function paginateSlice<T>(
  items: T[] | null | undefined,
  currentPage: number,
  pageSize: number,
  isPrinting = false
): T[] {
  if (!Array.isArray(items) || items.length === 0) {
    return [];
  }
  if (isPrinting) {
    return items;
  }
  const size = Number(pageSize) > 0 ? Number(pageSize) : 10;
  const totalPages = getTotalPagesCount(items.length, size);
  const safePage = Math.min(Math.max(1, Number(currentPage) || 1), totalPages);
  const start = (safePage - 1) * size;
  return items.slice(start, start + size);
}

export function getTotalPagesCount(totalItems: number, pageSize: number): number {
  const count = Number(totalItems) || 0;
  if (count <= 0) {
    return 1;
  }
  const size = Number(pageSize) > 0 ? Number(pageSize) : 10;
  return Math.max(1, Math.ceil(count / size));
}

export function getVisiblePages(
  totalPages: number,
  currentPage: number,
  maxVisible = 5
): number[] {
  const total = Math.max(1, Number(totalPages) || 1);
  const current = Math.min(Math.max(1, Number(currentPage) || 1), total);
  const half = Math.floor(maxVisible / 2);
  let start = Math.max(1, current - half);
  const end = Math.min(total, start + maxVisible - 1);

  if (end - start + 1 < maxVisible) {
    start = Math.max(1, end - maxVisible + 1);
  }

  const pages: number[] = [];
  for (let i = start; i <= end; i++) {
    pages.push(i);
  }
  return pages;
}

export function getPageRange(
  totalItems: number,
  currentPage: number,
  pageSize: number
): { start: number; end: number } {
  const count = Number(totalItems) || 0;
  if (count <= 0) {
    return { start: 0, end: 0 };
  }
  const size = Number(pageSize) > 0 ? Number(pageSize) : 10;
  const totalPages = getTotalPagesCount(count, size);
  const safePage = Math.min(Math.max(1, Number(currentPage) || 1), totalPages);
  const start = (safePage - 1) * size + 1;
  const end = Math.min(safePage * size, count);
  return { start, end };
}
