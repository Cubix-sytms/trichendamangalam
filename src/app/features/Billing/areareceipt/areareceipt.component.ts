import { ReportService } from './../../Report/service/report.service';
import { TranslateService } from '@ngx-translate/core';
import Swal, { SweetAlertIcon } from 'sweetalert2';
import {
  Component,
  ElementRef,
  HostListener,
  OnInit,
  QueryList,
  ViewChild,
  ViewChildren,
  inject,
} from '@angular/core';
import { MatInputModule } from '@angular/material/input';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatIconModule } from '@angular/material/icon';
import { DatePipe, formatDate } from '@angular/common';
import { UpperCaseDirective } from '../../../shared/directives/upper-case.directive';
import {
  AbstractControl,
  FormArray,
  FormBuilder,
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { CommonModule } from '@angular/common';
import {
  MatAutocomplete,
  MatAutocompleteModule,
  MatAutocompleteSelectedEvent,
  MatAutocompleteTrigger,
} from '@angular/material/autocomplete';
import { MatTableModule } from '@angular/material/table';
import { MatRadioModule } from '@angular/material/radio';

import { MasterService } from '../../../services/master/master.service';
import { TotalAmountService } from '../../../shared/service/total-amount.service';
import {
  Observable,
  Subscription,
  catchError,
  forkJoin,
  map,
  of,
  startWith,
} from 'rxjs';
import { MatDialog } from '@angular/material/dialog';
import { MultidayitemsComponent } from '../multidayitems/multidayitems.component';
import { MultidaybookeddetailsComponent } from '../multidaybookeddetails/multidaybookeddetails.component';
import { NumberDirective } from '../../../shared/directives/number/number.directive';
import { ReceiptPrintService } from '../../../shared/service/receipt-print.service';
import { ConfirmationDialogComponent } from '../../../shared/component/confirmation-dialog/confirmation-dialog.component';
import { Router } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { BillingViaMobilenumberComponent } from '../billing-via-mobilenumber/billing-via-mobilenumber.component';
import { CalendarComponent } from '../calendar/calendar.component';
import { NameTransliterationDirective } from '../../../shared/directives/name-transliteration.directive';
import { consolidateReceiptItems } from '../../../shared/utils/receipt-print.utils';

@Component({
  selector: 'app-areareceipt',
  standalone: true,
  imports: [
    MatTableModule,
    MatCheckboxModule,
    CommonModule,
    MatInputModule,
    MatAutocompleteModule,
    FormsModule,
    ReactiveFormsModule,
    MatIconModule,
    MatRadioModule,
    UpperCaseDirective,
    TranslateModule,
    NumberDirective,
    NameTransliterationDirective,
  ],
  templateUrl: './areareceipt.component.html',
  styleUrl: './areareceipt.component.css',
  providers: [DatePipe],
})
export class AreareceiptComponent implements OnInit {
  nameEntryLanguage: 'en' | 'ml' | 'hi' = 'ml';
  multiNameEntryLanguage: 'en' | 'ml' | 'hi' = 'ml';
  form: FormGroup;
  row: FormArray;
  filteredOptions: any[] = [];
  filteredCodeOptions: any[] = [];
  starFilteredOption: any[] = [];
  prathistaFilteredOption: any[] = [];
  nakshatham: any[] = [];
  VMList: any[] = [];
  totalAmount: number = 0;
  autoCompleteFields: MatAutocomplete[] = [];
  clickReceived = false;
  today: Date;
  currentDate = new Date();
  prathishtaOptions: any[] = [];
  tomorrowDate: Date;
  dateToSet: string | null;
  singleMultiSelection: string[] = []; // To hold the radio button values
  multidayBooking: any[] = [];
  isDataSaved: boolean = false;
  indexForAutoComplete: number;
  printData: any;
  translatedVazhipad: string;
  seasonalDates: { fromDate: any; toDate: any } | null = null;
  allowedDays: number[] = [];
  filteredVazhipadTimeOptions: any[][] = [];
  readonlyDate: boolean = false;
  nearestAllowedDate: any;
  filteredStarOptions: Observable<string[]>;
  billNumberFormatDate: string;
  lockTableLastbillNumber: number;
  generatedCurrentBillnumber: string;
  selectedVazhipadItem: any;
  CounterId: string | null;
  cancelFlag: boolean = false;
  nameStarArray: any[];
  singleorMultiDay: boolean;
  input1 = '';
  input2 = '';
  input3 = '';
  timeSlots: string[] = [];
  autofilledRows: Set<FormGroup> = new Set<FormGroup>();
  private prathishtaSubRows: WeakSet<FormGroup> = new WeakSet<FormGroup>();
  @ViewChildren('nameInput') nameInputs!: QueryList<ElementRef>;
  @ViewChild('firstInput') firstInputElement!: ElementRef;
  @ViewChildren('inputRef') inputRefs: QueryList<ElementRef>;
  lang: string | null;
  role: string | null;
  selectedStarData: any;
  lastEnterTime = 0; // Variable to track the time of the last Enter press
  doubleEnterThreshold = 500; // Time threshold in milliseconds to consider as double press
  starAutocompleteEnabled: { [index: number]: boolean } = {};
  @ViewChild('vTimeSelect', { static: false }) vTimeSelect!: ElementRef;
  private mobileSubscription: Subscription = new Subscription();

  devoteeSearchMobileNumber: string | null;
  private subscription: Subscription;
  private masterservice = inject(MasterService);
  private eventService = inject(TotalAmountService);
  // Compact SweetAlert2 messages; existing notification call sites are unchanged.
  private notification = {
    success: (message: unknown, title?: string) => {
      const messageText = String(message ?? '');
      const validationMessage = /^(please|invalid|enter |rate cannot|rate cant|should |.* is required\.)/i.test(messageText);
      this.showSmallAlert(validationMessage ? 'warning' : 'success', messageText, title);
    },
    error: (message: unknown, title?: string) => {
      this.showSmallAlert('error', String(message ?? ''), title);
    },
  };

  private showSmallAlert(icon: SweetAlertIcon, message: string, title?: string): void {
    void Swal.fire({
      icon,
      title: title || (icon === 'error' ? 'Error' : icon === 'warning' ? 'Attention' : 'Success'),
      text: message,
      width: 350,
      padding: '1rem',
      confirmButtonText: 'OK',
      confirmButtonColor: '#135796',
      buttonsStyling: true,
      heightAuto: false,
      scrollbarPadding: false,
      backdrop: 'rgba(14, 30, 53, 0.35)',
      showClass: { popup: 'swal2-show' },
      hideClass: { popup: 'swal2-hide' },
    });
  }
  private receiptPrintService = inject(ReceiptPrintService);
  private reportService = inject(ReportService);

  constructor(
    private fb: FormBuilder,
    public dialog: MatDialog,
    private datePipe: DatePipe,
    private router: Router,
    private ts: TranslateService,
  ) {
    this.CounterId = localStorage.getItem('counterId');
    this.role = localStorage.getItem('Role');
    this.billNumberFormatDate = this.getCurrentDateMMYY();
    this.lang = localStorage.getItem('Language') || 'en';
    const userLang = navigator.language || 'en';
    const languageCode = userLang.split('-')[0];
    this.ts.setDefaultLang(languageCode);
    this.ts.use(this.lang || 'en');
    this.form = this.fb.group({
      vazhipadinfo: this.fb.array([]),
    });
    this.generateTimeSlots();
  }

  ngOnInit(): void {
    this.getAllvazhipad();
    this.getNakshthram();
    // this.addRow(0);
    this.dateToSet = this.datePipe.transform(this.tomorrowDate, 'yyyy-MM-dd');
    this.subscription = this.eventService.clickEvent$.subscribe(() => {
      this.clickReceived = true;
      // Handle the event here
      this.eventService.setSecondComponentData(this.form.getRawValue());
      const combinedData = this.eventService.getAllData();
      // this.sendDataToApi(combinedData);
      this.sendDataToApi(combinedData);
    });

    // this.receiptPrintService.mobileNumber$.subscribe((data: any) => {
    //   this.devoteeSearchMobileNumber = data?.mobile;
    //   if (this.devoteeSearchMobileNumber) {
    //     this.openBillingDialog(data);
    //   }
    //   // else{
    //   //   this.notification.error("Please enter valid Mobile number and try again")
    //   // }
    // });

    this.mobileSubscription = this.receiptPrintService.mobileNumber$.subscribe(
      (data: any) => {
        this.devoteeSearchMobileNumber = data?.mobile;
        if (this.devoteeSearchMobileNumber) {
          // console.log(data, 'check data movbile number values 456');
          this.openBillingDialog(data);

          this.receiptPrintService.clearMobileNumber();
        }
        // else{
        //   this.notification.error("Please enter valid Mobile number and try again")
        // }
      },
    );

    this.loadRebillData()
  }

  ngOnDestroy() {
    // Prevent memory leaks
    if (this.subscription) {
      this.subscription.unsubscribe();
    }
  }

  onBack() {
    this.router.navigate(['/front']);
  }

  createRow(): FormGroup {
    const row = this.fb.group({
      Slno: [''],
      TokenNo: [''],
      Vazhipad: ['', [Validators.required, this.vazhipadValidator.bind(this)]],
      Vazhid: [''],
      VM_Code: [''],
      Name: ['', [Validators.required]],
      Star: ['28', [Validators.required]],
      Prethista: ['', [Validators.required]],
      Qty: [1, [Validators.required]],
      Rate: [
        '',
        [
          Validators.required,
          Validators.pattern('^[0-9]+$'),
          this.zeroRateValidator,
        ],
      ],
      Amount: [''],
      VazhipadDate: ['', [Validators.required, this.minDateValidator()]],
      TotalAmt: [this.totalAmount],
      VTime: ['0', [Validators.required]],
      Name2: [''],
      Star2: [''],
      Postal: ['0'],
      PMid: ['1'],
      VM_SingleReceipt: ['N'],
      SingleReceipt: ['N'],
      Mday: [''],
      NalBy: [''],
      Mmonth: [''],
      starName: ['OM'],
      FromDate: [''],
      ToDate: [''],
      SearchBy: [''],
      toDate: [{ disabled: true, value: '' }],
      multiname: [{ disabled: true, value: '' }],
      booking: [{ disabled: true, value: '' }],
      ratechange: [{ disabled: true, value: '' }],
      allowedDays: this.fb.array([]),
      VM_Receipt: [{ disabled: true, value: '' }],
      Mattinagal: [{ disabled: true, value: '' }],
      VM_TimeSlot: [{ disabled: true, value: '' }],
      VM_Token: [{ disabled: true, value: '' }],
      dateToSet: [''],
      noOfLimit: [''],
      maxLimit: [0],
      alreadyBooked: [0],
      errorMessage: [''],
      Remarks: [''],
      seasonalDates: this.fb.group({
        fromDate: [''],
        toDate: [''],
      }),
      blockingDates: this.fb.group({
        dates: this.fb.array([]),
      }),
    });
    row.get('Qty')?.valueChanges.subscribe(() => this.updateAmount(row));
    row.get('Rate')?.valueChanges.subscribe(() => this.updateAmount(row));
    row.get('VazhipadDate')?.valueChanges.subscribe(() => {
      this.checkVazhipadDate(row);
      // this.validateAllVazhipadQty();
    });
    return row;
  }

  get vazhipadinfo(): FormArray {
    return this.form.get('vazhipadinfo') as FormArray;
  }

  checkVazhipadDate(row: FormGroup) {
    // Retrieve values from the form
    const vazhipadDateStr = row.get('VazhipadDate')?.value;
    const fromDateStr = row.get('seasonalDates.fromDate')?.value;
    const toDateStr = row.get('seasonalDates.toDate')?.value;
    const blockingDatesArray = row.get('blockingDates.dates')?.value || [];
    const allowedDaysArray: string[] = row.get('allowedDays')?.value || [];
    if (fromDateStr && toDateStr) {
      // Convert string dates to Date objects
      const vazhipadDate = vazhipadDateStr ? new Date(vazhipadDateStr) : null;
      const fromDate = fromDateStr ? new Date(fromDateStr) : null;
      const toDate = toDateStr ? new Date(toDateStr) : null;

      // Validate date ranges
      if (vazhipadDate && fromDate && toDate) {
        if (vazhipadDate < fromDate || vazhipadDate > toDate) {
          row.get('VazhipadDate')?.setErrors({ invalidDateRange: true });
          this.notification.error(
            `Vazhipad date must be within ${fromDate.toISOString().split('T')[0]
            } - ${toDate.toISOString().split('T')[0]}`,
          );
        } else {
          row.get('VazhipadDate')?.setErrors(null);
        }
      } else {
        row.get('VazhipadDate')?.setErrors({ invalidDateRange: true });
      }
    } else if (vazhipadDateStr && blockingDatesArray.length > 0) {
      const vazhipadDate = vazhipadDateStr ? new Date(vazhipadDateStr) : null;
      const formattedVazhipadDate = this.datePipe.transform(
        vazhipadDateStr,
        'yyyy-MM-dd',
      );

      if (blockingDatesArray.includes(formattedVazhipadDate)) {
        row.get('VazhipadDate')?.setErrors({ invalidBlockedDate: true });
        this.notification.error(
          `The selected Vazhipad date (${formattedVazhipadDate}) is blocked.`,
        );
      } else {
        row.get('VazhipadDate')?.setErrors(null);
      }
    } else if (vazhipadDateStr && allowedDaysArray.length > 0) {
      const vazhipadDate = new Date(vazhipadDateStr);

      // Get the day name of the selected date
      const dayNames = [
        'Sunday',
        'Monday',
        'Tuesday',
        'Wednesday',
        'Thursday',
        'Friday',
        'Saturday',
      ];
      const selectedDayName = dayNames[vazhipadDate.getDay()];

      // Check if selected day is in allowedDaysArray
      if (allowedDaysArray.includes(selectedDayName)) {
        row.get('VazhipadDate')?.setErrors(null);
      } else {
        row.get('VazhipadDate')?.setErrors({ invalidDay: true });
        this.notification.error(
          `The selected Vazhipad date (${vazhipadDateStr}) falls on ${selectedDayName}, which is not allowed.`,
        );
      }
    }
  }

  zeroRateValidator(control: AbstractControl): ValidationErrors | null {
    const rate = control.value;
    if (rate === 0) {
      return { zeroRate: true };
    }
    return null;
  }

  selectText(event: FocusEvent): void {
    const inputField = event.target as HTMLInputElement;
    if (inputField && inputField.value && inputField.value.trim().length > 0) {
      setTimeout(() => {
        inputField.select();
      }, 0);
    }
  }

  focusAndSelectName(index: number): void {
    setTimeout(() => {
      const nameInput = document.getElementById(`Name-${index}`) as HTMLInputElement;
      if (nameInput) {
        document
          .querySelectorAll(`#row-${index} .highlighted`)
          .forEach((el) => el.classList.remove('highlighted'));
        nameInput.classList.add('highlighted');
        nameInput.focus();
        nameInput.select();
      }
    }, 100);
  }

  addRow(index: number): void {
    if (index === -1 && this.vazhipadinfo.length === 0) {
      this.vazhipadinfo.push(this.createRow());
      this.setupAutocomplete(0);
      this.setupStarAutocomplete(0);
      this.updateTotalAmount();
      this.focusOnNewRow(0);
      return;
    }
    this.indexForAutoComplete = index;
    if (
      this.vazhipadinfo.length > 0 &&
      !this.vazhipadinfo.at(this.vazhipadinfo.length - 1).valid
    ) {
      for (let i = 0; i < this.vazhipadinfo.length; i++) {
        const row = this.vazhipadinfo.at(i) as FormGroup;
        // const row = this.vazhipadinfo.at(index) as FormGroup;

        if (row.invalid) {
          if (row.get('Vazhipad')?.errors?.['required']) {
            this.notification.success('Please select a vazhipad');
          } else if (row.get('Vazhipad')?.errors?.['invalidVazhipad']) {
            this.notification.success('Please select a Valid vazhipad');
          } else if (row.get('Name')?.errors?.['required']) {
            this.notification.success('Please enter the Name');
          } else if (row.get('Star')?.errors?.['required']) {
            this.notification.success('Please select a Star');
          } else if (row.get('Prethista')?.errors?.['required']) {
            this.notification.success('Please select a Prethista');
          } else if (row.get('Qty')?.errors?.['required']) {
            this.notification.success('Please select a Qty');
          } else if (row.get('Rate')?.errors?.['required']) {
            this.notification.success('Please select a Rate');
          } else if (row.get('Rate')?.errors?.['pattern']) {
            this.notification.success('Enter a valid rate');
          } else if (row.get('Rate')?.errors?.['zeroRate']) {
            this.notification.success('Rate cannot be zero');
          } else if (row.get('VazhipadDate')?.errors?.['required']) {
            this.notification.success('Please select a VazhipadDate');
          } else if (row.get('VazhipadDate')?.errors?.['minDate']) {
            this.notification.success('Vazhipad date cannot be in the past');
          }

          return; // Stop adding new row if current row is invalid
        }
      }
    }

    const sourceRow =
      index >= 0 && index < this.vazhipadinfo.length
        ? (this.vazhipadinfo.at(index) as FormGroup)
        : (this.vazhipadinfo.at(this.vazhipadinfo.length - 1) as FormGroup);
    const prevName = sourceRow?.get('Name')?.value || '';
    const prevStar = sourceRow?.get('Star')?.value || '';
    const prevStarName =
      sourceRow?.get('starName')?.value ||
      (prevStar ? this.getStarbyId(prevStar) : '');

    const prevVazhipad = sourceRow?.get('Vazhipad')?.value || '';
    const prevVazhid = sourceRow?.get('Vazhid')?.value || '';
    const prevVMCode = sourceRow?.get('VM_Code')?.value || '';
    const prevRate = sourceRow?.get('Rate')?.value ?? '';
    const prevPrethista = sourceRow?.get('Prethista')?.value || '';
    const prevPMid = sourceRow?.get('PMid')?.value || '';
    const prevVazhipadDate = sourceRow?.get('VazhipadDate')?.value || '';
    const prevVTime = sourceRow?.get('VTime')?.value ?? '0';
    const prevSingle = sourceRow?.get('SingleReceipt')?.value || 'N';
    const prevVMSingle = sourceRow?.get('VM_SingleReceipt')?.value || 'N';
    const prevVMToken = sourceRow?.get('VM_Token')?.value || 'N';

    const newRow = this.createRow();
    if (prevName && typeof prevName === 'string' && prevName.trim() !== '') {
      newRow.patchValue({
        Name: prevName,
        Star: prevStar || '28',
        starName: prevStarName || (prevStar ? this.getStarbyId(prevStar) : 'OM'),
      });
      this.autofilledRows.add(newRow);
    }

    if (prevVazhipad && typeof prevVazhipad === 'string' && prevVazhipad.trim() !== '') {
      const rateNum = (prevRate !== '' && prevRate !== null && prevRate !== undefined) ? Number(prevRate) : 0;
      newRow.patchValue({
        Vazhipad: prevVazhipad,
        Vazhid: prevVazhid,
        VM_Code: prevVMCode,
        Rate: prevRate,
        Amount: rateNum * (newRow.get('Qty')?.value || 1),
        Prethista: prevPrethista,
        PMid: prevPMid,
        VazhipadDate: prevVazhipadDate,
        VTime: prevVTime,
        SingleReceipt: prevSingle,
        VM_SingleReceipt: prevVMSingle,
        VM_Token: prevVMToken,
      });
    }

    this.vazhipadinfo.insert(index + 1, newRow);
    this.prathishtaOptions.splice(
      index + 1,
      0,
      this.prathishtaOptions && this.prathishtaOptions[index]
        ? [...this.prathishtaOptions[index]]
        : [],
    );
    this.setupAutocomplete(index + 1);
    this.setupStarAutocomplete(index + 1);

    if (prevVazhipad && typeof prevVazhipad === 'string' && prevVazhipad.trim() !== '') {
      this.triggerVazhipadSelection(prevVazhipad, index + 1);
      if (prevPrethista) {
        newRow.get('Prethista')?.setValue(prevPrethista);
      }
      if (prevPMid) {
        newRow.get('PMid')?.setValue(prevPMid);
      }
      if (prevVazhipadDate) {
        newRow.get('VazhipadDate')?.setValue(prevVazhipadDate);
      }
    }

    this.updateTotalAmount();
    this.focusOnNewRow(index + 1);
  }

  focusOnNewRow(index: number = this.vazhipadinfo.length - 1): void {
    // Wait until Angular has rendered the inserted row and updated the input query.
    setTimeout(() => {
      const input = this.nameInputs.get(index)?.nativeElement as HTMLInputElement | undefined;
      if (input) {
        input.closest('tr')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        input.focus({ preventScroll: true });
        input.select();
      }
    }, 0);
  }

  isRowNameAutofilled(index: number): boolean {
    const row = this.vazhipadinfo.at(index) as FormGroup;
    return !!row && this.autofilledRows.has(row);
  }

  onNameInput(index: number): void {
    const row = this.vazhipadinfo.at(index) as FormGroup;
    if (row && this.autofilledRows.has(row)) {
      this.autofilledRows.delete(row);
      const inputEl = document.getElementById(`Name-${index}`) as HTMLInputElement;
      if (inputEl) {
        inputEl.removeAttribute('data-autofilled');
      }
    }
  }

  onNameKeyDown(event: KeyboardEvent, index: number): void {
    const row = this.vazhipadinfo.at(index) as FormGroup;
    const prevRow = index > 0 ? (this.vazhipadinfo.at(index - 1) as FormGroup) : null;
    const prevName = prevRow?.get('Name')?.value?.trim();
    const currentName = row?.get('Name')?.value?.trim();

    const isAutofilled =
      row &&
      (this.autofilledRows.has(row) ||
        (index > 0 && currentName && currentName === prevName));

    if ((event.key === ' ' || event.code === 'Space') && isAutofilled) {
      event.preventDefault();
      event.stopPropagation();
      if (row) {
        this.autofilledRows.delete(row);
        row.get('Name')?.setValue('');
        row.get('Star')?.setValue('');
        row.get('starName')?.setValue('');
      }
      const nameInputEl = document.getElementById(`Name-${index}`) as HTMLInputElement;
      if (nameInputEl) {
        nameInputEl.value = '';
        nameInputEl.removeAttribute('data-autofilled');
        nameInputEl.dispatchEvent(new Event('input', { bubbles: true }));
      }
      const starInputEl = document.getElementById(`starName-${index}`) as HTMLInputElement;
      if (starInputEl) {
        starInputEl.value = '';
        starInputEl.dispatchEvent(new Event('input', { bubbles: true }));
      }
      return;
    }

    if (
      event.key !== ' ' &&
      event.key !== 'Enter' &&
      event.key !== 'Tab' &&
      event.key !== 'Shift' &&
      event.key !== 'Control' &&
      event.key !== 'Alt' &&
      !event.key.startsWith('Arrow')
    ) {
      if (row && this.autofilledRows.has(row)) {
        this.autofilledRows.delete(row);
        const inputEl = document.getElementById(`Name-${index}`) as HTMLInputElement;
        if (inputEl) {
          inputEl.removeAttribute('data-autofilled');
        }
      }
    }

    this.navigateToNext(event, index, 'starName');
  }

  removeRow(index: number) {
    if (this.vazhipadinfo.length > 1) {
      const rowToRemove = this.vazhipadinfo.at(index) as FormGroup;
      if (rowToRemove) {
        this.autofilledRows.delete(rowToRemove);
      }
      this.vazhipadinfo.removeAt(index);
      this.prathishtaOptions.splice(index, 1);
      this.updateTotalAmount();
      // this.updateSlno();
      this.notification.success('Data deleted successfully');
      this.setupAutocomplete(this.indexForAutoComplete);
      this.setupStarAutocomplete(this.indexForAutoComplete);
      this.removeMultidayData(index);
    } else {
      this.resetForm();
      this.removeMultidayData(index);
    }
  }

  removeMultidayData(index: number): void {
    if (index >= 0 && index < this.multidayBooking.length) {
      this.multidayBooking.splice(index, 1);
      // this.notification.success("Multiday booking data deleted successfully");
    }
  }

  // formatting date in dd-mm-yyyy
  dateFormat(date: Date): any {
    return this.datePipe.transform(date, 'dd-MM-yyyy') || '';
  }

  minDateValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      if (!control.value) return null;

      const enteredDate = new Date(control.value);
      const today = new Date();

      // Reset time for accurate date-only comparison
      today.setHours(0, 0, 0, 0);
      enteredDate.setHours(0, 0, 0, 0);

      return enteredDate >= today ? null : { minDate: true };
    };
  }

  isValidVazhipad(value: string | null | undefined): boolean {
    return !!this.findVazhipadByName(value);
  }

  onVazhipadKeyDown(
    event: KeyboardEvent,
    index: number,
    trigger?: MatAutocompleteTrigger,
  ): void {
    if (event.key === 'Enter') {
      const row = this.vazhipadinfo.at(index) as FormGroup;
      const currentVal = row?.get('Vazhipad')?.value;

      if (this.isValidVazhipad(currentVal)) {
        event.preventDefault();
        event.stopPropagation();
        trigger?.closePanel();
        this.syncVazhipadFromName(index);
        this.navigateToNext(event, index, 'Name');
        return;
      }

      if (trigger?.panelOpen && trigger.activeOption) {
        return;
      }
    }
    this.navigateToNext(event, index, 'Name');
  }

  onCodeKeyDown(
    event: KeyboardEvent,
    index: number,
    trigger?: MatAutocompleteTrigger,
  ): void {
    if (event.key === 'Enter') {
      event.preventDefault();
      event.stopPropagation();
      const row = this.vazhipadinfo.at(index) as FormGroup;
      const currentCode = row?.get('VM_Code')?.value;
      const matched = this.findVazhipadByCode(currentCode);
      if (matched) {
        trigger?.closePanel();
        this.applyVazhipadItem(matched, index, 'Name');
      } else {
        trigger?.closePanel();
        const vazhipadEl = document.getElementById(`Vazhipad-${index}`) as HTMLInputElement | null;
        if (vazhipadEl) {
          vazhipadEl.focus();
          vazhipadEl.select();
        }
      }
    }
  }

  onCodeInput(index: number): void {
    const row = this.vazhipadinfo.at(index) as FormGroup;
    if (!row) return;
    const rawCode = String(row.get('VM_Code')?.value ?? '').trim();
    if (!rawCode) {
      row.get('Vazhipad')?.setValue('', { emitEvent: false });
      row.get('Vazhid')?.setValue('');
      row.get('Rate')?.setValue('');
      row.get('Amount')?.setValue('');
      this.filteredOptions[index] = this._filter('');
      this.updateTotalAmount();
    }
  }

  onCodeBlur(index: number): void {
    const row = this.vazhipadinfo.at(index) as FormGroup;
    if (!row) return;
    const matched = this.findVazhipadByCode(row.get('VM_Code')?.value);
    if (matched) {
      const currentVazhid = String(row.get('Vazhid')?.value ?? '');
      const currentName = String(row.get('Vazhipad')?.value ?? '').trim();
      const expectedName = this.getVazhipadDisplayName(matched);
      if (currentVazhid !== String(matched.VM_Id) || currentName !== expectedName) {
        this.applyVazhipadItem(matched, index, null);
      }
    }
  }

  onVazhipadInput(index: number): void {
    const row = this.vazhipadinfo.at(index) as FormGroup;
    if (!row) return;
    const rawName = String(row.get('Vazhipad')?.value ?? '').trim();
    if (!rawName) {
      row.get('VM_Code')?.setValue('', { emitEvent: false });
      row.get('Vazhid')?.setValue('');
      row.get('Rate')?.setValue('');
      row.get('Amount')?.setValue('');
      this.filteredCodeOptions[index] = this._filterCode('');
      this.updateTotalAmount();
    }
  }

  onVazhipadBlur(index: number): void {
    this.syncVazhipadFromName(index);
  }

  private syncVazhipadFromName(index: number): void {
    const row = this.vazhipadinfo.at(index) as FormGroup;
    if (!row) return;
    const matched = this.findVazhipadByName(row.get('Vazhipad')?.value);
    if (matched) {
      const currentVazhid = String(row.get('Vazhid')?.value ?? '');
      const currentCode = String(row.get('VM_Code')?.value ?? '').trim();
      if (currentVazhid !== String(matched.VM_Id) || currentCode !== String(matched.VM_Code ?? '').trim()) {
        this.applyVazhipadItem(matched, index, null);
      }
    }
  }

  private getVazhipadDisplayName(item: any): string {
    const raw = this.lang === 'en' ? item?.VM_Name : (item?.VM_RName || item?.VM_Name);
    return String(raw ?? '').trim();
  }

  private findVazhipadByCode(codeValue: any): any {
    const clean = String(codeValue ?? '').trim().toLowerCase();
    if (!clean || !this.VMList) return null;
    return this.VMList.find(
      (item) => String(item.VM_Code ?? '').trim().toLowerCase() === clean,
    ) || null;
  }

  private findVazhipadByName(nameValue: any): any {
    const clean = String(nameValue ?? '').trim().normalize('NFC').toLowerCase();
    if (!clean || !this.VMList) return null;
    const matches = (val: unknown) =>
      String(val ?? '').trim().normalize('NFC').toLowerCase() === clean;

    if (this.lang === 'en') {
      return (
        this.VMList.find((item) => matches(item.VM_Name)) ||
        this.VMList.find((item) => matches(item.VM_RName)) ||
        null
      );
    }
    return (
      this.VMList.find((item) => matches(item.VM_RName)) ||
      this.VMList.find((item) => matches(item.VM_Name)) ||
      null
    );
  }

  setupAutocomplete(index: number): void {
    const row = this.vazhipadinfo.at(index) as FormGroup;
    if (!row) return;
    const control = row.get('Vazhipad');
    control?.valueChanges
      .pipe(
        startWith(control?.value || ''),
        map((value) => this._filter(value)),
      )
      .subscribe((filteredOptions) => {
        this.filteredOptions[index] = filteredOptions;
      });
    const codeControl = row.get('VM_Code');
    codeControl?.valueChanges
      .pipe(
        startWith(codeControl?.value || ''),
        map((value) => this._filterCode(value)),
      )
      .subscribe((filteredCodeOptions) => {
        this.filteredCodeOptions[index] = filteredCodeOptions;
      });
  }

  private _filterCode(value: string | null | undefined): any[] {
    if (!this.VMList || this.VMList.length === 0) {
      return [];
    }
    const raw = (value ?? '').toString().trim().toLowerCase();
    const filteredList = raw
      ? this.VMList.filter((option) => {
        const vmCode = option.VM_Code ? String(option.VM_Code).trim().toLowerCase() : '';
        return vmCode.includes(raw);
      })
      : [...this.VMList];

    return filteredList.sort((a, b) => {
      if (raw) {
        const aStarts = String(a.VM_Code ?? '').trim().toLowerCase().startsWith(raw) ? 0 : 1;
        const bStarts = String(b.VM_Code ?? '').trim().toLowerCase().startsWith(raw) ? 0 : 1;
        if (aStarts !== bStarts) {
          return aStarts - bStarts;
        }
      }
      const aCode = Number(a.VM_Code);
      const bCode = Number(b.VM_Code);
      if (!isNaN(aCode) && !isNaN(bCode)) {
        return aCode - bCode;
      }
      return String(a.VM_Code ?? '').localeCompare(String(b.VM_Code ?? ''));
    });
  }

  private _filter(value: string | null | undefined): any[] {
    if (value === null || value === undefined) {
      return [];
    }

    const filterValue = value.toLowerCase();
    const normalizedValue = value.normalize('NFC');

    // Check if the entered value is a number
    const isNumber = !isNaN(Number(value));

    let filteredList = this.VMList.filter((option) => {
      const vmName = option.VM_Name ? option.VM_Name.toLowerCase() : '';
      const vmCode = option.VM_Code ? option.VM_Code.toLowerCase() : '';
      const vmRName = option.VM_RName ? option.VM_RName.normalize('NFC') : '';

      return (
        vmName.includes(filterValue) ||
        vmCode.includes(filterValue) ||
        vmRName.includes(normalizedValue)
      );
    });

    // If the entered value is a number, sort the filtered list by VM_Code in ascending order
    if (isNumber) {
      filteredList = filteredList.sort((a, b) => {
        const aCode = Number(a.VM_Code); // Convert VM_Code to a number for comparison
        const bCode = Number(b.VM_Code);
        return aCode - bCode;
      });
    }

    return filteredList;
  }

  setupStarAutocomplete(index: number): void {
    const row = this.vazhipadinfo.at(index) as FormGroup;
    const control = row.get('starName');
    control?.valueChanges
      .pipe(
        startWith(''),
        map((value) => this._filterStar(value)),
      )
      .subscribe((filteredOptions) => {
        this.starFilteredOption[index] = filteredOptions;
      });
  }

  private _filterStar(value: string | null | undefined): any[] {
    if (value === null || value === undefined) {
      return [];
    }

    const filterValue = value.toLowerCase();
    const normalizedValue = value.normalize('NFC');

    // Check if the entered value is a number
    const isNumber = !isNaN(Number(value));

    let filteredList = this.nakshatham.filter((option) => {
      const name = option.SM_Name ? option.SM_Name.toLowerCase() : '';
      const starCode = option.SM_Id
        ? option.SM_Id.toString().toLowerCase()
        : '';
      const starRName = option.SM_RName ? option.SM_RName.normalize('NFC') : '';

      return (
        name.includes(filterValue) ||
        starCode.includes(filterValue) ||
        starRName.includes(normalizedValue)
        // vmRName.includes(normalizedValue)
      );
    });

    // If the entered value is a number, sort the filtered list by VM_Code in ascending order
    if (isNumber) {
      filteredList = filteredList.sort((a, b) => {
        const aCode = Number(a.starCode); // Convert VM_Code to a number for comparison
        const bCode = Number(b.starCode);
        return aCode - bCode;
      });
    }

    return filteredList;
  }

  setupPrathistaAutocomplete(index: number): void {
    const row = this.vazhipadinfo.at(index) as FormGroup;
    const control = row.get('Prethista');
    control?.valueChanges
      .pipe(
        startWith(''),
        map((value) => this._filterPrathista(value, index)),
      )
      .subscribe((filteredOptions) => {
        this.prathistaFilteredOption[index] = filteredOptions;
      });
  }

  private _filterPrathista(
    value: string | null | undefined,
    index: number,
  ): any[] {
    if (value === null || value === undefined) {
      return [];
    }

    const filterValue = value.toLowerCase();
    const normalizedValue = value.normalize('NFC');

    // Check if the entered value is a number
    const isNumber = !isNaN(Number(value));

    let filteredList = this.prathishtaOptions[index].filter((option: any) => {
      const name = option.name ? option.name.toLowerCase() : '';
      const starCode = option.code ? option.code.toString().toLowerCase() : '';
      const starRName = option.rname ? option.rname.normalize('NFC') : '';

      return (
        name.includes(filterValue) ||
        starCode.includes(filterValue) ||
        starRName.includes(normalizedValue)
        // vmRName.includes(normalizedValue)
      );
    });

    // If the entered value is a number, sort the filtered list by VM_Code in ascending order
    if (isNumber) {
      filteredList = filteredList.sort((a: any, b: any) => {
        const aCode = Number(a.starCode); // Convert VM_Code to a number for comparison
        const bCode = Number(b.starCode);
        return aCode - bCode;
      });
    }

    return filteredList;
  }

  getAllvazhipad() {
    this.masterservice.getAllActiveVazhipad().subscribe((data) => {
      const savedSingleCodes: string[] = (() => {
        try {
          return JSON.parse(localStorage.getItem('SingleReceiptCodes') || '[]');
        } catch {
          return [];
        }
      })();
      this.VMList = data.map((item) => {
        const code = String(item.VM_Code || '').trim();
        const isSingle =
          savedSingleCodes.includes(code) ||
          item.VM_SingleReceipt === 'Y' ||
          (item as any).SingleReceipt === 'Y';
        return {
          VM_Id: item.VM_Id,
          VM_Name: item.VM_Name,
          VM_Code: item.VM_Code,
          VM_RName: item.VM_RName,
          VM_SingleReceipt: isSingle ? 'Y' : 'N',
          SingleReceipt: isSingle ? 'Y' : 'N',
        };
      });
      this.vazhipadinfo.controls.forEach((row, idx) => {
        this.filteredOptions[idx] = this._filter(row.get('Vazhipad')?.value || '');
        this.filteredCodeOptions[idx] = this._filterCode(row.get('VM_Code')?.value || '');
      });
    });
    this.addRow(-1);
  }

  getNakshthram() {
    const payLoad = { Type: 'ListStar', Code: '' };
    this.masterservice.getStarData(payLoad).subscribe((res) => {
      // this.nakshatham = res;

      this.nakshatham = res.map((item) => ({
        SM_Id: item.id,
        SM_Name: item.SM_NameEng,
        SM_Code: item.SM_Code,
        SM_RName: item.SM_Name,
      }));
    });
  }

  vazhipadValidator(control: AbstractControl): ValidationErrors | null {
    const vazhipad = control.value;
    if (!this.findVazhipadByName(vazhipad)) {
      return { invalidVazhipad: true };
    }
    return null;
  }

  updateSlno(): void {
    this.vazhipadinfo.controls.forEach((row, index) => {
      row.get('Slno')?.setValue(index + 1);
    });
  }

  vazhipadtime = [
    // { id: '0', key: 'TIME1' },
    { id: '1', key: 'TIME2' },
    { id: '2', key: 'TIME3' },
    { id: '3', key: 'TIME4' },
  ];

  onSelect(event: MatAutocompleteSelectedEvent, index: number): void {
    const selectedVazhipad = event.option.value;
    const optionCode = event.option?._getHostElement?.()?.getAttribute('data-vmcode');
    const matched =
      (optionCode ? this.findVazhipadByCode(optionCode) : null) ||
      this.findVazhipadByName(selectedVazhipad) ||
      this.findVazhipadByCode(selectedVazhipad);
    if (matched) {
      this.applyVazhipadItem(matched, index, 'Name');
    } else {
      const selectedRow = this.vazhipadinfo.at(index) as FormGroup;
      selectedRow?.get('Vazhipad')?.setValue(selectedVazhipad);
      this.focusAndSelectName(index);
    }
  }

  onCodeSelect(event: MatAutocompleteSelectedEvent, index: number): void {
    const selectedCode = event.option.value;
    const matched = this.findVazhipadByCode(selectedCode);
    if (matched) {
      this.applyVazhipadItem(matched, index, 'Name');
    }
  }

  private applyVazhipadItem(
    item: any,
    index: number,
    focusTarget: 'Name' | null = 'Name',
  ): void {
    const selectedRow = this.vazhipadinfo.at(index) as FormGroup;
    if (!selectedRow || !item) return;

    const displayName = this.getVazhipadDisplayName(item) || '';
    const displayCode = String(item.VM_Code ?? '').trim();
    this.selectedVazhipadItem = item;

    selectedRow.get('Vazhipad')?.setValue(displayName, { emitEvent: false });
    selectedRow.get('Vazhipad')?.updateValueAndValidity({ emitEvent: false });
    selectedRow.get('VM_Code')?.setValue(displayCode, { emitEvent: false });
    selectedRow.get('Vazhid')?.setValue(item.VM_Id);

    this.filteredOptions[index] = this._filter(displayName);
    this.filteredCodeOptions[index] = this._filterCode(displayCode);

    const isSingle = item.VM_SingleReceipt === 'Y' ? 'Y' : 'N';
    selectedRow.get('VM_SingleReceipt')?.setValue(isSingle);
    selectedRow.get('SingleReceipt')?.setValue(isSingle);

    this.getSeasnalalVazhipadData(item.VM_Id, index);
    this.getBlockingvazipadDate(item.VM_Id, index);
    this.getDatamasterdateCheck(item.VM_Id, index);
    this.fetchVazhipadDetails(displayCode || item.VM_Code, index, item.VM_Id);

    if (focusTarget === 'Name') {
      this.focusAndSelectName(index);
    }
  }

  onStarSelect(event: MatAutocompleteSelectedEvent, index: number): void {
    const selectedStar = event.option.value;
    const selectedRow = this.vazhipadinfo.at(index) as FormGroup;
    selectedRow.get('Star')?.setValue(selectedStar);
    if (this.lang == 'en') {
      this.selectedStarData = this.nakshatham.find(
        (item) => item.SM_Name == selectedStar,
      );
    } else if (this.lang != 'en') {
      this.selectedStarData = this.nakshatham.find(
        (item) => item.SM_RName === selectedStar,
      );
    }
    if (this.selectedStarData) {
      selectedRow.get('Star')?.setValue(this.selectedStarData.SM_Id.toString());
      selectedRow.get('starName')?.setValue(
        this.lang === 'en' ? this.selectedStarData.SM_Name : this.selectedStarData.SM_RName,
      );
    } else {
      console.error('Selected star item not found in VMList');
    }
    if (index > 0) {
      this.starAutocompleteEnabled[index] = false;
    }
  }

  isStarAutocompleteDisabled(index: number): boolean {
    return index > 0 && !this.starAutocompleteEnabled[index];
  }

  onStarClick(index: number, trigger?: MatAutocompleteTrigger): void {
    if (index > 0) {
      this.starAutocompleteEnabled[index] = true;
      setTimeout(() => trigger?.openPanel(), 0);
    }
  }

  onStarFocus(event: FocusEvent, index: number, trigger?: MatAutocompleteTrigger): void {
    this.selectText(event);
    if (index > 0) {
      this.starAutocompleteEnabled[index] = false;
      trigger?.closePanel();
    }
  }

  onStarKeyDown(
    event: KeyboardEvent,
    index: number,
    nextField: string,
    trigger?: MatAutocompleteTrigger,
  ): void {
    if (event.key === 'Enter') {
      if (index > 0) {
        event.stopPropagation();
        this.starAutocompleteEnabled[index] = false;
        trigger?.closePanel();
        this.syncStarSelection(index);
      }
      const row = this.vazhipadinfo.at(index) as FormGroup;
      const isMultiName = row?.get('multiname')?.value === 'Y';
      if (isMultiName) {
        nextField = 'Name2';
      }
    }
    this.navigateToNext(event, index, nextField);
  }

  private findStarItem(val: any): any {
    if (!val) return null;
    const str = String(val).trim();
    const strLower = str.toLowerCase();
    const strNorm = str.normalize('NFC');

    return this.nakshatham.find((s) => {
      const sId = String(s.SM_Id).trim();
      const sCode = s.SM_Code ? String(s.SM_Code).trim() : '';
      const sName = s.SM_Name ? s.SM_Name.toLowerCase().trim() : '';
      const sRName = s.SM_RName ? s.SM_RName.normalize('NFC').trim() : '';
      return (
        sId === str ||
        sCode === str ||
        sName === strLower ||
        sRName === strNorm ||
        sName.startsWith(strLower) ||
        sRName.startsWith(strNorm)
      );
    });
  }

  syncStarSelection(index: number): void {
    const row = this.vazhipadinfo.at(index) as FormGroup;
    if (!row) return;

    const currentVal = row.get('starName')?.value;
    const currentStarId = row.get('Star')?.value;
    if (!currentVal?.toString().trim()) return;

    const matched = this.findStarItem(currentVal) || this.findStarItem(currentStarId);
    if (matched) {
      row.get('Star')?.setValue(String(matched.SM_Id));
      row.get('starName')?.setValue(
        this.lang === 'en' ? matched.SM_Name : matched.SM_RName,
      );
    }
  }

  onPrathistaSelect(event: MatAutocompleteSelectedEvent, index: number): void {
    const selectedStar = event.option.value;
    const selectedRow = this.vazhipadinfo.at(index) as FormGroup;
    selectedRow.get('Star')?.setValue(selectedStar);

    if (this.lang == 'en') {
      this.selectedStarData = this.nakshatham.find(
        (item) => item.SM_Name == selectedStar,
      );
    } else if (this.lang != 'en') {
      this.selectedStarData = this.nakshatham.find(
        (item) => item.SM_RName === selectedStar,
      );
    }

    if (this.selectedStarData) {
      selectedRow.get('Star')?.setValue(this.selectedStarData.SM_Id.toString());
    } else {
      console.error('Selected star item not found in VMList');
      // Handle error or feedback if needed
    }
  }

  fetchVazhipadDetails(
    vazhipadcode: string,
    index: number,
    vazhid: number,
  ): void {
    this.masterservice
      .getVazhipadeByCode(vazhipadcode)
      .subscribe((res: any) => {
        const selectedRow = this.vazhipadinfo.at(index) as FormGroup;

        if (res[0].VM_Amt != 0) {
          selectedRow.get('Rate')?.setValue(res[0].VM_Amt);
        } else {
          selectedRow.get('Rate')?.setValue('');
        }
        // selectedRow.get('Rate')?.setValue(res[0].VM_Amt);
        selectedRow.get('VM_Code')?.setValue(String(vazhipadcode ?? '').trim(), { emitEvent: false });
        selectedRow.get('multiname')?.setValue(res[0].VM_MultiName);
        selectedRow.get('booking')?.setValue(res[0].VM_Booking);
        selectedRow.get('VM_Receipt')?.setValue(res[0].VM_Receipt);
        selectedRow.get('ratechange')?.setValue(res[0].VM_Rate_Change);
        selectedRow.get('VTime')?.setValue(res[0].VM_Time);
        selectedRow.get('maxLimit')?.setValue(res[0].VM_MaxNo);
        selectedRow.get('Mattinagal')?.setValue(res[0].VM_Mattinam);
        selectedRow.get('VM_TimeSlot')?.setValue(res[0].VM_TimeSlot);
        const isToken = (res[0].VM_Token === 'Y' || res[0].Token === 'Y' || res[0].Token === true || res[0].VM_Token === true) ? 'Y' : 'N';
        selectedRow.get('VM_Token')?.setValue(isToken);
        const isSingleReceipt = (res[0].VM_SingleReceipt === 'Y' || res[0].SingleReceipt === 'Y' || res[0].VM_SingleReceipt === true || res[0].SingleReceipt === true) ? 'Y' : 'N';
        selectedRow.get('VM_SingleReceipt')?.setValue(isSingleReceipt);
        selectedRow.get('SingleReceipt')?.setValue(isSingleReceipt);
        this.selectedVazhipadPrathistaDetails(vazhipadcode, index, vazhid);
        this.setVazhipadDate(index);
      });
  }

  setVazhipadDate(index: number) {
    this.currentDate = new Date();
    this.tomorrowDate = new Date(this.currentDate);
    this.tomorrowDate.setDate(this.currentDate.getDate() + 1);
    const selectedRow = this.vazhipadinfo.at(index) as FormGroup;
    const booking = selectedRow.get('booking')?.value;
    const receipt = selectedRow.get('VM_Receipt')?.value;
    const vazhipadId = selectedRow.get('Vazhid')?.value;
    const allowedDays =
      (selectedRow.get('allowedDays')?.value as number[]) || [];
    const seasonaldays = selectedRow.get('seasonalDates')?.value;

    this.tomorrowDate = new Date(this.currentDate);
    this.tomorrowDate.setDate(this.currentDate.getDate() + 1);
    const fromDate = seasonaldays ? seasonaldays.fromDate : null;
    if (receipt === 'Y' && booking === 'N') {
      selectedRow
        .get('VazhipadDate')
        ?.setValue(this.datePipe.transform(this.currentDate, 'yyyy-MM-dd'));
      selectedRow
        .get('dateToSet')
        ?.setValue(this.datePipe.transform(this.currentDate, 'yyyy-MM-dd'));
      // }
    } else if (booking === 'Y' && receipt === 'N') {
      selectedRow
        .get('VazhipadDate')
        ?.setValue(this.datePipe.transform(this.tomorrowDate, 'yyyy-MM-dd'));
      selectedRow
        .get('dateToSet')
        ?.setValue(this.datePipe.transform(this.tomorrowDate, 'yyyy-MM-dd'));
    } else if (booking === 'N' && receipt === 'N') {
      selectedRow
        .get('VazhipadDate')
        ?.setValue(this.datePipe.transform(this.currentDate, 'yyyy-MM-dd'));
      selectedRow
        .get('dateToSet')
        ?.setValue(this.datePipe.transform(this.currentDate, 'yyyy-MM-dd'));
    } else if (fromDate) {
      selectedRow.get('VazhipadDate')?.setValue(fromDate);
      selectedRow
        .get('dateToSet')
        ?.setValue(this.datePipe.transform(fromDate, 'yyyy-MM-dd'));
    }
  }

  focusSelect(): void {
    if (this.vTimeSelect) {
      this.vTimeSelect.nativeElement.focus();
    }
  }

  // fetch prathista detasils
  selectedVazhipadPrathistaDetails(
    vazhipadcode: any,
    index: number,
    vazhid: number,
  ) {
    const selectedRow = this.vazhipadinfo.at(index) as FormGroup;
    if (!selectedRow) return;
    this.masterservice.getVazhipadByCodeForDiety(vazhipadcode).subscribe({
      next: (res: any) => {
        const currentIndex = this.vazhipadinfo.controls.indexOf(selectedRow);
        if (currentIndex === -1) return;
        const seenIds = new Set<string>();
        const seenNames = new Set<string>();
        const options = (Array.isArray(res) ? res : [])
          .map((item: any) => ({
            id: item.PM_ID,
            name: String(item.PM_Name || '').trim(),
            rname: String(item.PM_RegName || '').trim(),
            code: item.PM_Code,
          }))
          .filter((opt: any) => {
            const idKey = opt.id !== undefined && opt.id !== null ? String(opt.id).trim() : '';
            const nameKey = opt.name.toLowerCase();
            if (idKey && seenIds.has(idKey)) return false;
            if (nameKey && seenNames.has(nameKey)) return false;
            if (idKey) seenIds.add(idKey);
            if (nameKey) seenNames.add(nameKey);
            return true;
          });
        this.prathishtaOptions[currentIndex] = options;

        if (options.length > 0) {
          const isEn = this.lang == 'en';
          const existingName = String(selectedRow.get('Prethista')?.value ?? '').trim();
          const existingPmId = selectedRow.get('PMid')?.value;
          const matchingOption = existingName
            ? options.find((opt: any) => (isEn ? opt.name : opt.rname) === existingName) ||
            (existingPmId !== undefined && existingPmId !== null && String(existingPmId).trim() !== ''
              ? options.find((opt: any) => String(opt.id) === String(existingPmId))
              : null)
            : null;
          const chosenOption = matchingOption || options[0];
          const chosenName = isEn ? chosenOption.name : chosenOption.rname;
          selectedRow.get('Prethista')?.setValue(chosenName, { emitEvent: false });
          selectedRow.get('PMid')?.setValue(chosenOption.id);

          if (!this.prathishtaSubRows.has(selectedRow)) {
            this.prathishtaSubRows.add(selectedRow);
            selectedRow
              .get('Prethista')
              ?.valueChanges.subscribe((selectedPrathishta) => {
                const rowIdx = this.vazhipadinfo.controls.indexOf(selectedRow);
                const rowOptions = rowIdx >= 0 ? this.prathishtaOptions[rowIdx] || [] : [];
                const targetVal = String(selectedPrathishta ?? '').trim();
                const selectedPrathishtaObj = rowOptions.find(
                  (option: any) => (this.lang == 'en' ? option.name : option.rname) === targetVal,
                );
                if (selectedPrathishtaObj) {
                  selectedRow.get('PMid')?.setValue(selectedPrathishtaObj.id);
                }
              });
          }
        }
        const vmToken = selectedRow.get('VM_Token')?.value;
        const prathistaId = selectedRow.get('PMid')?.value;
        if (vmToken === 'Y' && vazhid) {
          this.setTocken(currentIndex, vazhid, prathistaId);
        }
        const maxlimitqty = selectedRow.get('maxLimit')?.value;
        if (Number(maxlimitqty) > 0) {
          this.getAlreadybookedvazhipadQty(currentIndex);
        }
      },
      error: (err) => {
        console.log('error in getting prathishta');
      },
    });
  }

  private resolveNextTokenFromResponse(res: any): number {
    if (Array.isArray(res) && res.length > 0) {
      const tokenField = res[0]?.Token ?? res[0]?.token;
      if (tokenField !== undefined && tokenField !== null && String(tokenField).trim() !== '') {
        const num = Number(tokenField);
        return !isNaN(num) && num >= 1 ? num : 1;
      }
      const countField = res[0]?.qty ?? res[0]?.Total ?? res[0]?.count;
      if (countField !== undefined && countField !== null && String(countField).trim() !== '') {
        const num = Number(countField);
        return !isNaN(num) && num >= 0 ? num + 1 : 1;
      }
    }
    return 1;
  }

  private toIsoDateString(rawDate: any): string {
    const todayStr = this.datePipe.transform(new Date(), 'yyyy-MM-dd') || '';
    if (!rawDate) return todayStr;
    const str = String(rawDate).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
      return str;
    }
    const ddmmyyyy = str.match(/^(\d{2})-(\d{2})-(\d{4})$/);
    if (ddmmyyyy) {
      return `${ddmmyyyy[3]}-${ddmmyyyy[2]}-${ddmmyyyy[1]}`;
    }
    const parsed = new Date(str);
    return !isNaN(parsed.getTime())
      ? this.datePipe.transform(parsed, 'yyyy-MM-dd') || todayStr
      : todayStr;
  }

  setTocken(index: number, vazhid: number, pmId: number, forceRefresh: boolean = false) {
    const selectedRow = this.vazhipadinfo.at(index) as FormGroup;
    if (!selectedRow) return;
    // If the row already has a valid token number (e.g. from an existing bill being edited/updated), do NOT change it unless explicitly refreshed
    const existingToken = selectedRow?.get('TokenNo')?.value || selectedRow?.get('Slno')?.value;
    if (!forceRefresh && existingToken && String(existingToken).trim() !== '' && String(existingToken).trim() !== '0') {
      return;
    }
    const currentPMId = pmId || selectedRow.get('PMid')?.value;
    if (forceRefresh) {
      selectedRow.get('Slno')?.setValue('');
      selectedRow.get('TokenNo')?.setValue('');
    }

    // Refresh live date and query token for the specific Vazhipad date
    this.currentDate = new Date();
    const dateToQuery = this.toIsoDateString(selectedRow.get('VazhipadDate')?.value);

    const payLoad = {
      Type: 'TokenNo',
      FromDate: dateToQuery,
      ToDate: dateToQuery,
      PMId: currentPMId,
      VazhId: vazhid,
    };
    this.masterservice.getVazhipadWiseReport(payLoad).subscribe({
      next: (res: any) => {
        const currentIndex = this.vazhipadinfo.controls.indexOf(selectedRow);
        if (currentIndex === -1) return;
        // Ignore stale responses if the user already changed Vazhipad, Prathishta, or Date on this row
        if (
          String(selectedRow.get('Vazhid')?.value) !== String(vazhid) ||
          String(selectedRow.get('PMid')?.value) !== String(currentPMId) ||
          this.toIsoDateString(selectedRow.get('VazhipadDate')?.value) !== dateToQuery
        ) {
          return;
        }
        const baseToken = this.resolveNextTokenFromResponse(res);
        const isCurrentSingle =
          selectedRow.get('VM_SingleReceipt')?.value === 'Y' ||
          selectedRow.get('SingleReceipt')?.value === 'Y';

        let tokenVal = '';
        if (isCurrentSingle) {
          let offset = 0;
          for (let i = 0; i < currentIndex; i++) {
            const prevRow = this.vazhipadinfo.at(i);
            const prevDateStr = this.toIsoDateString(prevRow?.get('VazhipadDate')?.value);
            if (
              prevRow &&
              prevRow.get('VM_Token')?.value === 'Y' &&
              String(prevRow.get('Vazhid')?.value) === String(vazhid) &&
              String(prevRow.get('PMid')?.value) === String(currentPMId) &&
              prevDateStr === dateToQuery
            ) {
              const prevQty = parseInt(prevRow.get('Qty')?.value, 10) || 1;
              const isPrevSingle = prevRow.get('VM_SingleReceipt')?.value === 'Y' || prevRow.get('SingleReceipt')?.value === 'Y';
              offset += (isPrevSingle && prevQty > 1) ? prevQty : 1;
            }
          }
          tokenVal = String(baseToken + offset);
        } else {
          // Only token is 'Y' (SingleReceipt is NOT 'Y'): all devotees share the same slno
          let existingToken = '';
          for (let i = 0; i < currentIndex; i++) {
            const prevRow = this.vazhipadinfo.at(i);
            const prevDateStr = this.toIsoDateString(prevRow?.get('VazhipadDate')?.value);
            if (
              prevRow &&
              prevRow.get('VM_Token')?.value === 'Y' &&
              String(prevRow.get('Vazhid')?.value) === String(vazhid) &&
              String(prevRow.get('PMid')?.value) === String(currentPMId) &&
              prevDateStr === dateToQuery
            ) {
              const t = prevRow.get('TokenNo')?.value || prevRow.get('Slno')?.value;
              if (t) {
                existingToken = String(t);
                break;
              }
            }
          }
          tokenVal = existingToken || String(baseToken);
        }
        selectedRow.get('Slno')?.setValue(tokenVal);
        selectedRow.get('TokenNo')?.setValue(tokenVal);
      },
      error: (err: any) => {
        console.log('error in getting tocken');
        const currentIndex = this.vazhipadinfo.controls.indexOf(selectedRow);
        if (currentIndex === -1) return;
        if (
          String(selectedRow.get('Vazhid')?.value) !== String(vazhid) ||
          String(selectedRow.get('PMid')?.value) !== String(currentPMId) ||
          this.toIsoDateString(selectedRow.get('VazhipadDate')?.value) !== dateToQuery
        ) {
          return;
        }
        const isCurrentSingle =
          selectedRow.get('VM_SingleReceipt')?.value === 'Y' ||
          selectedRow.get('SingleReceipt')?.value === 'Y';

        let fallbackToken = '';
        if (isCurrentSingle) {
          let offset = 0;
          for (let i = 0; i < currentIndex; i++) {
            const prevRow = this.vazhipadinfo.at(i);
            const prevDateStr = this.toIsoDateString(prevRow?.get('VazhipadDate')?.value);
            if (
              prevRow &&
              prevRow.get('VM_Token')?.value === 'Y' &&
              String(prevRow.get('Vazhid')?.value) === String(vazhid) &&
              String(prevRow.get('PMid')?.value) === String(currentPMId) &&
              prevDateStr === dateToQuery
            ) {
              const prevQty = parseInt(prevRow.get('Qty')?.value, 10) || 1;
              const isPrevSingle = prevRow.get('VM_SingleReceipt')?.value === 'Y' || prevRow.get('SingleReceipt')?.value === 'Y';
              offset += (isPrevSingle && prevQty > 1) ? prevQty : 1;
            }
          }
          fallbackToken = String(1 + offset);
        } else {
          let existingToken = '';
          for (let i = 0; i < currentIndex; i++) {
            const prevRow = this.vazhipadinfo.at(i);
            const prevDateStr = this.toIsoDateString(prevRow?.get('VazhipadDate')?.value);
            if (
              prevRow &&
              prevRow.get('VM_Token')?.value === 'Y' &&
              String(prevRow.get('Vazhid')?.value) === String(vazhid) &&
              String(prevRow.get('PMid')?.value) === String(currentPMId) &&
              prevDateStr === dateToQuery
            ) {
              const t = prevRow.get('TokenNo')?.value || prevRow.get('Slno')?.value;
              if (t) {
                existingToken = String(t);
                break;
              }
            }
          }
          fallbackToken = existingToken || '1';
        }
        selectedRow.get('Slno')?.setValue(fallbackToken);
        selectedRow.get('TokenNo')?.setValue(fallbackToken);
      },
    });
  }

  getAlreadybookedvazhipadQty(index: number) {
    const selectedRow = this.vazhipadinfo.at(index) as FormGroup;
    let currentQty = selectedRow.get('Qty')?.value;
    const payLoad = {
      Type: 'VazhipadLimit',
      FromDate: selectedRow.get('VazhipadDate')?.value,
      ToDate: selectedRow.get('VazhipadDate')?.value,
      PMId: selectedRow.get('PMid')?.value,
      VazhId: selectedRow.get('Vazhid')?.value,
    };
    this.reportService.getVazhipadWiseReport(payLoad).subscribe({
      next: (data) => {
        const qty = data[0].qty;
        if (qty > 0) {
          selectedRow.get('alreadyBooked')?.setValue(qty);
          this.validateQtyAndSetError(index);
        }
      },
    });
  }

  validateQtyAndSetError(index: number) {
    const formArray = this.vazhipadinfo.controls;
    const currentGroup = formArray[index] as FormGroup;
    const currentVazhipad = currentGroup.get('Vazhid')?.value;
    const maxLimit = currentGroup.get('maxLimit')?.value;
    const alreadyBooked = currentGroup.get('alreadyBooked')?.value;
    const currentQty = +currentGroup.get('Qty')?.value || 0;

    // Sum qty of same vazhipad in all rows
    let totalQty = alreadyBooked;
    formArray.forEach((group, i) => {
      if (i !== index && group.get('Vazhid')?.value == currentVazhipad) {
        totalQty += +group.get('Qty')?.value || 0;
      }
    });

    totalQty += currentQty;

    if (totalQty > maxLimit && maxLimit != 0) {
      currentGroup.get('Qty')?.setErrors({ exceed: true });
      let availabilty = maxLimit - alreadyBooked;
      currentGroup
        .get('errorMessage')
        ?.setValue(
          `Qty exceeds available limit. Max: ${maxLimit},Already booked:${alreadyBooked} Available qty: ${availabilty}`,
        );
      const errorMsg = currentGroup.get('errorMessage')?.value;
      this.notification.error(errorMsg, 'Invalid Quantity');
      this.form.setErrors({ invalidQty: true });
    } else {
      currentGroup.get('Qty')?.setErrors(null);
      currentGroup.get('errorMessage')?.setValue('');
      if (
        !this.vazhipadinfo.controls.some((control: AbstractControl) =>
          (control as FormGroup).get('Qty')?.hasError('exceed'),
        )
      ) {
        this.form.setErrors(null); // Clear invalidQty error
      }
    }
  }

  onQtyChange(index: number) {
    const formArray = this.vazhipadinfo.controls;
    const currentGroup = formArray[index] as FormGroup;
    const maxLimit = currentGroup.get('maxLimit')?.value;
    if (maxLimit > 0) {
      this.validateQtyAndSetError(index);
    }
  }

  // opne multiday open dialog box
  openMultiDayDialog(rowIndex: number): void {
    const dialogRef = this.dialog.open(MultidayitemsComponent, {
      height: '80vh',
      width: '85vw',
      maxWidth: '100vw',
      panelClass: 'full-screen-dialog',
      disableClose: true,
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result) {
        // this.handleDialogData(result);
        // console.log(result,'multiday booking result in area reciept componet 11111');
        const { finalArray, VM_MaxNo, lifeTimeVazhipad } = result;
        this.handleMultiDayBookingResult(
          finalArray,
          rowIndex,
          result.lifeTimeVazhipad,
        );
      }
    });
  }

  // to show multi day booked details
  openMultiDayBookedDetails(rowIndex: number) {
    const dialogRef = this.dialog.open(MultidaybookeddetailsComponent, {
      height: '80vh',
      maxWidth: '50vw',
      data: this.multidayBooking[rowIndex], // Pass the array values
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result) {
        const { finalArray, VM_MaxNo } = result;
        // this.handleMultiDayBookingResult(finalArray, rowIndex,VM_MaxNo);
      }
    });
  }

  formatDateToDDMMYYYY(date: Date): string {
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    return `${year}-${month}-${day}`;
  }

  private handleMultiDayBookingResult(
    result: any,
    rowIndex: number,

    lifeTimevazhipad: string,
  ): void {
    // console.log(result, 'multiday booking result in area reciept componet lifetime vazhipaf',lifeTimevazhipad);
    const row = this.vazhipadinfo.at(rowIndex) as FormGroup;
    let lastIndex = result.length - 1;
    const data = result[0];
    // console.log(data, 'multiday bookinf send details');
    const startDate = new Date(data.VazhipadDate);
    const endDate = new Date(result[lastIndex].VazhipadDate);
    const formattedDates = result.map((item: any) => {
      return {
        ...item,
        VazhipadDate: this.formatDateToDDMMYYYY(new Date(item.VazhipadDate)),
      };
    });
    this.multidayBooking[rowIndex] = formattedDates;
    row.patchValue({
      Vazhipad: data.Vazhipad,
      Vazhid: data.Vazhid,
      Prethista: data.Prethista,
      Qty: lifeTimevazhipad == 'Y' ? 1 : data.Qty * result.length,
      Rate: data.Rate,
      VazhipadDate: this.datePipe.transform(startDate, 'yyyy-MM-dd') || '',
      TotalAmt: this.totalAmount,
      toDate: this.datePipe.transform(endDate, 'yyyy-MM-dd') || '',
      PMid: data.PMid,
      Mday: data.Mday,
      NalBy: data.NalBy,
      Mmonth: data.Mmonth,
      Name: data.Name,
      Star: data.Star,
      Name2: data.Name2,
      Star2: data.Star2,
      VTime: data.VTime,
      starName: this.getStarbyId(data.Star),
      Remarks: data.Remarks,
    });
  }

  convertToDate(dateStr: string): Date {
    const [day, month, year] = dateStr.split('-').map(Number);
    return new Date(year, month - 1, day);
  }

  // Function to format the date
  formatDates(dateStr: string): string {
    const date = this.convertToDate(dateStr);
    return this.datePipe.transform(date, 'yyyy-mm-dd') || '';
  }

  // calculate amount
  updateAmount(row: FormGroup): void {
    const qty = row.get('Qty')?.value || 0;
    const rate = row.get('Rate')?.value || 0;
    const amount = qty * rate;
    row.get('Amount')?.setValue(amount);
    this.updateTotalAmount();
  }

  focusInput(i: number): void {
    const inputElement = document.getElementById(
      `Name-${i}`,
    ) as HTMLInputElement;
    if (inputElement) {
      inputElement.focus();
    }
  }

  // total amount calculation
  updateTotalAmount(): void {
    this.totalAmount = this.vazhipadinfo.controls.reduce((sum, row) => {
      const amount = row.get('Amount')?.value || 0;
      return sum + amount;
    }, 0);
    this.eventService.setTotalAmount(this.totalAmount);
    this.vazhipadinfo.controls.forEach((row) => {
      row.get('TotalAmt')?.setValue(this.totalAmount);
    });
  }

  private flattenMultiDayBooking(): any[] {
    return this.multidayBooking.flat();
  }

  private cleanVazhipadInfo = (item: any) => {
    let vmCode = item.VM_Code;
    let isSingle = item.VM_SingleReceipt || item.SingleReceipt;
    let isToken = item.VM_Token || item.Token;

    if (item.Vazhid && this.VMList && this.VMList.length > 0) {
      const match = this.VMList.find((v: any) => v.VM_Id == item.Vazhid);
      if (match) {
        if (!vmCode) vmCode = match.VM_Code;
        if (!isSingle || isSingle === 'N') isSingle = match.VM_SingleReceipt || match.SingleReceipt;
        if (!isToken || isToken === 'N') isToken = match.VM_Token || match.Token;
      }
    }
    if (item.Vazhipad && this.VMList && this.VMList.length > 0) {
      const match = this.VMList.find((v: any) => v.VM_Name === item.Vazhipad || v.VM_RName === item.Vazhipad);
      if (match) {
        if (!vmCode) vmCode = match.VM_Code;
        if (!isSingle || isSingle === 'N') isSingle = match.VM_SingleReceipt || match.SingleReceipt;
        if (!isToken || isToken === 'N') isToken = match.VM_Token || match.Token;
      }
    }
    const isSingleReceiptYes =
      isSingle === 'Y' || isSingle === true || String(isSingle).trim().toUpperCase() === 'Y' ? 'Y' : 'N';
    const isTokenYes =
      isToken === 'Y' || isToken === true || String(isToken).trim().toUpperCase() === 'Y' ? 'Y' : 'N';

    return {
      Amount: item.Amount,
      Mday: item.Mday,
      Mmonth: item.Mmonth,
      NalBy: item.NalBy,
      Name: item.Name,
      Name2: item.Name2,
      PMid: item.PMid,
      Postal: item.Postal,
      Prethista: item.Prethista,
      Qty: item.Qty,
      Rate: item.Rate,
      Slno: item.TokenNo || item.Slno,
      TokenNo: item.TokenNo || item.Slno,
      Star: item.Star,
      Star2: item.Star2,
      TotalAmt: item.TotalAmt,
      Vazhid: item.Vazhid,
      Vazhipad: item.Vazhipad,
      VazhipadDate: item.VazhipadDate,
      VTime: item.VTime,
      FromDate: item.VazhipadDate,
      ToDate: item.VazhipadDate,
      SearchBy: item.SearchBy,
      Remarks: item.Remarks,
      VM_Receipt: item.VM_Receipt,
      VM_Code: vmCode || item.VM_Code || '',
      multiname: item.multiname || '',
      VM_Token: isTokenYes,
      Token: isTokenYes,
      VM_SingleReceipt: isSingleReceiptYes,
      SingleReceipt: isSingleReceiptYes,
    };
  };

  formatDate(dateString: any): string {
    const date = new Date(dateString);
    return `${date.getDate().toString().padStart(2, '0')}-${(
      date.getMonth() + 1
    )
      .toString()
      .padStart(2, '0')}-${date.getFullYear()}`;
  }

  // api data send
  async sendDataToApi(data: any) {
    let isFormValid = true;
    let multidayRowIndices: number[] = [];
    const isQtyValid = await this.validateAllVazhipadQty();

    if (!isQtyValid) {
      this.notification.error(
        'Please fix the quantity errors before submitting',
      );
      return;
    }
    this.vazhipadinfo.controls.forEach((row, index) => {
      row.markAllAsTouched();
      if (row.invalid) {
        isFormValid = false;
        if (row.get('Vazhipad')?.errors?.['required']) {
          this.notification.success('Please select a vazhipad');
        } else if (row.get('Vazhipad')?.errors?.['invalidVazhipad']) {
          this.notification.success('Please select a Valid vazhipad');
        } else if (row.get('Name')?.errors?.['required']) {
          this.notification.success('Please enter the Name');
        } else if (row.get('Star')?.errors?.['required']) {
          this.notification.success('Please select a Star');
        } else if (row.get('Prethista')?.errors?.['required']) {
          this.notification.success('Please select a Prethista');
        } else if (row.get('Qty')?.errors?.['required']) {
          this.notification.success('Please enter a Qty');
        } else if (row.get('Rate')?.errors?.['required']) {
          this.notification.success('Please enter a Rate');
        } else if (row.get('Rate')?.errors?.['pattern']) {
          this.notification.success('Enter a valid rate');
        } else if (row.get('Rate')?.errors?.['zeroRate']) {
          this.notification.success('Rate cannot be zero');
        } else if (row.get('VazhipadDate')?.errors?.['required']) {
          this.notification.success('Please select a VazhipadDate');
        } else if (row.get('VazhipadDate')?.errors?.['minDate']) {
        } else if (row.get('Qty')?.errors?.['invalidQty']) {
          this.notification.success('Should add the valid number of qty');
        }
        return;
      } else {
        if (this.multidayBooking[index]) {
          multidayRowIndices.push(index);
        }
      }
    });

    if (!isFormValid) {
      return;
    }
    this.receiptPrintService.setSubmitting(true);

    const flattenedData = this.flattenMultiDayBooking();
    const vazhipadinfo = data.vazhipadinfo || [];
    for (let i = multidayRowIndices.length - 1; i >= 0; i--) {
      const indexToRemove = multidayRowIndices[i];
      vazhipadinfo.splice(indexToRemove, 1);
    }
    const cleanedVazhipadinfo = vazhipadinfo.map(this.cleanVazhipadInfo);
    const combinedVazhipadinfo = [...cleanedVazhipadinfo, ...flattenedData];
    const consolidatedVazhipadinfo = consolidateReceiptItems(combinedVazhipadinfo, {
      isIndividual: (item: any) => item.VM_SingleReceipt === 'Y' || item.SingleReceipt === 'Y',
      includeDate: true,
    });

    // If both Single Receipt and Token is 'Y' and Qty > 1, expand into individual devotee items
    // so that each devotee gets a different receipt and a unique token
    const expandedVazhipadinfo: any[] = [];
    consolidatedVazhipadinfo.forEach((item: any) => {
      const qtyNum = parseInt(item.Qty, 10) || 1;
      const isToken = item.VM_Token === 'Y' || item.Token === 'Y';
      const isSingle = item.VM_SingleReceipt === 'Y' || item.SingleReceipt === 'Y';
      if (isToken && isSingle && qtyNum > 1) {
        const rateNum = parseFloat(item.Rate || '0');
        const singleAmt = rateNum > 0 ? String(rateNum) : String(parseFloat(item.Amount || '0') / qtyNum);
        for (let q = 0; q < qtyNum; q++) {
          expandedVazhipadinfo.push({
            ...item,
            Qty: '1',
            Amount: singleAmt,
            TokenNo: '',
            Slno: '',
          });
        }
      } else {
        expandedVazhipadinfo.push(item);
      }
    });

    this.printData = expandedVazhipadinfo;
    const updatedData = {
      ...data,
      vazhipadinfo: expandedVazhipadinfo,
    };

    const formattedData = this.formatDateFields(updatedData);
    if (formattedData.Trnsmode !== 'CS') {
      const dialogRef = this.dialog.open(ConfirmationDialogComponent, {
        disableClose: true,
        data: { message: `Do you want to proceed with digital payment ?` },
      });
      dialogRef.afterClosed().subscribe((result) => {
        if (result) {
          this.prnitConfirmDialog(formattedData);
        } else {
          this.receiptPrintService.setSubmitting(false);
        }
      });
    } else {
      this.prnitConfirmDialog(formattedData);
    }
  }

  validateAllVazhipadQty(): Promise<boolean> {
    const vazhipadArray = this.form.get('vazhipadinfo') as FormArray;
    const groupedEntries: {
      [key: string]: { indexes: number[]; totalQty: number; maxLimit: number };
    } = {};

    vazhipadArray.controls.forEach((row, index) => {
      if (this.multidayBooking[index]) return;

      const vazhid = row.get('Vazhid')?.value;
      const pmid = row.get('PMid')?.value;
      const date = row.get('VazhipadDate')?.value;
      const qty = +row.get('Qty')?.value || 0;
      const maxLimit = +row.get('maxLimit')?.value || 0;
      if (!vazhid || !pmid || !date) return;

      const key = `${vazhid}_${pmid}_${date}`;

      if (!groupedEntries[key]) {
        groupedEntries[key] = { indexes: [], totalQty: 0, maxLimit };
      }

      groupedEntries[key].indexes.push(index);
      groupedEntries[key].totalQty += qty;
    });

    const validations = Object.keys(groupedEntries).map((key) => {
      const [vazhid, pmid, date] = key.split('_');
      const group = groupedEntries[key];

      if (!group.maxLimit || group.maxLimit <= 0) {
        group.indexes.forEach((i) => {
          vazhipadArray.at(i).get('Qty')?.setErrors(null);
        });
        return of(true);
      }

      const payload = {
        Type: 'VazhipadLimit',
        FromDate: date,
        ToDate: date,
        PMId: pmid,
        VazhId: vazhid,
      };

      return this.reportService.getVazhipadWiseReport(payload).pipe(
        map((res: any) => {
          const alreadyBooked = res[0]?.qty ?? 0;
          const totalQty = group.totalQty;
          const exceeded = alreadyBooked + totalQty > group.maxLimit;

          if (exceeded) {
            group.indexes.forEach((i) => {
              vazhipadArray.at(i).get('Qty')?.setErrors({ exceedLimit: true });
            });

            this.notification.error(
              `Qty exceeds limit for ${this.getVazhipadByid(vazhid)}. Limit: ${group.maxLimit
              }, Already: ${alreadyBooked}, Entered: ${totalQty}`,
            );
          } else {
            group.indexes.forEach((i) => {
              vazhipadArray.at(i).get('Qty')?.setErrors(null);
            });
          }

          return !exceeded;
        }),
        catchError(() => of(true)),
      );
    });

    return forkJoin(validations.length ? validations : [of(true)])
      .toPromise()
      .then((results: any) => {
        const hasErrors = results.includes(false);
        if (hasErrors) {
          this.form.setErrors({ invalidQty: true });
          return false;
        } else {
          this.form.setErrors(null);
          return true;
        }
      });
  }

  private getCurrentDateMMYY(): string {
    const now = new Date();
    const month = ('0' + (now.getMonth() + 1)).slice(-2);
    const year = now.getFullYear().toString().slice(-2);
    return `${month}${year}`;
  }

  // confirm printing
  prnitConfirmDialog(formattedData: any) {
    const dialogRef = this.dialog.open(ConfirmationDialogComponent, {
      disableClose: true,
      data: { message: 'Do you want to proceed with printing ?' },
    });
    dialogRef.afterClosed().subscribe((result) => {
      if (result) {
        this.sendBillingDataApiCall(formattedData);
        this.cancelFlag = false;
      } else {
        this.sendBillingDataApiCall(formattedData);

        this.cancelFlag = true;
      }
    });
  }

  // api call send billing data to db
  async sendBillingDataApiCall(formattedData: any) {
    const updatedData = {
      ...formattedData,
      vazhipadinfo: formattedData.vazhipadinfo.map((item: any) => ({
        ...item,
        TotalAmt: this.totalAmount.toString(),
      })),
    };

    // Live refresh of tokens from the latest database total right before submitting to avoid multi-user collision
    await this.refreshTokensBeforeSubmit(updatedData.vazhipadinfo);

    this.onSubmitBookingDetailsApiCall(updatedData);
  }

  refreshTokensBeforeSubmit(vazhipadinfo: any[]): Promise<void> {
    return new Promise((resolve) => {
      // Only refresh tokens for items that DO NOT already have a valid token number assigned.
      // If updating an existing bill, the existing token number is preserved and NOT changed!
      const tokenItems = (vazhipadinfo || []).filter(
        (item: any) =>
          (item.VM_Token === 'Y' || item.Token === 'Y') &&
          (!item.TokenNo || String(item.TokenNo).trim() === '' || String(item.TokenNo).trim() === '0')
      );

      if (tokenItems.length === 0) {
        resolve();
        return;
      }

      // Group items by unique combination of Vazhid, PMid, and VazhipadDate
      const groups: { [key: string]: any[] } = {};
      tokenItems.forEach((item: any) => {
        const dateStr = this.toIsoDateString(item.VazhipadDate);
        const key = `${item.Vazhid}_${item.PMid}_${dateStr}`;
        if (!groups[key]) groups[key] = [];
        groups[key].push(item);
      });

      const observables = Object.keys(groups).map((key) => {
        const [vazhid, pmid, dateStr] = key.split('_');
        const payLoad = {
          Type: 'TokenNo',
          FromDate: dateStr,
          ToDate: dateStr,
          PMId: pmid,
          VazhId: vazhid,
        };
        return this.masterservice.getVazhipadWiseReport(payLoad).pipe(
          map((res: any) => ({ key, res })),
          catchError(() => of({ key, res: [] }))
        );
      });

      forkJoin(observables).subscribe({
        next: (results) => {
          results.forEach(({ key, res }) => {
            const baseToken = this.resolveNextTokenFromResponse(res);
            const items = groups[key] || [];
            // Account for tokens already assigned to earlier items with the same Vazhid/PMid/Date
            const existingTokensForKey = (vazhipadinfo || [])
              .filter((it: any) => {
                const itKey = `${it.Vazhid}_${it.PMid}_${this.toIsoDateString(it.VazhipadDate)}`;
                const t = Number(it.TokenNo || it.Slno);
                return itKey === key && (it.VM_Token === 'Y' || it.Token === 'Y') && !isNaN(t) && t > 0;
              })
              .map((it: any) => Number(it.TokenNo || it.Slno));
            const maxExistingToken = existingTokensForKey.length > 0 ? Math.max(...existingTokensForKey) : 0;
            const firstExistingToken = existingTokensForKey.length > 0 ? String(existingTokensForKey[0]) : '';
            const singleBaseToken = Math.max(baseToken, maxExistingToken > 0 ? maxExistingToken + 1 : baseToken);
            let currentOffset = 0;
            items.forEach((item: any) => {
              const isSingle = item.VM_SingleReceipt === 'Y' || item.SingleReceipt === 'Y';
              const assignedToken = isSingle
                ? String(singleBaseToken + currentOffset)
                : firstExistingToken || String(baseToken);
              item.TokenNo = assignedToken;
              item.Slno = assignedToken;
              if (isSingle) {
                const qtyNum = parseInt(item.Qty, 10) || 1;
                currentOffset += qtyNum > 1 ? qtyNum : 1;
              }
            });
          });
          resolve();
        },
        error: () => {
          resolve();
        },
      });
    });
  }

  onSubmitBookingDetailsApiCall(formattedData: any) {
    this.masterservice.vazhipadBooking(formattedData).subscribe((res: any) => {
      if (res) {
        if (res.RespStatus === 'I') {
          this.receiptPrintService.setSubmitting(false);

          const BillNo = res.BillNo;
          formattedData.BillNo = BillNo;
          if (!this.cancelFlag) {
            this.receiptPrintService.setReceiptData(formattedData);
          }
          this.receiptPrintService.setBooleanValue(true);
          this.receiptPrintService.setSubmitting(false);
          this.notification.success(res.RespMsg);
          this.resetForm();

          this.eventService.notifytheupdateLastbillnumber();

          this.isDataSaved = true;
        } else {
          this.notification.error('Something went wrong. Please try again');
          this.receiptPrintService.notifyApiFailed();
          this.receiptPrintService.setSubmitting(false);
        }
      } else {
        this.notification.error('Please check your connection and try again');
        this.receiptPrintService.setSubmitting(false);
      }
    });
  }

  // form reset
  resetForm() {
    this.currentDate = new Date();
    this.tomorrowDate = new Date(this.currentDate);
    this.tomorrowDate.setDate(this.currentDate.getDate() + 1);
    this.form.reset();
    this.autofilledRows.clear();
    this.prathishtaOptions = [];
    this.filteredOptions = [];
    this.filteredCodeOptions = [];
    this.vazhipadinfo.clear();
    this.addRow(-1);
    this.updateTotalAmount();
    this.multidayBooking = [];
    this.cancelFlag = false;
  }

  // format the data based apiformat
  private formatDateFields(data: any): any {
    const formattedData = { ...data };
    if (
      formattedData.vazhipadinfo &&
      Array.isArray(formattedData.vazhipadinfo)
    ) {
      formattedData.vazhipadinfo = formattedData.vazhipadinfo.map(
        (item: any) => {
          const isToken = item.VM_Token === 'Y' || item.Token === 'Y';
          const isSingle = item.VM_SingleReceipt === 'Y' || item.SingleReceipt === 'Y';
          // Preserve empty TokenNo/Slno here so refreshTokensBeforeSubmit fetches live sequential tokens
          const tokenNum = isToken ? String(item.TokenNo || item.Slno || '').trim() : String(item.TokenNo || item.Slno || '');
          return {
            ...item,
            Slno: tokenNum,
            TokenNo: tokenNum,
            VM_Token: isToken ? 'Y' : 'N',
            Token: isToken ? 'Y' : 'N',
            VM_SingleReceipt: isSingle ? 'Y' : 'N',
            SingleReceipt: isSingle ? 'Y' : 'N',
            Vazhipad: String(item.Vazhipad),
            Vazhid: String(item.Vazhid),
            Name: String(item.Name),
            Star: String(item.Star),
            Prethista: String(item.Prethista),
            Qty: String(item.Qty),
            Rate: String(item.Rate),
            Amount: String(item.Amount),
            VazhipadDate: this.dateFormat(new Date(item.VazhipadDate)),
            TotalAmt: String(item.TotalAmt),
            Name2: String(item.Name2),
            Star2: String(item.Star2),
            Postal: String(item.Postal),
            PMid: String(item.PMid),
            Mday: String(item.Mday),
            NalBy: String(item.NalBy),
            Mmonth: String(item.Mmonth),
            FromDate: item.FromDate,
            ToDate: item.ToDate,
            SearchBy: String(item.SearchBy),
            Remarks: String(item.Remarks),
          };
        },
      );
    }
    return formattedData;
  }

  // show validatin error
  showValidationErrors(row: FormGroup): void {
    Object.keys(row.controls).forEach((key) => {
      const controlErrors: ValidationErrors = row.get(key)?.errors || {};
      if (controlErrors) {
        Object.keys(controlErrors).forEach((errorKey) => {
          switch (errorKey) {
            case 'required':
              this.notification.success(`${key} is required.`);
              break;
            case 'pattern':
              this.notification.success(`Invalid pattern for ${key}.`);
              break;
            case 'zeroRate':
              this.notification.success(`Rate cant be Zero`);
              break;
          }
        });
      }
    });
  }

  // getseasonal vazhipad data
  getSeasnalalVazhipadData(vid: string, index: number) {
    this.masterservice.getSeasonalVazhipadDateCheck(vid).subscribe({
      next: (data) => {
        if (data && data.length > 0) {
          const seasonalDates = {
            fromDate: data[0].VS_FromDate,
            toDate: data[0].VS_ToDate,
          };

          const row = this.vazhipadinfo.at(index) as FormGroup;
          const formattedFromDate = this.datePipe.transform(
            seasonalDates.fromDate,
            'yyyy-MM-dd',
          );
          const formattedToDate = this.datePipe.transform(
            seasonalDates.toDate,
            'yyyy-MM-dd',
          );
          row.get('seasonalDates')?.patchValue({
            fromDate: formattedFromDate,
            toDate: formattedToDate,
          });
          this.setVazhipadDate(index);
        } else {
          const row = this.vazhipadinfo.at(index) as FormGroup;
          row.get('seasonalDates')?.patchValue({ fromDate: '', toDate: '' });
          row.get('vazhipadDate')?.patchValue('');
        }
      },
      error: (err) => {
        const row = this.vazhipadinfo.at(index) as FormGroup;
        row.get('seasonalDates')?.patchValue({ fromDate: '', toDate: '' });
        row.get('vazhipadDate')?.patchValue('');
        this.notification.error(
          'Error fetching seasonal data. Please try again later.',
        );
      },
    });
  }
  // Define a day mapping object
  private dayMapping: { [key: number]: string } = {
    1: 'Sunday',
    2: 'Monday',
    3: 'Tuesday',
    4: 'Wednesday',
    5: 'Thursday',
    6: 'Friday',
    7: 'Saturday',
  };

  // Get the day master vazhipad data
  getDatamasterdateCheck(vid: string, index: number) {
    const row = this.vazhipadinfo.at(index) as FormGroup;
    this.masterservice.getDayMastervazhipaddateCheck(vid).subscribe({
      next: (data) => {
        const allowedDays = data.map((item: any) => item.Day);

        const allowedDayNames = allowedDays.map(
          (dayId) => this.dayMapping[dayId] || 'Unknown',
        );

        const allowDaysFormArray = row.get('allowedDays') as FormArray;

        while (allowDaysFormArray.length) {
          allowDaysFormArray.removeAt(0);
        }

        allowedDayNames.forEach((dayName: string) => {
          allowDaysFormArray.push(this.fb.control(dayName));
        });
      },
      error: (err) => {
        console.error('Error fetching day master data:', err);
      },
    });
  }

  clearAll() {
    this.resetForm();
  }

  handleTabKeyDown(event: KeyboardEvent, index: number): void {
    if (event.key === 'enter') {
      event.preventDefault();

      this.addRow(index);
    }
  }

  ngAfterViewInit(): void {
    // Focus on the first input field when the page loads
    this.firstInputElement.nativeElement.focus();
  }

  getStarbyId(id: string) {
    if (this.lang == 'en') {
      const star = this.nakshatham.find((item) => item.SM_Id == id);
      return star ? star.SM_Name : '';
    } else if (this.lang != 'en') {
      const star = this.nakshatham.find((item) => item.SM_Id == id);
      return star ? star.SM_RName : '';
    }
  }

  changeLanguage(lang: any) {
    const selectedlang = lang.target.value;
    localStorage.setItem('Language', selectedlang);
    this.ts.use(selectedlang);
  }

  @HostListener('window:keydown', ['$event'])
  handleGlobalKeyDown(event: KeyboardEvent): void {
    if (event.key === 'F1') {
      event.preventDefault(); // Prevents default browser Help action
      this.focusAndSelectVazhipad();
    }
  }

  focusAndSelectVazhipad(rowIndex?: number): void {
    let targetIndex = rowIndex;

    if (targetIndex === undefined || targetIndex === null) {
      const activeEl = document.activeElement as HTMLElement | null;
      const activeRow = activeEl?.closest('tr[id^="row-"]');
      if (activeRow && activeRow.id) {
        const match = activeRow.id.match(/^row-(\d+)$/);
        if (match) {
          targetIndex = parseInt(match[1], 10);
        }
      }
    }

    if (targetIndex === undefined || isNaN(targetIndex) || targetIndex < 0) {
      targetIndex = this.vazhipadinfo.length > 0 ? this.vazhipadinfo.length - 1 : 0;
    }

    setTimeout(() => {
      const vazhipadEl = document.getElementById(`Vazhipad-${targetIndex}`) as HTMLInputElement | null;
      if (vazhipadEl) {
        document.querySelectorAll('.highlighted').forEach((el) => el.classList.remove('highlighted'));
        vazhipadEl.classList.add('highlighted');
        vazhipadEl.focus();
        vazhipadEl.select();
      } else if (this.firstInputElement?.nativeElement) {
        this.firstInputElement.nativeElement.focus();
        this.firstInputElement.nativeElement.select?.();
      }
    }, 0);
  }

  handleKeyDowns(event: KeyboardEvent, index: number): void {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      const inputs = document.querySelectorAll(
        'form [formControlName]',
      ) as NodeListOf<HTMLInputElement>;
      if (inputs[index - 1]) {
        (inputs[index - 1] as HTMLInputElement).focus();
      }
    }
  }

  navigateToNext(event: Event, rowIndex: number, nextField: string): void {
    const keyboardEvent = event as KeyboardEvent;
    const currentTime = new Date().getTime();

    if (keyboardEvent.key === 'Enter') {
      keyboardEvent.preventDefault();

      const rowFormElements = Array.from(
        document.querySelectorAll(
          `#row-${rowIndex} input, #row-${rowIndex} mat-select, #row-${rowIndex} select, #row-${rowIndex} textarea`,
        ),
      ) as HTMLElement[];

      rowFormElements.forEach((el) => el.classList.remove('highlighted'));
      let currentIndex = rowFormElements.findIndex(
        (el) => el === document.activeElement,
      );

      if (currentIndex === -1) {
        // console.error('Current active element not found in form elements.');
        return;
      }

      const currentElement = rowFormElements[currentIndex];

      if (
        currentElement &&
        currentElement.getAttribute('formControlName') == 'VTime'
      ) {
        this.addRow(rowIndex);
        return;
      }

      const currentControlName = currentElement.getAttribute('formControlName');
      const isOptionalField = currentControlName === 'Star2' || currentControlName === 'Remarks';

      if (
        !isOptionalField &&
        (currentElement instanceof HTMLInputElement ||
          currentElement instanceof HTMLTextAreaElement ||
          currentElement instanceof HTMLSelectElement)
      ) {
        if (!currentElement.value.trim()) {
          currentElement.classList.add('invalid');
          return;
        } else {
          currentElement.classList.remove('invalid');
        }
      }

      const nextElement =
        nextField?.toLowerCase() === 'vazhipaddate'
          ? (document.getElementById(`VazhipadDate-${rowIndex}`) as HTMLElement | null)
          : rowFormElements.find(
              (el) => el.getAttribute('formControlName')?.toLowerCase() === nextField?.toLowerCase(),
            );

      if (nextElement) {
        nextElement.focus();
        if (nextElement instanceof HTMLInputElement) {
          nextElement.select();
        }
        nextElement.classList.add('highlighted');
        if (nextField?.toLowerCase() === 'starname' && rowIndex > 0) {
          this.starAutocompleteEnabled[rowIndex] = false;
        }
        if (nextElement.tagName.toLowerCase() === 'mat-select') {
          const matSelect = nextElement as any;
          if (matSelect && matSelect.open) {
            matSelect.open();
          }
        } else if (nextElement.tagName.toLowerCase() === 'select') {
          const selectElement = nextElement as HTMLSelectElement;
          const clickEvent = new MouseEvent('click', { bubbles: true });
          selectElement.dispatchEvent(clickEvent);
        }
      } else {
        let nextElement = rowFormElements[currentIndex + 1];
        while (
          nextElement &&
          (nextElement.hasAttribute('hidden') ||
            nextElement.getAttribute('disabled') !== null)
        ) {
          nextElement = rowFormElements[++currentIndex + 1];
        }
        if (nextElement) {
          nextElement.focus();
          if (nextElement instanceof HTMLInputElement) {
            nextElement.select();
          }
          if (nextElement.tagName.toLowerCase() === 'mat-select') {
            const matSelect = nextElement as any;
            if (matSelect && matSelect.open) {
              matSelect.open();
            }
          } else if (nextElement.tagName.toLowerCase() === 'select') {
            const selectElement = nextElement as HTMLSelectElement;
            const clickEvent = new MouseEvent('click', { bubbles: true });
            selectElement.dispatchEvent(clickEvent);
          }
        } else {
          console.warn('Next element not found. End of row reached.');
        }
      }
    }

    if (keyboardEvent.key === 'ArrowLeft') {
      keyboardEvent.preventDefault();

      const rowFormElements = Array.from(
        document.querySelectorAll(
          `#row-${rowIndex} input, #row-${rowIndex} mat-select, #row-${rowIndex} select, #row-${rowIndex} textarea`,
        ),
      ) as HTMLElement[];

      let currentIndex = rowFormElements.findIndex(
        (el) => el === document.activeElement,
      );

      if (currentIndex === -1) {
        // console.error('Current active element not found in form elements.');
        return;
      }

      let prevElement = rowFormElements[currentIndex - 1];

      while (
        prevElement &&
        (prevElement.hasAttribute('hidden') ||
          prevElement.getAttribute('disabled') !== null)
      ) {
        prevElement = rowFormElements[--currentIndex - 1];
      }

      if (prevElement) {
        prevElement.focus();

        if (prevElement.tagName.toLowerCase() === 'mat-select') {
          const matSelect = prevElement as any;
          if (matSelect && matSelect.open) {
            matSelect.open();
          }
        } else if (prevElement.tagName.toLowerCase() === 'select') {
          const selectElement = prevElement as HTMLSelectElement;
          const clickEvent = new MouseEvent('click', { bubbles: true });
          selectElement.dispatchEvent(clickEvent);
        }
      } else {
        console.warn('Previous element not found. Beginning of row reached.');
      }
    }

    if (keyboardEvent.key === 'ArrowDown') {
      keyboardEvent.preventDefault();

      const nextRow = document.querySelector(`#row-${rowIndex + 1}`);
      if (nextRow) {
        const firstElementInNextRow = nextRow.querySelector(
          'input, mat-select, select, textarea',
        );
        if (firstElementInNextRow) {
          (firstElementInNextRow as HTMLElement).focus();
        }
      }
    }

    if (keyboardEvent.key === 'ArrowUp') {
      keyboardEvent.preventDefault();
      const prevRow = document.querySelector(`#row-${rowIndex - 1}`);
      if (prevRow) {
        const firstElementInPrevRow = prevRow.querySelector(
          'input, mat-select, select, textarea',
        );
        if (firstElementInPrevRow) {
          (firstElementInPrevRow as HTMLElement).focus();
        }
      }
    }
  }

  getBlockingvazipadDate(vmId: any, index: any) {
    const payLoad = { Type: 'BlockingALL', Code: vmId };
    this.masterservice.getMaster(payLoad).subscribe({
      next: (data) => {
        const row = this.vazhipadinfo.at(index) as FormGroup;

        if (data && data.length > 0) {
          const blockingDatesArray = data.map((d: any) =>
            this.datePipe.transform(d.VBDate, 'yyyy-MM-dd'),
          );

          // Get the FormArray and reset it
          const blockingDatesControl = row.get(
            'blockingDates.dates',
          ) as FormArray;
          blockingDatesControl.clear();

          // Populate the FormArray with blocking dates
          blockingDatesArray.forEach((date: any) => {
            blockingDatesControl.push(new FormControl(date));
          });
          // this.setVazhipadDate(index);
          this.setVazhipadDate(index);
        } else {
          row.get('blockingDates')?.patchValue({ dates: [] });
          row.get('vazhipadDate')?.patchValue('');
          // Optionally, show a notification or alert to inform the user
        }
      },
      error: (err) => {
        // Handle error case by resetting seasonal dates
        const row = this.vazhipadinfo.at(index) as FormGroup;
        row.get('blockingDates')?.patchValue({ dates: [] });
        row.get('vazhipadDate')?.patchValue('');
        // Optionally, show a notification or alert to inform the user
        this.notification.error(
          'Error fetching blocking data. Please try again later.',
        );
      },
    });
  }

  openBillingDialog(mobileNumber: any) {
    const dialogRef = this.dialog.open(BillingViaMobilenumberComponent, {
      width: '600px',
      data: mobileNumber,
    });

    // Handle dialog result
    dialogRef.afterClosed().subscribe((result) => {
      if (!result) {
        // User pressed CANCEL → do nothing
        return;
      }

      this.nameStarArray = result.selectedData;
      this.singleorMultiDay = result.SmFlag;

      let index = this.vazhipadinfo.length - 1;

      if (this.singleorMultiDay) {
        if (index == 0) {
          this.openDevoteeMasterMultiDayDialog(index, this.nameStarArray);
        } else {
          this.openDevoteeMasterMultiDayDialog(index + 1, this.nameStarArray);
        }
      } else {
        // Add multiple rows based on the array of Name and Star pairs
        this.nameStarArray.forEach((item: { Name: string; Star: string }) => {
          this.addRowsFromNameStarArray(item.Name, item.Star, index);
          index++;
        });
      }
    });
  }

  // Method to dynamically add a row to the form
  addRowsFromNameStarArray(name: string, star: string, index: number): void {
    this.addRowForNameAndStar(index, name, star);
  }

  addRowForNameAndStar(index: number, name: string, star: string): void {
    if (index == 0) {
      const row = this.vazhipadinfo.at(index) as FormGroup;
      row.patchValue({
        Name: name,
        starName: star,
        Star: this.getStarbyIName(star),
      });
    } else {
      const newRow = this.createRow();
      newRow.patchValue({
        Name: name,
        Star: this.getStarbyIName(star),
        starName: star,
      });

      this.vazhipadinfo.insert(index, newRow);
      this.setupAutocomplete(index);
      this.setupStarAutocomplete(index);
      this.updateTotalAmount();
      this.focusOnNewRow(index);
    }
  }

  getStarbyIName(Name: string) {
    if (this.lang == 'en') {
      const star = this.nakshatham.find((item) => item.SM_Name == Name);
      return star ? star.SM_Id : '';
    } else if (this.lang != 'en') {
      const star = this.nakshatham.find((item) => item.SM_RName == Name);
      return star ? star.SM_Id : '';
    }
  }

  // opne multiday open dialog box
  openDevoteeMasterMultiDayDialog(rowIndex: number, data: any): void {
    const dialogRef = this.dialog.open(MultidayitemsComponent, {
      height: '80vh',
      width: '85vw',
      maxWidth: '100vw',
      panelClass: 'full-screen-dialog',
      disableClose: true,
      data: data,
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result) {
        // this.handleDialogData(result);
        const { finalArray, VM_MaxNo } = result;
        this.handleMultiDayBookingResult(finalArray, rowIndex, VM_MaxNo);
      }
    });
  }

  getVazhipadByid(id: any) {
    // this.VMList.find()
    const vazhipad = this.VMList.find((v) => v.VM_Id == id);
    return vazhipad ? vazhipad.VM_Name : id;
  }
  generateTimeSlots() {
    this.timeSlots = [];
    for (let i = 4; i < 20; i++) {
      const start = this.formatHour(i);
      const end = this.formatHour(i + 1);
      this.timeSlots.push(`${start} - ${end}`);
    }
  }

  formatHour(hour: number): string {
    const period = hour < 12 ? 'AM' : 'PM';
    let h = hour % 12;
    if (h === 0) h = 12;
    const hourStr = h < 10 ? `0${h}` : `${h}`;
    return `${hourStr}:00 ${period}`;
  }
  onPrathistaChange(event: Event, index: number) {
    const select = event.target as HTMLSelectElement;
    const rawValue = String(select?.value ?? '').replace(/^\d+:\s*/, '').trim();
    const selectedRow = this.vazhipadinfo.at(index) as FormGroup;
    if (!selectedRow) return;
    const selectedName = rawValue || String(selectedRow.get('Prethista')?.value ?? '').trim();
    const selectedvazhid = selectedRow.get('Vazhid')?.value;
    const vmToken = selectedRow.get('VM_Token')?.value;
    const options = this.prathishtaOptions[index] || [];
    const selectedObj =
      this.lang === 'en'
        ? options.find((opt: any) => opt.name === selectedName)
        : options.find((opt: any) => opt.rname === selectedName);

    if (selectedObj) {
      const pmid = selectedObj.id;
      selectedRow.get('PMid')?.setValue(pmid);
      if (vmToken == 'Y' && selectedvazhid) {
        this.setTocken(index, selectedvazhid, pmid, true);
      }
    }
  }

  formatDisplayDate(value: any): string {
    if (!value) return '';
    if (value instanceof Date && !isNaN(value.getTime())) {
      const dd = String(value.getDate()).padStart(2, '0');
      const mm = String(value.getMonth() + 1).padStart(2, '0');
      const yyyy = value.getFullYear();
      return `${dd}-${mm}-${yyyy}`;
    }
    const str = String(value).trim();
    const isoMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (isoMatch) {
      return `${isoMatch[3]}-${isoMatch[2]}-${isoMatch[1]}`;
    }
    const dmyMatch = str.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
    if (dmyMatch) {
      return `${dmyMatch[1]}-${dmyMatch[2]}-${dmyMatch[3]}`;
    }
    return '';
  }

  private parseDmyToIso(value: string): string | null {
    const match = String(value || '').trim().match(/^(\d{2})-(\d{2})-(\d{4})$/);
    if (!match) return null;
    const day = Number(match[1]);
    const month = Number(match[2]);
    const year = Number(match[3]);
    if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1900 || year > 2100) {
      return null;
    }
    const parsed = new Date(year, month - 1, day);
    if (
      parsed.getFullYear() !== year ||
      parsed.getMonth() !== month - 1 ||
      parsed.getDate() !== day
    ) {
      return null;
    }
    return `${String(year)}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  onDateTextInput(event: Event, index: number): void {
    const input = event.target as HTMLInputElement;
    const digits = (input.value || '').replace(/\D/g, '').slice(0, 8);
    let formatted = digits;
    if (digits.length > 4) {
      formatted = `${digits.slice(0, 2)}-${digits.slice(2, 4)}-${digits.slice(4)}`;
    } else if (digits.length > 2) {
      formatted = `${digits.slice(0, 2)}-${digits.slice(2)}`;
    }
    if (input.value !== formatted) {
      input.value = formatted;
    }
    if (digits.length === 8) {
      const iso = this.parseDmyToIso(formatted);
      const row = this.vazhipadinfo.at(index) as FormGroup;
      if (iso && row) {
        row.get('VazhipadDate')?.setValue(iso);
        row.get('VazhipadDate')?.markAsTouched();
        this.getAlreadybookedvazhipadQty(index);
      }
    }
  }

  onDateTextBlur(event: Event, index: number): void {
    const input = event.target as HTMLInputElement;
    const row = this.vazhipadinfo.at(index) as FormGroup;
    if (!row) return;
    const iso = this.parseDmyToIso(input.value);
    if (iso) {
      if (row.get('VazhipadDate')?.value !== iso) {
        row.get('VazhipadDate')?.setValue(iso);
        this.getAlreadybookedvazhipadQty(index);
      }
      input.value = this.formatDisplayDate(iso);
    } else {
      input.value = this.formatDisplayDate(row.get('VazhipadDate')?.value);
    }
  }

  openNativeDatePicker(index: number): void {
    const picker = document.getElementById(`nativeDate-${index}`) as
      | (HTMLInputElement & { showPicker?: () => void })
      | null;
    if (!picker) return;
    if (typeof picker.showPicker === 'function') {
      picker.showPicker();
    } else {
      picker.click();
    }
  }

  openCalendarPopup(index: number) {
    const row = this.vazhipadinfo.at(index);
    const vazhipadName = row.get('Vazhipad')?.value;
    const vazhipadId = row.get('Vazhid')?.value;
    const vazhmax = row.get('maxLimit')?.value;
    if (!vazhipadName || !vazhipadId) {
      this.notification.error("Please select the vazhipad")
      return;
    }
    const dialogRef = this.dialog.open(CalendarComponent, {
      width: '680px',
      maxWidth: '95vw',
      panelClass: 'calendar-dialog-panel',
      data: {
        index: index,
        vazhipadName: vazhipadName,
        vazhipadId: vazhipadId,
        currentDate: row.get('VazhipadDate')?.value,
        maxlimit: vazhmax
      }
    });
    dialogRef.afterClosed().subscribe((selectedDate: string) => {

      if (!selectedDate) return;

      row.patchValue({
        VazhipadDate: selectedDate
      });

      this.getAlreadybookedvazhipadQty(index);
      if (row.get('VM_Token')?.value === 'Y') {
        const pmid = row.get('PMid')?.value;
        this.setTocken(index, vazhipadId, pmid, true);
      }
    })
  }

  resolveStar(starVal: any): { id: string; name: string } {
    if (!starVal) {
      return { id: '28', name: this.lang === 'en' ? 'OM' : 'ഓം' };
    }
    const valStr = String(starVal).trim().toLowerCase();
    const found = (this.nakshatham || []).find((s: any) =>
      String(s.SM_Id).trim().toLowerCase() === valStr ||
      String(s.SM_Name || '').trim().toLowerCase() === valStr ||
      String(s.SM_RName || '').trim().toLowerCase() === valStr ||
      String(s.SM_Code || '').trim().toLowerCase() === valStr
    );
    if (found) {
      const name = this.lang === 'en' ? (found.SM_Name || found.SM_RName) : (found.SM_RName || found.SM_Name);
      return {
        id: String(found.SM_Id),
        name: name || (this.lang === 'en' ? 'OM' : 'ഓം')
      };
    }
    return { id: String(starVal), name: String(starVal) };
  }

  loadRebillData() {
    this.receiptPrintService.getBookingData().subscribe(data => {
      if (data && data.length) {
        if (!this.nakshatham || this.nakshatham.length === 0) {
          const payLoad = { Type: 'ListStar', Code: '' };
          this.masterservice.getStarData(payLoad).subscribe((res) => {
            this.nakshatham = res.map((item) => ({
              SM_Id: item.id,
              SM_Name: item.SM_NameEng,
              SM_Code: item.SM_Code,
              SM_RName: item.SM_Name,
            }));
            this.loadDataIntoForm(data);
          });
        } else {
          this.loadDataIntoForm(data);
        }
      } else {
        console.warn('No data received');
      }
    });
  }

  loadDataIntoForm(data: any[]) {
    this.vazhipadinfo.clear();

    data.forEach((item: any, index: number) => {
      const row = this.createRow();
      this.vazhipadinfo.push(row);
      this.setupAutocomplete(index);
      this.setupStarAutocomplete(index);

      const resolvedStar = this.resolveStar(item.Star || item.StarName || item.SM_Name);
      const starId = resolvedStar.id;
      const starName = item.StarName || resolvedStar.name;

      const prethistaName = item.Prethista || item.Prathista || item.PM_Name || '';
      const pmId = item.PMId || item.PM_ID || item.PMid || '';
      const existingToken = String(item.TokenNo || item.SlNo || item.Slno || '').trim();

      // ✅ Patch basic values FIRST
      row.patchValue({
        Vazhipad: item.Vazhipad,
        Name: item.Name,
        Name2: item.Name2,
        Star: starId,
        starName: starName,
        Star2: item.Star2,
        Qty: item.Qty,
        Rate: item.Rate,
        Amount: item.Amount,
        VazhipadDate: item.EvazDate,
        VTime: item.VTime,
        Prethista: prethistaName,
        PMid: pmId,
        MDay: item.MDay,
        NalBy: item.NalBy,
        Mmonth: item.MMonth,
        TokenNo: existingToken,
        Slno: existingToken,
      });

      // 🔥 IMPORTANT: manually trigger selection logic
      this.triggerVazhipadSelection(item.Vazhipad, index);

      // Restore starName, Prethista, PMid, and existing Token if triggerVazhipadSelection altered them
      if (starName) {
        row.get('starName')?.setValue(starName);
        row.get('Star')?.setValue(starId);
      }
      if (prethistaName) {
        row.get('Prethista')?.setValue(prethistaName);
      }
      if (pmId) {
        row.get('PMid')?.setValue(pmId);
      }
      if (existingToken && existingToken !== '0') {
        row.get('TokenNo')?.setValue(existingToken);
        row.get('Slno')?.setValue(existingToken);
      }
    });
  }
  triggerVazhipadSelection(vazhipadValue: string, index: number) {
    const row = this.vazhipadinfo.at(index) as FormGroup;
    const selected = this.findVazhipadByName(vazhipadValue);

    if (!selected) {
      return;
    }

    const cleanCode = String(selected.VM_Code ?? '').trim();
    row.get('Vazhid')?.setValue(selected.VM_Id);
    row.get('VM_Code')?.setValue(cleanCode, { emitEvent: false });
    const isSingle = (selected as any).VM_SingleReceipt === 'Y' ? 'Y' : 'N';
    row.get('VM_SingleReceipt')?.setValue(isSingle);
    row.get('SingleReceipt')?.setValue(isSingle);

    this.getSeasnalalVazhipadData(selected.VM_Id, index);
    this.getBlockingvazipadDate(selected.VM_Id, index);
    this.getDatamasterdateCheck(selected.VM_Id, index);

    this.fetchVazhipadDetails(cleanCode, index, selected.VM_Id);
  }
}
