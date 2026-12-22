import { CommonModule } from '@angular/common';
import { Component, ElementRef, EventEmitter, HostListener, Input, Output } from '@angular/core';

export interface ReportColumnOption {
  key: string;
  label: string;
}

export function initColumnState(columnList: ReportColumnOption[], initialHidden: string[] = []): Record<string, boolean> {
  const hidden = new Set(initialHidden);
  const state: Record<string, boolean> = {};
  for (const col of columnList) {
    state[col.key] = !hidden.has(col.key);
  }
  return state;
}

export function toggleColumnKey(columns: Record<string, boolean>, key: string): void {
  const visibleCount = Object.values(columns).filter(Boolean).length;
  if (columns[key] && visibleCount <= 1) {
    return;
  }
  columns[key] = !columns[key];
}

export function countVisibleKeys(columns: Record<string, boolean>, keys: string[]): number {
  return keys.filter((k) => !!columns[k]).length;
}

@Component({
  selector: 'app-report-column-picker',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="column-picker-wrapper no-print" [class.table-variant]="variant === 'table'">
      <button
        type="button"
        class="columns-btn"
        [class.has-custom]="!!customTag"
        (click)="toggleDropdown($event)"
        title="Show or hide table columns"
      >
        <svg class="columns-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
          <line x1="9" y1="3" x2="9" y2="21"></line>
          <line x1="15" y1="3" x2="15" y2="21"></line>
        </svg>
        <span class="columns-btn-text">{{ buttonLabel }} ({{ visibleCount }}/{{ columnList.length }})</span>
        <span *ngIf="customTag" class="custom-tag">{{ customTag }}</span>
        <svg class="chevron-icon" [class.rotated]="showDropdown" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="6 9 12 15 18 9"></polyline>
        </svg>
      </button>

      <div class="column-menu-dropdown" *ngIf="showDropdown" (click)="$event.stopPropagation()">
        <div class="column-dropdown-header">
          <span class="column-dropdown-title">{{ headerTitle }}</span>
          <button *ngIf="resetLabel" type="button" class="reset-btn" (click)="onResetClick($event)">
            {{ resetLabel }}
          </button>
        </div>
        <div class="column-dropdown-body">
          <label class="column-menu-item" *ngFor="let col of columnList">
            <input
              type="checkbox"
              [checked]="!!columns[col.key]"
              (change)="onToggle(col.key)"
            />
            <span>{{ col.label }}</span>
          </label>
        </div>
      </div>
    </div>
  `,
  styles: [`
    :host {
      display: inline-flex;
      align-items: center;
      position: relative;
      vertical-align: middle;
    }

    .column-picker-wrapper {
      position: relative;
      display: inline-flex !important;
      align-items: center;
    }

    .column-picker-wrapper .columns-btn {
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
      gap: 7px !important;
      padding: 6px 12px !important;
      margin: 0 !important;
      width: auto !important;
      min-width: 0 !important;
      height: 36px !important;
      background: #ffffff !important;
      background-image: none !important;
      border: 1px solid #d1d5db !important;
      border-radius: 8px !important;
      font-size: 13px !important;
      font-weight: 500 !important;
      color: #374151 !important;
      cursor: pointer !important;
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04) !important;
      transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1) !important;
      white-space: nowrap !important;
      line-height: 1.2 !important;
    }

    .column-picker-wrapper .columns-btn:hover {
      background: #f9fafb !important;
      background-image: none !important;
      border-color: #9ca3af !important;
      color: #111827 !important;
      box-shadow: 0 2px 4px rgba(0, 0, 0, 0.06) !important;
      transform: none !important;
    }

    .column-picker-wrapper.table-variant .columns-btn {
      height: 30px !important;
      padding: 4px 10px !important;
      font-size: 12px !important;
    }

    .columns-icon {
      width: 15px;
      height: 15px;
      color: #6b7280;
      flex-shrink: 0;
    }

    .column-picker-wrapper .columns-btn:hover .columns-icon {
      color: #374151;
    }

    .columns-btn-text {
      letter-spacing: -0.01em;
      color: #374151 !important;
    }

    .chevron-icon {
      width: 14px;
      height: 14px;
      color: #9ca3af;
      transition: transform 0.2s ease;
      flex-shrink: 0;
    }

    .chevron-icon.rotated {
      transform: rotate(180deg);
    }

    .custom-tag {
      display: inline-block;
      padding: 1px 6px;
      font-size: 10px;
      font-weight: 600;
      border-radius: 999px;
      background: #e0f2fe;
      color: #0369a1;
    }

    .column-menu-dropdown {
      position: absolute;
      right: 0;
      top: calc(100% + 6px);
      background: #ffffff;
      border: 1px solid #e5e7eb;
      border-radius: 10px;
      box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.12), 0 4px 10px -2px rgba(0, 0, 0, 0.06);
      z-index: 1200;
      min-width: 215px;
      text-align: left;
      overflow: hidden;
      animation: colDropdownFadeIn 0.15s ease-out;
    }

    @keyframes colDropdownFadeIn {
      from {
        opacity: 0;
        transform: translateY(-4px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    .column-dropdown-header {
      padding: 9px 14px;
      background: #f9fafb;
      border-bottom: 1px solid #f3f4f6;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .column-dropdown-title {
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #6b7280;
    }

    .column-picker-wrapper .reset-btn {
      background: transparent !important;
      background-image: none !important;
      border: none !important;
      padding: 2px 6px !important;
      margin: 0 !important;
      height: auto !important;
      width: auto !important;
      box-shadow: none !important;
      font-size: 11px !important;
      font-weight: 600 !important;
      color: #0f766e !important;
      cursor: pointer !important;
      border-radius: 4px !important;
    }

    .column-picker-wrapper .reset-btn:hover {
      background: #ecfeff !important;
    }

    .column-dropdown-body {
      padding: 6px;
      max-height: 290px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .column-menu-item {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 7px 10px;
      border-radius: 6px;
      font-size: 13px;
      font-weight: 500;
      color: #374151;
      cursor: pointer;
      user-select: none;
      transition: background-color 0.15s ease, color 0.15s ease;
      margin: 0;
    }

    .column-menu-item:hover {
      background-color: #f3f4f6;
      color: #111827;
    }

    .column-menu-item input[type="checkbox"] {
      width: 15px;
      height: 15px;
      cursor: pointer;
      accent-color: #0f766e;
      border-radius: 4px;
      flex-shrink: 0;
      margin: 0;
    }

    @media print {
      :host,
      .column-picker-wrapper,
      .column-picker-wrapper.table-variant .columns-btn,
      .column-picker-wrapper .columns-btn,
      .columns-btn,
      .column-menu-dropdown {
        display: none !important;
      }
    }
  `]
})
export class ReportColumnPickerComponent {
  @Input() columnList: ReportColumnOption[] = [];
  @Input() columns: Record<string, boolean> = {};
  @Input() buttonLabel = 'Columns';
  @Input() headerTitle = 'Show / Hide Columns';
  @Input() resetLabel = '';
  @Input() customTag = '';
  @Input() variant: 'toolbar' | 'table' = 'toolbar';

  @Output() columnToggle = new EventEmitter<string>();
  @Output() resetColumns = new EventEmitter<void>();

  showDropdown = false;

  constructor(private elementRef: ElementRef<HTMLElement>) {}

  get visibleCount(): number {
    return this.columnList.filter((col) => !!this.columns[col.key]).length;
  }

  toggleDropdown(event: MouseEvent): void {
    event.stopPropagation();
    this.showDropdown = !this.showDropdown;
  }

  onToggle(key: string): void {
    this.columnToggle.emit(key);
  }

  onResetClick(event: MouseEvent): void {
    event.stopPropagation();
    this.resetColumns.emit();
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.elementRef.nativeElement.contains(event.target as Node)) {
      this.showDropdown = false;
    }
  }
}
