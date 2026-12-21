import { Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { SpinnerComponent } from '../../../../shared/component/spinner/spinner.component';
import { HeaderComponent } from '../../../../core/layout/header/header.component';
import { DuplicatecheckService } from '../../../../services/duplicateCheckValidator/duplicatecheck.service';
import { MasterService } from '../../../../services/master/master.service';

@Component({
  selector: 'app-user',
  standalone: true,
  imports: [
    HeaderComponent,
    CommonModule,
    SpinnerComponent,
    MatIconModule,
    FormsModule,
    ReactiveFormsModule,
  ],
  templateUrl: './user.component.html',
  styleUrl: './user.component.css',
})
export class UserComponent {
  loading: boolean = false;
  userForm: FormGroup;
  loginId: string | null;
  staffList: any[] = [];
  searchQuery: string = '';
  updateFlag: boolean = false;
  templeName:string | null;
  filteredUmaster: any[] = [];
  id: string;
  code: number;
  userdata:any[];
  currentRole: string | null = null;
  private duplicateCheck = inject(DuplicatecheckService);
  constructor(
    private fb: FormBuilder,
    private service: MasterService,
    private notification: ToastrService,
    private router:Router
  ) {
    this.loginId = localStorage.getItem('LoginId');
    this.templeName = localStorage.getItem('TempleName') || 'Default Temple Name';
    this.currentRole = localStorage.getItem('Role'); // <-- Add this

    this.userForm = this.fb.group({
      LoginId: [''],
      username: ['', [ Validators.required,
        Validators.maxLength(100),
        this.duplicateNameValidator.bind(this),]],
      password: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      mobile: [
        '',
        [
          Validators.required,
          Validators.pattern(/^\d{10}$/), // Ensures a 10-digit number
        ],
      ],
      Address1: [''],
      Role: ['', Validators.required],
      Type: ['INSERT'],
      Active: [true],
    });
  }

  ngOnInit() {
    this.getStaffList();
  }

  getStaffList() {
    const payLoad = { Type: 'ListStaff', Code: '' };
    this.service.getMaster(payLoad).subscribe({
      next: (data) => {
        console.log(data);
        this.staffList = data;
        console.log(this.staffList)
        this.staffList.sort((a, b) => {
        const nameA = a.UName?.toLowerCase() || '';
        const nameB = b.UName?.toLowerCase() || '';
        return nameA.localeCompare(nameB);
      });
       this.applyRoleFilter();
      },
      error: (err) => {
        this.notification.error(
          'Failed to load staff list. Please try again later.'
        );
        console.error(err);
      },
    });
  }

  onSubmit() {
   if (this.userForm.invalid) {
    this.showValidationErrors();
    return;
  }

    const payLoad = {
      LoginId: '',
      username: (this.userForm.value.username ?? '').toString().trim(),
      password: this.userForm.value.password,
      email: (this.userForm.value.email ?? '').toString().trim(),
      mobile: (this.userForm.value.mobile ?? '').toString().trim(),
      Address1: (this.userForm.value.Address1 ?? '').toString().trim(),
      Role: (this.userForm.value.Role ?? '').toString().trim().toLowerCase(),
      Type: 'INSERT',
      Active: this.userForm.value.Active == true ? 'Y' : 'N',
    };
    this.service.createStaffmanagement(payLoad).subscribe({
      next: (data) => {
        if (data?.RespStatus === 'I') {
          this.notification.success(data?.RespMsg || 'User added successfully');
          this.getStaffList();
          this.reset();
        } else {
          this.notification.error(
            data?.RespMsg || 'something went wrong please try after some time'
          );
        }
      },
      error: () => {
        this.notification.error('something went wrong please try after some time');
      },
    });
  }

  reset() {
    this.updateFlag = false;
    this.id = '';
    this.userForm.reset({
      LoginId: '',
      Type: 'INSERT',
      Active: true,
      username: '',
      password: '',
      email: '',
      mobile: '',
      Address1: '',
      Role: '',
    });
    this.userForm.markAsPristine();
    this.userForm.markAsUntouched();
  }

  onEdit(item: any) {
    const loginId = item?.UId ?? item?.LoginId ?? '';
    const normalizedRole = (item?.Role ?? '').toString().trim().toLowerCase();
    const isActive =
      item?.Active === true ||
      String(item?.Active ?? '').trim().toUpperCase() === 'Y';

    this.id = String(loginId);
    this.updateFlag = true;
    this.userForm.patchValue({
      LoginId: loginId,
      username: item?.UName ?? item?.username ?? '',
      password: item?.UPwd ?? item?.password ?? '',
      email: item?.UEmailId ?? item?.email ?? '',
      mobile: item?.Umobile ?? item?.mobile ?? '',
      Address1: item?.Address1 ?? item?.Address ?? item?.UAddress ?? '',
      Role: normalizedRole,
      Type: 'UPDATE',
      Active: isActive,
    });
    this.userForm.get('username')?.updateValueAndValidity({ emitEvent: false });
    this.userForm.markAsPristine();
  }

  onUpdate() {
    if (this.userForm.invalid) {
      this.showValidationErrors();
      return;
    }

    const payLoad = {
      LoginId: this.id || this.userForm.value.LoginId,
      username: (this.userForm.value.username ?? '').toString().trim(),
      password: this.userForm.value.password,
      email: (this.userForm.value.email ?? '').toString().trim(),
      mobile: (this.userForm.value.mobile ?? '').toString().trim(),
      Address1: (this.userForm.value.Address1 ?? '').toString().trim(),
      Role: (this.userForm.value.Role ?? '').toString().trim().toLowerCase(),
      Type: 'UPDATE',
      Active: this.userForm.value.Active == true ? 'Y' : 'N',
    };
    this.service.createStaffmanagement(payLoad).subscribe({
      next: (data) => {
        if (data?.RespStatus === 'U' || data?.RespStatus === 'I') {
          this.notification.success(data?.RespMsg || 'User Data Updated successfully');
          this.getStaffList();
          this.updateFlag = false;
          this.reset();
        } else {
          this.notification.error(
            data?.RespMsg || 'something went wrong please try after some time'
          );
        }
      },
      error: () => {
        this.notification.error('something went wrong please try after some time');
      },
    });
  }

  onDelete(id: string) {
    const payLoad = {
      Type: 'CheckUser',
      Code: id,
    };
    this.service.getMaster(payLoad).subscribe((data) => {
      this.userdata = Array.isArray(data) ? data : [];
      if (this.userdata.length > 0) {
        this.notification.error('This user is not allowed to delete ');
      } else if (confirm('Are you sure you want to delete this user?')) {
        const deletePayLoad = { Type: 'Staff', Id: id };
        this.service.deleteMaster(deletePayLoad).subscribe(() => {
          this.getStaffList();
        });
      }
    });
  }


  gotoBack(){
    this.router.navigate(['/dashboard'])
  }

  
// duplicate code check validators
duplicateNameValidator(control: AbstractControl): ValidationErrors | null {
  const name = (control.value ?? '').toString().trim().toLowerCase();
  if (!name || !Array.isArray(this.staffList)) {
    return null;
  }

  const isDuplicate = this.staffList.some((user) => {
    const existingName = (user?.UName ?? '').toString().trim().toLowerCase();
    if (existingName !== name) return false;
    if (this.updateFlag && this.id !== undefined && this.id !== null && this.id !== '') {
      return String(user?.UId) !== String(this.id);
    }
    return true;
  });

  return isDuplicate ? { duplicateName: true } : null;
}

get pmasterFormFormControl() {
  return this.userForm.controls;
}

private getVisibleUsersForCurrentRole(): any[] {
  const currentRole = (this.currentRole ?? '').toString().trim().toLowerCase();
  if (currentRole === 'super') {
    return this.staffList;
  }
  return this.staffList.filter((user) => {
    const role = (user?.Role ?? '').toString().trim().toLowerCase();
    return role === 'staff' || role === 'audit';
  });
}

onSearch() {
  const query = this.searchQuery.trim().toLowerCase();
  const filteredList = this.getVisibleUsersForCurrentRole();

  if (!query) {
    this.filteredUmaster = filteredList;
  } else {
    this.filteredUmaster = filteredList.filter(
      (d) =>
        d.UName?.toLowerCase().includes(query) ||
        d.Umobile?.toLowerCase().includes(query) ||
        d.UEmailId?.toLowerCase().includes(query) ||
        d.Role?.toLowerCase().includes(query)
    );
  }
}



showValidationErrors() {
  const controls = this.userForm.controls;

  Object.keys(controls).forEach((fieldName) => {
    const control = controls[fieldName];
    if (control.invalid) {
      // show messages depending on field name and error type
      if (control.errors?.['required']) {
        this.notification.error(`${this.getFieldLabel(fieldName)} is required`, 'Validation Error');
      }
      if (control.errors?.['pattern']) {
        if (fieldName === 'mobile') {
          this.notification.error('Mobile number must be a 10-digit number', 'Validation Error');
        } else {
          this.notification.error(`Invalid ${this.getFieldLabel(fieldName)} format`, 'Validation Error');
        }
      }
      if (control.errors?.['email']) {
        this.notification.error('Invalid email format', 'Validation Error');
      }
      if (control.errors?.['maxlength']) {
        this.notification.error(`${this.getFieldLabel(fieldName)} is too long`, 'Validation Error');
      }
      if (control.errors?.['duplicateName']) {
        this.notification.error('Username already exists', 'Validation Error');
      }
    }
  });
}
getFieldLabel(fieldName: string): string {
  const labels: { [key: string]: string } = {
    username: 'Username',
    password: 'Password',
    email: 'Email',
    mobile: 'Mobile number',
    Address1: 'Address',
    Role: 'Role',
  };
  return labels[fieldName] || fieldName;
}

applyRoleFilter() {
  this.onSearch();
}


}
