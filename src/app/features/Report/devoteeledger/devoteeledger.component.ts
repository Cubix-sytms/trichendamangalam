import { SpinnerComponent } from './../../../shared/component/spinner/spinner.component';
import { paginateSlice } from '../service/report-pagination.util';
import { Component, HostListener } from '@angular/core';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { ReportService } from '../service/report.service';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { MatTableModule } from '@angular/material/table';
import { MatPaginatorModule } from '@angular/material/paginator';
import { ReportData } from '../../../models/poornam-report';
import { HeaderComponent } from '../../../core/layout/header/header.component';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MasterService } from '../../../services/master/master.service';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { PrintreportService } from '../../../shared/service/printreport.service';
import * as XLSX from 'xlsx';
import {saveAs}  from 'file-saver';
import { MatIconModule } from '@angular/material/icon';
@Component({
  selector: 'app-devoteeledger',
  standalone: true,
  imports: [
    CommonModule,
    MatTableModule,
    MatPaginatorModule,
    TranslateModule,
    HeaderComponent,
    MatTooltipModule,
    MatFormFieldModule,
    MatInputModule,
    SpinnerComponent,
    MatIconModule
  ],
  templateUrl: './devoteeledger.component.html',
  styleUrls: [
    './devoteeledger.component.css',
    '/src/assets/styles/report.style.css',
  ],
})
export class DevoteeledgerComponent {
  data: ReportData[] = [];

  bdata: any[] = [];
  fromDate: string;
  toDate: string;
  loading: boolean;
  previousBalances: { [mid: string]: number } = {};
  groupedData: { [mid: string]: ReportData[] } = {};
  private priorPendingRows: any[] = [];
  private priorCollectRows: any[] = [];

  currentDate: string = '';
  currentPage: number = 1;
  lang: string | null;
  templeName: string | null;
  templeAddress: string | null;

  // Column Visibility Management (Common / Master)
  showColumnDropdown: boolean = false;
  columns: { [key: string]: boolean } = {
    billNo: true,
    billDate: true,
    vazhipad: true,
    qty: true,
    rate: true,
    amount: true,
    total: true,
    balance: true,
  };

  columnList = [
    { key: 'billNo', label: 'Bill No' },
    { key: 'billDate', label: 'Bill Date' },
    { key: 'vazhipad', label: 'Vazhipad' },
    { key: 'qty', label: 'Quantity' },
    { key: 'rate', label: 'Rate' },
    { key: 'amount', label: 'Amount' },
    { key: 'total', label: 'Total' },
    { key: 'balance', label: 'Balance' },
  ];

  // Per-Report List / Per-Table Column Visibility Management
  tableColumns: { [tableKey: string]: { [colKey: string]: boolean } } = {};
  openTableDropdownKey: string | null = null;

  // Pagination State
  isPrinting: boolean = false;
  paginationState: { [tableKey: string]: { currentPage: number; pageSize: number } } = {};

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent | Event): void {
    const target = event.target as HTMLElement;
    if (this.showColumnDropdown && !target.closest('.common-column-picker')) {
      this.showColumnDropdown = false;
    }
    if (this.openTableDropdownKey && !target.closest('.table-column-picker')) {
      this.openTableDropdownKey = null;
    }
  }

  get visibleColumnCount(): number {
    return Object.values(this.columns).filter(Boolean).length;
  }

  get totalColumnCount(): number {
    return this.columnList.length;
  }

  toggleColumnDropdown(event?: Event): void {
    if (event) event.stopPropagation();
    this.showColumnDropdown = !this.showColumnDropdown;
    if (this.showColumnDropdown) {
      this.openTableDropdownKey = null;
    }
  }

  toggleColumn(key: string): void {
    this.columns[key] = !this.columns[key];
    const val = this.columns[key];
    Object.keys(this.tableColumns).forEach((tKey) => {
      if (this.tableColumns[tKey]) {
        this.tableColumns[tKey][key] = val;
      }
    });
  }

  getColumnsForTable(tableKey: string): { [key: string]: boolean } {
    if (!this.tableColumns[tableKey]) {
      this.tableColumns[tableKey] = { ...this.columns };
    }
    return this.tableColumns[tableKey];
  }

  isColumnVisible(tableKeyOrCol: string, maybeCol?: string): boolean {
    if (maybeCol) {
      const cols = this.getColumnsForTable(tableKeyOrCol);
      return cols[maybeCol] ?? false;
    }
    return this.columns[tableKeyOrCol] ?? false;
  }

  getTableVisibleColumnCount(tableKey: string): number {
    const cols = this.getColumnsForTable(tableKey);
    return Object.values(cols).filter(Boolean).length;
  }

  hasTableCustomOverrides(tableKey: string): boolean {
    if (!this.tableColumns[tableKey]) return false;
    return this.columnList.some((col) => this.tableColumns[tableKey][col.key] !== this.columns[col.key]);
  }

  toggleTableDropdown(tableKey: string, event?: Event): void {
    if (event) event.stopPropagation();
    if (this.openTableDropdownKey === tableKey) {
      this.openTableDropdownKey = null;
    } else {
      this.openTableDropdownKey = tableKey;
      this.showColumnDropdown = false;
    }
  }

  toggleTableColumn(tableKey: string, colKey: string, event?: Event): void {
    if (event) event.stopPropagation();
    const cols = this.getColumnsForTable(tableKey);
    cols[colKey] = !cols[colKey];
  }

  resetTableColumns(tableKey: string, event?: Event): void {
    if (event) event.stopPropagation();
    this.tableColumns[tableKey] = { ...this.columns };
  }

  getOpeningColspan(tableKey: string): number {
    const leadingCols = ['billNo', 'billDate', 'vazhipad', 'qty', 'rate', 'amount'];
    let count = 0;
    for (const c of leadingCols) {
      if (this.isColumnVisible(tableKey, c)) {
        count++;
      }
    }
    return Math.max(count, 1);
  }

  getPagination(tableKey: string): { currentPage: number; pageSize: number } {
    if (!this.paginationState[tableKey]) {
      this.paginationState[tableKey] = { currentPage: 1, pageSize: 10 };
    }
    return this.paginationState[tableKey];
  }

  getCurrentPage(tableKey: string): number {
    return this.getPagination(tableKey).currentPage;
  }

  getPageSize(tableKey: string): number {
    return this.getPagination(tableKey).pageSize;
  }

  getPaginatedEntries(tableKey: string, entries: any[]): any[] {
    return paginateSlice(entries, this.getCurrentPage(tableKey), this.getPageSize(tableKey), this.isPrinting);
  }

  getTotalPages(tableKey: string, entries: any[] | number): number {
    const total = typeof entries === 'number' ? entries : (entries ? entries.length : 0);
    if (total === 0) return 1;
    const p = this.getPagination(tableKey);
    return Math.ceil(total / p.pageSize) || 1;
  }

  getPages(tableKey: string, entries: any[] | number): number[] {
    const total = this.getTotalPages(tableKey, entries);
    const current = this.getCurrentPage(tableKey);
    const range: number[] = [];
    const maxVisible = 5;

    let start = Math.max(1, current - Math.floor(maxVisible / 2));
    let end = Math.min(total, start + maxVisible - 1);

    if (end - start + 1 < maxVisible) {
      start = Math.max(1, end - maxVisible + 1);
    }

    for (let i = start; i <= end; i++) {
      range.push(i);
    }
    return range;
  }

  goToPage(tableKey: string, page: number): void {
    this.getPagination(tableKey).currentPage = page;
  }

  nextPage(tableKey: string, entries: any[] | number): void {
    const p = this.getPagination(tableKey);
    if (p.currentPage < this.getTotalPages(tableKey, entries)) {
      p.currentPage++;
    }
  }

  prevPage(tableKey: string): void {
    const p = this.getPagination(tableKey);
    if (p.currentPage > 1) {
      p.currentPage--;
    }
  }

  onPageSizeChange(tableKey: string, size: any): void {
    const p = this.getPagination(tableKey);
    p.pageSize = Number(size) || 10;
    p.currentPage = 1;
  }

  getRangeStart(tableKey: string, entries: any[] | number): number {
    const total = typeof entries === 'number' ? entries : (entries ? entries.length : 0);
    if (total === 0) return 0;
    const p = this.getPagination(tableKey);
    return (p.currentPage - 1) * p.pageSize + 1;
  }

  getRangeEnd(tableKey: string, entries: any[] | number): number {
    const total = typeof entries === 'number' ? entries : (entries ? entries.length : 0);
    if (total === 0) return 0;
    const p = this.getPagination(tableKey);
    return Math.min(p.currentPage * p.pageSize, total);
  }

  trackByItem(index: number, item: any): any {
    return item ? (item.BillNo || item.MID || index) : index;
  }

  getRowCount(items: any[] | any): number {
    if (!items) return 0;
    if (Array.isArray(items)) return items.length;
    return Object.keys(items).length;
  }

  constructor(
    private route: ActivatedRoute,
    private service: ReportService,
    private router: Router,
    private ts: TranslateService,
    private reportPrintservice: PrintreportService,
    private master: MasterService
  ) {
    this.lang = localStorage.getItem('Language');
    this.templeName =
      localStorage.getItem('TempleName') || 'Default Temple Name';
    this.templeAddress =
      localStorage.getItem('Address') || 'Default Temple Address';

    const userLang = navigator.language || 'en';
    const languageCode = userLang.split('-')[0];
    this.ts.setDefaultLang(languageCode);
    this.ts.use(this.lang || 'en');
  }

  ngOnInit(): void {
    this.route.queryParams.subscribe((params) => {
      const type = 'DevoteeLedgerRpt';
      this.fromDate = params['fromDate'];
      this.toDate = params['toDate'];
      this.fetchReportData(type, this.fromDate, this.toDate);
    });
  }

  private normalizeDateKey(val: unknown): string {
    const s = String(val ?? '').trim();
    const dmy = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})/);
    if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
    const ymd = s.match(/^(\d{4})[./-](\d{1,2})[./-](\d{1,2})/);
    if (ymd) return `${ymd[1]}-${ymd[2].padStart(2, '0')}-${ymd[3].padStart(2, '0')}`;
    return '';
  }

  private normalizeMobileKey(val: unknown): string {
    const raw = String(val ?? '').trim();
    if (!raw || raw === '0') return '';
    const digits = raw.replace(/\D/g, '');
    if (digits.length >= 10) return digits.slice(-10);
    if (digits.length >= 7) return digits;
    return '';
  }

  private deduplicateCollectRows(rows: any[]): any[] {
    const seen = new Set<string>();
    const result: any[] = [];
    for (const item of rows) {
      const status = String(item?.TrnStatus ?? '').trim().toUpperCase();
      if (status === 'C') continue;
      const mobileKey = this.normalizeMobileKey(item?.MobileNo ?? item?.Mobile ?? item?.mobileNo ?? item?.mobile);
      const nameKey = String(item?.Name ?? '').trim().toLowerCase();
      const key = [
        String(item?.BillNo ?? '').trim().toLowerCase(),
        this.normalizeDateKey(item?.BillDate),
        Number(item?.Amount ?? item?.Rate ?? 0).toFixed(2),
        mobileKey || nameKey,
      ].join('|');
      if (!seen.has(key)) {
        seen.add(key);
        result.push(item);
      }
    }
    return result;
  }

  // Call your API service to get the report data
  fetchReportData(type: string, fromDate: string, toDate: string): void {
    this.loading = true;
    const payLoad = {
      Type: type,
      FromDate: fromDate,
      ToDate: toDate,
    };
    const priorFromDate = '2000-01-01';
    const priorToDate = fromDate;

    forkJoin({
      ledgerData: this.service.getReport(payLoad).pipe(catchError(() => of([]))),
      pendingData: this.service
        .getReport({ Type: 'CreditPending', FromDate: priorFromDate, ToDate: priorToDate })
        .pipe(catchError(() => of([]))),
      creditCollectData: this.service
        .getReport({ Type: 'CreditCollect', FromDate: priorFromDate, ToDate: priorToDate })
        .pipe(catchError(() => of([]))),
      devoteeCollectData: this.service
        .getReport({ Type: 'DevotteCreditCollect', FromDate: priorFromDate, ToDate: priorToDate })
        .pipe(catchError(() => of([]))),
    }).subscribe({
      next: ({ ledgerData, pendingData, creditCollectData, devoteeCollectData }) => {
        const fromKey = this.normalizeDateKey(fromDate);
        const rawPending = Array.isArray(pendingData) ? pendingData : [];
        const rawCollect = this.deduplicateCollectRows([
          ...(Array.isArray(creditCollectData) ? creditCollectData : []),
          ...(Array.isArray(devoteeCollectData) ? devoteeCollectData : []),
        ]);

        this.priorPendingRows = fromKey
          ? rawPending.filter((r: any) => {
              const status = String(r?.TrnStatus ?? '').trim().toUpperCase();
              const d = this.normalizeDateKey(r?.BillDate ?? r?.Billdate);
              return status !== 'C' && d && d < fromKey;
            })
          : [];
        this.priorCollectRows = fromKey
          ? rawCollect.filter((r: any) => {
              const d = this.normalizeDateKey(r?.BillDate ?? r?.Billdate);
              return d && d < fromKey;
            })
          : [];

        this.data = Array.isArray(ledgerData) ? ledgerData : [];
        this.bdata = this.data;
        this.previousBalances = {};
        this.loading = false;
        this.groupData();
      },
      error: (error) => {
        console.error('Error fetching report data:', error);
        this.data = [];
        this.bdata = [];
        this.priorPendingRows = [];
        this.priorCollectRows = [];
        this.loading = false;
      },
    });
  }

  // code for showing in html
  groupData() {
    const grouped: { [mid: string]: ReportData[] } = {};

    this.data.forEach((item) => {
      if (!grouped[item.MID]) {
        grouped[item.MID] = [];
        this.fetchOpeningBalance(item.MID.toString());
      }
      grouped[item.MID].push(item);
    });

    this.groupedData = grouped;
  }

  generatePDF(): void {
    this.isPrinting = true;
    setTimeout(() => {
      this.reportPrintservice.generatePDF();
      setTimeout(() => {
        this.isPrinting = false;
      }, 1000);
    }, 150);
  }

  goBack(): void {
    console.log('Going back...');
    this.router.navigate(['/getReport']);

    if (window.history.length > 1) {
      window.history.back();
    } else {
      window.close();
    }
  }

  formatDateToDDMMYYYY(date: string): string {
    if (!date) return '';
    try {
      const cleanDate = String(date).split('T')[0];
      const parts = cleanDate.split('-');
      if (parts.length === 3) {
        const [year, month, day] = parts;
        return `${day}-${month}-${year}`;
      }
      return String(date);
    } catch (e) {
      return String(date || '');
    }
  }

  getTransactionType(transmode: string): string {
    switch (transmode) {
      case 'ON':
        if (this.lang == 'en') {
          return 'BANK';
        } else {
          return 'ബാങ്ക്';
        }

      case 'CS':
        if (this.lang == 'en') {
          return 'CASH';
        } else {
          return 'ക്യാഷ്';
        }
      case 'MO':
        if (this.lang == 'en') {
          return 'MONEY ORDER';
        } else {
          return 'മണി ഓർഡർ';
        }
      case 'UP':
        if (this.lang == 'en') {
          return 'UPI';
        } else {
          return 'യുപിഐ';
        }

      case 'CH':
        if (this.lang == 'en') {
          return 'CHEQUE';
        } else {
          return 'ചെക്ക്';
        }
      case 'CR':
        if (this.lang == 'en') {
          return 'CREDIT';
        } else {
          return 'ക്രെഡിറ്റ്';
        }
      case 'DE':
        if (this.lang == 'en') {
          return 'DEBIT';
        } else {
          return 'ഡെബിറ്റ്';
        }
      case 'EN':
        if (this.lang == 'en') {
          return 'ENDOWMENT';
        } else {
          return 'എൻഡോമെന്റ്';
        }
      default:
        return 'OTHERS';
    }
  }

  getTotalAmount(): number {
    return this.data.reduce((sum, item) => sum + item.Amount, 0);
  }
  getTotalForBill(billNo: string, mid?: string): number {
    return this.data
      .filter(
        (item) =>
          item.BillNo === billNo &&
          (!mid || item.MID?.toString() === mid.toString())
      )
      .reduce((sum, item) => sum + (Number(item.Amount) || 0), 0);
  }
  getName(mid: string): string {
    const entry = this.data.find((item) => item.MID.toString() === mid);
    return entry ? entry.Name1 : '';
  }
  getMobileNumber(mid: string): string {
    const entry = this.data.find((item) => item.MID.toString() === mid);
    return entry ? entry.Mobile || '' : '';
  }
  fetchOpeningBalance(mid: string) {
    const mobileKey = this.normalizeMobileKey(this.getMobileNumber(mid));
    if (mobileKey) {
      const priorPaid = this.priorCollectRows
        .filter((r: any) => this.normalizeMobileKey(r?.MobileNo ?? r?.Mobile ?? r?.mobileNo ?? r?.mobile) === mobileKey)
        .reduce((sum: number, r: any) => sum + (Number(r?.Amount ?? r?.Rate ?? 0) || 0), 0);
      const priorDue = this.priorPendingRows
        .filter((r: any) => this.normalizeMobileKey(r?.MobileNo ?? r?.Mobile ?? r?.mobileNo ?? r?.mobile) === mobileKey)
        .reduce(
          (sum: number, r: any) =>
            sum + (Number(r?.Amount ?? (Number(r?.Rate ?? 0) * Number(r?.Qty ?? 1))) || 0),
          0
        );
      this.previousBalances[mid] = priorPaid - priorDue;
      return;
    }

    const creditPayload = {
      Type: 'DevoteeCredit',
      FromDate: this.fromDate,
      ToDate: this.fromDate,
      PMId: mid.toString(),
      VazhId: mid.toString(),
    };

    const debitPayload = {
      Type: 'DevoteeDebit',
      FromDate: this.fromDate,
      ToDate: this.fromDate,
      PMId: mid.toString(),
      VazhId: mid.toString(),
    };

    forkJoin({
      creditRes: this.master
        .getVazhipadWiseReport(creditPayload)
        .pipe(catchError(() => of([]))),
      debitRes: this.master
        .getVazhipadWiseReport(debitPayload)
        .pipe(catchError(() => of([]))),
    }).subscribe(({ creditRes, debitRes }) => {
      const credit = Number(Array.isArray(creditRes) ? creditRes[0]?.Credit : 0) || 0;
      const debit = Number(Array.isArray(debitRes) ? debitRes[0]?.Debit : 0) || 0;
      this.previousBalances[mid] = credit - debit;
    });
  }

  getwholeNumber(value: number) {
    const num = Number(value);
    return Number.isFinite(num) ? Math.abs(num) : 0;
  }
  getStatementRows(mid: string): any[] {
    let balance = this.previousBalances[mid] || 0;

    return (this.groupedData[mid] || []).map((item, index, arr) => {
      const isBillStart = index === 0 || item.BillNo !== arr[index - 1].BillNo;

      if (isBillStart) {
        const billTotal = this.getTotalForBill(item.BillNo, mid);

        if (item.Vazhipad) {
          balance -= billTotal;
        } else {
          balance += billTotal;
        }
      }

      return {
        ...item,
        isBillStart,
        runningBalance: balance,
      };
    });
  }
  onSearch(event: Event) {
    const input = event.target as HTMLInputElement;
    const searchValue = input.value.trim();

    if (!searchValue || searchValue == '') {
      this.data = this.bdata;
      this.groupData();
      return;
    }

    const filtered = this.bdata.filter(
      (item) =>
        item.Mobile?.includes(searchValue) ||
        item.Name1?.includes(searchValue) ||
        item.MID?.toString().includes(searchValue)
    );

    this.data = filtered;
    this.groupData();
  }
exportToExcel(): void {
  const workbook = XLSX.utils.book_new();
  const sheetData: any[][] = [];

  // ===== HEADER =====
  sheetData.push([this.templeName]);
  sheetData.push([this.templeAddress]);
  sheetData.push(['DEVOTEE LEDGER']);
  sheetData.push([
    `${this.formatDateToDDMMYYYY(this.fromDate)} to ${this.formatDateToDDMMYYYY(this.toDate)}`
  ]);
  sheetData.push([]);

  // ===== LOOP DEVOTEES =====
  Object.keys(this.groupedData).forEach((mid) => {

    const rows = this.getStatementRows(mid);
    if (!rows || rows.length === 0) return;

    // Devotee Info
    sheetData.push([`${this.getName(mid)} (ID: ${mid})`]);
    sheetData.push([this.getMobileNumber(mid)]);
    sheetData.push([]);

    // ===== OPENING BALANCE =====
    const opening = this.previousBalances[mid] || 0;

    sheetData.push([
      'Opening Balance',
      '',
      '',
      '',
      '',
      '',
      opening < 0 ? 'Due Amount' : 'Amount at Temple',
      Math.abs(opening)
    ]);

    // ===== TABLE HEADER =====
    sheetData.push([
      'Bill No',
      'Bill Date',
      'Vazhipad',
      'Qty',
      'Rate',
      'Amount',
      'Total',
      'Balance'
    ]);

    // ===== TRANSACTIONS =====
    rows.forEach((row: any) => {
      sheetData.push([
        row.isBillStart ? row.BillNo : '',
        this.formatDateToDDMMYYYY(row.Billdate),
        row.Vazhipad ? row.Vazhipad : 'Devotee Collection',
        row.Qty === 0 ? '--' : row.Qty,
        row.Rate === 0 ? '--' : row.Rate,
        row.Amount === 0 ? '--' : row.Amount,
        row.isBillStart
          ? `${row.Vazhipad ? '-' : '+'}${this.getTotalForBill(row.BillNo, mid)} (${row.Vazhipad ? 'Dr' : 'Cr'})`
          : '',
        row.isBillStart ? Math.abs(row.runningBalance) : ''
      ]);
    });

    // ===== CLOSING BALANCE =====
    const lastRow = rows[rows.length - 1];
    const closing = lastRow?.runningBalance || 0;

    sheetData.push([
      'Closing Balance',
      '',
      '',
      '',
      '',
      '',
      closing < 0 ? 'Due Amount' : 'Amount at Temple',
      Math.abs(closing)
    ]);

    sheetData.push([]);
    sheetData.push([]);
  });

  // ===== CREATE WORKSHEET =====
  const worksheet: XLSX.WorkSheet = XLSX.utils.aoa_to_sheet(sheetData);

  // ===== MERGE HEADER =====
  worksheet['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 7 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 7 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: 7 } },
    { s: { r: 3, c: 0 }, e: { r: 3, c: 7 } }
  ];

  // ===== HEADER STYLE =====
  const headerStyle = {
    alignment: { horizontal: 'center', vertical: 'center' },
    font: { bold: true, sz: 14 }
  };

  ['A1', 'A2', 'A3', 'A4'].forEach(cell => {
    if (worksheet[cell]) worksheet[cell].s = headerStyle;
  });

  // ===== TABLE HEADER STYLE =====
  const tableHeaderStyle = {
    font: { bold: true },
    alignment: { horizontal: 'center' }
  };

  // Apply style dynamically
  Object.keys(worksheet).forEach((cell) => {
    if (cell.startsWith('A') && worksheet[cell].v === 'Bill No') {
      const rowIndex = XLSX.utils.decode_cell(cell).r;

      for (let col = 0; col < 8; col++) {
        const addr = XLSX.utils.encode_cell({ r: rowIndex, c: col });
        if (worksheet[addr]) {
          worksheet[addr].s = tableHeaderStyle;
        }
      }
    }
  });

  // ===== COLUMN WIDTH =====
  worksheet['!cols'] = [
    { wch: 15 },
    { wch: 15 },
    { wch: 25 },
    { wch: 10 },
    { wch: 12 },
    { wch: 15 },
    { wch: 18 },
    { wch: 15 }
  ];

  // ===== ADD SHEET =====
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Devotee Ledger');

  // ===== EXPORT =====
  const excelBuffer = XLSX.write(workbook, {
    bookType: 'xlsx',
    type: 'array'
  });

  const blob = new Blob([excelBuffer], {
    type:
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=UTF-8'
  });

  if (typeof saveAs === 'function') {
    saveAs(blob, `Devotee_Ledger_${new Date().getTime()}.xlsx`);
  } else {
    XLSX.writeFile(workbook, `Devotee_Ledger_${new Date().getTime()}.xlsx`);
  }
}
}
