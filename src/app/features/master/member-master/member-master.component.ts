import { NameTransliterationDirective } from '../../../shared/directives/name-transliteration.directive';
import { Component, OnInit, inject } from '@angular/core';
import { HeaderComponent } from '../../../core/layout/header/header.component';
import { SpinnerComponent } from '../../../shared/component/spinner/spinner.component';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { CommonModule } from '@angular/common';
import {
  FormArray,
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MasterService } from '../../../services/master/master.service';
import { NotificationService } from '../../../services/notification/notification.service';
import { Router } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { ReportService } from '../../Report/service/report.service';
import { catchError, forkJoin, map, of, switchMap } from 'rxjs';

@Component({
  selector: 'app-member-master',
  standalone: true,
  imports: [
    HeaderComponent,
    TranslateModule,
    SpinnerComponent,
    MatIconModule,
    MatButtonModule,
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
      NameTransliterationDirective,
  ],
  templateUrl: './member-master.component.html',
  styleUrl: './member-master.component.css',
})
export class MemberMasterComponent implements OnInit {
  nameEntryLanguage: 'en' | 'ml' | 'hi' = 'ml';
  relativeNameEntryLanguage: 'en' | 'ml' | 'hi' = 'ml';
  rows: any[] = [];
  memeberForm: FormGroup;
  loading: boolean = false;
  nakshatham: any[];
  searchQuery: string = '';
  userId: string | null;
  memberList: any[];
  editFlag: boolean = false;
  memberId: string;
  memberDetails: any[];
  templeName: string | null;
  vmActivelist: any[] = [];
  filteredPmaster: any[] = [];
  lang: string | null;
  previousRelativeDetails: any[] = [];
  billedMemberIds: Set<string> = new Set<string>();
  billedMobiles: Set<string> = new Set<string>();
  private formBuilder = inject(FormBuilder);
  private masterservice = inject(MasterService);
  private reportService = inject(ReportService);
  // constructor
  constructor(
    private notification: NotificationService,
    private ts: TranslateService,

    private router: Router,
  ) {
    this.addRow();
    this.lang = localStorage.getItem('Language');
    const userLang = navigator.language || 'en';
    const languageCode = userLang.split('-')[0];
    this.ts.setDefaultLang(languageCode);
    this.ts.use(this.lang || 'en');
    this.userId = localStorage.getItem('LoginId');
    this.templeName = localStorage.getItem('TempleName');
  }

  ngOnInit(): void {
    this.getNakshthram();
    this.editFlag = false;
    this.getDevoteeMaster();
    this.getAllActivevazhipad();
    this.memeberForm = this.formBuilder.group({
      devoteeType: ['', Validators.required],
      name: ['', Validators.required],
      Gothram: [''],
      address1: ['', Validators.required],
      address2: [''],
      mobile: ['', [Validators.required, Validators.pattern(/^[0-9]{10}$/)]],
      email: [''],
      Amount: [''],
      VazhId: [''],
      endowment: [false],
      relativesDetails: this.formBuilder.array([]),
    });
    this.addRelativeDetails();
    this.memeberForm.get('endowment')?.valueChanges.subscribe((checked) => {
      this.toggleEndowmentValidators(checked);
    });
  }

  private toggleEndowmentValidators(isChecked: boolean) {
    if (isChecked) {
      this.memeberForm.get('Amount')?.setValidators([Validators.required]);
      this.memeberForm.get('VazhId')?.setValidators([Validators.required]);
    } else {
      this.memeberForm.get('Amount')?.clearValidators();
      this.memeberForm.get('VazhId')?.clearValidators();
    }

    // Update validity state
    this.memeberForm.get('Amount')?.updateValueAndValidity();
    this.memeberForm.get('VazhId')?.updateValueAndValidity();
  }

  removeDevotee(index: number) {
    if (this.relativesDetails.length === 1) {
      this.notification.showError(
        'At least one devotee is required.',
        'Validation Error',
      );
      return;
    }
    this.relativesDetails.removeAt(index);
  }

  get relativesDetails() {
    return this.memeberForm.controls['relativesDetails'] as FormArray;
  }
  addRow() {
    this.rows.unshift({});
  }
  deleteRow(index: number): void {
    this.rows.splice(index, 1);
  }
  getNakshthram() {
    const payLoad = { Type: 'ListStar', Code: '' };
    this.masterservice.getStarData(payLoad).subscribe((res) => {
      this.nakshatham = res;
    });
  }

  addRelativeDetails() {
    const lastIndex = this.relativesDetails.length - 1;
    const lastGroup = this.relativesDetails.at(lastIndex) as FormGroup;
    if (lastGroup && lastGroup.invalid) {
      lastGroup.markAllAsTouched();
      this.notification.showError(
        'Please fill in Name and Star before adding another devotee.',
      );
      return;
    }
    const relativeForm = this.formBuilder.group({
      Name: ['', Validators.required],
      Star: ['', Validators.required],
    });
    this.relativesDetails.push(relativeForm);
  }

  deleteRelativeDetails(lessonIndex: number) {
    this.relativesDetails.removeAt(lessonIndex);
  }
  onSubmit(data: any) {
    if (this.memeberForm.invalid) {
      this.memeberForm.markAllAsTouched();
      this.notification.showError('Please fill the form');
      return;
    }

    const payLoad = {
      DevoteeName: data.name,
      DevoteeType: data.devoteeType,
      Gothram: data.Gothram || '',
      Email: data.email || '',
      Mobile: data.mobile,
      MID: '',
      Cuser: this.userId,
      Address: data.address1,
      Type: 'INSERT',
      Amount: data.Amount ? data.Amount : '0',
      VazhId: data.VazhId ? data.VazhId : '0',
      DevoteeDetails: data.relativesDetails.map((relative: any) => ({
        ...relative,
        MID: '',
      })),
    };

    this.masterservice.AddDevoteeMaster(payLoad).subscribe({
      next: (res) => {
        if (this.isDevoteeSaveSuccess(res, ['I', 'U'])) {
          this.notification.showSuccess('Devotee details added successfully');
          this.resetForm();
        } else {
          this.notification.showError(
            this.extractErrorMessage(res, 'Please try after some time'),
          );
        }
      },
      error: (err) => {
        this.notification.showError(
          err?.error?.RespMsg ||
            err?.error?.message ||
            err?.message ||
            'Please try after some time',
        );
      },
    });
  }

  getDevoteeMaster() {
    const payLoad = {
      Type: 'DevoteeMaster',
      Code: '',
    };
    this.masterservice.getMaster(payLoad).subscribe({
      next: (data) => {
        this.memberList = data;
        this.filteredPmaster = data;
        this.loadBilledDevotees();
      },
    });
  }

  loadBilledDevotees(): void {
    const fromDate = '2000-01-01';
    const toDate = `${new Date().getFullYear() + 1}-12-31`;

    const safeObs = (obs: ReturnType<MasterService['getNadavaravBillNumber']>) =>
      obs.pipe(
        map((res) => (Array.isArray(res) ? res : [])),
        catchError(() => of([])),
      );

    forkJoin({
      due: safeObs(this.masterservice.getNadavaravBillNumber({ Type: 'DevoteeDue', Code: '' })),
      ledger: safeObs(this.reportService.getReport({ Type: 'DevoteeLedgerRpt', FromDate: fromDate, ToDate: toDate })),
      endowment: safeObs(this.reportService.getReport({ Type: 'EndownmentRpt', FromDate: fromDate, ToDate: toDate })),
      fee: safeObs(this.reportService.getReport({ Type: 'FeeCollectRpt', FromDate: fromDate, ToDate: toDate })),
      pendingCredit: safeObs(this.reportService.getReport({ Type: 'DevottePendingCreditCollect', FromDate: fromDate, ToDate: toDate })),
      creditCollect: safeObs(this.reportService.getReport({ Type: 'DevotteCreditCollect', FromDate: fromDate, ToDate: toDate })),
    }).subscribe((responses) => {
      const nextIds = new Set<string>();
      const nextMobiles = new Set<string>();

      const collect = (rows: any[], allowMobileFallback: boolean) => {
        rows.forEach((row) => {
          const rowMid = this.extractRowMid(row);
          if (rowMid) {
            nextIds.add(rowMid);
          } else if (allowMobileFallback) {
            const rowMobile = String(row?.MobileNo ?? row?.mobile ?? row?.Mobile ?? '').replace(/\D/g, '');
            if (rowMobile.length === 10) {
              nextMobiles.add(rowMobile);
            }
          }
        });
      };

      collect(responses.due, false);
      collect(responses.ledger, false);
      collect(responses.endowment, true);
      collect(responses.fee, true);
      collect(responses.pendingCredit, true);
      collect(responses.creditCollect, true);

      this.billedMemberIds = nextIds;
      this.billedMobiles = nextMobiles;
    });
  }

  isDeleteDisabled(member: any): boolean {
    if (!member) {
      return true;
    }
    const mid = String(member.MID ?? '').trim();
    if (mid && this.billedMemberIds.has(mid)) {
      return true;
    }
    const mobileDigits = String(member.mobile ?? '').replace(/\D/g, '');
    return mobileDigits.length === 10 && this.billedMobiles.has(mobileDigits);
  }

  onDeleteCheck(member: any) {
    if (!member || this.loading || this.isDeleteDisabled(member)) {
      return;
    }
    const mid = String(member.MID ?? '').trim();
    if (!mid) {
      return;
    }
    const mobile = String(member.mobile ?? '').replace(/\D/g, '');
    const fromDate = '2000-01-01';
    const toDate = `${new Date().getFullYear() + 1}-12-31`;

    this.loading = true;

    const toCheckResult = (
      obs: ReturnType<MasterService['getNadavaravBillNumber']>,
      matcher: (res: any) => boolean,
    ) =>
      obs.pipe(
        map((res) => ({ ok: true, found: matcher(res) })),
        catchError(() => of({ ok: false, found: false })),
      );

    forkJoin([
      toCheckResult(
        this.masterservice.getNadavaravBillNumber({ Type: 'DevoteeDue', Code: mid }),
        (res) =>
          Array.isArray(res) &&
          res.some((row) => {
            const rowMid = this.extractRowMid(row);
            return rowMid ? rowMid === mid : true;
          }),
      ),
      toCheckResult(
        this.reportService.getReport({ Type: 'DevoteeLedgerRpt', FromDate: fromDate, ToDate: toDate }),
        (res) => this.hasMatchingDevoteeBill(res, mid, mobile, false),
      ),
      toCheckResult(
        this.reportService.getReport({ Type: 'EndownmentRpt', FromDate: fromDate, ToDate: toDate }),
        (res) => this.hasMatchingDevoteeBill(res, mid, mobile, true),
      ),
      toCheckResult(
        this.reportService.getReport({ Type: 'FeeCollectRpt', FromDate: fromDate, ToDate: toDate }),
        (res) => this.hasMatchingDevoteeBill(res, mid, mobile, true),
      ),
      toCheckResult(
        this.reportService.getReport({ Type: 'DevottePendingCreditCollect', FromDate: fromDate, ToDate: toDate }),
        (res) => this.hasMatchingDevoteeBill(res, mid, mobile, true),
      ),
      toCheckResult(
        this.reportService.getReport({ Type: 'DevotteCreditCollect', FromDate: fromDate, ToDate: toDate }),
        (res) => this.hasMatchingDevoteeBill(res, mid, mobile, true),
      ),
      toCheckResult(
        this.masterservice.getVazhipadWiseReport({
          Type: 'DevoteeCredit',
          FromDate: toDate,
          ToDate: toDate,
          PMId: mid,
          VazhId: mid,
        }),
        (res) => Array.isArray(res) && Number(res[0]?.Credit ?? res[0]?.credit ?? 0) > 0,
      ),
      toCheckResult(
        this.masterservice.getVazhipadWiseReport({
          Type: 'DevoteeDebit',
          FromDate: toDate,
          ToDate: toDate,
          PMId: mid,
          VazhId: mid,
        }),
        (res) => Array.isArray(res) && Number(res[0]?.Debit ?? res[0]?.debit ?? 0) > 0,
      ),
    ]).subscribe({
      next: (results) => {
        this.loading = false;
        const hasBills = results.some((r) => r.found);
        const anySucceeded = results.some((r) => r.ok);

        if (hasBills) {
          this.billedMemberIds.add(mid);
          this.notification.showError(
            'This devotee already has bills generated and cannot be deleted.',
            'Deletion not allowed',
          );
          return;
        }
        if (!anySucceeded) {
          this.notification.showError(
            'Unable to verify existing bills. Please try again.',
            'Deletion not allowed',
          );
          return;
        }
        this.onDeleteAll(mid);
      },
      error: () => {
        this.loading = false;
        this.notification.showError(
          'Unable to verify existing bills. Please try again.',
          'Deletion not allowed',
        );
      },
    });
  }

  private extractRowMid(row: any): string {
    const rawMid = row?.MID ?? row?.MId ?? row?.mid ?? row?.MemberId ?? row?.Memberid;
    return rawMid !== undefined && rawMid !== null ? String(rawMid).trim() : '';
  }

  private hasMatchingDevoteeBill(
    res: any,
    mid: string,
    mobileDigits: string,
    allowMobileFallback: boolean,
  ): boolean {
    if (!Array.isArray(res) || res.length === 0) {
      return false;
    }
    return res.some((row) => {
      const rowMid = this.extractRowMid(row);
      if (rowMid) {
        return rowMid === mid;
      }
      if (allowMobileFallback && mobileDigits.length === 10) {
        const rowMobile = String(row?.MobileNo ?? row?.mobile ?? row?.Mobile ?? '').replace(/\D/g, '');
        return rowMobile === mobileDigits;
      }
      return false;
    });
  }

  onDeleteAll(id: string) {
    const payLoad = {
      Type: 'DevoteeMaster',
      Id: id.toString(),
    };

    this.loading = true;
    this.masterservice.deleteMaster(payLoad).subscribe({
      next: (data) => {
        this.loading = false;
        const status = String(this.unwrapApiResponse(data)?.RespStatus ?? '').trim().toUpperCase();
        if (status === 'F' || status === 'E' || status === 'N') {
          this.notification.showError(
            this.extractErrorMessage(data, 'This devotee cannot be deleted.'),
            'Deletion not allowed',
          );
          return;
        }
        this.getDevoteeMaster();
        this.resetForm();
      },
      error: (err) => {
        this.loading = false;
        this.notification.showError(
          err?.error?.RespMsg || err?.error?.message || 'Unable to delete devotee.',
          'Deletion not allowed',
        );
      },
    });
  }

  onEdit(member: any) {
    this.editFlag = true;
    this.memberId = member.MID;
    const payLoad = {
      Type: 'EditDevoteeMaster',
      Code: this.memberId,
    };
    this.memeberForm.patchValue({
      name: member.Name,
      address1: member.Address,
      Gothram: member.Gothram,
      mobile: member.mobile,
      email: member.email,
      devoteeType: member.Mtype,
    });
    if (member.VazhId != 0 && member.Amount > 0) {
      this.memeberForm.patchValue({
        endowment: true,
        VazhId: member.VazhId ? member.VazhId : 0,
        Amount: member.Amount ? member.Amount : 0,
      });
    } else {
      this.memeberForm.patchValue({
        endowment: false,
        VazhId: member.VazhId ? member.VazhId : '',
        Amount: member.Amount ? member.Amount : 0,
      });
    }
    this.masterservice.getMaster(payLoad).subscribe({
      next: (data) => {
        if (data && Array.isArray(data)) {
          this.memberDetails = data;
          this.relativesDetails.clear();
          this.memberDetails.forEach((relative: any) => {
            this.relativesDetails.push(
              this.formBuilder.group({
                Name: [relative.Name, Validators.required],
                Star: [relative.Star, Validators.required],
              }),
            );
          });
        } else {
          console.error('Invalid data format received:', data);
        }
      },
      error: (err) => {
        this.notification.showError('Error fetching member details:', err);
      },
    });
  }


  onUpdate(data: any) {
    if (this.memeberForm.invalid) {
      this.memeberForm.markAllAsTouched();
      this.notification.showError('Please fill the form');
      return;
    }

    this.previousRelativeDetails = [...this.relativesDetails.value];

    if (data) {
      const deletePayload = {
        Type: 'DevoteeDetails',
        Id: this.memberId,
      };

      const updatePayload = {
        DevoteeType: data.devoteeType,
        DevoteeName: data.name,
        Email: data.email || '',
        Mobile: data.mobile,
        MID: this.memberId,
        Gothram: data.Gothram || '',
        Cuser: this.userId,
        Address: data.address1,
        Amount: data.Amount ? data.Amount : '0',
        VazhId: data.VazhId ? data.VazhId : '0',
        Type: 'UPDATE',
        DevoteeDetails: this.previousRelativeDetails.map((relative: any) => ({
          ...relative,
          MID: this.memberId,
        })),
      };

      this.masterservice
        .deleteMaster(deletePayload)
        .pipe(
          switchMap(() => {
            return this.masterservice.AddDevoteeMaster(updatePayload);
          }),
        )
        .subscribe({
          next: (res: any) => {
            if (this.isDevoteeSaveSuccess(res, ['U', 'I'])) {
              this.notification.showSuccess(
                'Devotee details updated successfully',
              );
              this.resetForm();
            } else {
              this.notification.showError(
                this.extractErrorMessage(res, 'Please try after some time'),
              );
            }
          },
          error: (err) => {
            console.error('Error during delete or update:', err);
            this.notification.showError(
              err?.error?.RespMsg ||
                err?.error?.message ||
                err?.message ||
                'Please try after some time',
            );
          },
        });
    }
  }

  private unwrapApiResponse(res: any): any {
    if (Array.isArray(res)) {
      return res.length > 0 ? res[0] : null;
    }
    return res;
  }

  private isDevoteeSaveSuccess(res: any, expectedStatuses: string[]): boolean {
    const item = this.unwrapApiResponse(res);
    if (!item) {
      return false;
    }
    if (typeof item === 'string') {
      const normalized = item.trim().toUpperCase();
      return (
        expectedStatuses.includes(normalized) ||
        normalized === 'S' ||
        normalized === 'OK' ||
        normalized.includes('SUCCESS')
      );
    }
    const rawStatus =
      item.RespStatus ?? item.respStatus ?? item.Status ?? item.status ?? '';
    const status = String(rawStatus).trim().toUpperCase();
    const rawMsg = item.RespMsg ?? item.respMsg ?? item.Message ?? item.message ?? '';
    const msg = String(rawMsg).trim().toLowerCase();

    if (
      status === 'F' ||
      status === 'E' ||
      status === 'N' ||
      status === 'FAIL' ||
      status === 'FAILED' ||
      status === 'ERROR'
    ) {
      return false;
    }
    if (
      msg.startsWith('error') ||
      msg.includes('failed') ||
      msg.includes('unable to')
    ) {
      return false;
    }
    if (
      expectedStatuses.includes(status) ||
      status === 'S' ||
      status === 'Y' ||
      status === 'OK' ||
      status === 'SUCCESS'
    ) {
      return true;
    }
    if (
      msg.includes('success') ||
      msg.includes('inserted') ||
      msg.includes('updated') ||
      msg.includes('saved')
    ) {
      return true;
    }
    if (!status && (item.MID !== undefined || item.mid !== undefined)) {
      return true;
    }
    return false;
  }

  private extractErrorMessage(res: any, fallback: string): string {
    const item = this.unwrapApiResponse(res);
    const msg = item?.RespMsg ?? item?.respMsg ?? item?.Message ?? item?.message;
    return msg && String(msg).trim() ? String(msg).trim() : fallback;
  }

  resetForm() {
    this.memeberForm.reset();
    this.relativesDetails.clear(); // Clears the FormArray
    this.addRelativeDetails(); // Ensures at least one relative entry remains
    this.editFlag = false;
    this.getDevoteeMaster();
  }

  gotoDashBoard() {
    this.router.navigate(['/dashboard']);
  }

  printMemberslist() {
    this.router.navigate(['members-list']);
  }
  printEndowmentlist() {
    this.router.navigate(['endowment-register']);
  }

  getAllActivevazhipad() {
    this.masterservice.getAllActiveVazhipad().subscribe((data) => {
      this.vmActivelist = data.map((item) => ({
        VM_Id: item.VM_Id,
        VM_Name: item.VM_Name,
        VM_Code: item.VM_Code,
        VM_RName: item.VM_RName,
      }));
    });
  }

  onEndowmentChange() {
    this.toggleEndowmentFields();
  }

  private toggleEndowmentFields() {
    const endowmentChecked = this.memeberForm.get('endowment')?.value;
    if (!endowmentChecked) {
      this.memeberForm.get('Amount')?.reset();
      this.memeberForm.get('VazhId')?.reset();
    }
  }

  onSearch() {
    if (!this.searchQuery.trim()) {
      this.filteredPmaster = this.memberList;
    } else {
      this.filteredPmaster = this.memberList.filter((data) => {
        return (
          data.Name.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
          data.mobile.toLowerCase().includes(this.searchQuery.toLowerCase())
        );
      });
    }
  }
}
