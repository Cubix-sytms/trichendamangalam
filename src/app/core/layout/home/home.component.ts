import { MasterService } from './../../../services/master/master.service';
import { ToastrService } from 'ngx-toastr';
import { Component, DestroyRef, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { RouterModule } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { CommonModule } from '@angular/common';
import { CouterPopupComponent } from '../../couter-popup/couter-popup.component';
import { HeaderComponent } from '../header/header.component';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ChangePasswordComponent } from '../../auth/change-password/change-password.component';
import { map, Observable } from 'rxjs';
import { UserStore } from '../../../store/user.store';
import { ExpiryNotificationpopupComponent } from '../../../shared/component/expiry-notificationpopup/expiry-notificationpopup.component';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [
    MatFormFieldModule,
    MatInputModule,
    MatIconModule,
    MatButtonModule,
    RouterModule,
    CommonModule,
    HeaderComponent
  ],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css',
})
export class HomeComponent {
  hide: boolean = true;
  loading: boolean = false;
  errorMessage = '';
  templeName: string | null;
  logo: string | null;
  todayDate: Date = new Date();
  Role: string | null;
  countercount: number;
  allowedContercount: number | null;
  storedDate: any;
  Days: number;
  alreadyenterdCunter: any;
  userEnterdCounterId: string;
  private destroyRef = inject(DestroyRef);
  constructor(
    private dialog: MatDialog,
    private service: MasterService,
    private notification: ToastrService,
    private userStore: UserStore,
  ) {
    this.templeName = localStorage.getItem('TempleName');
    this.logo = localStorage.getItem('Logo');

    this.allowedContercount = Number(localStorage.getItem('Counter'));
    this.Role = (localStorage.getItem('Role') ?? '').trim().toLowerCase();
    this.getcounterCount();
  }
  ngOnInit(): void {
    this.service.logo$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((logo) => {
        this.logo = this.service.isValidLogo(logo) ? logo : this.service.getCachedLogo();
      });
    this.service.ensureLogoLoaded()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((logo) => {
        this.logo = logo;
      });
    // this.checkExpiryDate();
    const dateuserCreated = localStorage.getItem('CREATED_DT');
    const rawDays = localStorage.getItem('Days');
    this.Days =
      rawDays && rawDays !== 'null' && rawDays !== 'undefined'
        ? Number(rawDays)
        : 0;

    if (
      dateuserCreated &&
      dateuserCreated !== 'null' &&
      dateuserCreated !== 'undefined'
    ) {
      this.storedDate = new Date(dateuserCreated);
    }

    if (this.storedDate && !isNaN(this.storedDate.getTime())) {
      const currentDate = new Date();
      currentDate.setHours(0, 0, 0, 0);

      const diffInMs = Math.abs(
        this.storedDate.getTime() - currentDate.getTime(),
      );

      const diffInDays = Math.ceil(diffInMs / (1000 * 60 * 60 * 24));

      if (!isNaN(this.Days) && this.Days > 0 && diffInDays >= this.Days) {
        this.openChangePasswordDialog();
      }
    }

    const storedCounterId = localStorage.getItem('counterId');
    if (this.Role === 'admin') {
      if (!storedCounterId) {
        localStorage.setItem('counterId', '0');
      }
    } else if (this.Role === 'staff') {
      if (!storedCounterId) {
        this.openCounterIdDialog();
      } else {
        if (storedCounterId === '0') {
          this.openCounterIdDialog();
        }
      }
    }

    // else {
    //   if (!storedCounterId) {
    //     this.openCounterIdDialog();
    //   }
    // }
  }

  getLogoUrl(): string {
    const logoVal = this.service.isValidLogo(this.logo)
      ? this.logo
      : this.service.getCachedLogo();
    return this.service.formatLogoUrl(logoVal);
  }

  openCounterIdDialog(): void {
    const dialogRef = this.dialog.open(CouterPopupComponent, {
      width: '300px',
      disableClose: true,
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result) {
        this.userEnterdCounterId = result;
        this.getcounterCount();
        if (this.Role == 'admin' || this.Role == 'super') {
          localStorage.setItem('counterId', result);
        } else {
          const payLoad = {
            Type: 'CounterId',
            Code: result,
          };

          if (
            this.countercount != null &&
            this.allowedContercount != null &&
            this.countercount >= this.allowedContercount
          ) {
            this.notification.error(
              'Counter limit exceeded. Please contact the Kshethrasuvidham for assistance.',
            );
            this.openCounterIdDialog();
          } else {
            this.alreadyenterdcounterid(result).subscribe((isAlreadyUsed) => {
              if (isAlreadyUsed) {
                this.notification.error(
                  'This counter ID is already used. Please try another one.',
                );
                this.openCounterIdDialog();
                return;
              }

              this.service.ADDCOUNTER(payLoad).subscribe((data: any) => {
                if (data.RespStatus === 'I') {
                  localStorage.setItem('counterId', result);
                } else {
                  this.openCounterIdDialog();
                }
              });
            });
          }
        }
      }
    });
  }

  getcounterCount() {
    const payLoad = {
      Type: 'CounterCount',
      Code: '',
    };
    this.service.getMaster(payLoad).subscribe((data) => {
      this.countercount = Array.isArray(data) && data.length > 0 ? data[0]?.cnt ?? 0 : 0;
    });
  }
  openChangePasswordDialog() {
    const dialogRef = this.dialog.open(ChangePasswordComponent, {
      width: '300px',
      disableClose: true,
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result) {
      }
    });
  }

  alreadyenterdcounterid(counterId: string): Observable<boolean> {
    const payLoad = {
      Type: 'CounterID',
      Code: counterId,
    };

    return this.service
      .getMaster(payLoad)
      .pipe(map((data) => data && data.length > 0));
  }

  checkExpiryDate() {
    const user = this.userStore.user();
    console.log(user);
    if (!user) return;
    const installationDate = user.InstallationDate;
    const expiryDate = user.ExpiryDate;
    if (!expiryDate) return;
    const expiryParts = expiryDate.split('-');
    const expiryDateObj = new Date(
      +expiryParts[0],
      +expiryParts[1] - 1,
      +expiryParts[2],
    );

    expiryDateObj.setHours(0, 0, 0, 0);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (expiryDateObj <= today) {
      this.showExpiryDialog(expiryDate);
    }
  }
  showExpiryDialog(expiryDate: string): void {
    this.dialog.open(ExpiryNotificationpopupComponent, {
      width: '350px',
      disableClose: true,
      data: { expiryDate },
    });
  }
  getlogo() {
    const logoVal = this.service.isValidLogo(this.logo)
      ? this.logo
      : this.service.getCachedLogo();
    return this.service.formatLogoUrl(logoVal);
  }
}
