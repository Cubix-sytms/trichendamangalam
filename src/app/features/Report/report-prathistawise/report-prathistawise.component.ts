import { ChangeDetectorRef, Component, OnInit, ViewChild } from '@angular/core';
import { ReportService } from '../service/report.service';
import { paginateSlice } from '../service/report-pagination.util';
import { ReportPaginationComponent } from '../shared/report-pagination/report-pagination.component';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';

import { jsPDF } from 'jspdf'; 
import {ReportData} from '../../../models/poornam-report'
import { HeaderComponent } from '../../../core/layout/header/header.component';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { HttpClient } from '@angular/common/http';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import html2canvas from 'html2canvas';
import { PrintreportService } from '../../../shared/service/printreport.service';
import { SpinnerComponent } from '../../../shared/component/spinner/spinner.component';
import { MasterService } from '../../../services/master/master.service';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import { MatIconModule } from '@angular/material/icon';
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
  selector: 'app-report-prathistawise',
  standalone: true,
  imports: [CommonModule,MatIconModule,
    SpinnerComponent,
HeaderComponent,TranslateModule,MatTooltipModule,MatFormFieldModule, MatInputModule, ReportPaginationComponent, ReportColumnPickerComponent],
  templateUrl: './report-prathistawise.component.html',
  styleUrls: ['./report-prathistawise.component.css','/src/assets/styles/report.style.css']
})
export class ReportPrathistawiseComponent {
 data:ReportData[]=[];
  groupedData: { [key: string]: ReportData[] } = {};
  loading:boolean;
fromDate:string;
toDate:string;
prathista:string;
vazhipad:string;
pmaster:any[]=[];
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
    private reportPrintservice: PrintreportService,private masterService:MasterService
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
      this. prathista = params['prathista'];
      this. vazhipad=params['Vazhipad'];
      this. fromDate = params['fromDate'];
      this. toDate = params['toDate'];
      this.fetchReportData( this.fromDate, this.toDate);
    });
    this.getPrathistaList()
  }
getPrathistaNameByCode(id: string): string {
  const prathista = this.pmaster.find(
    (item: any) => item.PM_ID == id
  );
  if (!prathista) {
    return ''; 
  }
   return prathista.PM_Name;  
}


 // Call your API service to get the report data
  fetchReportData( fromDate: string, toDate: string): void {
    this.loading=true;
    const payLoad = {
      Type: "PrethistaOnly",
      FromDate: fromDate,
      ToDate:toDate,
      PMId:this.prathista,
      VazhId:""
    };
    console.log(payLoad,"ppp")
    this.service.getVazhipadWiseReport(payLoad).subscribe({
      next: (data) => {
        console.log('Fetched report data:', data);
        this.data=data;
       
      // this.consolidateData()
      this.groupedData = this.groupByVazhipad(data);
        this.loading=false;
        
        console.log(this.groupedData);
      },
      error: (error) => {
        console.error('Error fetching report data:', error);
      },
    });
  }

  groupByVazhipad(data: ReportData[]): { [key: string]: ReportData[] } {
    return data.reduce((acc, current) => {
        const key = `${current.Vazhipad}`; 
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
  
  
generatePDFs() {
  const element = document.getElementById('print-section'); 

  if (!element) {
    console.error("Element not found");
    return;
  }

  html2canvas(element, { scale: 2 }).then(canvas => {
    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF('p', 'mm', 'a4');

    const imgWidth = 210; 
    const imgHeight = (canvas.height * imgWidth) / canvas.width; 

    pdf.addImage(imgData, 'PNG', 0, 10, imgWidth, imgHeight);
    pdf.save('Poornam_Report.pdf'); 
  }).catch(error => {
    console.error("Error generating PDF:", error);
  });
}

getPrathistaList(){
  this.masterService.getPmaster().subscribe({
    next: (data) => {
      if (data && data.length > 0) {
        this.pmaster = data;
        console.log(this.pmaster,"prathista");
      }
    },
    error: (error) => {
      console.log(error);
      // this.loading = true;
    },
  });
}
exportToExcel(): void {
  const workbook = XLSX.utils.book_new();
  const excelData: any[] = [];

  // ==========================================
  // HEADER
  // ==========================================
  excelData.push([this.templeName]);
  excelData.push([this.templeAddress]);
  excelData.push([
    `PRATHISTAWISE REPORT (${this.getPrathistaNameByCode(this.prathista)})`
  ]);
  excelData.push([
    `${this.formatDateToDDMMYYYY(this.fromDate)} To ${this.formatDateToDDMMYYYY(this.toDate)}`
  ]);
  excelData.push([]);

  const allCols = [
    { key: 'siNo', header: 'SI No', width: 8, value: (_e: any, i: number) => i + 1 },
    { key: 'billNo', header: 'Bill No', width: 12, value: (e: any) => e.BillNo },
    { key: 'billDate', header: 'Bill Date', width: 15, value: (e: any) => e.BillDate },
    { key: 'vazhiDate', header: 'Vazhipad Date', width: 15, value: (e: any) => e.VazhiDate },
    { key: 'name', header: 'Name', width: 28, value: (e: any) => [e.Name, e.Name2, e.Name3].filter(Boolean).join(', ') },
    { key: 'star', header: 'Star', width: 15, value: (e: any) => [e.Star, e.Star2, e.Star3].filter(Boolean).join(', ') },
    { key: 'qty', header: 'Quantity', width: 10, value: (e: any) => e.Qty },
    { key: 'rate', header: 'Rate', width: 12, value: (e: any) => e.Rate },
    { key: 'amount', header: 'Amount', width: 15, value: (e: any) => e.Amount },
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

  // ==========================================
  // GROUPED DATA
  // ==========================================
  const groups = Object.keys(this.groupedData);

  groups.forEach((groupName: string) => {
    const rows = this.groupedData[groupName];

    // Group Heading
    excelData.push([groupName]);

    // Column Header
    excelData.push(activeCols.map((c) => c.header));

    // Rows
    rows.forEach((entry: any, index: number) => {
      excelData.push(activeCols.map((c) => c.value(entry, index)));
    });

    // Group Total
    excelData.push(buildTotalRow('Total', this.getTotalAmounts(rows)));

    excelData.push([]);
  });

  // ==========================================
  // GRAND TOTAL
  // ==========================================
  excelData.push(buildTotalRow('Grand Total', this.getTotalAmount()));

  // ==========================================
  // CREATE SHEET
  // ==========================================
  const worksheet = XLSX.utils.aoa_to_sheet(excelData);

  worksheet['!cols'] = activeCols.map((c) => ({ wch: c.width }));

  XLSX.utils.book_append_sheet(workbook, worksheet, 'Prathistawise Report');

  // ==========================================
  // SAVE FILE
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
    `Prathistawise_Report_${new Date().getTime()}.xlsx`
  );
}

}
