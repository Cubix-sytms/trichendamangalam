import { Component, HostListener, OnInit, ViewChild } from '@angular/core';
import { filterAndSortByPaymentMode } from '../service/report-payment.util';
import { paginateSlice } from '../service/report-pagination.util';
import { ReportService } from '../service/report.service';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import {
  MatPaginator,
  MatPaginatorModule,
  PageEvent,
} from '@angular/material/paginator';
import { jsPDF } from 'jspdf';
import { ReportData } from '../../../models/poornam-report';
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
import { MatIconModule } from '@angular/material/icon';
@Component({
  selector: 'app-report-money-order',
  standalone: true,
  imports: [
    CommonModule,
    MatTableModule,
    MatPaginatorModule,
    HeaderComponent,
    MatTooltipModule,
    MatFormFieldModule,
    MatInputModule,
    TranslateModule ,
    SpinnerComponent,
    MatIconModule
  ],
  templateUrl: './report-money-order.component.html',
  styleUrls: ['./report-money-order.component.css','/src/assets/styles/report.style.css'],
})
export class ReportMoneyOrderComponent {
  displayedColumns: string[] = [
    'BillNo',
    'BillDate',
    'Counter',
    'Vazhipad',
    'NAME',
    'QTY',
    'RATE',
    'Amount',
  ];
  dataSource = new MatTableDataSource<ReportData>();
  length = 0;
  pageSize = 10;
  pageSizeOptions: number[] = [10, 25, 50, 100, 200, 300, 500, 1000];
  pageIndex = 0;
  currentPage: number = 1;
  isPrinting: boolean = false;

  // Column Visibility Management
  showColumnDropdown: boolean = false;
  columns: { [key: string]: boolean } = {
    billNo: true,
    billDate: true,
    counter: true,
    vazhipad: true,
    name: true,
    qty: true,
    rate: true,
    amount: true,
  };

  columnList = [
    { key: 'billNo', label: 'Bill No' },
    { key: 'billDate', label: 'Bill Date' },
    { key: 'counter', label: 'Counter' },
    { key: 'vazhipad', label: 'Vazhipad' },
    { key: 'name', label: 'Name' },
    { key: 'qty', label: 'Quantity' },
    { key: 'rate', label: 'Rate' },
    { key: 'amount', label: 'Amount' },
  ];

  data: ReportData[] = [];
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  groupedData: { [key: string]: ReportData[] } = {};
  filteredData: ReportData[] = [];
  fromDate:string;
  toDate:string;
  lang:string|null;
  templeName:string|null;
  templeAddress:string|null;
  filteredCreditCollection:any[]=[];
  filteredFeecollection:any[]=[];
  loading: boolean = true;
  constructor(
    private route: ActivatedRoute,
    private service: ReportService,
    private router: Router,
    private http: HttpClient,
     private ts: TranslateService,
    private reportPrintservice:PrintreportService,
     
  ) {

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
      const type = params['type'];
      this.fromDate = params['fromDate'];
      this.toDate = params['toDate'];
      this.fetchReportData(type, this.fromDate, this.toDate);
      this.fetchCreditcollectionReportData(type,this. fromDate, this.toDate);
      this.fetchFeecollectionReportData(type,this. fromDate, this.toDate);
    });
  }

  // Call your API service to get the report data
  fetchReportData(type: string, fromDate: string, toDate: string): void {
    this.loading=true;
    const payLoad = {
      Type: 'MoneyOrder',
      FromDate: fromDate,
      ToDate: toDate,
    };
    this.service.getReport(payLoad).subscribe({
      next: (data) => {
        this.data = Array.isArray(data) ? data : [];
        this.filteredData = filterAndSortByPaymentMode(this.data, 'MO');
        this.length = this.filteredData.length;
        this.currentPage = 1;
        this.loading = false;
      },
      error: (error) => {
        console.error('Error fetching report data:', error);
        this.loading = false;
      },
    });
  }


  fetchCreditcollectionReportData(type: string, fromDate: string, toDate: string): void {
    this.loading=true;
    const payLoad = {
      Type: 'CreditCollect',
      FromDate: fromDate,
      ToDate: toDate,
    };
    this.service.getReport(payLoad).subscribe({
      next: (data) => {
        this.filteredCreditCollection = filterAndSortByPaymentMode(data, 'MO');
        this.loading = false;
      },
      error: (error) => {
        console.error('Error fetching report data:', error);
        this.loading = false;
      },
    });
  }

  fetchFeecollectionReportData(type: string, fromDate: string, toDate: string): void {
    const payLoad = {
      Type: 'FeeCollectRpt',
      FromDate: fromDate,
      ToDate: toDate,
    };
    this.service.getReport(payLoad).subscribe({
      next: (data) => {
        this.filteredFeecollection = filterAndSortByPaymentMode(data, 'MO');
        this.loading = false;
      },
      error: (error) => {
        console.error('Error fetching report data:', error);
        this.loading = false;
      },
    });
  }




  applyFilter(event: Event) {
    const filterValue = (event.target as HTMLInputElement).value;
    this.dataSource.filter = filterValue.trim().toLowerCase();
  }

  onPageChange(event: PageEvent) {
    this.pageIndex = event.pageIndex;
    this.pageSize = event.pageSize;
  }

  goBack(): void {
    console.log('Going back...'); // Log to verify method execution
    this.router.navigate(['/getReport']);


    if (window.history.length > 1) {
      window.history.back(); // Goes back to the previous page in history
    } else {
      window.close(); // Closes the tab if it's the only page open
    }

  }

  formatDateToDDMMYYYY(date: string): string {
    const [year, month, day] = date.split('-');
    return `${day}-${month}-${year}`;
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
    if (this.columns['billNo']) count++;
    if (this.columns['billDate']) count++;
    if (this.columns['counter']) count++;
    if (this.columns['vazhipad']) count++;
    if (this.columns['name']) count++;
    if (this.columns['qty']) count++;
    if (this.columns['rate']) count++;
    if (!this.columns['amount']) count++;
    return count;
  }

  // generatePDF(): void {
  //   // Filter data for entries with transmode 'ch'
  //   const filteredData = this.data.filter((item) => item.TrnsMode === 'MO');

  //   const templeName =
  //     localStorage.getItem('TempleName') || 'Default Temple Name';
  //   const templeAddress =
  //     localStorage.getItem('Address') || 'Default Temple Address';
  //   const doc = new jsPDF();
  //   const pageWidth = doc.internal.pageSize.width;
  //   const pageHeight = doc.internal.pageSize.height;
  //   const headerHeight = 35;
  //   const footerHeight = 8;
  //   const lineHeight = 8;
  //   const tableHeaderFontSize = 11;
  //   const contentFontSize = 8;
  //   const currentDate = new Date().toLocaleDateString();

  //   const maxColumnWidths = [20, 55, 40, 25, 20, 15, 15]; // Column widths for each column
  //   const headers = [
  //     'Bill No.',
  //     'VAZHIPAD',
  //     'NAME',
  //     'STAR',
  //     'ENNAM',
  //     'RATE',
  //     'TOTAL',
  //   ];

  //   let y = headerHeight;
  //   let grandTotalRate = 0;
  //   let grandTotalAmount = 0;
  //   this.http
  //     .get('assets/fonts/malayalam/NotoSansMalayalam-Regular.ttf', {
  //       responseType: 'arraybuffer',
  //     })
  //     .subscribe(
  //       (fontData) => {
  //         const doc = new jsPDF();

  //         // Convert ArrayBuffer to Base64
  //         const fontBase64 = btoa(
  //           String.fromCharCode(...new Uint8Array(fontData))
  //         );

  //         // Add the font to jsPDF
  //         doc.addFileToVFS('NotoSansMalayalam-Regular.ttf', fontBase64);
  //         doc.addFont(
  //           'NotoSansMalayalam-Regular.ttf',
  //           'NotoSansMalayalam',
  //           'normal'
  //         );

  //         // Set the custom font
  //         doc.setFont('NotoSansMalayalam');
  //         // Draw Header
  //         const drawHeader = () => {
  //           doc.setFontSize(12);
  //           doc.setFont('NotoSansMalayalam', 'bold');
  //           doc.text(templeName, pageWidth / 2, 12, { align: 'center' });
  //           doc.setFont('NotoSansMalayalam', 'normal');
  //           doc.setFontSize(10);
  //           doc.text(templeAddress, pageWidth / 2, 18, { align: 'center' });

  //           doc.setFontSize(10);
  //           doc.setFont('NotoSansMalayalam', 'bold');
  //           doc.text('MONEY-ORDER Transaction Report', pageWidth / 2, 27, {
  //             align: 'center',
  //           });

  //           // Add current date below the report title but above the table header
  //           doc.setFontSize(10);
  //           doc.setFont('NotoSansMalayalam', 'normal');
  //           doc.text(`${this.formatDateToDDMMYYYY(this.fromDate)} to ${this.formatDateToDDMMYYYY(this.toDate)}`, pageWidth / 2, 32, { align: "center" });

  //           doc.setLineWidth(0.5);
  //           doc.line(10, y, pageWidth - 10, y); // Line below header
  //           y += 3; // Space below the line
  //         };

  //         // Draw Footer
  //         const drawFooter = (pageNum: number) => {
  //           doc.setFontSize(10);
  //           doc.text(
  //             `Page ${pageNum}`,
  //             pageWidth / 2,
  //             pageHeight - footerHeight / 2,
  //             { align: 'center' }
  //           );
  //         };

  //         // Add Table Header
  //         const drawTableHeader = () => {
  //           doc.setFontSize(tableHeaderFontSize);
  //           doc.setFont('NotoSansMalayalam', 'bold');
  //           let x = 10;
  //           headers.forEach((header, index) => {
  //             doc.text(header, x, y + 5);
  //             x += maxColumnWidths[index];
  //           });
  //           y += lineHeight;
  //           doc.setLineWidth(0.3);
  //           doc.setDrawColor(200, 200, 200); // Light gray color for grid lines
  //           doc.line(10, y, pageWidth - 10, y); // Line below the table header
  //           y += 2;
  //         };

  //         // Helper to Wrap Text
  //         const wrapText = (
  //           doc: jsPDF,
  //           text: string,
  //           maxWidth: number
  //         ): string[] => {
  //           const lines = doc.splitTextToSize(text, maxWidth);
  //           return lines;
  //         };

  //         // Initialize PDF
  //         drawHeader();
  //         drawFooter(1);
  //         drawTableHeader();

  //         let pageNum = 1;

  //         // Iterate over data and draw rows
  //         this.filteredData.forEach((row: any) => {
  //           const tableRow = [
  //             row.BillNo,
  //             wrapText(doc, row.Vazhipad, maxColumnWidths[1]), // Wrap Vazhipad
  //             wrapText(doc, row.Name, maxColumnWidths[2]), // Wrap Name
  //             wrapText(doc, row.Star, maxColumnWidths[3]),
  //             row.Qty,
  //             row.Rate.toFixed(2),
  //             row.Amount.toFixed(2),
  //           ];

  //           // Calculate the max height required for wrapped text in the row
  //           const rowHeight = Math.max(
  //             ...tableRow.map((cell, index) => {
  //               return Array.isArray(cell)
  //                 ? cell.length * contentFontSize
  //                 : lineHeight;
  //             })
  //           );

  //           // Check if a new page is needed
  //           if (y + rowHeight > pageHeight - footerHeight - 10) {
  //             doc.addPage();
  //             pageNum++;
  //             y = headerHeight + 5;
  //             drawHeader();
  //             drawFooter(pageNum);
  //             drawTableHeader();
  //           }

  //           let x = 10;

  //           // Draw each cell with normal font
  //           doc.setFont('NotoSansMalayalam', 'normal');
  //           doc.setFontSize(contentFontSize);

  //           tableRow.forEach((cell, index) => {
  //             if (Array.isArray(cell)) {
  //               // Handle wrapped text
  //               cell.forEach((line, lineIndex) => {
  //                 doc.text(line, x, y + 5 + lineIndex * contentFontSize);
  //               });
  //             } else {
  //               if (index === 5 || index === 6 || index === 4) {
  //                 // Align Rate and Total columns to the right
  //                 doc.text(
  //                   String(cell),
  //                   x + maxColumnWidths[index] - 2,
  //                   y + 5,
  //                   { align: 'right' }
  //                 );
  //               } else {
  //                 // Left-align other columns
  //                 doc.text(String(cell), x, y + 5);
  //               }
  //             }
  //             x += maxColumnWidths[index];
  //           });

  //           // Draw row grid lines
  //           doc.setLineWidth(0.3); // Light line width for grid
  //           doc.setDrawColor(200, 200, 200); // Light gray color
  //           doc.line(10, y, pageWidth - 10, y); // Line at the bottom of the row

  //           // Accumulate grand totals
  //           grandTotalRate += row.Rate;
  //           grandTotalAmount += row.Amount;

  //           y += rowHeight; // Move y position for the next row
  //         });

  //         // Add Grand Total row
  //         const grandTotalRow = [
  //           '',
  //           'Grand Total',
  //           '',
  //           '',
  //           '',
  //           '',
  //           grandTotalAmount.toFixed(2),
  //         ];

  //         let x = 10;
  //         doc.setFont('NotoSansMalayalam', 'bold');
  //         doc.setFontSize(contentFontSize +2);
  //         grandTotalRow.forEach((cell, index) => {
  //           if (index === 5 || index === 6) {
  //             // Align Rate and Total columns to the right
  //             doc.text(String(cell), x + maxColumnWidths[index] - 2, y + 5, {
  //               align: 'right',
  //             });
  //           } else {
  //             // Left-align other columns
  //             doc.text(String(cell), x, y + 5);
  //           }
  //           x += maxColumnWidths[index];
  //         });

  //         // Draw grid line after Grand Total
  //         doc.setLineWidth(0.3);
  //         doc.setDrawColor(200, 200, 200);
  //         doc.line(10, y, pageWidth - 10, y);

  //         y += lineHeight; // Move y position for the Grand Total row

  //         // Save PDF

  //         // doc.save('MoneyOrder_Transaction_Report.pdf');
  //         const pdfBlob = doc.output('blob');
  //         const pdfUrl = URL.createObjectURL(pdfBlob);
  //         window.open(pdfUrl, '_blank');
  //         // doc.save('vazhipad_report_with_header_footer.pdf');
  //       },
  //       (error: any) => {
  //         console.error('Error loading font:', error);
  //       }
  //     );
  // }


  getTotalAmount(): number {
    const entries = this.isPrinting ? this.filteredData : this.getPaginatedEntries(this.filteredData);
    return entries.reduce((sum, item) => sum + Number(item.Amount || 0), 0);
  }

  getAllTotalAmount(): number {
    return this.filteredData.reduce((sum, item) => sum + Number(item.Amount || 0), 0);
  }

  getCreditCollectTotalAmount(): number {
    return this.filteredCreditCollection.reduce((sum, item) => sum + item.Amount, 0);
  }
  getFeecollectionTotalAmount(): number {
    return this.filteredFeecollection.reduce((sum, item) => sum + item.Amount, 0);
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
  const rows: any[] = [];

  /* =====================================================
      REPORT HEADER
  ===================================================== */
  rows.push([this.templeName]);
  rows.push([this.templeAddress]);
  rows.push(['MONEY ORDER REPORT']);
  rows.push([
    `${this.formatDateToDDMMYYYY(this.fromDate)} to ${this.formatDateToDDMMYYYY(this.toDate)}`
  ]);
  rows.push([]);

  /* =====================================================
      SECTION TITLE
  ===================================================== */
  rows.push(['VAZHIPAD']);
  rows.push([]);

  /* =====================================================
      TABLE HEADER
  ===================================================== */
  rows.push([
    'Bill No',
    'Bill Date',
    'Counter',
    'Vazhipad',
    'Name',
    'Quantity',
    'Rate',
    'Amount'
  ]);

  /* =====================================================
      DATA ROWS
  ===================================================== */
  this.filteredData.forEach((item: any) => {

    rows.push([
      item.BillNo,
      item.BillDate,
      `${item.CounterId} (${item.UName})`,
      item.Vazhipad,
      [item.Name, item.Name2, item.Name3].filter(Boolean).join(', '),
      item.Qty,
      item.Rate,
      item.Amount
    ]);

  });

  /* =====================================================
      GRAND TOTAL
  ===================================================== */
  rows.push([]);
  rows.push([
    '',
    '',
    '',
    '',
    '',
    '',
    'Grand Total',
    this.getAllTotalAmount()
  ]);

  /* =====================================================
      CREATE SHEET
  ===================================================== */
  const worksheet = XLSX.utils.aoa_to_sheet(rows);

  worksheet['!cols'] = [
    { wch: 15 }, // Bill No
    { wch: 15 }, // Bill Date
    { wch: 22 }, // Counter
    { wch: 30 }, // Vazhipad
    { wch: 28 }, // Name
    { wch: 12 }, // Qty
    { wch: 12 }, // Rate
    { wch: 15 }  // Amount
  ];

  XLSX.utils.book_append_sheet(workbook, worksheet, 'Money Order');

  /* =====================================================
      SAVE FILE
  ===================================================== */
  const excelBuffer = XLSX.write(workbook, {
    bookType: 'xlsx',
    type: 'array'
  });

  const blob = new Blob([excelBuffer], {
    type:
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=UTF-8'
  });

  saveAs(
    blob,
    `Money_Order_Report_${this.fromDate}_to_${this.toDate}.xlsx`
  );
}
  
}
