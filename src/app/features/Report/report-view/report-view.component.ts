import { Component, OnInit, ViewChild, HostListener } from '@angular/core';
import { paginateSlice } from '../service/report-pagination.util';
import { ReportService } from '../service/report.service';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { SpinnerComponent } from '../../../shared/component/spinner/spinner.component';
import { PrintreportService } from '../../../shared/service/printreport.service';
import { HeaderComponent } from '../../../core/layout/header/header.component';
import { MatIconModule } from '@angular/material/icon';
import { ReportData } from '../../../models/poornam-report';
import { catchError, forkJoin, from, map, mergeMap, of, toArray } from 'rxjs';
import { MasterService } from '../../../services/master/master.service';
import { Vmaster } from '../../../models/vmaster.model';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';

@Component({
  selector: 'app-report-view',
  standalone: true,
  imports: [
    CommonModule,
    SpinnerComponent,
    MatTableModule,
    MatIconModule,
    TranslateModule,
    HeaderComponent,
    MatTooltipModule,
    MatFormFieldModule,
    MatInputModule,
  ],
  templateUrl: './report-view.component.html',
  styleUrls: ['./report-view.component.css'],
})
export class ReportViewComponent implements OnInit {
  loading: boolean = false;
  data: ReportData[] = [];

  groupedData: {
    [vtime: string]: {
      [prathista: string]: { [vazhipad: string]: ReportData[] };
    };
  } = {};
  fromDate: string = '';
  toDate: string = '';
  lang: string | null;
  templeName: string | null;
  templeAddress: string | null;
  stars: any[] = [];

  // Pagination
  currentPage: number = 1;
  pageSize: number = 10;
  isPrinting: boolean = false;
  paginationState: { [tableKey: string]: { currentPage: number; pageSize: number } } = {};

  // Column Visibility Management - Common & Per-Vazhipad
  showColumnDropdown: boolean = false;
  openVazhipadDropdownKey: string | null = null;

  // Master / Common columns
  columns: { [key: string]: boolean } = {
    sino: true,
    billNo: true,
    billDate: false,
    vazhiDate: false,
    name: true,
    star: true,
    gothram: true,
    quantity: true,
    rate: false,
    amount: false,
    address: true,
    type: true,
  };

  // Per-Vazhipad columns: keyed by `${timeKey}__${prathistaKey}__${vazhipadKey}`
  vazhipadColumns: { [tableKey: string]: { [colKey: string]: boolean } } = {};

  columnList = [
    { key: 'sino', label: 'SINO' },
    { key: 'billNo', label: 'BILL NO' },
    { key: 'billDate', label: 'BILL DATE' },
    { key: 'vazhiDate', label: 'VAZHIPAD DATE' },
    { key: 'name', label: 'NAME' },
    { key: 'star', label: 'STAR' },
    { key: 'gothram', label: 'GOTHRAM' },
    { key: 'quantity', label: 'QUANTITY' },
    { key: 'rate', label: 'RATE' },
    { key: 'amount', label: 'AMOUNT' },
    { key: 'address', label: 'ADDRESS / PHONE' },
    { key: 'type', label: 'TYPE' },
  ];

  constructor(
    private route: ActivatedRoute,
    private ts: TranslateService,
    private service: ReportService,
    private masterService: MasterService,
    private router: Router,
    private reportPrintservice: PrintreportService,
  ) {
    this.lang = localStorage.getItem('Language');
    this.templeName = localStorage.getItem('TempleName') || '';
    this.templeAddress = localStorage.getItem('Address') || '';

    const userLang = navigator.language || 'en';
    const languageCode = userLang.split('-')[0];
    this.ts.setDefaultLang(languageCode);
    this.ts.use(this.lang || 'en');
  }

  ngOnInit(): void {
    this.loadStarData();
    this.route.queryParams.subscribe((params) => {
      const type = params['type'];
      this.fromDate = params['fromDate'] || '';
      this.toDate = params['toDate'] || '';

      if (type) {
        this.fetchReportData(type, this.fromDate, this.toDate);
      }
    });
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    if (this.showColumnDropdown && !target.closest('.common-column-picker')) {
      this.showColumnDropdown = false;
    }
    if (this.openVazhipadDropdownKey && !target.closest('.vazhipad-column-picker')) {
      this.openVazhipadDropdownKey = null;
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
      this.openVazhipadDropdownKey = null;
    }
  }

  // Common Column Toggle: Updates master and propagates to ALL vazhipads
  toggleColumn(key: string): void {
    this.columns[key] = !this.columns[key];
    const updatedVal = this.columns[key];

    // Propagate to all initialized vazhipad tables
    Object.keys(this.vazhipadColumns).forEach((tKey) => {
      if (this.vazhipadColumns[tKey]) {
        this.vazhipadColumns[tKey][key] = updatedVal;
      }
    });
  }

  // Table Key Generator
  getTableKey(timeKey: any, prathistaKey: any, vazhipadKey: any): string {
    return `${timeKey}__${prathistaKey}__${vazhipadKey}`;
  }

  // Get specific column visibility for a vazhipad
  getColumnsForVazhipad(tableKey: string): { [key: string]: boolean } {
    if (!this.vazhipadColumns[tableKey]) {
      this.vazhipadColumns[tableKey] = { ...this.columns };
    }
    return this.vazhipadColumns[tableKey];
  }

  // Check if a specific column is visible for a vazhipad
  isColumnVisible(tableKey: string, colKey: string): boolean {
    const cols = this.getColumnsForVazhipad(tableKey);
    return cols[colKey] ?? false;
  }

  // Count visible columns for a specific vazhipad
  getVazhipadVisibleColumnCount(tableKey: string): number {
    const cols = this.getColumnsForVazhipad(tableKey);
    return Object.values(cols).filter(Boolean).length;
  }

  // Check if a vazhipad has custom column overrides different from common
  hasVazhipadCustomOverrides(tableKey: string): boolean {
    if (!this.vazhipadColumns[tableKey]) return false;
    return this.columnList.some((col) => this.vazhipadColumns[tableKey][col.key] !== this.columns[col.key]);
  }

  // Toggle per-vazhipad dropdown
  toggleVazhipadDropdown(tableKey: string, event?: Event): void {
    if (event) event.stopPropagation();
    if (this.openVazhipadDropdownKey === tableKey) {
      this.openVazhipadDropdownKey = null;
    } else {
      this.openVazhipadDropdownKey = tableKey;
      this.showColumnDropdown = false;
    }
  }

  // Separate Column Toggle for a specific vazhipad only
  toggleVazhipadColumn(tableKey: string, colKey: string, event?: Event): void {
    if (event) event.stopPropagation();
    const cols = this.getColumnsForVazhipad(tableKey);
    cols[colKey] = !cols[colKey];
  }

  // Reset a specific vazhipad's columns back to common settings
  resetVazhipadColumns(tableKey: string, event?: Event): void {
    if (event) event.stopPropagation();
    this.vazhipadColumns[tableKey] = { ...this.columns };
  }

  // Pagination helpers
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

  getPaginatedEntries(tableKey: string, entries: ReportData[]): ReportData[] {
    return paginateSlice(entries, this.getCurrentPage(tableKey), this.getPageSize(tableKey), this.isPrinting);
  }

  getTotalPages(tableKey: string, entries: ReportData[]): number {
    if (!entries || entries.length === 0) return 1;
    const p = this.getPagination(tableKey);
    return Math.ceil(entries.length / p.pageSize) || 1;
  }

  getPages(tableKey: string, entries: ReportData[]): number[] {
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

  nextPage(tableKey: string, entries: ReportData[]): void {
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

  getRangeStart(tableKey: string, entries: ReportData[]): number {
    if (!entries || entries.length === 0) return 0;
    const p = this.getPagination(tableKey);
    return (p.currentPage - 1) * p.pageSize + 1;
  }

  getRangeEnd(tableKey: string, entries: ReportData[]): number {
    if (!entries || entries.length === 0) return 0;
    const p = this.getPagination(tableKey);
    return Math.min(p.currentPage * p.pageSize, entries.length);
  }

  getLeadingColspan(tableKey?: string): number {
    const cols = tableKey ? this.getColumnsForVazhipad(tableKey) : this.columns;
    let count = 0;
    if (cols['sino']) count++;
    if (cols['billNo']) count++;
    if (cols['billDate']) count++;
    if (cols['vazhiDate']) count++;
    if (cols['name']) count++;
    if (cols['star']) count++;
    if (cols['gothram']) count++;
    return count > 0 ? count : 1;
  }

  getTrailingColspan(tableKey?: string): number {
    const cols = tableKey ? this.getColumnsForVazhipad(tableKey) : this.columns;
    let count = 0;
    if (cols['rate']) count++;
    if (cols['amount']) count++;
    if (cols['address']) count++;
    if (cols['type']) count++;
    return count > 0 ? count : 1;
  }

  // Call your API service to get the report data
  fetchReportData(type: string, fromDate: string, toDate: string): void {
    this.loading = true;
    if (this.normalizeValue(type).includes('mattinam')) {
      this.data = [];
      this.groupedData = {};
      this.loading = false;
      return;
    }

    const payLoad = {
      Type: type,
      FromDate: fromDate,
      ToDate: toDate,
    };
    forkJoin({
      report: this.service.getReport(payLoad),
      vmasters: this.masterService.getVmaster().pipe(
        catchError((error) => {
          console.error('Error fetching vazhipad master data:', error);
          return of([] as Vmaster[]);
        }),
      ),
    }).subscribe({
      next: ({ report, vmasters }) => {
        console.log('Fetched report data:', report);
        if (!report || report.length === 0) {
          this.data = [];
          this.groupedData = {};
          this.loading = false;
          return;
        }
        const filteredData = this.filterOutMattinangal(report, vmasters).map((row) =>
          this.normalizeMultiNameFields(row),
        );
        if (filteredData.length === 0) {
          this.data = [];
          this.groupedData = {};
          this.loading = false;
          return;
        }
        this.enrichMultiNameRows(filteredData, vmasters).subscribe({
          next: (enrichedData) => {
            this.populateData(enrichedData);
            this.loading = false;
          },
          error: (error) => {
            console.error('Error enriching multi-name report rows:', error);
            this.populateData(filteredData);
            this.loading = false;
          },
        });
      },
      error: (error) => {
        console.error('Error fetching report data, loading preview:', error);
        this.loading = false;
      },
    });
  }

  private normalizeValue(value: unknown): string {
    return String(value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
  }

  private isFlagTrue(value: unknown): boolean {
    if (value === true || value === 1) return true;
    const normalized = String(value ?? '').trim().toUpperCase();
    return normalized === 'Y' || normalized === 'YES' || normalized === 'TRUE' || normalized === '1';
  }

  private filterOutMattinangal(data: ReportData[], vmasters: Vmaster[]): ReportData[] {
    const vmById = new Map<string, Vmaster>();
    const vmByCode = new Map<string, Vmaster>();
    const mattinamNames = new Set<string>();

    (Array.isArray(vmasters) ? vmasters : []).forEach((vm) => {
      const id = this.normalizeValue(vm?.VM_Id);
      const code = this.normalizeValue(vm?.VM_Code);
      if (id) vmById.set(id, vm);
      if (code) vmByCode.set(code, vm);

      if (this.isFlagTrue(vm?.VM_Mattinam)) {
        const name = this.normalizeValue(vm?.VM_Name);
        const rName = this.normalizeValue(vm?.VM_RName);
        if (name) mattinamNames.add(name);
        if (rName) mattinamNames.add(rName);
      }
    });

    return (Array.isArray(data) ? data : []).filter((row) => {
      const r = row as any;

      const directFlag = r?.VM_Mattinam ?? r?.Mattinangal ?? r?.Mattinagal ?? r?.Mattinam;
      if (directFlag !== undefined && directFlag !== null && directFlag !== '') {
        return !this.isFlagTrue(directFlag);
      }

      const rowId = this.normalizeValue(r?.VM_Id ?? r?.VazhId ?? r?.VazhipadId);
      if (rowId && vmById.has(rowId)) {
        return !this.isFlagTrue(vmById.get(rowId)?.VM_Mattinam);
      }

      const rowCode = this.normalizeValue(r?.VM_Code ?? r?.VazhCode ?? r?.VazhipadCode);
      if (rowCode && vmByCode.has(rowCode)) {
        return !this.isFlagTrue(vmByCode.get(rowCode)?.VM_Mattinam);
      }

      const rowName = this.normalizeValue(r?.Vazhipad ?? r?.vazhipad ?? r?.VM_Name ?? r?.VM_RName);
      if (rowName && mattinamNames.has(rowName)) {
        return false;
      }

      return true;
    });
  }

  private cleanOptionalText(value: unknown): string {
    if (value === null || value === undefined) return '';
    const trimmed = String(value).trim();
    if (!trimmed) return '';
    const lower = trimmed.toLowerCase();
    if (lower === 'null' || lower === 'undefined') return '';
    return trimmed;
  }

  private normalizeMultiNameFields(row: ReportData): ReportData {
    const r = row as any;
    const name = this.cleanOptionalText(r?.Name);
    const star = this.cleanOptionalText(r?.Star);
    const name2 = this.cleanOptionalText(r?.Name2 ?? r?.name2 ?? r?.Name_2 ?? r?.SecondName);
    const name3 = this.cleanOptionalText(r?.Name3 ?? r?.name3 ?? r?.Name_3);
    const star2 = this.cleanOptionalText(r?.Star2 ?? r?.star2 ?? r?.Star_2);
    const star3 = this.cleanOptionalText(r?.Star3 ?? r?.star3 ?? r?.Star_3);

    return {
      ...row,
      Name: name,
      Star: star,
      Name2: name2,
      Name3: name3,
      Star2: star2,
      Star3: star3,
    };
  }

  private enrichMultiNameRows(rows: ReportData[], vmasters: Vmaster[]) {
    const vmById = new Map<string, Vmaster>();
    const vmByCode = new Map<string, Vmaster>();
    const multiNameVazhipads = new Set<string>();

    (Array.isArray(vmasters) ? vmasters : []).forEach((vm) => {
      const id = this.normalizeValue(vm?.VM_Id);
      const code = this.normalizeValue(vm?.VM_Code);
      if (id) vmById.set(id, vm);
      if (code) vmByCode.set(code, vm);

      if (this.isFlagTrue(vm?.VM_MultiName)) {
        const name = this.normalizeValue(vm?.VM_Name);
        const rName = this.normalizeValue(vm?.VM_RName);
        if (name) multiNameVazhipads.add(name);
        if (rName) multiNameVazhipads.add(rName);
      }
    });

    const isMultiNameRow = (row: ReportData): boolean => {
      const r = row as any;
      const directMulti = r?.VM_MultiName ?? r?.MultiName ?? r?.multiname;
      if (directMulti !== undefined && directMulti !== null && directMulti !== '') {
        return this.isFlagTrue(directMulti);
      }

      const rowId = this.normalizeValue(r?.VM_Id ?? r?.VazhId ?? r?.VazhipadId);
      if (rowId && vmById.has(rowId)) {
        return this.isFlagTrue(vmById.get(rowId)?.VM_MultiName);
      }

      const rowCode = this.normalizeValue(r?.VM_Code ?? r?.VazhCode ?? r?.VazhipadCode);
      if (rowCode && vmByCode.has(rowCode)) {
        return this.isFlagTrue(vmByCode.get(rowCode)?.VM_MultiName);
      }

      const rowName = this.normalizeValue(r?.Vazhipad ?? r?.vazhipad ?? r?.VM_Name ?? r?.VM_RName);
      return !!rowName && multiNameVazhipads.has(rowName);
    };

    const billNumbersToFetch = Array.from(
      new Set(
        rows
          .filter((row) => {
            const billNo = this.cleanOptionalText(row?.BillNo);
            return !!billNo && !this.cleanOptionalText(row?.Name2) && isMultiNameRow(row);
          })
          .map((row) => this.cleanOptionalText(row?.BillNo)),
      ),
    );

    if (billNumbersToFetch.length === 0) {
      return of(rows);
    }

    return from(billNumbersToFetch).pipe(
      mergeMap(
        (billNo) =>
          this.masterService.SearchByBillNo({ Type: 'SearchBillno', Code: billNo }).pipe(
            map((billItems) => ({
              billNo,
              items: Array.isArray(billItems) ? billItems : [],
            })),
            catchError((error) => {
              console.error(`Error fetching bill details for ${billNo}:`, error);
              return of({ billNo, items: [] as any[] });
            }),
          ),
        5,
      ),
      toArray(),
      map((billResults) => {
        const itemsByBill = new Map<string, any[]>();
        billResults.forEach(({ billNo, items }) => {
          itemsByBill.set(
            billNo,
            items.map((item) => ({
              ...item,
              __used: false,
            })),
          );
        });

        const matchBillItem = (row: ReportData, candidates: any[]): any | null => {
          const rowVazh = this.normalizeValue(row?.Vazhipad ?? (row as any)?.vazhipad);
          const rowPrath = this.normalizeValue(row?.Prathista ?? (row as any)?.Prethista);
          const rowName = this.normalizeValue(row?.Name);
          const rowStar = this.normalizeValue(this.getDisplayStar(row?.Star));
          const rowRawStar = this.normalizeValue(row?.Star);

          const unused = candidates.filter((c) => !c.__used);
          const predicates: Array<(c: any) => boolean> = [
            (c) => {
              const cStar = this.normalizeValue(c?.Star);
              const cStarDisp = this.normalizeValue(this.getDisplayStar(c?.Star));
              return (
                this.normalizeValue(c?.Vazhipad) === rowVazh &&
                this.normalizeValue(c?.Prathista ?? c?.Prethista) === rowPrath &&
                this.normalizeValue(c?.Name) === rowName &&
                (cStar === rowRawStar || cStar === rowStar || cStarDisp === rowStar)
              );
            },
            (c) =>
              this.normalizeValue(c?.Vazhipad) === rowVazh &&
              this.normalizeValue(c?.Prathista ?? c?.Prethista) === rowPrath &&
              this.normalizeValue(c?.Name) === rowName,
            (c) =>
              this.normalizeValue(c?.Vazhipad) === rowVazh &&
              this.normalizeValue(c?.Name) === rowName,
            (c) => this.normalizeValue(c?.Name) === rowName,
          ];

          for (const predicate of predicates) {
            const matched = unused.find(predicate);
            if (matched) {
              matched.__used = true;
              return matched;
            }
          }
          return null;
        };

        return rows.map((row) => {
          const billNo = this.cleanOptionalText(row?.BillNo);
          if (!billNo || this.cleanOptionalText(row?.Name2) || !isMultiNameRow(row) || !itemsByBill.has(billNo)) {
            return row;
          }
          const matched = matchBillItem(row, itemsByBill.get(billNo) || []);
          if (!matched) {
            return row;
          }

          const name2 = this.cleanOptionalText(matched?.Name2 ?? matched?.name2 ?? matched?.Name_2 ?? matched?.SecondName);
          const name3 = this.cleanOptionalText(matched?.Name3 ?? matched?.name3 ?? matched?.Name_3);
          const star2 = this.cleanOptionalText(matched?.Star2 ?? matched?.star2 ?? matched?.Star_2);
          const star3 = this.cleanOptionalText(matched?.Star3 ?? matched?.star3 ?? matched?.Star_3);

          return {
            ...row,
            Name2: this.cleanOptionalText(row?.Name2) || name2,
            Name3: this.cleanOptionalText(row?.Name3) || name3,
            Star2: this.cleanOptionalText(row?.Star2) || star2,
            Star3: this.cleanOptionalText(row?.Star3) || star3,
          };
        });
      }),
    );
  }

  populateData(data: ReportData[]): void {
    this.data = data;
    const groupedByVtime = this.groupByVtime(data);
    this.groupedData = this.groupByPrathistaThenVazhipad(groupedByVtime);
  }

  groupByVazhipad(data: ReportData[]): { [key: string]: ReportData[] } {
    return data.reduce(
      (acc, current) => {
        const key = `${current.Vazhipad}-${current.Prathista}`;
        if (!acc[key]) {
          acc[key] = [];
        }
        acc[key].push(current);
        return acc;
      },
      {} as { [key: string]: ReportData[] },
    );
  }

  groupByVtime(data: ReportData[]): { [key: string]: ReportData[] } {
    return data.reduce(
      (acc, current) => {
        const key = current.VTime;
        if (!acc[key]) {
          acc[key] = [];
        }
        acc[key].push(current);
        return acc;
      },
      {} as { [key: string]: ReportData[] },
    );
  }

  groupByPrathistaThenVazhipad(groupedByVtime: {
    [vtime: string]: ReportData[];
  }): {
    [vtime: string]: {
      [prathista: string]: { [vazhipad: string]: ReportData[] };
    };
  } {
    const result: {
      [vtime: string]: {
        [prathista: string]: { [vazhipad: string]: ReportData[] };
      };
    } = {};

    for (const vtimeKey in groupedByVtime) {
      if (groupedByVtime.hasOwnProperty(vtimeKey)) {
        const items = groupedByVtime[vtimeKey];
        result[vtimeKey] = {};

        items.forEach((item) => {
          if (!result[vtimeKey][item.Prathista]) {
            result[vtimeKey][item.Prathista] = {};
          }
          if (!result[vtimeKey][item.Prathista][item.Vazhipad]) {
            result[vtimeKey][item.Prathista][item.Vazhipad] = [];
          }
          result[vtimeKey][item.Prathista][item.Vazhipad].push(item);
        });
      }
    }

    return result;
  }

  formatDateToDDMMYYYY(date: string): string {
    if (!date) return '';
    const trimmed = String(date).trim();
    if (!trimmed) return '';

    const ymdMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s].*)?$/);
    if (ymdMatch) {
      const year = ymdMatch[1];
      const month = ymdMatch[2].padStart(2, '0');
      const day = ymdMatch[3].padStart(2, '0');
      return `${day}/${month}/${year}`;
    }

    const dmyMatch = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:\s.*)?$/);
    if (dmyMatch) {
      const first = Number(dmyMatch[1]);
      const second = Number(dmyMatch[2]);
      const year = dmyMatch[3];
      if (second > 12 && first <= 12) {
        return `${String(second).padStart(2, '0')}/${String(first).padStart(2, '0')}/${year}`;
      }
      return `${String(first).padStart(2, '0')}/${String(second).padStart(2, '0')}/${year}`;
    }

    const parsed = new Date(trimmed);
    if (!isNaN(parsed.getTime())) {
      const day = String(parsed.getDate()).padStart(2, '0');
      const month = String(parsed.getMonth() + 1).padStart(2, '0');
      const year = parsed.getFullYear();
      return `${day}/${month}/${year}`;
    }

    return trimmed;
  }

  loadStarData(): void {
    const payLoad = { Type: 'ListStar', Code: '' };
    this.masterService.getStarData(payLoad).subscribe({
      next: (data: any[]) => {
        this.stars = Array.isArray(data) ? data : [];
      },
      error: (err) => {
        console.error('Error loading star data:', err);
      },
    });
  }

  getDisplayStar(starValue: string | number | null | undefined): string {
    if (starValue === null || starValue === undefined) return '';
    const raw = String(starValue).trim();
    if (!raw) return '';

    const normalized = raw.toLowerCase();
    const match = this.stars.find((s) => {
      const id = String(s?.id ?? '').trim().toLowerCase();
      const eng = String(s?.SM_NameEng ?? '').trim().toLowerCase();
      const mal = String(s?.SM_Name ?? '').trim().toLowerCase();
      const code = String(s?.SM_Code ?? '').trim().toLowerCase();
      return (
        id === normalized ||
        eng === normalized ||
        mal === normalized ||
        (code !== '' && code === normalized)
      );
    });

    if (match) {
      return this.lang === 'en'
        ? (match.SM_NameEng || match.SM_Name || raw)
        : (match.SM_Name || match.SM_NameEng || raw);
    }

    if (normalized === 'om' || raw === 'ഓം') {
      return this.lang === 'en' ? 'OM' : 'ഓം';
    }

    return raw;
  }

  getTotalQty(entries: ReportData[]): number {
    if (!entries) return 0;
    return entries.reduce((sum, item) => sum + (Number(item.Qty) || 0), 0);
  }

  getTypeBadgeClass(type: string): string {
    if (!type) return 'badge-ctr';
    const t = type.toLowerCase();
    if (t === 'online' || t === 'ol' || t === 'onl') return 'badge-onl';
    return 'badge-ctr';
  }

  getTypeLabel(type: string): string {
    if (!type) return 'CTR';
    const t = type.toLowerCase();
    if (t === 'online' || t === 'ol' || t === 'onl') return 'ONL';
    if (t === 'counter' || t === 'ctr') return 'CTR';
    return type.toUpperCase();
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

  getTimeForBill(time: any) {
    switch (time.toString()) {
      case '0':
        if (this.lang == 'en') {
          return 'Any Time';
        } else {
          return 'എപ്പോൾ വേണമെങ്കിലും';
        }

      case '1':
        if (this.lang == 'en') {
          return 'Morning';
        } else {
          return 'രാവിലെ';
        }
      case '2':
        if (this.lang == 'en') {
          return 'Evening';
        } else {
          return 'വൈകുന്നേരം';
        }
      case '3':
        if (this.lang == 'en') {
          return 'Night';
        } else {
          return 'രാത്രി';
        }
      default:
        return 'OTHERS';
    }
  }

  generatePDF(): void {
    this.isPrinting = true;
    setTimeout(() => {
      this.reportPrintservice.generatePDF();
      this.isPrinting = false;
    }, 50);
  }
  exportToExcel(): void {
    const workbook = XLSX.utils.book_new();
    const sheetData: any[][] = [];

    // Header
    sheetData.push([this.templeName]);
    sheetData.push([this.templeAddress]);
    sheetData.push(['POORNAM REPORT']);
    sheetData.push([
      `${this.formatDateToDDMMYYYY(this.fromDate)} - ${this.formatDateToDDMMYYYY(this.toDate)}`
    ]);
    sheetData.push([]);

    // LOOP: Time Groups
    Object.keys(this.groupedData).forEach((timeKey, i) => {
      const timeGroup = this.groupedData[timeKey];

      // Time Heading
      sheetData.push([`Time: ${this.getTimeForBill(timeKey)}`]);
      sheetData.push([]);

      // LOOP: Prathista
      Object.keys(timeGroup).forEach((prathistaKey) => {
        const prathistaGroup = timeGroup[prathistaKey];

        sheetData.push([`Prathista: ${prathistaKey}`]);
        sheetData.push([]);

        // LOOP: Vazhipad
        Object.keys(prathistaGroup).forEach((vazhipadKey) => {
          const vazhipadGroup = prathistaGroup[vazhipadKey];
          const tableKey = this.getTableKey(timeKey, prathistaKey, vazhipadKey);
          const cols = this.getColumnsForVazhipad(tableKey);

          sheetData.push([`Vazhipad: ${vazhipadKey}`]);

          // Table Header
          const rowHeader: string[] = [];
          if (cols['sino']) rowHeader.push('Sl No');
          if (cols['billNo']) rowHeader.push('Bill No');
          if (cols['billDate']) rowHeader.push('Bill Date');
          if (cols['vazhiDate']) rowHeader.push('Vazhipad Date');
          if (cols['name']) rowHeader.push('Name');
          if (cols['star']) rowHeader.push('Star');
          if (cols['gothram']) rowHeader.push('Gothram');
          if (cols['quantity']) rowHeader.push('Qty');
          if (cols['rate']) rowHeader.push('Rate');
          if (cols['amount']) rowHeader.push('Amount');
          if (cols['address']) rowHeader.push('Address');
          if (cols['type']) rowHeader.push('Type');
          sheetData.push(rowHeader);

          // Table Rows
          vazhipadGroup.forEach((entry: any, index: number) => {
            const row: any[] = [];
            if (cols['sino']) row.push(index + 1);
            if (cols['billNo']) row.push(entry.BillNo || '');
            if (cols['billDate']) row.push(this.formatDate(entry.BillDate));
            if (cols['vazhiDate']) row.push(this.formatDate(entry.VazhiDate));
            if (cols['name']) row.push([entry.Name, entry.Name2, entry.Name3].filter(Boolean).join(', '));
            if (cols['star']) row.push([entry.Star, entry.Star2, entry.Star3].map((s) => this.getDisplayStar(s)).filter(Boolean).join(', '));
            if (cols['gothram']) row.push(entry.Address3 || '');
            if (cols['quantity']) row.push(entry.Qty || 0);
            if (cols['rate']) row.push(entry.Rate || 0);
            if (cols['amount']) row.push(entry.Amount || 0);
            if (cols['address']) row.push([entry.Address1, entry.Address2, entry.MobileNo].filter(Boolean).join(' '));
            if (cols['type']) row.push(entry.Type === 'Counter' ? 'CTR' : entry.Type === 'Online' ? 'OL' : (entry.Type || ''));
            sheetData.push(row);
          });

          sheetData.push([]); // space after each vazhipad
        });

        sheetData.push([]); // space after each prathista
      });

      sheetData.push([]); // space after each time group
    });

    const worksheet: XLSX.WorkSheet = XLSX.utils.aoa_to_sheet(sheetData);

    XLSX.utils.book_append_sheet(workbook, worksheet, 'Poornam Report');

    const excelBuffer: any = XLSX.write(workbook, {
      bookType: 'xlsx',
      type: 'array'
    });

    const fileData: Blob = new Blob([excelBuffer], {
      type:
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=UTF-8'
    });

    saveAs(fileData, `Poornam_Report_${new Date().getTime()}.xlsx`);
  }
  downloadExcel(data: any[]): void {
    const worksheet: XLSX.WorkSheet = XLSX.utils.json_to_sheet(data);

    const workbook: XLSX.WorkBook = {
      Sheets: { 'Poornam Report': worksheet },
      SheetNames: ['Poornam Report'],
    };

    const excelBuffer: any = XLSX.write(workbook, {
      bookType: 'xlsx',
      type: 'array',
    });

    const blob: Blob = new Blob([excelBuffer], {
      type:
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=UTF-8',
    });

    saveAs(blob, `Poornam_Report_${new Date()}.xlsx`);
  }
  formatDate(date: string): string {
    return this.formatDateToDDMMYYYY(date);
  }
}
