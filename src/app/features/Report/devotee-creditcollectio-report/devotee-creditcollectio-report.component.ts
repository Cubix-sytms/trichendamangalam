import { Component, HostListener } from '@angular/core';
import { paginateSlice } from '../service/report-pagination.util';
import { ReportService } from '../service/report.service';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import {
  MatPaginatorModule,
} from '@angular/material/paginator';
import { ReportData } from '../../../models/poornam-report';
import { HeaderComponent } from '../../../core/layout/header/header.component';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { HttpClient } from '@angular/common/http';
import { ReportDailyStmt } from '../../../models/dailytrasaction.model';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { MembersReport } from '../../../models/members.model';
import { PrintreportService } from '../../../shared/service/printreport.service';
import { SpinnerComponent } from '../../../shared/component/spinner/spinner.component';

import { catchError, forkJoin, of } from 'rxjs';
import * as XLSX from 'xlsx';
import {saveAs} from 'file-saver';
import { MatIconModule } from '@angular/material/icon';
@Component({
  selector: 'app-devotee-creditcollectio-report',
  standalone: true,
  imports: [
    CommonModule,
    MatTableModule,
    MatPaginatorModule,
    HeaderComponent,
    MatTooltipModule,
    MatFormFieldModule,
    TranslateModule,
    MatInputModule,
    SpinnerComponent,
    MatIconModule
  ],
  templateUrl: './devotee-creditcollectio-report.component.html',
  styleUrls: [
    './devotee-creditcollectio-report.component.css',
    '/src/assets/styles/report.style.css',
  ],
})
export class DevoteeCreditcollectioReportComponent {
  displayedColumns: string[] = [
    'BillNo',
    'BillDate',
    'Counter',
    'Vazhipad',
    'Name',
    'Star',
    'Qty',
    'Rate',
    'Amount',
    'VazhiDate',
    'TrnsMode',
  ];
  dataSource = new MatTableDataSource<ReportDailyStmt>();
  length = 0;
  pageSize = 10;
  pageSizeOptions: number[] = [10, 25, 50, 100, 200, 300, 500, 1000];
  pageIndex = 0;
  currentPage: number = 1;
  isPrinting: boolean = false;

  // Column Visibility Management
  showColumnDropdown: boolean = false;
  columns: { [key: string]: boolean } = {
    billDate: true,
    billNo: true,
    vazhiDate: true,
    vazhipad: false,
    name: true,
    mobileNo: true,
    amount: true,
  };

  columnList = [
    { key: 'billDate', label: 'Bill Date' },
    { key: 'billNo', label: 'Bill No' },
    { key: 'vazhiDate', label: 'Vazhipad Date' },
    { key: 'vazhipad', label: 'Vazhipad' },
    { key: 'name', label: 'Name' },
    { key: 'mobileNo', label: 'Mobile No' },
    { key: 'amount', label: 'Amount' },
  ];

  data: MembersReport[] = [];
  fromDate: string;
  toDate: string;
  loading: boolean = true;
  currentDate: string = '';
  allCreditdata: ReportData[] = [];
  counterId: string | null;
  lang: string | null;
  templeName: string | null;
  templeAddress: string | null;

  constructor(
    private route: ActivatedRoute,
    private service: ReportService,
    private router: Router,
    private http: HttpClient,
    private ts: TranslateService,
    private reportPrintservice: PrintreportService
  ) {
    this.counterId = localStorage.getItem('Counter');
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
      const type = params['type'];
      this.fromDate = params['fromDate'];
      this.toDate = params['toDate'];
      // this.fetchAllCreditReportData(this.fromDate, this.toDate);

      this.fetchReportData(type, this.fromDate, this.toDate);
    });
  }

  fetchReportData(type: string, fromDate: string, toDate: string): void {
    this.loading = true;
    const devoteePayload = {
      Type: 'DevotteCreditCollect',
      FromDate: fromDate,
      ToDate: toDate,
    };
    const creditPayload = {
      Type: 'CreditCollect',
      FromDate: fromDate,
      ToDate: toDate,
    };
    forkJoin({
      devoteeData: this.service.getReport(devoteePayload).pipe(catchError(() => of([]))),
      creditData: this.service.getReport(creditPayload).pipe(catchError(() => of([]))),
    }).subscribe({
      next: ({ devoteeData, creditData }) => {
        const devoteeRows = Array.isArray(devoteeData) ? devoteeData : [];
        const creditRows = Array.isArray(creditData) ? creditData : [];
        const normalizeDate = (val: unknown): string => {
          const s = String(val ?? '').trim();
          const dmy = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})/);
          if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
          const ymd = s.match(/^(\d{4})[./-](\d{1,2})[./-](\d{1,2})/);
          if (ymd) return `${ymd[1]}-${ymd[2].padStart(2, '0')}-${ymd[3].padStart(2, '0')}`;
          return s.toLowerCase();
        };
        const rowKey = (item: any): string =>
          [
            String(item?.BillNo ?? '').trim().toLowerCase(),
            normalizeDate(item?.BillDate),
            Number(item?.Amount ?? 0).toFixed(2),
            String(item?.MobileNo ?? '').trim().toLowerCase(),
            String(item?.Name ?? '').trim().toLowerCase(),
          ].join('|');

        const seen = new Set<string>();
        const merged: any[] = [];
        for (const row of [...devoteeRows, ...creditRows]) {
          const key = rowKey(row);
          if (!seen.has(key)) {
            seen.add(key);
            merged.push(row);
          }
        }

        this.data = merged.sort((a: any, b: any) =>
          String(a?.BillNo ?? '').localeCompare(String(b?.BillNo ?? ''), undefined, {
            numeric: true,
            sensitivity: 'base',
          })
        );

        this.allCreditdata = [];
        this.loading = false;
        this.length = this.data.length;
        this.currentPage = 1;
      },
      error: (error) => {
        console.error('Error fetching report data:', error);
        this.data = [];
        this.allCreditdata = [];
        this.loading = false;
      },
    });
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.showColumnDropdown) {
      const target = event.target as HTMLElement;
      if (!target.closest('.column-picker-wrapper')) {
        this.showColumnDropdown = false;
      }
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
  }

  toggleColumn(key: string): void {
    this.columns[key] = !this.columns[key];
  }

  getPaginatedEntries(entries: any[]): any[] {
    return paginateSlice(entries, this.currentPage, this.pageSize, this.isPrinting);
  }

  getTotalPages(entries: any[]): number {
    if (!entries || entries.length === 0) return 1;
    return Math.ceil(entries.length / this.pageSize) || 1;
  }

  getPages(entries: any[]): number[] {
    const total = this.getTotalPages(entries);
    const current = this.currentPage;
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

  goToPage(page: number): void {
    this.currentPage = page;
  }

  nextPage(entries: any[]): void {
    if (this.currentPage < this.getTotalPages(entries)) {
      this.currentPage++;
    }
  }

  prevPage(): void {
    if (this.currentPage > 1) {
      this.currentPage--;
    }
  }

  onPageSizeChange(size: any): void {
    this.pageSize = Number(size) || 10;
    this.currentPage = 1;
  }

  getRangeStart(entries: any[]): number {
    if (!entries || entries.length === 0) return 0;
    return (this.currentPage - 1) * this.pageSize + 1;
  }

  getRangeEnd(entries: any[]): number {
    if (!entries || entries.length === 0) return 0;
    return Math.min(this.currentPage * this.pageSize, entries.length);
  }

  getLeadingColspan(): number {
    let count = 0;
    if (this.columns['billDate']) count++;
    if (this.columns['billNo']) count++;
    if (this.columns['vazhiDate']) count++;
    if (this.columns['vazhipad']) count++;
    if (this.columns['name']) count++;
    if (this.columns['mobileNo']) count++;
    if (!this.columns['amount']) count++;
    return count;
  }

  fetchmembercreitReportData(
    type: string,
    fromDate: string,
    toDate: string
  ): void {
    this.loading = true;
    const payLoad = {
      Type: 'DevottePendingCreditCollect',
      FromDate: fromDate,
      ToDate: toDate,
    };
    this.service.getReport(payLoad).subscribe({
      next: (data) => {
        const rows = Array.isArray(data) ? data : [];
        rows.sort((a: any, b: any) =>
          String(b?.BillNo ?? '').localeCompare(String(a?.BillNo ?? ''), undefined, {
            numeric: true,
            sensitivity: 'base',
          })
        );

        this.loading = false;
        this.length = rows.length;
      },
      error: (error) => {
        console.error('Error fetching report data:', error);
        this.loading = false;
      },
    });
  }

  getTotalAmount(): number {
    return this.allCreditdata.reduce((sum, item) => sum + item.Amount, 0);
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
    const [year, month, day] = date.split('-');
    return `${day}-${month}-${year}`;
  }

  getTransactionType(transmode: any): string {
    switch (transmode) {
      case 'ON':
        return 'BANK';
      case 'CS':
        return 'CASH';
      case 'MO':
        return 'MONEY ORDER';
      case 'UP':
        return 'UPI';
      case 'CH':
        return 'CHEQUE';
      case 'CR':
        return 'CREDIT';
      case 'DE':
        return 'DEBIT';
      default:
        return 'OTHERS';
    }
  }

  getGrandTotal(): number {
    const entries = this.isPrinting ? this.data : this.getPaginatedEntries(this.data);
    return entries.reduce((sum, item) => sum + Number(item.Amount || 0), 0);
  }

  getAllTotal(): number {
    return this.data.reduce((sum, item) => sum + Number(item.Amount || 0), 0);
  }

  generatePDF(): void {
    this.isPrinting = true;
    setTimeout(() => {
      this.reportPrintservice.generatePDF();
      this.isPrinting = false;
    }, 100);
  }
exportToExcel(): void {

  const workbook = XLSX.utils.book_new();
  const sheetData: any[][] = [];

  // ===== HEADER =====
  sheetData.push([this.templeName]);
  sheetData.push([this.templeAddress]);
  sheetData.push(['CREDIT COLLECTION']);
  sheetData.push([
    `${this.formatDateToDDMMYYYY(this.fromDate)} to ${this.formatDateToDDMMYYYY(this.toDate)}`
  ]);
  sheetData.push([]);

  // ===== TABLE HEADER =====
  sheetData.push([
    'Bill No',
    'Bill Date',
    'Vazhipad',
    'Name',
    'Mobile No',
    'Amount'
  ]);

  // ===== TABLE DATA =====
  this.data.forEach((item: any) => {
    sheetData.push([
      item.BillNo,
      item.BillDate,
      item.Vazhipad,
      [item.Name, item.Name2, item.Name3].filter(Boolean).join(', '),
      item.MobileNo,
      item.Amount
    ]);
  });

  // ===== GRAND TOTAL =====
  sheetData.push([]);
  sheetData.push([
    '',
    '',
    '',
    '',
    'Grand Total',
    this.getAllTotal()
  ]);

  // ===== CREATE SHEET =====
  const worksheet: XLSX.WorkSheet = XLSX.utils.aoa_to_sheet(sheetData);

  // ===== MERGE HEADER =====
  worksheet['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 5 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 5 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: 5 } },
    { s: { r: 3, c: 0 }, e: { r: 3, c: 5 } }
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

  const headerRowIndex = 5;

  for (let col = 0; col < 6; col++) {
    const addr = XLSX.utils.encode_cell({ r: headerRowIndex, c: col });
    if (worksheet[addr]) worksheet[addr].s = tableHeaderStyle;
  }

  // ===== AMOUNT ALIGN RIGHT =====
  Object.keys(worksheet).forEach(cell => {
    if (cell.startsWith('F') && cell !== 'F6') {
      if (worksheet[cell]) {
        worksheet[cell].s = {
          alignment: { horizontal: 'right' }
        };
      }
    }
  });

  // ===== COLUMN WIDTH =====
  worksheet['!cols'] = [
    { wch: 15 },
    { wch: 15 },
    { wch: 25 },
    { wch: 25 },
    { wch: 18 },
    { wch: 15 }
  ];

  // ===== ADD SHEET =====
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Credit Collection');

  // ===== EXPORT =====
  const excelBuffer = XLSX.write(workbook, {
    bookType: 'xlsx',
    type: 'array'
  });

  const blob = new Blob([excelBuffer], {
    type:
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=UTF-8'
  });

  saveAs(blob, `Credit_Collection_${new Date().getTime()}.xlsx`);
}
}
