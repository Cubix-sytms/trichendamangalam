import { ChangeDetectorRef, Component, OnInit, ViewChild } from '@angular/core';
import { ReportService } from '../service/report.service';
import { paginateSlice } from '../service/report-pagination.util';
import { ReportPaginationComponent } from '../shared/report-pagination/report-pagination.component';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import {ReportData} from '../../../models/poornam-report'
import { HeaderComponent } from '../../../core/layout/header/header.component';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { HttpClient } from '@angular/common/http';
import { TranslateModule, TranslateService } from '@ngx-translate/core';

import { PrintreportService } from '../../../shared/service/printreport.service';
import { SpinnerComponent } from '../../../shared/component/spinner/spinner.component';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import {
  ReportColumnOption,
  ReportColumnPickerComponent,
  countVisibleKeys,
  initColumnState,
  toggleColumnKey,
} from '../shared/report-column-picker/report-column-picker.component';
interface ConsolidatedData {
  Vazhipad: string;
  TotalQty: number; // Renamed for clarity
}


@Component({
  selector: 'app-report-vazhipadwise',
  standalone: true,
  imports: [CommonModule,
    SpinnerComponent,
HeaderComponent,TranslateModule,MatTooltipModule,MatFormFieldModule, MatInputModule, ReportPaginationComponent, ReportColumnPickerComponent],
  templateUrl: './report-vazhipadwise.component.html',
  styleUrls: ['./report-vazhipadwise.component.css','/src/assets/styles/report.style.css'],
})
export class ReportVazhipadwiseComponent {
 

  data:ReportData[]=[];
  groupedData: { [key: string]: ReportData[] } = {};
  loading:boolean;
fromDate:string;
toDate:string;
prathista:string;
vazhipad:string;
  lang:string|null;
  templeName:string|null;
  templeAddress:string|null;
  paginationState: { [key: string]: { currentPage: number; pageSize: number } } = {};
  isPrinting = false;
  columnList: ReportColumnOption[] = [
    { key: 'siNo', label: 'Sl No' },
    { key: 'billNo', label: 'Bill No' },
    { key: 'billDate', label: 'Bill Date' },
    { key: 'vazhiDate', label: 'Vazhipad Date' },
    { key: 'name', label: 'Name' },
    { key: 'star', label: 'Star' },
    { key: 'qty', label: 'Qty' },
    { key: 'rate', label: 'Rate' },
    { key: 'amount', label: 'Amount' },
  ];
  columns: Record<string, boolean> = initColumnState(this.columnList);

  toggleColumn(key: string): void {
    toggleColumnKey(this.columns, key);
  }

  getLeadingColspan(): number {
    return countVisibleKeys(this.columns, ['siNo', 'billNo', 'billDate', 'vazhiDate', 'name', 'star', 'qty', 'rate']);
  }
  constructor(private route: ActivatedRoute, private ts: TranslateService, 
    private reportPrintservice: PrintreportService
    ,
    private service: ReportService,private router: Router,  private http:HttpClient, private cdr: ChangeDetectorRef) {

    this.lang=localStorage.getItem('Language');
    this.templeName = localStorage.getItem('TempleName') || 'Default Temple Name';
    this. templeAddress = localStorage.getItem('Address') || 'Default Temple Address';
    const userLang = navigator.language || 'en';
    const languageCode = userLang.split('-')[0];
    this.ts.setDefaultLang(languageCode);
    this.ts.use(this.lang || 'en');
  }

  ngOnInit(): void {
    this.route.queryParams.subscribe((params) => {
      this. prathista = params['Prathishta'];
      this. vazhipad=params['Vazhipad'];
      this. fromDate = params['fromDate'];
      this. toDate = params['toDate'];
      this.fetchReportData( this.fromDate, this.toDate);
    });
  }



 // Call your API service to get the report data
  fetchReportData( fromDate: string, toDate: string): void {
    this.loading=true;
    const payLoad = {
      Type: "vazhipad",
      FromDate: fromDate,
      ToDate:toDate,
      PMId:this.prathista,
      VazhId:this.vazhipad.trim()
    };
    
    this.service.getVazhipadWiseReport(payLoad).subscribe({
      next: (data) => {
        console.log('Fetched report data:', data);
        this.data=data;
       
    
      this.groupedData = this.groupByVazhipad(data);
        this.loading=false;
        
       
      },
      error: (error) => {
        console.error('Error fetching report data:', error);
      },
    });
  }

  groupByVazhipad(data: ReportData[]): { [key: string]: ReportData[] } {
    return data.reduce((acc, current) => {
        const key = `${current.Vazhipad}-${current.Prathista}`; 
        if (!acc[key]) {
            acc[key] = [];
        }
        acc[key].push(current);
        return acc;
    }, {} as { [key: string]: ReportData[] });
  }

  getTotalAmounts(entries: ReportData[]): number {
    return entries.reduce((total, entry) => total + (entry.Amount || 0), 0);
  }

 
  
  goBack(): void {
   
    this.router.navigate(['/getReport']);


    if (window.history.length > 1) {
      window.history.back(); 
    } else {
      window.close(); 
    }


  }

formatDateToDDMMYYYY(date: string): string {
  const [year, month, day] = date.split('-');
  return `${day}/${month}/${year}`;
}



getTotalAmount(): number {
  return this.data.reduce((sum, item) => sum + item.Amount, 0);
} 

getGroupPagination(groupKey: string): { currentPage: number; pageSize: number } {
  if (!this.paginationState[groupKey]) {
    this.paginationState[groupKey] = { currentPage: 1, pageSize: 10 };
  }
  return this.paginationState[groupKey];
}

getPaginatedGroup(groupKey: string, list: ReportData[]): ReportData[] {
  const pg = this.getGroupPagination(groupKey);
  return paginateSlice(list, pg.currentPage, pg.pageSize, this.isPrinting);
}

onGroupPageChange(groupKey: string, page: number): void {
  this.getGroupPagination(groupKey).currentPage = page;
}

onGroupPageSizeChange(groupKey: string, size: number): void {
  const pg = this.getGroupPagination(groupKey);
  pg.pageSize = size;
  pg.currentPage = 1;
}

generatePDF(){
 this.isPrinting = true;
 this.cdr.detectChanges();
 this.reportPrintservice.generatePDF()
 this.isPrinting = false;
 this.cdr.detectChanges();
}
  

exportToExcel(): void {

  const workbook = XLSX.utils.book_new();
  const excelData: any[] = [];

  /* ============== HEADER ============== */
  excelData.push([this.templeName]);
  excelData.push([this.templeAddress]);
  excelData.push(['VAZHIPAD WISE REPORT']);
  excelData.push([
    `${this.formatDateToDDMMYYYY(this.fromDate)} to ${this.formatDateToDDMMYYYY(this.toDate)}`
  ]);
  excelData.push([]);

  const allCols = [
    { key: 'siNo', header: 'SINO', width: 8, value: (_e: any, i: number) => i + 1 },
    { key: 'billNo', header: 'BILL NO', width: 15, value: (e: any) => e.BillNo },
    { key: 'billDate', header: 'BILL DATE', width: 15, value: (e: any) => e.BillDate },
    { key: 'vazhiDate', header: 'VAZHIPAD DATE', width: 15, value: (e: any) => e.VazhiDate },
    { key: 'name', header: 'NAME', width: 25, value: (e: any) => [e.Name, e.Name2, e.Name3].filter(Boolean).join(', ') },
    { key: 'star', header: 'STAR', width: 15, value: (e: any) => [e.Star, e.Star2, e.Star3].filter(Boolean).join(', ') },
    { key: 'qty', header: 'QTY', width: 10, value: (e: any) => e.Qty },
    { key: 'rate', header: 'RATE', width: 12, value: (e: any) => Number(e.Rate || 0) },
    { key: 'amount', header: 'AMOUNT', width: 15, value: (e: any) => Number(e.Amount || 0) },
  ];
  const activeCols = allCols.filter((c) => !!this.columns[c.key]);
  const amountIdx = activeCols.findIndex((c) => c.key === 'amount');
  const buildTotalRow = (label: string, total: number): any[] => {
    const row = new Array(activeCols.length).fill('');
    if (amountIdx >= 0) {
      if (amountIdx > 0) {
        row[amountIdx - 1] = label;
        row[amountIdx] = total;
      } else {
        row[0] = `${label}: ${total}`;
      }
    } else if (row.length > 0) {
      row[0] = `${label}: ${total}`;
    }
    return row;
  };

  /* ============== DATA ============== */
  Object.keys(this.groupedData).forEach((key: string) => {

    const group = this.groupedData[key];
    excelData.push([key]);

    // TABLE HEADER
    excelData.push(activeCols.map((c) => c.header));

    // ROWS
    group.forEach((entry: any, index: number) => {
      excelData.push(activeCols.map((c) => c.value(entry, index)));
    });

    // GROUP TOTAL
    excelData.push(buildTotalRow('TOTAL', this.getTotalAmounts(group)));

    excelData.push([]);
  });

  /* ============== GRAND TOTAL ============== */
  excelData.push(buildTotalRow('GRAND TOTAL', this.getTotalAmount()));

  /* ============== CREATE SHEET ============== */
  const worksheet = XLSX.utils.aoa_to_sheet(excelData);

  /* ============== COLUMN WIDTH ============== */
  worksheet['!cols'] = activeCols.map((c) => ({ wch: c.width }));

  /* ============== MERGE HEADER ============== */
  const maxColIdx = Math.max(0, activeCols.length - 1);
  worksheet['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: maxColIdx } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: maxColIdx } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: maxColIdx } },
    { s: { r: 3, c: 0 }, e: { r: 3, c: maxColIdx } }
  ];

  XLSX.utils.book_append_sheet(workbook, worksheet, 'Vazhipad Report');

  /* ============== DOWNLOAD ============== */
  const buffer = XLSX.write(workbook, {
    bookType: 'xlsx',
    type: 'array'
  });

  saveAs(
    new Blob([buffer]),
    `Vazhipad_Report_${new Date().getTime()}.xlsx`
  );
}


}
