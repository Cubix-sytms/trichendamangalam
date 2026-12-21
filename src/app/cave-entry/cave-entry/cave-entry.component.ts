import { HeaderComponent } from '../../core/layout/header/header.component';
import { Router } from '@angular/router';
import { CommonModule, DatePipe } from '@angular/common';
import { Component, EventEmitter, OnInit, Output, inject } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';

export type CavePaymentType = 'Cash' | 'UPI' | 'VIP';

export interface CaveEntryRecord {
  billNo: string;
  entryDate: string;
  count1: number;
  count2: number;
  amount: number;
  paymentType: CavePaymentType;
  vipName?: string;
  savedAt: string;
}

@Component({
  selector: 'app-cave-entry',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, HeaderComponent],
  templateUrl: './cave-entry.component.html',
  styleUrls: ['./cave-entry.component.css']
})
export class CaveEntryComponent implements OnInit {
  @Output() closeForm = new EventEmitter<void>();

  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly storageKey = 'temple_cave_entry_records_v1';
  readonly today = this.localDateString();

  readonly form = this.fb.nonNullable.group({
    billNo: ['', Validators.required],
    entryDate: [this.today, Validators.required],
    count1: [0, [Validators.required, Validators.min(0), Validators.pattern(/^\d+$/)]],
    count2: [0, [Validators.required, Validators.min(0), Validators.pattern(/^\d+$/)]],
    amount: [0, [Validators.required, Validators.min(0)]],
    paymentType: ['Cash' as CavePaymentType, Validators.required],
    vipName: ['']
  });

  searchBillNo = '';
  lastBillNo = '—';
  message = '';
  messageType: 'success' | 'error' | 'info' = 'info';
  isEditing = false;
  imageLoaded = true;

  onImageError(): void {
    this.imageLoaded = false;
  }

  ngOnInit(): void { this.resetForm(); }

  private localDateString(): string {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private getRecords(): CaveEntryRecord[] {
    try {
      const parsed: unknown = JSON.parse(localStorage.getItem(this.storageKey) || '[]');
      return Array.isArray(parsed) ? parsed as CaveEntryRecord[] : [];
    } catch { return []; }
  }

  private storeRecords(records: CaveEntryRecord[]): void {
    localStorage.setItem(this.storageKey, JSON.stringify(records));
  }

  private nextBillNo(records: CaveEntryRecord[]): string {
    const largest = records.reduce((max, record) => {
      const bill = Number(record.billNo);
      return Number.isSafeInteger(bill) && bill > max ? bill : max;
    }, 0);
    return String(largest + 1).padStart(5, '0');
  }

  private refreshLastBill(records = this.getRecords()): void {
    this.lastBillNo = records.length ? records[records.length - 1].billNo : '—';
  }

  private notify(message: string, type: 'success' | 'error' | 'info'): void {
    this.message = message;
    this.messageType = type;
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.notify('Please enter valid details in all required fields.', 'error');
      return;
    }

    const value = this.form.getRawValue();
    if (value.paymentType === 'VIP' && !value.vipName.trim()) {
      this.notify('Please enter the VIP name.', 'error');
      return;
    }
    if (value.count1 + value.count2 <= 0) {
      this.notify('Enter at least one person in the NOS fields.', 'error');
      return;
    }

    const records = this.getRecords();
    const existingIndex = records.findIndex(r => r.billNo === value.billNo);
    if (existingIndex >= 0 && !this.isEditing) {
      this.notify('This bill number already exists. Search for it to edit.', 'error');
      return;
    }

    const record: CaveEntryRecord = {
      ...value,
      count1: Number(value.count1),
      count2: Number(value.count2),
      amount: Number(value.amount),
      vipName: value.paymentType === 'VIP' ? value.vipName.trim() : '',
      savedAt: new Date().toISOString()
    };

    if (existingIndex >= 0) records[existingIndex] = record;
    else records.push(record);

    try {
      this.storeRecords(records);
      this.refreshLastBill(records);
      this.notify(`Bill ${record.billNo} ${existingIndex >= 0 ? 'updated' : 'saved'} successfully.`, 'success');
      this.isEditing = true;
    } catch {
      this.notify('Unable to save. Check browser storage availability.', 'error');
    }
  }

  search(): void {
    const billNo = this.searchBillNo.trim();
    if (!billNo) { this.notify('Enter a bill number to search.', 'error'); return; }
    const record = this.getRecords().find(r => r.billNo === billNo);
    if (!record) { this.notify(`Bill ${billNo} was not found.`, 'error'); return; }

    this.form.setValue({
      billNo: record.billNo,
      entryDate: record.entryDate,
      count1: record.count1,
      count2: record.count2,
      amount: record.amount,
      paymentType: record.paymentType,
      vipName: record.vipName || ''
    });
    this.isEditing = true;
    this.notify(`Bill ${billNo} loaded. You can edit or delete it.`, 'info');
  }

  remove(): void {
    const billNo = this.form.controls.billNo.value;
    const records = this.getRecords();
    if (!this.isEditing || !records.some(r => r.billNo === billNo)) {
      this.notify('Search and load a saved bill before deleting.', 'error');
      return;
    }
    if (!window.confirm(`Delete bill ${billNo}? This cannot be undone.`)) return;

    try {
      const updated = records.filter(r => r.billNo !== billNo);
      this.storeRecords(updated);
      this.resetForm();
      this.notify(`Bill ${billNo} deleted.`, 'success');
    } catch {
      this.notify('Unable to delete the bill.', 'error');
    }
  }

  clear(): void {
    this.resetForm();
    this.notify('Form cleared.', 'info');
  }

  resetForm(): void {
    const records = this.getRecords();
    this.form.reset({
      billNo: this.nextBillNo(records),
      entryDate: this.localDateString(),
      count1: 0,
      count2: 0,
      amount: 0,
      paymentType: 'Cash',
      vipName: ''
    });
    this.isEditing = false;
    this.searchBillNo = '';
    this.message = '';
    this.refreshLastBill(records);
  }

  close(): void {
    this.closeForm.emit();
    this.router.navigate(['/Home']);
  }
}
