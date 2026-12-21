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
    const cached = localStorage.getItem('Logo');
    if (cached) {
      this.logo = cached;
    }
    this.masterService.logo$.subscribe((logo) => {
      if (logo) {
        this.logo = logo;
        this.cdr.markForCheck();
      }
    });
    this.masterService.settingsData().subscribe({
      next: (data) => {
        if (data && data.length > 0) {
          const cachedLogo = localStorage.getItem('Logo');
          const logoVal = data[0].logo;
          if (cachedLogo && cachedLogo !== 'null' && cachedLogo !== 'undefined' && cachedLogo.trim() !== '') {
            this.logo = cachedLogo;
          } else if (logoVal) {
            this.logo = logoVal;
            localStorage.setItem('Logo', data[0].logo);
            this.masterService.cacheLogoAsBase64(this.getlogo());
          }
          const cachedName = localStorage.getItem('TempleName');
          if (cachedName && cachedName !== 'null' && cachedName !== 'undefined' && cachedName.trim() !== '') {
            this.templeName = cachedName;
          } else if (data[0].Name) {
            this.templeName = data[0].Name;
            localStorage.setItem('TempleName', data[0].Name);
          }
          this.cdr.markForCheck();
        }
      },
      error: (err) => {
        console.error('Failed to load settings in FrontComponent', err);
        const cachedLogo = localStorage.getItem('Logo');
        if (cachedLogo) {
          this.logo = cachedLogo;
          this.cdr.markForCheck();
        }
      }
    });
  }



  getlogo(): string {
    const cached = localStorage.getItem('Logo');
    const logoVal = (cached && cached !== 'null' && cached !== 'undefined' && cached.trim() !== '')
      ? cached
      : this.logo;

    if (!logoVal || logoVal === 'null' || logoVal === 'undefined') {
      return 'assets/images/temple-logo.jpeg';
    }
    const cleanLogo = logoVal.trim();
    if (
      cleanLogo.startsWith('data:image') ||
      cleanLogo.startsWith('http://') ||
      cleanLogo.startsWith('https://') ||
      cleanLogo.startsWith('assets/')
    ) {
      return cleanLogo;
    }
    if (cleanLogo === 'temple-logo.jpeg' || cleanLogo === 'temple-logoi.png' || cleanLogo.startsWith('temple')) {
      return `assets/images/${cleanLogo}`;
    }
    return `${window.location.origin}/apis/TempleLogo/${cleanLogo}`;
  }


















  goBack(){
    this.router.navigate(['/Home']);

  }
}
