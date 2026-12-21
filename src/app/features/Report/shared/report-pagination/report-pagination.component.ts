import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import {
  getPageRange,
  getTotalPagesCount,
  getVisiblePages,
} from '../../service/report-pagination.util';

@Component({
  selector: 'app-report-pagination',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="table-pagination-bar no-print" *ngIf="totalItems > 0">
      <div class="pagination-info">
        <span class="rows-label">Rows per page:</span>
        <select
          class="page-size-select"
          [value]="pageSize"
          (change)="onSizeSelect($any($event.target).value)"
          aria-label="Rows per page"
        >
          <option *ngFor="let opt of pageSizeOptions" [value]="opt">{{ opt }}</option>
        </select>
        <span class="pagination-divider">|</span>
        <span class="showing-label">
          Showing {{ range.start }}–{{ range.end }} of {{ totalItems }} records
        </span>
      </div>

      <div class="pagination-buttons">
        <button
          type="button"
          class="page-btn page-nav-btn"
          [disabled]="safeCurrentPage <= 1"
          (click)="emitPage(safeCurrentPage - 1)"
          aria-label="Previous Page"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="15 18 9 12 15 6"></polyline>
          </svg>
        </button>

        <button
          *ngFor="let p of visiblePages"
          type="button"
          class="page-btn page-num-btn"
          [class.active]="p === safeCurrentPage"
          (click)="emitPage(p)"
        >
          {{ p }}
        </button>

        <button
          type="button"
          class="page-btn page-nav-btn"
          [disabled]="safeCurrentPage >= totalPages"
          (click)="emitPage(safeCurrentPage + 1)"
          aria-label="Next Page"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="9 18 15 12 9 6"></polyline>
          </svg>
        </button>
      </div>
    </div>
  `,
  styles: [`
    .table-pagination-bar {
      width: 100%;
      max-width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      background: #ffffff;
      padding: 7px 14px;
      margin: 12px 0;
      box-sizing: border-box;
      gap: 10px;
      flex-wrap: wrap;
    }
    .pagination-info {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 12px;
      color: #475569;
      flex-wrap: wrap;
    }
    .rows-label {
      color: #475569;
      font-size: 12px;
    }
    .page-size-select {
      border: 1px solid #cbd5e1;
      border-radius: 4px;
      padding: 2px 6px;
      font-size: 12px;
      font-weight: 600;
      color: #0f172a;
      background: #ffffff;
      cursor: pointer;
      outline: none;
    }
    .pagination-divider {
      color: #cbd5e1;
      margin: 0 4px;
    }
    .showing-label {
      font-size: 12px;
      color: #475569;
    }
    .pagination-buttons {
      display: flex;
      align-items: center;
      gap: 4px;
      flex-wrap: wrap;
    }
    .page-btn {
      min-width: 26px;
      height: 26px;
      border-radius: 6px;
      border: 1px solid #e2e8f0;
      background: #ffffff;
      color: #334155;
      font-size: 12px;
      font-weight: 600;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      padding: 0 6px;
      transition: all 0.15s ease;
    }
    .page-btn:hover:not(:disabled):not(.active) {
      background: #f8fafc;
      border-color: #cbd5e1;
    }
    .page-btn.active {
      background: #0d47a1;
      border-color: #0d47a1;
      color: #ffffff;
    }
    .page-btn:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }
    .page-nav-btn svg {
      width: 14px;
      height: 14px;
    }
    @media print {
      .table-pagination-bar,
      .no-print {
        display: none !important;
      }
    }
  `],
})
export class ReportPaginationComponent {
  @Input() totalItems = 0;
  @Input() currentPage = 1;
  @Input() pageSize = 10;
  @Input() pageSizeOptions: number[] = [10, 25, 50, 100, 200, 500];

  @Output() pageChange = new EventEmitter<number>();
  @Output() pageSizeChange = new EventEmitter<number>();

  get totalPages(): number {
    return getTotalPagesCount(this.totalItems, this.pageSize);
  }

  get safeCurrentPage(): number {
    return Math.min(Math.max(1, Number(this.currentPage) || 1), this.totalPages);
  }

  get visiblePages(): number[] {
    return getVisiblePages(this.totalPages, this.safeCurrentPage, 5);
  }

  get range(): { start: number; end: number } {
    return getPageRange(this.totalItems, this.safeCurrentPage, this.pageSize);
  }

  emitPage(page: number): void {
    const clamped = Math.min(Math.max(1, Number(page) || 1), this.totalPages);
    if (clamped !== this.safeCurrentPage) {
      this.pageChange.emit(clamped);
    }
  }

  onSizeSelect(value: string | number): void {
    const nextSize = Number(value) || 10;
    this.pageSizeChange.emit(nextSize);
  }
}
