import { Constant } from '../../../constants/constant';
import { PrathistaInfo } from './../../../models/vmaster.model';
import { Component, OnInit, inject } from '@angular/core';
import { SpinnerComponent } from '../../../shared/component/spinner/spinner.component';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { HeaderComponent } from '../../../core/layout/header/header.component';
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
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { Observable, map, startWith } from 'rxjs';
import { MasterService } from '../../../services/master/master.service';
import { VcList, Vmaster } from '../../../models/vmaster.model';
import { DuplicatecheckService } from '../../../services/duplicateCheckValidator/duplicatecheck.service';
import { UpperCaseDirective } from '../../../shared/directives/upper-case.directive';
import { NotificationService } from '../../../services/notification/notification.service';
import { Router } from '@angular/router';
import { MatSelectModule } from '@angular/material/select';
import { NameTransliterationDirective } from '../../../shared/directives/name-transliteration.directive';
import {
  generateNextMasterCode,
  populateFormAutoCode,
} from '../shared/master-code.util';
interface Deity {
  PM_ID: string;
  PM_Name: string;
  PM_RegName: string;
}
@Component({
  selector: 'app-vmaster',
  standalone: true,
  imports: [
    HeaderComponent,
    SpinnerComponent,
    MatIconModule,
    MatInputModule,
    FormsModule,
    ReactiveFormsModule,
    CommonModule,
    MatAutocompleteModule,
    MatCheckboxModule,
    UpperCaseDirective,
    MatSelectModule,
    NameTransliterationDirective,
  ],
  templateUrl: './vmaster.component.html',
  styleUrl: './vmaster.component.css',

})
export class VmasterComponent implements OnInit {
  vmRegNameLanguage: 'en' | 'ml' | 'hi' = 'ml';
  toppings = new FormControl<string[]>([], [this.prathistaValidator()]);
  Vmaster: Vmaster[] = [];
  filteredVmaster: Vmaster[] = [];
  vazhipadMasterForm: FormGroup;
  category: VcList[] = [];
  accountHead: string[] = [];
  accountSubHead: string[] = [];
  filteredAccountHead: Observable<string[]>;
  filteredCategory: Observable<VcList[]>;
  filteredAccountSubHead: Observable<string[]>;
  loading: boolean = false;
  updateFlag: boolean = false;
  editDeity: Deity[] = [];
  Id: number;
  searchQuery: string = '';
  deities: any[];
  code: string;
  showNoRecordsMessage: boolean = false;
  checkVazhipadData: number = 0;
  checkBillingVazjipad: boolean = false;
  singleReceiptCodes: string[] = [];
  private formBuilder = inject(FormBuilder);
  private masterService = inject(MasterService);
  private duplicateCheck = inject(DuplicatecheckService);
  private notification = inject(NotificationService);
  private router = inject(Router);
  sortAscending: boolean = true;
  templeName: string | null;
  constructor() {
    const domain = window.location.hostname;
    console.log(domain, 'domain name');
    this.templeName = localStorage.getItem('TempleName');
    this.vazhipadMasterForm = this.formBuilder.group({
      VM_Code: [
        '',
        [
          Validators.required,
          Validators.maxLength(10),
          Validators.pattern('^[a-zA-Z0-9]+$'),
          this.duplicateCodeValidator.bind(this),
        ],
      ],
      VM_Name: [
        '',
        [
          Validators.required,
          Validators.maxLength(100),
          this.vmNamePatternValidator.bind(this),
          this.duplicateNameValidator.bind(this),
        ],
      ],
      VM_RName: [
        '',
        [Validators.required, this.duplicateRegionalNameValidator.bind(this)],
      ],
      VM_Amt: [0, [Validators.required, Validators.pattern('^[0-9][0-9]*$')]],
      VM_MaxNo: [0, [Validators.pattern('^[0-9][0-9]*$')]],
      VM_Receipt: [false],
      VM_Booking: [false],
      VM_Blocking: [false],
      VM_Seasonal: [false],
      VM_MultiName: [false],
      VM_Device: [false],
      VM_Mobileapp: [false],
      VM_Special: [false],
      VM_Rate_Change: [false],
      VM_TimeLimit: [0, [Validators.pattern('^[0-9][0-9]*$')]],
      VM_Description: [''],
      VM_AlertMsg: [''],
      VM_Active: [true],
      DisplayMode: [false],
      ACHeadCode: [''],
      ACSubCode: [''],
      VC_Name: ['', [Validators.required]],
      VM_Time: ['1'],
      VM_SMS: [false],
      VM_Whatsapp: [false],
      VM_Mattinam: [false],
      VM_Sales: [false],
      VM_Donation: [false],
      VM_TimeSlot: [false],
      VM_CurrentDay: [false],
      VM_Token: [false],
      VM_SingleReceipt: [false],
      LifeTime: [false],
      prathistainfo: this.formBuilder.array([]),
      //  deities: this.formBuilder.array([]),
    });
  }

  ngOnInit(): void {
    this.toppings.valueChanges.subscribe((val) => {
      if (Array.isArray(val)) {
        const unique = Array.from(new Set(val.map((s) => (typeof s === 'string' ? s.trim() : s))));
        if (unique.length !== val.length) {
          this.toppings.setValue(unique, { emitEvent: false });
        }
      }
    });
    this.loadSingleReceiptCodes();
    this.getVmaster();
    this.getCategory();
    this.fetchDeities();
    this.getAccounthead();
    // this.checkVazhipadName()
    // filter for autocompleate category
    this.filteredCategory = this.vazhipadMasterForm
      .get('VC_Name')!
      .valueChanges.pipe(
        startWith(''),
        map((value) => this._filterCategory(value || ''))
      );
  }

  loadSingleReceiptCodes(): void {
    const saved = localStorage.getItem('SingleReceiptCodes');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          this.singleReceiptCodes = Array.from(
            new Set([...this.singleReceiptCodes, ...parsed.map((c) => String(c).trim())])
          );
        }
      } catch (e) { }
    }

    if (Constant.INDIVIDUAL_RECEIPT_CODES) {
      this.singleReceiptCodes = Array.from(
        new Set([
          ...this.singleReceiptCodes,
          ...Constant.INDIVIDUAL_RECEIPT_CODES.map((c: any) => String(c).trim()),
        ])
      );
    }

    fetch('assets/config/individual-receipt-codes.json?t=' + Date.now())
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) {
          const list = Array.isArray(data) ? data : Array.isArray(data.codes) ? data.codes : [];
          if (list.length > 0) {
            this.singleReceiptCodes = Array.from(
              new Set([...this.singleReceiptCodes, ...list.map((c: any) => String(c).trim())])
            );
            this.applySingleReceiptFlags();
          }
        }
      })
      .catch((err) => {
        console.warn('Could not load individual-receipt-codes.json in vmaster:', err);
      });
  }

  applySingleReceiptFlags(): void {
    if (!this.Vmaster || this.Vmaster.length === 0) return;
    this.Vmaster = this.Vmaster.map((item) => {
      const code = String(item.VM_Code || '').trim();
      const isSingle =
        this.singleReceiptCodes.includes(code) ||
        item.VM_SingleReceipt === 'Y' ||
        (item as any).SingleReceipt === 'Y';
      return {
        ...item,
        VM_SingleReceipt: isSingle ? 'Y' : 'N',
      };
    });
    this.filteredVmaster = this.Vmaster;
  }

  // filtering for category to compleate auto complete
  private _filterCategory(value: string): VcList[] {
    const category = value.toLowerCase();
    return this.category.filter((option) =>
      option.VC_Name.toLowerCase().includes(category)
    );
  }

  // get All category
  getCategory() {
    this.loading = true;
    this.masterService.getCmaster().subscribe({
      next: (cmasters) => {
        this.category = cmasters.map((item) => ({
          VC_Id: item.VC_ID,
          VC_Name: item.VC_Name,
        }));
        this.loading = false;
      },
    });
  }

  // get vmaster
  getVmaster() {
    this.loading = true;
    this.masterService.getVmaster().subscribe({
      next: (data) => {
        if (data && data.length > 0) {
          console.log(data);
          this.Vmaster = data.map((item) => {
            const code = String(item.VM_Code || '').trim();
            const isSingle =
              this.singleReceiptCodes.includes(code) ||
              item.VM_SingleReceipt === 'Y' ||
              (item as any).SingleReceipt === 'Y';
            return {
              ...item,
              VM_SingleReceipt: isSingle ? 'Y' : 'N',
            };
          });
          console.log(this.Vmaster);
          this.filteredVmaster = this.Vmaster;
          this.sortByVMCode();
        } else {
          this.Vmaster = [];
          this.filteredVmaster = [];
        }
        this.loading = false;
        this.populateAutoCode();
      },
      error: (error) => {
        this.loading = false;
        this.populateAutoCode();
        this.notification.showSuccess('Try after some Time');
      },
    });
  }

  private generateNextVMCode(): string {
    return generateNextMasterCode(this.Vmaster, (item) => item.VM_Code, 10);
  }

  private populateAutoCode(): void {
    populateFormAutoCode(
      this.vazhipadMasterForm,
      'VM_Code',
      this.updateFlag,
      this.Vmaster,
      (item) => item.VM_Code,
      10,
    );
  }
  sortByVMCode() {
    this.Vmaster.sort((a, b) => {
      const codeA = parseInt(a.VM_Code, 10);
      const codeB = parseInt(b.VM_Code, 10);

      if (isNaN(codeA)) return 1; // Consider NaN as the highest value if sorting
      if (isNaN(codeB)) return -1;

      return this.sortAscending ? codeA - codeB : codeB - codeA;
    });
  }
  // get vmaster form controls
  get vmasterFormControl() {
    return this.vazhipadMasterForm.controls;
  }

  // submit form
  onSubmit(data: Vmaster) {
    console.log(this.toppings);
    console.log(data);
    if (this.vazhipadMasterForm.valid && this.toppings.valid) {
      this.loading = true;
      const formValue = this.vazhipadMasterForm.value;
      const selectedPrathistaNames: string[] = Array.from(
        new Set(
          Array.isArray(this.toppings.value)
            ? this.toppings.value
            : []
        )
      );

      // Step 1: Create deduplicated prathistainfo array from selected prathista names
      const prathistainfo = this.buildPrathistaInfo(
        this.Id ? this.Id.toString() : '0'
      );

      // Add prathistainfo to formValue
      formValue.prathistainfo = prathistainfo;
      console.log('Form value with prathistainfo:', formValue);
      const selectedVc = this.category.find(
        (vc) => vc.VC_Name === formValue.VC_Name
      );
      console.log(selectedVc);
      if (selectedVc) {
        const VCId = selectedVc.VC_Id;
        this.masterService.createVmaster(VCId, formValue).subscribe({
          next: (res: any) => {
            console.log(res);
            this.loading = false;
            if (res.RespStatus === 'I') {
              const code = String(formValue.VM_Code || '').trim();
              if (code) {
                if (formValue.VM_SingleReceipt) {
                  if (!this.singleReceiptCodes.includes(code)) {
                    this.singleReceiptCodes.push(code);
                  }
                } else {
                  this.singleReceiptCodes = this.singleReceiptCodes.filter((c) => c !== code);
                }
                localStorage.setItem('SingleReceiptCodes', JSON.stringify(this.singleReceiptCodes));
              }
              this.getVmaster();
              this.onReset();
              this.notification.showSuccess(
                'Vazhipad details added successfully'
              );
            } else {
              this.notification.showError(res.RespMsg || 'Failed to add vazhipad');
            }
          },
          error: (error) => {
            this.loading = false;
            console.log(error);
            this.notification.showError('Error occurred while adding vazhipad');
          },
        });
      }
    } else {
      this.markFormGroupTouched(this.vazhipadMasterForm);
      this.toppings.markAsTouched();
      this.notification.showSuccess('Please Fill the Details');
    }
  }

  // resetting form controls
  onReset() {
    this.updateFlag = false;
    this.vazhipadMasterForm.reset({
      VM_Active: true,
      VM_Code: this.generateNextVMCode(),
      VM_Name: '',
      VM_RName: '',
      VM_Amt: 0,
      VM_MaxNo: 0,
      VM_Receipt: false,
      VM_Booking: false,
      VM_Blocking: false,
      VM_Seasonal: false,
      VM_MultiName: false,
      VM_Device: false,
      VM_Mobileapp: false,
      VM_Special: false,
      VM_Rate_Change: false,
      VM_SMS: false,
      VM_TimeLimit: 0,
      VM_Description: '',
      VM_AlertMsg: '',
      VM_Mattinam: false,
      VM_Donation: false,
      DisplayMode: false,
      ACHeadCode: '',
      ACSubCode: '',
      VC_Name: '',
      VM_Whatsapp: '',
      VM_Sales: false,
      VM_TimeSlot: false,
      VM_CurrentDay: false,
      VM_Token: false,
      VM_SingleReceipt: false,
      VM_Time: '1',
      LifeTime: false,
      PrathistaInfo: '',
      // prathistainfo:this.toppings
    });
    this.toppings.reset();
    this.editDeity = [];
    this.updateFlag = false;
    this.loading = false;
    this.prathistainfo.clear();
    this.checkVazhipadData = 0;
    this.checkBillingVazjipad = false;
  }

  // for editing the form fields
  onEdit(data: Vmaster) {
    this.Id = data.VM_Id;
    this.loading = true;
    this.updateFlag = true;
    this.code = data.VM_Code;
    this.checkVazhipadData = 0;
    this.checkBillingVazjipad = false;
    const id = data.VC_ID.toString();
    const selectedVc = this.category.find((vc) => vc.VC_Id == id);
    const VCName = selectedVc?.VC_Name;
    this.masterService.getVazhipadByCodeForDiety(data.VM_Code).subscribe({
      next: (diety: Deity[]) => {
        this.editDeity = diety;
        this.patchPreselectedDeities();
      },
      error: (err) => {
        console.error('Error fetching vazhipad deities', err);
      }
    });
    console.log('onEdit vazhipad data:', data);

    let foundSingleReceipt: any = undefined;
    const directKeys = [
      'VM_SingleReceipt',
      'SingleReceipt',
      'Single_Receipt',
      'VM_Single_Receipt',
      'VazhSingleReceipt',
      'Vazh_SingleReceipt',
      'VM_Single',
      'Single',
      'IsSingleReceipt',
      'SingleBill',
      'Single_Bill',
      'IndividualReceipt',
      'Individual_Receipt'
    ];

    for (const key of directKeys) {
      if ((data as any)?.[key] !== undefined && (data as any)?.[key] !== null && (data as any)?.[key] !== '') {
        foundSingleReceipt = (data as any)[key];
        break;
      }
    }

    if (foundSingleReceipt === undefined) {
      const keys = Object.keys(data || {});
      for (const k of keys) {
        const cleaned = k.toLowerCase().replace(/[^a-z0-9]/g, '');
        if (
          cleaned.includes('singlereceipt') ||
          cleaned.includes('vmsingle') ||
          cleaned.includes('vazhsingle') ||
          cleaned.includes('singlerec') ||
          cleaned === 'single'
        ) {
          const val = (data as any)[k];
          if (val !== undefined && val !== null && val !== '') {
            foundSingleReceipt = val;
            break;
          }
        }
      }
    }

    const code = String(data?.VM_Code || '').trim();
    const isCodeConfiguredAsSingle =
      (this.singleReceiptCodes && this.singleReceiptCodes.includes(code)) ||
      (Constant.INDIVIDUAL_RECEIPT_CODES &&
        Constant.INDIVIDUAL_RECEIPT_CODES.map((c: any) => String(c).trim()).includes(code));

    const isSingleReceiptYes =
      isCodeConfiguredAsSingle ||
      data.VM_SingleReceipt === 'Y' ||
      (data as any).SingleReceipt === 'Y' ||
      foundSingleReceipt === true ||
      foundSingleReceipt === 1 ||
      ['Y', 'YES', 'TRUE', '1'].includes(String(foundSingleReceipt ?? '').trim().toUpperCase());

    console.log('Single Receipt check result:', {
      code,
      foundSingleReceipt,
      isCodeConfiguredAsSingle,
      isSingleReceiptYes,
      rawObj: data
    });

    this.vazhipadMasterForm.patchValue({
      VM_Code: data.VM_Code,
      VM_Name: data.VM_Name,
      VM_RName: data.VM_RName,
      VM_Amt: data.VM_Amt,
      VM_MaxNo: data.VM_MaxNo,
      VM_Receipt: data.VM_Receipt == 'Y' ? true : false,
      VM_Booking: data.VM_Booking == 'Y' ? true : false,
      VM_Blocking: data.VM_Blocking == 'Y' ? true : false,
      VM_Seasonal: data.VM_Seasonal == 'Y' ? true : false,
      VM_MultiName: data.VM_MultiName == 'Y' ? true : false,
      VM_Device: data.VM_Device == 'Y' ? true : false,
      VM_Mobileapp: data.VM_Mobileapp == 'Y' ? true : false,
      VM_Special: data.VM_Special == 'Y' ? true : false,
      VM_Rate_Change: data.VM_Rate_Change == 'Y' ? true : false,
      VM_Sales: data.VM_Sales == 'Y' ? true : false,
      VM_Donation: data.VM_Donation == 'Y' ? true : false,
      VM_TimeLimit: data.VM_TimeLimit,
      VM_Description: data.VM_Description,
      VM_AlertMsg: data.VM_AlertMsg,
      DisplayMode: data.DisplayMode == 'Y' ? true : false,
      VM_Active: data.VM_Active == 'Y' ? true : false,
      VM_SMS: data.VM_SMS == 'Y' ? true : false,
      ACHeadCode: data.ACHeadCode,
      ACSubCode: data.ACSubCode,
      VM_Whatsapp: data.VM_Whatsapp == 'Y' ? true : false,
      VC_Name: VCName,
      VM_Time: data.VM_Time,
      VM_Mattinam: data.VM_Mattinam == 'Y' ? true : false,
      VM_TimeSlot: data.VM_TimeSlot == 'Y' ? true : false,
      VM_CurrentDay: data.VM_CurrentDay == 'Y' ? true : false,
      VM_Token: data.VM_Token == 'Y' || (data as any).Token == 'Y' ? true : false,
      VM_SingleReceipt: isSingleReceiptYes,
      LifeTime: data.LifeTime == 'Y' ? true : false,
    });
    this.vazhipadMasterForm.get('VM_SingleReceipt')?.setValue(isSingleReceiptYes);
    this.vazhipadMasterForm.markAsPristine();
    this.checkVazhipadName(this.Id);

    this.loading = false;
  }

  prathistaValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const selectedPrathista = control.value;
      if (!selectedPrathista || selectedPrathista.length === 0) {
        return { prathistaRequired: true };
      }
      return null;
    };
  }

  //update data
  onUpdate(updatedata: Vmaster) {
    console.log(updatedata);
    console.log(updatedata, this.Id);
    if (this.vazhipadMasterForm.valid && this.toppings.valid) {
      this.loading = true;
      const formValue = this.vazhipadMasterForm.value;

      // Step 1: Create deduplicated prathistainfo array from selected prathista names
      const prathistainfo = this.buildPrathistaInfo(
        this.Id ? this.Id.toString() : ''
      );

      // Add prathistainfo to formValue and updatedata
      formValue.prathistainfo = prathistainfo;
      updatedata.prathistainfo = prathistainfo;

      const selectedVc = this.category.find(
        (vc) => vc.VC_Name === formValue.VC_Name
      );

      if (selectedVc) {
        const VCId = selectedVc.VC_Id;

        this.masterService
          .updateVmaster(VCId, updatedata, this.Id)
          .subscribe({
            next: (res: any) => {
              this.loading = false;
              if (res.RespStatus === 'U' || res.RespStatus === 'I') {
                const code = String(formValue.VM_Code || this.code || '').trim();
                if (code) {
                  if (formValue.VM_SingleReceipt) {
                    if (!this.singleReceiptCodes.includes(code)) {
                      this.singleReceiptCodes.push(code);
                    }
                  } else {
                    this.singleReceiptCodes = this.singleReceiptCodes.filter((c) => c !== code);
                  }
                  localStorage.setItem('SingleReceiptCodes', JSON.stringify(this.singleReceiptCodes));
                }
                this.getVmaster();
                this.onReset();
                this.notification.showSuccess(
                  'Vazhipad details updated successfully'
                );
              } else {
                this.notification.showError(res.RespMsg || 'Failed to update vazhipad');
              }
            },
            error: (error) => {
              this.loading = false;
              this.notification.showError('Error occurred while updating vazhipad');
            },
          });
      } else {
        this.loading = false;
        this.notification.showError('Please select a valid Vazhipad Category');
      }
    } else {
      this.loading = false;
      this.markFormGroupTouched(this.vazhipadMasterForm);
      this.toppings.markAsTouched();
      this.notification.showSuccess('please fill the details');
    }
  }

  // deleteForUpdate(id: number) {
  //   this.loading = true;
  //   const Id = id + '';
  //   this.masterService.deleteVmaster(Id).subscribe((res) => {
  //     this.loading = false;
  //     this.getVmaster();
  //     // this.notification.showSuccess(' Vazhipad Details deleted successfully');
  //   });
  // }

  // deleteData

  onDeleteCheck(id: number) {
    this.checkVazhipadDelete(id);
  }

  onDelete(id: number) {
    this.loading = true;
    const Id = id + '';
    this.masterService.deleteVmaster(Id).subscribe((res) => {
      this.loading = false;
      this.getVmaster();
      this.notification.showSuccess(' Vazhipad Details deleted successfully');
    });
  }
  // search functionality by name and code
  onSearch(searchQuery: string) {
    if (!this.searchQuery.trim()) {
      this.filteredVmaster = this.Vmaster;
    } else {
      this.filteredVmaster = this.Vmaster.filter((data) => {
        console.log(data);
        return (
          data.VM_Name.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
          data.VM_Code.toLowerCase().includes(this.searchQuery.toLowerCase())
        );
      });
    }
    this.showNoRecordsMessage = this.filteredVmaster.length === 0;
  }
  // validation
  markFormGroupTouched(formGroup: FormGroup) {
    Object.values(formGroup.controls).forEach((control) => {
      control.markAsTouched();

      if (control instanceof FormGroup) {
        this.markFormGroupTouched(control);
        this.loading = false;
      }
    });
  }

  // duplicate code check validators
  duplicateCodeValidator(control: AbstractControl): ValidationErrors | null {
    if (this.updateFlag) {
      return null;
    } else {
      const code = control.value;
      if (this.duplicateCheck.vmastercheckDuplicateCode(code, this.Vmaster)) {
        return { duplicateCode: true };
      }
      return null;
    }
  }
  gotoDashBoard() {
    this.router.navigate(['/dashboard']);
  }
  vazhipadTime = [
    // {
    //   id: '0',
    //   name: 'Any time',
    // },
    {
      id: '1',
      name: 'Morning',
    },
    {
      id: '2',
      name: 'Evening',
    },
    {
      id: '3',
      name: 'Night',
    },
  ];

  comparePrathishta = (a: string, b: string): boolean => {
    return (
      String(a ?? '').trim().toLowerCase() ===
      String(b ?? '').trim().toLowerCase()
    );
  };

  private buildPrathistaInfo(
    vmId: string
  ): Array<{ PMId: string; VMId: string }> {
    const selectedNames = Array.isArray(this.toppings.value)
      ? this.toppings.value
      : [];
    const seenKeys = new Set<string>();
    const seenPMIds = new Set<string>();
    const result: Array<{ PMId: string; VMId: string }> = [];

    for (const rawName of selectedNames) {
      const normalizedName = String(rawName ?? '').trim().toLowerCase();
      if (!normalizedName || seenKeys.has(normalizedName)) continue;
      seenKeys.add(normalizedName);

      const prathista = (this.deities || []).find(
        (deity) =>
          String(deity?.PM_Name ?? '').trim().toLowerCase() === normalizedName
      );
      if (!prathista || !prathista.PM_ID) {
        console.warn(
          `Prathista with name "${rawName}" not found in deities array.`
        );
        continue;
      }
      const pmId = String(prathista.PM_ID).trim();
      if (!pmId || seenPMIds.has(pmId)) continue;
      seenPMIds.add(pmId);
      result.push({ PMId: pmId, VMId: vmId });
    }

    return result;
  }

  patchPreselectedDeities() {
    if (!this.editDeity || !this.deities || this.deities.length === 0) return;
    const preSelectedNames = this.editDeity
      .map((item: any) => {
        const itemId = item.PM_ID ?? item.PMId ?? item.id;
        const itemName = item.PM_Name ?? item.name;
        const itemRegName = item.PM_RegName ?? item.rname;

        const found = this.deities.find((d: any) => {
          const dId = d.PM_ID ?? d.PMId ?? d.id;
          const dName = d.PM_Name ?? d.name;
          const dRegName = d.PM_RegName ?? d.rname;

          if (itemId && dId && String(itemId).trim() === String(dId).trim()) {
            return true;
          }
          if (
            itemName &&
            dName &&
            String(itemName).trim().toLowerCase() === String(dName).trim().toLowerCase()
          ) {
            return true;
          }
          if (
            itemRegName &&
            dRegName &&
            String(itemRegName).trim() === String(dRegName).trim()
          ) {
            return true;
          }
          return false;
        });
        return found ? String(found.PM_Name || '').trim() : (itemName && typeof itemName === 'string' ? itemName.trim() : null);
      })
      .filter((name: any): name is string => !!name && typeof name === 'string' && name.trim() !== '');

    const seenKeys = new Set<string>();
    const uniqueNames: string[] = [];
    for (const rawName of preSelectedNames) {
      const cleanName = rawName.trim();
      const key = cleanName.toLowerCase();
      if (!key || seenKeys.has(key)) continue;
      seenKeys.add(key);
      uniqueNames.push(cleanName);
    }
    this.toppings.setValue(uniqueNames);
    this.toppings.updateValueAndValidity();
  }

  removeTopping(topping: string): void {
    const target = String(topping ?? '').trim().toLowerCase();
    const current = this.toppings.value || [];
    this.toppings.setValue(
      current.filter((t) => String(t ?? '').trim().toLowerCase() !== target)
    );
  }

  fetchDeities(): void {
    this.masterService.getPmaster().subscribe({
      next: (data: any[]) => {
        const seenNames = new Set<string>();
        const seenIds = new Set<string>();
        this.deities = (data || [])
          .map((d: any) => ({
            ...d,
            PM_ID: d?.PM_ID !== undefined && d?.PM_ID !== null ? String(d.PM_ID).trim() : '',
            PM_Name: String(d?.PM_Name || '').trim(),
            PM_RegName: String(d?.PM_RegName || '').trim(),
          }))
          .filter((d: any) => {
            const key = d.PM_Name.toLowerCase();
            if (!key || seenNames.has(key)) return false;
            if (d.PM_ID && seenIds.has(d.PM_ID)) return false;
            seenNames.add(key);
            if (d.PM_ID) seenIds.add(d.PM_ID);
            return true;
          });
        if (this.editDeity && this.editDeity.length > 0) {
          this.patchPreselectedDeities();
        }
      },
      error: (error) => {
        console.error('Error fetching deities', error);
      },
    });
  }
  // addDeitiesCheckboxes(): void {
  //   const deitiesFormArray = this.vazhipadMasterForm.get(
  //     'prathistainfo'
  //   ) as FormArray;
  //   this.deities.forEach(() =>
  //     deitiesFormArray.push(this.formBuilder.control(false))
  //   );
  // }

  get prathistainfo() {
    return this.vazhipadMasterForm.get('prathistainfo') as FormArray;
  }

  vmNamePatternValidator(control: AbstractControl): ValidationErrors | null {
    const value = control.value;
    if (!value) {
      return null;
    }
    if (this.checkVazhipadData > 0 || (this.updateFlag && control.pristine)) {
      return null;
    }
    return /^[a-zA-Z0-9/()\-\s]+$/.test(value) ? null : { pattern: true };
  }

  // duplicate name check validators
  duplicateNameValidator(control: AbstractControl): ValidationErrors | null {
    if (this.checkVazhipadData > 0) {
      return null;
    }
    const name = control.value;
    const code = this.code;
    console.log({ name, code, a: this.updateFlag });
    if (this.updateFlag) {
      if (
        this.duplicateCheck.vmastercheckDuplicateUpdateName(
          name,
          this.Vmaster,
          code
        )
      ) {
        return null;
      } else if (
        this.duplicateCheck.vmastercheckDuplicateName(name, this.Vmaster)
      ) {
        return { duplicateName: true };
      } else {
        return null;
      }
    } else {
      if (this.duplicateCheck.vmastercheckDuplicateName(name, this.Vmaster)) {
        return { duplicateName: true };
      }
      return null;
    }
  }

  // duplicate regional check validators
  duplicateRegionalNameValidator(
    control: AbstractControl
  ): ValidationErrors | null {
    if (this.checkVazhipadData > 0) {
      return null;
    }
    const name = control.value;
    const code = this.code;

    if (this.updateFlag) {
      if (
        this.duplicateCheck.vmastercheckDuplicateUpdateRegionalName(
          name,
          this.Vmaster,
          code
        )
      ) {
        return null;
      } else if (
        this.duplicateCheck.vmastercheckDuplicateRegionalName(
          name,
          this.Vmaster
        )
      ) {
        return { duplicateRName: true };
      } else {
        return null;
      }
    } else {
      if (
        this.duplicateCheck.vmastercheckDuplicateRegionalName(
          name,
          this.Vmaster
        )
      ) {
        return { duplicateRName: true };
      }
      return null;
    }
  }

  gotoPrintPage() {
    this.router.navigate(['/vazhipadReport']);
  }

  checkVazhipadName(id: any) {
    const payLoad = {
      Type: 'CheckName',
      Code: id,
    };
    this.masterService.getMaster(payLoad).subscribe({
      next: (data) => {
        console.log(data, 'check vazhipad');
        this.checkVazhipadData = Array.isArray(data) ? data.length : 0;
        this.checkBillingVazjipad = this.checkVazhipadData > 0;
        this.vazhipadMasterForm.get('VM_Name')?.updateValueAndValidity();
        this.vazhipadMasterForm.get('VM_RName')?.updateValueAndValidity();
        if (this.checkBillingVazjipad) {
          this.notification.showError(
            'You cant Rename the vazhipad name , its already make receipt so please create a new one'
          );
        }
      },
      error: (err) => {
        console.log(err, 'check vazhipad');
      },
    });
  }
  checkVazhipadDelete(id: any) {
    const payLoad = {
      Type: 'CheckName',
      Code: id,
    };
    this.masterService.getMaster(payLoad).subscribe({
      next: (data) => {
        this.checkVazhipadData = data.length;
        if (this.checkVazhipadData != 0) {
          this.checkBillingVazjipad = true;
          this.notification.showError(
            'This item has already been billed.',
            'Deletion not allowed'
          );
        } else {
          this.onDelete(id);
        }
      },
      error: (err) => {
        console.log(err, 'check vazhipad');
      },
    });
  }

  getAccounthead() {
    const payLoad = {
      Type: 'Head',
      Code: '',
    };
    this.masterService.getMaster(payLoad).subscribe({
      next: (data) => {
        console.log(data, 'account head');
      },
    });
  }
}
