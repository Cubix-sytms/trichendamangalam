import { FormGroup } from '@angular/forms';

/**
 * Generates the next sequential code from the highest/last existing entry.
 */
export function generateNextMasterCode<T>(
  items: T[] | null | undefined,
  getCode: (item: T) => unknown,
  maxLength = 10,
): string {
  if (!items || items.length === 0) {
    return '1';
  }

  const existingCodes = new Set(
    items
      .map((item) => String(getCode(item) ?? '').trim().toLowerCase())
      .filter(Boolean),
  );

  let maxNum = -1;
  let maxRaw = '';
  for (const item of items) {
    const raw = String(getCode(item) ?? '').trim();
    if (/^\d+$/.test(raw)) {
      const num = parseInt(raw, 10);
      if (num > maxNum) {
        maxNum = num;
        maxRaw = raw;
      }
    }
  }

  if (maxNum >= 0) {
    let nextNum = maxNum + 1;
    const preservePad = maxRaw.length > 1 && maxRaw.startsWith('0');
    const formatNum = (n: number) =>
      preservePad ? String(n).padStart(maxRaw.length, '0') : String(n);

    let candidate = formatNum(nextNum);
    while (existingCodes.has(candidate.toLowerCase())) {
      nextNum++;
      candidate = formatNum(nextNum);
    }
    if (candidate.length <= maxLength) {
      return candidate;
    }
  }

  const lastCode = String(getCode(items[items.length - 1]) ?? '').trim();
  const match = lastCode.match(/^(.*?)(\d+)$/);
  if (match) {
    const prefix = match[1];
    const numPart = match[2];
    let nextNum = parseInt(numPart, 10) + 1;
    let candidate = `${prefix}${String(nextNum).padStart(numPart.length, '0')}`;
    while (existingCodes.has(candidate.toLowerCase())) {
      nextNum++;
      candidate = `${prefix}${String(nextNum).padStart(numPart.length, '0')}`;
    }
    if (candidate.length <= maxLength) {
      return candidate;
    }
  }

  return '1';
}

/**
 * Sets the auto-generated code into a master form control when creating a new record
 * and the user has not manually modified the field.
 */
export function populateFormAutoCode<T>(
  form: FormGroup,
  controlName: string,
  isUpdate: boolean,
  items: T[] | null | undefined,
  getCode: (item: T) => unknown,
  maxLength = 10,
): void {
  if (isUpdate) {
    return;
  }
  const control = form.get(controlName);
  if (control && !control.dirty) {
    control.setValue(generateNextMasterCode(items, getCode, maxLength));
    control.markAsPristine();
  }
}
