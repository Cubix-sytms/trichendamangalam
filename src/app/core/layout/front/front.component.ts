import { MasterService } from './../../../services/master/master.service';
import { ToastrService } from 'ngx-toastr';
import { AfterViewInit, ChangeDetectorRef, Component, ElementRef, HostListener, OnInit, Renderer2, ViewChild, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterModule } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { MatDialog } from '@angular/material/dialog';
import { CommonModule } from '@angular/common';
import { CouterPopupComponent } from '../../couter-popup/couter-popup.component';
import { AuthService } from '../../auth/service/auth.service';
import { TranslateService } from '@ngx-translate/core';
import { TranslateModule } from '@ngx-translate/core';
import { HeaderComponent } from '../header/header.component';
@Component({
  selector: 'app-front',
  standalone: true,
  imports: [
    MatFormFieldModule,
    MatInputModule,
    MatIconModule,
    MatButtonModule,
    RouterModule,
    CommonModule,
    TranslateModule,
    HeaderComponent,
  ],
  templateUrl: './front.component.html',
  styleUrl: './front.component.css',
})
export class FrontComponent implements OnInit {
  hide: boolean = true;
  loading: boolean = false;
  errorMessage = '';
  templeName: string | null;
  logo: string | null;
  todayDate: Date = new Date();
  Role: string | null;
  countercount: number;
  allowedContercount: number | null;
  @ViewChild('billingButton') billingButton: ElementRef | undefined;
  @ViewChild('reportButton') reportButton: ElementRef | undefined;
  @ViewChild('nadavaruButton') nadavaruButton: ElementRef | undefined;
  buttons: ElementRef[] = [];
  ipAddress: string = '';
  currentIndex: number = 0;
  deviceName: string | undefined;
  lang :string | null;
  private masterService = inject(MasterService);
  private cdr = inject(ChangeDetectorRef);
  constructor(

    private renderer: Renderer2,
    private router: Router,

    private ts: TranslateService
  ) {
    this.lang = localStorage.getItem('Language');
    const userLang = navigator.language || 'en';
    const languageCode = userLang.split('-')[0];
    this.ts.setDefaultLang(languageCode);
    this.ts.use(this.lang || 'en');
    this.templeName = localStorage.getItem('TempleName');
    this.logo = localStorage.getItem('Logo');
    this.Role = localStorage.getItem('Role');
  }
  ngOnInit(): void {
    this.logo = this.masterService.getCachedLogo();
    this.masterService.logo$.subscribe((logo) => {
      this.logo = this.masterService.isValidLogo(logo) ? logo : this.masterService.getCachedLogo();
      this.cdr.markForCheck();
    });
    this.masterService.settingsData().subscribe({
      next: (data) => {
        if (data && (Array.isArray(data) ? data.length > 0 : true)) {
          const item = Array.isArray(data) ? data[0] : data;
          this.logo = this.masterService.applySettingsLogo(item);

          const cachedName = localStorage.getItem('TempleName');
          const nameVal = item?.Name || (item as any)?.templeName;
          if (nameVal) {
            this.templeName = nameVal;
            localStorage.setItem('TempleName', nameVal);
          } else if (cachedName && cachedName !== 'null' && cachedName !== 'undefined' && cachedName.trim() !== '') {
            this.templeName = cachedName;
          }
          this.cdr.markForCheck();
        } else {
          this.logo = this.masterService.getFallbackLogo();
          this.cdr.markForCheck();
        }
      },
      error: (err) => {
        console.error('Failed to load settings in FrontComponent', err);
        this.logo = this.masterService.getFallbackLogo();
        this.cdr.markForCheck();
      }
    });
  }



  getlogo(): string {
    const logoVal = this.masterService.isValidLogo(this.logo)
      ? this.logo
      : this.masterService.getCachedLogo();
    return this.masterService.formatLogoUrl(logoVal, 'assets/images/temple-logo.jpeg');
  }


















  goBack(){
    this.router.navigate(['/Home']);

  }
}
