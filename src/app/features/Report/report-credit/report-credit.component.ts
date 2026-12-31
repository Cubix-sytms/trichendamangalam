import { Component, HostListener } from '@angular/core';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { paginateSlice } from '../service/report-pagination.util';
import { ReportService } from '../service/report.service';
import { MasterService } from '../../../services/master/master.service';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { MatTableModule } from '@angular/material/table';
import { MatPaginatorModule } from '@angular/material/paginator';
import { ReportData } from '../../../models/poornam-report';
import { HeaderComponent } from '../../../core/layout/header/header.component';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { MembersReport } from '../../../models/members.model';
import { PrintreportService } from '../../../shared/service/printreport.service';
import { SpinnerComponent } from '../../../shared/component/spinner/spinner.component';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-report-credit',
  standalone: true,
  imports: [
    CommonModule,
    SpinnerComponent,
    TranslateModule,
    MatTableModule,
    MatPaginatorModule,
    HeaderComponent,
    MatTooltipModule,
    MatFormFieldModule,
    MatInputModule,
    MatIconModule
  ],
  templateUrl: './report-credit.component.html',
  styleUrls: [
    './report-credit.component.css',
    '/src/assets/styles/report.style.css',
  ],
})
export class ReportCreditComponent {
  data: ReportData[] = [];
  groupedData: { [key: string]: ReportData[] } = {};
  filteredData: ReportData[] = [];
  fromDate: string;
  toDate: string;
  lang: string | null;
  templeName: string | null;
  templeAddress: string | null;
  nonmembercreditdata: MembersReport[] = [];
  membercreditdata: MembersReport[] = [];
  pendingCreditBills: any[] = [];
  loading: boolean;
  isPrinting: boolean = false;

  // Column Visibility Management
  showColumnDropdown: boolean = false;
  openTableDropdownKey: string | null = null;
  columns: { [key: string]: boolean } = {
    name: true,
    mobile: true,
    due: true,
    paid: true,
    balance: true,
  };
  tableColumns: { [tableKey: string]: { [key: string]: boolean } } = {};

  columnList = [
    { key: 'name', label: 'Name' },
    { key: 'mobile', label: 'Mobile No' },
    { key: 'due', label: 'Due' },
    { key: 'paid', label: 'Paid' },
    { key: 'balance', label: 'Balance' },
  ];

  // Pagination State per table key
  paginationState: { [key: string]: { currentPage: number; pageSize: number } } = {};

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    if (!target.closest('.common-column-picker') && !target.closest('.column-menu-dropdown')) {
      this.showColumnDropdown = false;
    }
    if (!target.closest('.credit-table-column-picker') && !target.closest('.credit-dropdown-panel')) {
      this.openTableDropdownKey = null;
    }
  }

  toggleColumnDropdown(event: MouseEvent): void {
    event.stopPropagation();
    this.showColumnDropdown = !this.showColumnDropdown;
    if (this.showColumnDropdown) {
      this.openTableDropdownKey = null;
    }
  }

  toggleTableDropdown(tableKey: string, event: MouseEvent): void {
    event.stopPropagation();
    this.openTableDropdownKey = this.openTableDropdownKey === tableKey ? null : tableKey;
    if (this.openTableDropdownKey) {
      this.showColumnDropdown = false;
    }
  }

  isColumnVisible(tableKey: string, colKey: string): boolean {
    if (this.tableColumns[tableKey] && this.tableColumns[tableKey][colKey] !== undefined) {
      return this.tableColumns[tableKey][colKey];
    }
    return this.columns[colKey] !== false;
  }

  toggleColumn(colKey: string): void {
    this.columns[colKey] = !this.columns[colKey];
    for (const key of Object.keys(this.tableColumns)) {
      if (this.tableColumns[key] && this.tableColumns[key][colKey] !== undefined) {
        delete this.tableColumns[key][colKey];
      }
    }
  }

  toggleTableColumn(tableKey: string, colKey: string, event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    if (!this.tableColumns[tableKey]) {
      this.tableColumns[tableKey] = { ...this.columns };
    }
    this.tableColumns[tableKey][colKey] = !this.isColumnVisible(tableKey, colKey);
  }

  getTableColumns(tableKey: string): { [key: string]: boolean } {
    const res: { [key: string]: boolean } = {};
    for (const col of this.columnList) {
      res[col.key] = this.isColumnVisible(tableKey, col.key);
    }
    return res;
  }

  getTableVisibleColumnCount(tableKey: string): number {
    return this.columnList.filter(col => this.isColumnVisible(tableKey, col.key)).length;
  }

  hasTableCustomOverrides(tableKey: string): boolean {
    return !!this.tableColumns[tableKey] && Object.keys(this.tableColumns[tableKey]).length > 0;
  }

  resetTableColumns(tableKey: string, event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    delete this.tableColumns[tableKey];
  }

  get visibleColumnCount(): number {
    return Object.values(this.columns).filter((v) => v).length;
  }

  get totalColumnCount(): number {
    return this.columnList.length;
  }

  getLeadingColspan(tableKey: string): number {
    let count = 0;
    const leadingKeys = ['name', 'mobile'];
    for (const k of leadingKeys) {
      if (this.isColumnVisible(tableKey, k)) {
        count++;
      }
    }
    return count;
  }

  hasAnyNumericColumnVisible(tableKey: string): boolean {
    return (
      this.isColumnVisible(tableKey, 'due') ||
      this.isColumnVisible(tableKey, 'paid') ||
      this.isColumnVisible(tableKey, 'balance')
    );
  }

  getMemberDue(member: any): number {
    const val = Number(member?.Due ?? member?.due ?? member?.TotalDue ?? 0);
    return Number.isFinite(val) ? val : 0;
  }

  getMemberPaid(member: any): number {
    const val = Number(member?.Paid ?? member?.paid ?? member?.PaidAmount ?? 0);
    return Number.isFinite(val) ? val : 0;
  }

  getMemberBalance(member: any): number {
    const balance = this.getMemberDue(member) - this.getMemberPaid(member);
    return balance < 0 ? 0 : balance;
  }

  // Pagination Helpers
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

  getPaginatedEntries(tableKey: string, list: any[]): any[] {
    return paginateSlice(list, this.getCurrentPage(tableKey), this.getPageSize(tableKey), this.isPrinting);
  }

  getTotalPages(tableKey: string, list: any[]): number {
    if (!list || list.length === 0) return 1;
    const pg = this.getPagination(tableKey);
    return Math.ceil(list.length / pg.pageSize) || 1;
  }

  getPages(tableKey: string, list: any[]): number[] {
    const total = this.getTotalPages(tableKey, list);
    const current = this.getCurrentPage(tableKey);
    const delta = 2;
    const pages: number[] = [];

    for (let i = Math.max(1, current - delta); i <= Math.min(total, current + delta); i++) {
      pages.push(i);
    }
    return pages;
  }

  goToPage(tableKey: string, page: number): void {
    const pg = this.getPagination(tableKey);
    pg.currentPage = page;
  }

  nextPage(tableKey: string, list: any[]): void {
    const pg = this.getPagination(tableKey);
    const total = this.getTotalPages(tableKey, list);
    if (pg.currentPage < total) {
      pg.currentPage++;
    }
  }

  prevPage(tableKey: string): void {
    const pg = this.getPagination(tableKey);
    if (pg.currentPage > 1) {
      pg.currentPage--;
    }
  }

  onPageSizeChange(tableKey: string, newSize: number | string): void {
    const pg = this.getPagination(tableKey);
    pg.pageSize = Number(newSize) || 10;
    pg.currentPage = 1;
  }

  getRangeStart(tableKey: string, list: any[]): number {
    if (!list || list.length === 0) return 0;
    const pg = this.getPagination(tableKey);
    return (pg.currentPage - 1) * pg.pageSize + 1;
  }

  getRangeEnd(tableKey: string, list: any[]): number {
    if (!list || list.length === 0) return 0;
    const pg = this.getPagination(tableKey);
    return Math.min(pg.currentPage * pg.pageSize, list.length);
  }

  constructor(
    private route: ActivatedRoute,
    private ts: TranslateService,
    private reportPrintservice: PrintreportService,
    private service: ReportService,
    private masterService: MasterService,
    private router: Router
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
      const type = params['type'];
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
    return s.toLowerCase();
  }

  private normalizeMobileKey(val: unknown): string {
    const raw = String(val ?? '').trim();
    if (!raw || raw === '0') return '';
    const digits = raw.replace(/\D/g, '');
    if (digits.length >= 10) {
      return digits.slice(-10);
    }
    if (digits.length >= 7) {
      return digits;
    }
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

  private buildCreditSummaryFromTransactions(
    pendingRows: any[],
    collectRows: any[],
    devoteeNameByMobile: Map<string, string>
  ): any[] {
    interface CreditGroup {
      mobileKey: string;
      mobileDisplay: string;
      collectName: string;
      pendingName: string;
      due: number;
      paid: number;
    }

    const groups = new Map<string, CreditGroup>();

    const getOrCreateGroup = (row: any): CreditGroup | null => {
      const rawMobile = String(row?.MobileNo ?? row?.Mobile ?? row?.mobileNo ?? row?.mobile ?? '').trim();
      const mobileKey = this.normalizeMobileKey(rawMobile);
      const primaryName = String(row?.Name ?? '').trim();
      const key = mobileKey
        ? `m:${mobileKey}`
        : primaryName
          ? `n:${primaryName.toLowerCase()}`
          : '';
      if (!key) return null;

      let group = groups.get(key);
      if (!group) {
        group = {
          mobileKey,
          mobileDisplay: rawMobile && rawMobile !== '0' ? rawMobile : '',
          collectName: '',
          pendingName: '',
          due: 0,
          paid: 0,
        };
        groups.set(key, group);
      } else if (!group.mobileDisplay && rawMobile && rawMobile !== '0') {
        group.mobileDisplay = rawMobile;
      }
      return group;
    };

    for (const bill of pendingRows) {
      const status = String(bill?.TrnStatus ?? '').trim().toUpperCase();
      if (status === 'C') continue;
      const group = getOrCreateGroup(bill);
      if (!group) continue;
      if (!group.pendingName) {
        const cleanName = String(bill?.Name ?? '').trim();
        if (cleanName) group.pendingName = cleanName;
      }
      const amount = Number(bill?.Amount ?? (Number(bill?.Rate ?? 0) * Number(bill?.Qty ?? 1)));
      if (Number.isFinite(amount)) {
        group.due += amount;
      }
    }

    for (const payment of collectRows) {
      const group = getOrCreateGroup(payment);
      if (!group) continue;
      if (!group.collectName) {
        const cleanName = String(payment?.Name ?? '').trim();
        if (cleanName) group.collectName = cleanName;
      }
      const amount = Number(payment?.Amount ?? payment?.Rate ?? 0);
      if (Number.isFinite(amount)) {
        group.paid += amount;
      }
    }

    return Array.from(groups.values())
      .filter((g) => g.due > g.paid)
      .map((g) => {
        const masterName = g.mobileKey ? (devoteeNameByMobile.get(g.mobileKey) || '') : '';
        const devoteeName = masterName || g.collectName || g.pendingName || '';
        return {
          Name: devoteeName,
          Name2: '',
          Name3: '',
          MobileNo: g.mobileDisplay,
          Due: g.due,
          Paid: g.paid,
        };
      })
      .sort((a, b) =>
        `${a.Name} ${a.MobileNo}`.localeCompare(`${b.Name} ${b.MobileNo}`, undefined, {
          numeric: true,
          sensitivity: 'base',
        })
      );
  }

  fetchReportData(type: string, fromDate: string, toDate: string): void {
    this.loading = true;
    // Always fetch across all dates so uncleared dues remain visible regardless of the date filter
    const allTimeFromDate = '2000-01-01';
    const allTimeToDate = `${new Date().getFullYear() + 1}-12-31`;
    const duePayload = {
      Type: 'DevoteeDueRpt',
      FromDate: allTimeFromDate,
      ToDate: allTimeToDate,
    };
    const pendingPayload = {
      Type: 'CreditPending',
      FromDate: allTimeFromDate,
      ToDate: allTimeToDate,
    };
    const creditCollectPayload = {
      Type: 'CreditCollect',
      FromDate: allTimeFromDate,
      ToDate: allTimeToDate,
    };
    const devoteeCollectPayload = {
      Type: 'DevotteCreditCollect',
      FromDate: allTimeFromDate,
      ToDate: allTimeToDate,
    };

    forkJoin({
      dueData: this.service.getReport(duePayload).pipe(catchError(() => of([]))),
      pendingData: this.service.getReport(pendingPayload).pipe(catchError(() => of([]))),
      creditCollectData: this.service.getReport(creditCollectPayload).pipe(catchError(() => of([]))),
      devoteeCollectData: this.service.getReport(devoteeCollectPayload).pipe(catchError(() => of([]))),
      devoteeMasterData: this.masterService
        .getMaster({ Type: 'DevoteeMaster', Code: '' })
        .pipe(catchError(() => of([]))),
    }).subscribe({
      next: ({ dueData, pendingData, creditCollectData, devoteeCollectData, devoteeMasterData }) => {
        const pendingRows = Array.isArray(pendingData) ? pendingData : [];
        this.pendingCreditBills = [...pendingRows].sort((a: any, b: any) =>
          String(a?.BillNo ?? '').localeCompare(
            String(b?.BillNo ?? ''),
            undefined,
            { numeric: true, sensitivity: 'base' }
          )
        );

        const devoteeNameByMobile = new Map<string, string>();
        if (Array.isArray(devoteeMasterData)) {
          for (const d of devoteeMasterData) {
            const mobileKey = this.normalizeMobileKey(d?.mobile ?? d?.MobileNo ?? d?.Mobile);
            const name = String(d?.Name ?? '').trim();
            if (mobileKey && name && !devoteeNameByMobile.has(mobileKey)) {
              devoteeNameByMobile.set(mobileKey, name);
            }
          }
        }

        const normalizedDueRows = Array.isArray(dueData)
          ? dueData
              .map((item: any) => {
                const mobileKey = this.normalizeMobileKey(item?.MobileNo ?? item?.Mobile ?? item?.mobile);
                const masterName = mobileKey ? (devoteeNameByMobile.get(mobileKey) || '') : '';
                return {
                  ...item,
                  Name: masterName || String(item?.Name ?? '').trim(),
                  Name2: '',
                  Name3: '',
                  Due: this.getMemberDue(item),
                  Paid: this.getMemberPaid(item),
                };
              })
              .filter((item: any) => item.Due > item.Paid)
          : [];

        if (normalizedDueRows.length > 0) {
          this.data = normalizedDueRows.sort((a: any, b: any) =>
            String(a?.BillNo ?? a?.Name ?? '').localeCompare(
              String(b?.BillNo ?? b?.Name ?? ''),
              undefined,
              { numeric: true, sensitivity: 'base' }
            )
          );
        } else {
          const collectedRows = this.deduplicateCollectRows([
            ...(Array.isArray(creditCollectData) ? creditCollectData : []),
            ...(Array.isArray(devoteeCollectData) ? devoteeCollectData : []),
          ]);
          this.data = this.buildCreditSummaryFromTransactions(
            pendingRows,
            collectedRows,
            devoteeNameByMobile
          );
        }

        if (this.paginationState['credit']) {
          this.paginationState['credit'].currentPage = 1;
        }
        if (this.paginationState['pending']) {
          this.paginationState['pending'].currentPage = 1;
        }
        this.loading = false;
      },
      error: (error) => {
        console.error('Error fetching report data:', error);
        this.data = [];
        this.pendingCreditBills = [];
        this.loading = false;
      },
    });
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

  generatePDF(): void {
    this.isPrinting = true;
    setTimeout(() => {
      this.reportPrintservice.generatePDF();
      setTimeout(() => {
        this.isPrinting = false;
      }, 1000);
    }, 100);
  }

  getTotalAmount(): number {
    const items = this.isPrinting ? this.data : this.getPaginatedEntries('credit', this.data);
    return items.reduce((sum, item) => sum + this.getMemberBalance(item), 0);
  }

  getAllTotalAmount(): number {
    return this.data.reduce((sum, item) => sum + this.getMemberBalance(item), 0);
  }

  getmemberTotalAmount(): number {
    return this.getTotalAmount();
  }

  getAllMemberTotalAmount(): number {
    return this.getAllTotalAmount();
  }

  getmemberPaidTotalAmount(): number {
    const items = this.isPrinting ? this.data : this.getPaginatedEntries('credit', this.data);
    return items.reduce((sum, item) => sum + this.getMemberPaid(item), 0);
  }

  getAllMemberPaidTotalAmount(): number {
    return this.data.reduce((sum, item) => sum + this.getMemberPaid(item), 0);
  }

  getmemberDueTotalAmount(): number {
    const items = this.isPrinting ? this.data : this.getPaginatedEntries('credit', this.data);
    return items.reduce((sum, item) => sum + this.getMemberDue(item), 0);
  }

  getAllMemberDueTotalAmount(): number {
    return this.data.reduce((sum, item) => sum + this.getMemberDue(item), 0);
  }

  getnonmemberTotalAmount(): number {
    return this.nonmembercreditdata.reduce(
      (sum, item) => sum + Number(item.Amount || 0),
      0
    );
  }

  getAllPendingTotalAmount(): number {
    return this.pendingCreditBills.reduce(
      (sum, item) => sum + Number(item?.Amount || 0),
      0
    );
  }

  getPendingPageTotalAmount(): number {
    const items = this.isPrinting
      ? this.pendingCreditBills
      : this.getPaginatedEntries('pending', this.pendingCreditBills);
    return items.reduce((sum, item) => sum + Number(item?.Amount || 0), 0);
  }

  getTotalRecordsCount(): number {
    return this.data.length;
  }

  hasAnyData(): boolean {
    return this.data.length > 0;
  }

  exportToExcel(): void {
    const workbook = XLSX.utils.book_new();
    const excelData: any[] = [];

    // ==========================================
    // HEADER
    // ==========================================
    excelData.push([this.templeName]);
    excelData.push([this.templeAddress]);
    excelData.push(['CREDIT REPORT']);
    excelData.push([
      `${this.formatDateToDDMMYYYY(this.fromDate)} To ${this.formatDateToDDMMYYYY(this.toDate)}`
    ]);
    excelData.push([]);

    // ==========================================
    // MEMBER CREDIT DATA
    // ==========================================
    if (this.data.length > 0) {
      excelData.push(['MEMBER CREDIT / DUE REPORT']);
      excelData.push([
        'Name',
        'Mobile No',
        'Due',
        'Paid',
        'Balance'
      ]);

      this.data.forEach((member: any) => {
        const due = this.getMemberDue(member);
        const paid = this.getMemberPaid(member);
        const balance = this.getMemberBalance(member);

        excelData.push([
          [member.Name, member.Name2, member.Name3].filter(Boolean).join(', '),
          member.MobileNo,
          due,
          paid,
          balance
        ]);
      });

      // Totals Row
      excelData.push([
        'TOTAL',
        '',
        this.getAllMemberDueTotalAmount(),
        this.getAllMemberPaidTotalAmount(),
        this.getAllMemberTotalAmount()
      ]);

      excelData.push([]);
    }

    if (this.pendingCreditBills.length > 0) {
      excelData.push(['PENDING CREDIT BILLS']);
      excelData.push([
        'Bill Date',
        'Bill No',
        'Vazhipad Date',
        'Vazhipad',
        'Name',
        'Mobile No',
        'Amount',
      ]);
      this.pendingCreditBills.forEach((bill: any) => {
        excelData.push([
          bill.BillDate,
          bill.BillNo,
          bill.VazhiDate,
          bill.Vazhipad,
          [bill.Name, bill.Name2, bill.Name3].filter(Boolean).join(', '),
          bill.MobileNo,
          Number(bill.Amount || 0),
        ]);
      });
      excelData.push([
        'TOTAL',
        '',
        '',
        '',
        '',
        '',
        this.getAllPendingTotalAmount(),
      ]);
      excelData.push([]);
    }

    // ==========================================
    // GRAND TOTAL
    // ==========================================
    excelData.push([
      '',
      '',
      '',
      'Grand Total',
      this.getAllTotalAmount()
    ]);

    // ==========================================
    // CREATE SHEET
    // ==========================================
    const worksheet = XLSX.utils.aoa_to_sheet(excelData);

    worksheet['!cols'] = [
      { wch: 30 }, // Name
      { wch: 18 }, // Mobile
      { wch: 15 }, // Due
      { wch: 15 }, // Paid
      { wch: 15 }  // Balance
    ];

    XLSX.utils.book_append_sheet(workbook, worksheet, 'Credit Report');

    // ==========================================
    // DOWNLOAD FILE
    // ==========================================
    const excelBuffer: any = XLSX.write(workbook, {
      bookType: 'xlsx',
      type: 'array'
    });

    const file = new Blob(
      [excelBuffer],
      {
        type:
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=UTF-8'
      }
    );

    saveAs(
      file,
      `Credit_Report_${new Date().getTime()}.xlsx`
    );
  }
}
