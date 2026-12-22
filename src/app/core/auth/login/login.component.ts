import {
  Component,
  ElementRef,
  OnInit,
  ViewChild,
  inject,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatButtonModule } from '@angular/material/button';
import { Router, RouterModule } from '@angular/router';
import {
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Login } from '../../../models/login.model';
import { AuthService } from '../service/auth.service';
import { SpinnerComponent } from '../../../shared/component/spinner/spinner.component';
import { CommonModule } from '@angular/common';
import { MatDialog } from '@angular/material/dialog';
import { CouterPopupComponent } from '../../couter-popup/couter-popup.component';
import { MasterService } from '../../../services/master/master.service';
import { ExpiryNotificationpopupComponent } from '../../../shared/component/expiry-notificationpopup/expiry-notificationpopup.component';
import { UserStore } from '../../../store/user.store';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    MatFormFieldModule,
    MatInputModule,
    CommonModule,
    MatIconModule,
    MatButtonModule,
    SpinnerComponent,
    RouterModule,
    ReactiveFormsModule,
  ],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css',
})
export class LoginComponent implements OnInit {
  hide: boolean = true;
  loginForm: FormGroup;
  loading: boolean = false;
  errorMessage = '';
  templeName: string = localStorage.getItem('TempleName') ?? '';
  logo: string = localStorage.getItem('Logo') ?? '';
  todayDate: Date = new Date();
  Language: string = 'en';
  installationDtae: string;
  expiryDate: string;
  settingsLoaded = false;
  notification: string;
  @ViewChild('passwordInput') passwordInput!: ElementRef;
  @ViewChild('usernameInput') usernameInput!: ElementRef;
  private readonly formBuilder = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly userStore = inject(UserStore);
  currentyear: number = new Date().getFullYear()
  constructor(
    private dialog: MatDialog,
    private service: MasterService,
  ) { }
  ngOnInit(): void {
    this.currentyear = new Date().getFullYear();
    this.logo = this.service.getCachedLogo();
    const cachedName = localStorage.getItem('TempleName');
    if (cachedName) {
      this.templeName = cachedName;
    }
    this.service.logo$.subscribe((logo) => {
      this.logo = this.service.isValidLogo(logo) ? logo : this.service.getCachedLogo();
    });
    this.getTempleData();
    this.loginForm = this.formBuilder.group({
      username: ['', [Validators.required]],
      password: ['', [Validators.required]],
    });

    setTimeout(() => {
      this.usernameInput?.nativeElement.focus();
    }, 0);
  }

  openCounterIdDialog(): void {
    const dialogRef = this.dialog.open(CouterPopupComponent, {
      width: '300px',
      disableClose: true,
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result) {
        const payLoad = {
          Type: 'CounterId',
          Code: result,
        };

        this.service.getMaster(payLoad).subscribe((data) => {
          localStorage.setItem('counterId', result);
        });
      }
    });
  }

  submitLogin(login: Login) {
    this.errorMessage = '';
    const username = login?.username?.toString().trim();
    const password = login?.password?.toString().trim();

    if (!username || !password) {
      this.loading = false;
      this.errorMessage = 'Please Enter your Username and Password';
      if (!username) {
        this.usernameInput?.nativeElement.focus();
      } else {
        this.focusPassword();
      }
      return;
    }

    this.loading = true;
    this.authService.getLoginInfo({ username, password }).subscribe({
      next: (rawResponse) => {
        this.loading = false;
        const response = Array.isArray(rawResponse) ? rawResponse[0] : rawResponse;
        const alertMsg = (response?.alertmsg ?? '').toString().trim().toLowerCase();
        if (alertMsg === 'login sucessfully' || alertMsg === 'login successfully') {
          const normalizedRole = (response?.Role ?? '').toString().trim().toLowerCase();
          const createdDt = response?.CREATED_DT ? String(response.CREATED_DT) : '';
          const daysVal = response?.Days !== null && response?.Days !== undefined ? String(response.Days) : '0';

          localStorage.setItem('name', response.name ?? '');
          localStorage.setItem('username', response.username ?? '');
          localStorage.setItem('password', response.password ?? '');
          localStorage.setItem('alertmsg', response.alertmsg ?? '');
          localStorage.setItem('Role', normalizedRole);
          localStorage.setItem('LoginId', response.LoginId ?? '');
          sessionStorage.setItem('loggedIn', 'true');
          localStorage.setItem('loggedIn', 'true');
          localStorage.setItem('CREATED_DT', createdDt);
          localStorage.setItem('Days', daysVal);
          this.userStore.setUser({
            name: response.name ?? '',
            username: response.username ?? '',
            password: response.password ?? '',
            role: normalizedRole,
            loginId: response.LoginId ?? '',
            createdDt,
            days: daysVal,
            templeName: this.templeName,
            address: localStorage.getItem('Address') || '',
            logo: this.logo,
            counter: localStorage.getItem('Counter') || '',
            language: localStorage.getItem('Language') || '',
            printer: localStorage.getItem('Printer') || '',
          });
          if (normalizedRole === 'audit') {
            this.router.navigate(['/getReport']);
          } else {
            this.router.navigate(['/Home']);
          }
        } else {
          this.errorMessage = response?.alertmsg || 'enter valid username or password';
        }

        this.loginForm.reset();
      },
      error: (error) => {
        console.error(error);
        this.loading = false;
        this.errorMessage = 'Login failed. Please check your network and try again.';
      },
    });
  }

  autoLogin() {
    const login = localStorage.getItem('loggedIn');

    if (login) {
      this.router.navigate(['/front']);
    } else {
      this.router.navigate(['/login']);
    }
  }

  getTempleData() {
    // Show cached fallback only until API responds
    this.logo = this.service.getCachedLogo();
    const cachedName = localStorage.getItem('TempleName');
    if (cachedName) { this.templeName = cachedName; }
    this.service.settingsData().subscribe({
      next: (data) => {
        const item = (data && Array.isArray(data)) ? data[0] : data;
        if (item) {
          const nameVal = item.Name || (item as any).templeName;
          if (nameVal) {
            this.templeName = nameVal;
            localStorage.setItem('TempleName', this.templeName);
          } else if (cachedName && cachedName !== 'null' && cachedName !== 'undefined' && cachedName.trim() !== '') {
            this.templeName = cachedName;
          }
          // Prefer API logo; fall back to localStorage only when API has no logo
          this.logo = this.service.applySettingsLogo(data);
          this.notification = item.Notification;
          if (item.Address) localStorage.setItem('Address', item.Address);
          if (item.Counter) localStorage.setItem('Counter', String(item.Counter));
          if (item.Language) localStorage.setItem('Language', item.Language);
          if (item.Printer) localStorage.setItem('Printer', item.Printer);
          // this.userStore.updatePartial({
          //   templeName: temple.Name,
          //   address: temple.Address,
          //   logo: temple.logo,
          //   counter: temple.Counter,
          //   language: temple.Language,
          //   printer: temple.Printer,
          //   InstallationDate: temple.InstallationDate,
          //   ExpiryDate: temple.ExpiryDate,
          // });
          this.expiryDate = item.ExpiryDate;

          if (this.expiryDate) {
            const expiryDateObj = new Date(this.expiryDate);
            const today = new Date();
            expiryDateObj.setHours(0, 0, 0, 0);
            today.setHours(0, 0, 0, 0);

            if (today >= expiryDateObj) {
              this.showExpiryDialog();
            }
          }
        }
      },
      error: (err) => {
        console.error('Settings load failed, using cached data', err);
        this.logo = this.service.getFallbackLogo();
      },
    });
  }
  getlogo(): string {
    const logoVal = this.service.isValidLogo(this.logo)
      ? this.logo
      : this.service.getCachedLogo();
    return this.service.formatLogoUrl(logoVal, 'assets/images/temple-logo.jpeg');
  }

  focusPassword(event?: Event): void {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    this.hide = true;
    setTimeout(() => {
      if (this.passwordInput?.nativeElement) {
        this.passwordInput.nativeElement.focus();
        this.passwordInput.nativeElement.select();
      }
    }, 0);
  }

  getLogoUrl(): string {
    const logoVal = this.service.isValidLogo(this.logo)
      ? this.logo
      : this.service.getCachedLogo();
    return this.service.formatLogoUrl(logoVal);
  }

  showExpiryDialog(): void {
    const dialogRef = this.dialog.open(ExpiryNotificationpopupComponent, {
      width: '350px',
      disableClose: true,
      data: { expiryDate: this.expiryDate },
    });
  }
}
