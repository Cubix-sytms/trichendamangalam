import { AfterViewInit, Component, ElementRef, HostListener, OnInit, inject, ViewChild } from '@angular/core';
import { HeaderComponent } from '../layout/header/header.component';
import { SpinnerComponent } from '../../shared/component/spinner/spinner.component';
import { Router } from '@angular/router';
import {
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MasterService } from '../../services/master/master.service';
import { ToastrService } from 'ngx-toastr';
import { CommonModule } from '@angular/common';
import { Settings } from '../../models/settings.model';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [
    HeaderComponent,
    SpinnerComponent,
    FormsModule,
    ReactiveFormsModule,
    MatIconModule,
    MatInputModule,
    CommonModule,
  ],
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.css',
})
export class SettingsComponent implements OnInit, AfterViewInit {
  settingsForm: FormGroup;
  loading: boolean = false;
  templeName: string | null;
  templeDetails: Settings | null = null;
  billType: string = '';
  @ViewChild('fileInput') fileInput: any;
  @ViewChild('scrollContainer') scrollContainer?: ElementRef<HTMLDivElement>;
  canScrollDown: boolean = false;
  imagePreview: string | ArrayBuffer | null = null;
  errorMessage: string = '';
  fileInputMessageFlag: boolean = true;
  uploadedFileName: string = '';

  private formBuilder = inject(FormBuilder);
  private masterService = inject(MasterService);
  private notification = inject(ToastrService);

  constructor(private router: Router) {
    this.templeName = localStorage.getItem('TempleName');
    this.settingsForm = this.formBuilder.group({
      templeName: ['', Validators.required],
      templeAddress: ['', Validators.required],
      language: ['', Validators.required],
      printer: ['', Validators.required],
      logo: [''],
      Counter: ['', [Validators.required]],
      phone: ['', [Validators.required]],
      email: ['', [Validators.required, Validators.email]],
      StartTime: [''],
      EndTime: [''],
      InstallationDate: [''],
      ExpiryDate: [''],
      Notification: [''],
    });
  }

  gotoDashBoard() {
    this.router.navigate(['/dashboard']);
  }

  updateSettings() {
    this.loading = true;
    if (this.settingsForm.valid) {
      console.log(this.settingsForm.value);
      const formLogo = this.settingsForm.value.logo;
      const cachedLogo = localStorage.getItem('Logo') || '';
      let apiLogo = this.extractBase64Payload(formLogo);
      if (!apiLogo && formLogo && cachedLogo.startsWith('data:image')) {
        apiLogo = this.extractBase64Payload(cachedLogo);
      }

      const payLoad = {
        Name: this.settingsForm.value.templeName,
        Address: this.settingsForm.value.templeAddress,
        Phone: this.settingsForm.value.phone,
        Email: this.settingsForm.value.email,
        logo: apiLogo,
        Language: this.settingsForm.value.language,
        Counter: String(this.settingsForm.value.Counter),
        Printer: this.settingsForm.value.printer,
        StartTime: this.settingsForm.value.StartTime,
        EndTime: this.settingsForm.value.EndTime,
        InstallationDate: this.settingsForm.value.InstallationDate,
        ExpiryDate: this.settingsForm.value.ExpiryDate,
        Notification: this.settingsForm.value.Notification,
      };
      this.masterService.upDateSettings(payLoad).subscribe({
        next: (data) => {
          if (data && (data.RespStatus === 'U' || data.RespMsg === 'Updated Successfully' || data.RespStatus === 'S')) {
            this.notification.success('Temple details updated successfully!');
            const cachedLogo = localStorage.getItem('Logo') || '';
            const isCachedBase64 = cachedLogo && cachedLogo.startsWith('data:image');
            const updatedLogo = isCachedBase64
              ? cachedLogo
              : (payLoad.logo || this.settingsForm.value.logo || data.logo || (data as any).Logo);
            if (updatedLogo) {
              this.settingsForm.patchValue({ logo: updatedLogo });
              this.imagePreview = this.formatLogoUrl(updatedLogo);
              localStorage.setItem('Logo', updatedLogo);
              this.masterService.setLogo(updatedLogo);
              if (this.uploadedFileName) {
                localStorage.setItem('LogoFileName', this.uploadedFileName);
              }
            }
            const nameVal = data.Name || (data as any).templeName || payLoad.Name;
            if (nameVal) {
              this.templeName = nameVal;
              localStorage.setItem('TempleName', nameVal);
            }
            const addressVal = data.Address || (data as any).templeAddress || payLoad.Address;
            if (addressVal) {
              localStorage.setItem('Address', addressVal);
            }
            const counterVal = data.Counter || payLoad.Counter;
            if (counterVal) {
              localStorage.setItem('Counter', String(counterVal));
            }
            if (payLoad.Language) {
              localStorage.setItem('Language', payLoad.Language);
            }
            if (payLoad.Printer) {
              localStorage.setItem('Printer', payLoad.Printer);
            }
            this.changeSettings(data);
            this.loading = false;
            setTimeout(() => this.checkScroll(), 200);
          } else {
            this.loading = false;
            this.notification.error(data?.RespMsg || 'Failed to update temple settings.');
          }
        },
        error: (err) => {
          this.loading = false;
          this.notification.error('Check your Connection and Try again');
        },
      });
    } else {
      this.loading = false;
      this.notification.error('Please fill out all required fields correctly.');
    }
  }

  ngAfterViewInit(): void {
    setTimeout(() => this.checkScroll(), 300);
  }

  @HostListener('window:resize')
  onResize(): void {
    this.checkScroll();
  }

  onScroll(): void {
    this.checkScroll();
  }

  checkScroll(): void {
    const el = this.scrollContainer?.nativeElement;
    if (!el) {
      return;
    }
    const hasMore = el.scrollHeight - el.scrollTop - el.clientHeight > 20;
    this.canScrollDown = hasMore;
  }

  scrollDown(): void {
    const el = this.scrollContainer?.nativeElement;
    if (!el) {
      return;
    }
    el.scrollBy({ top: 240, behavior: 'smooth' });
  }

  ngOnInit() {
    this.imagePreview = this.getLogoPreview();
    const cachedLogo = localStorage.getItem('Logo');
    if (cachedLogo) {
      this.settingsForm.patchValue({ logo: cachedLogo });
      if (!cachedLogo.startsWith('data:image')) {
        this.uploadedFileName = this.extractFileName(cachedLogo);
      }
    }
    const cachedFileName = localStorage.getItem('LogoFileName');
    if (cachedFileName) {
      this.uploadedFileName = cachedFileName;
    }
    this.getTempleDetails();
  }

  getTempleDetails(fallbackData?: any) {
    this.loading = true;
    this.masterService.settingsData().subscribe({
      next: (data) => {
        const item = (data && Array.isArray(data)) ? data[0] : (data || fallbackData);
        if (item) {
          this.templeDetails = item;
          const cachedLogo = localStorage.getItem('Logo') || '';
          const logoVal = item.logo || (item as any).Logo || fallbackData?.logo || this.settingsForm.value.logo || cachedLogo;
          const apiLogoName = item.logo || (item as any).Logo;
          if (apiLogoName && typeof apiLogoName === 'string' && !apiLogoName.startsWith('data:image')) {
            this.uploadedFileName = this.extractFileName(apiLogoName);
            localStorage.setItem('LogoFileName', this.uploadedFileName);
          } else if (logoVal && !this.uploadedFileName && typeof logoVal === 'string' && !logoVal.startsWith('data:image')) {
            this.uploadedFileName = this.extractFileName(logoVal);
            localStorage.setItem('LogoFileName', this.uploadedFileName);
          }
          const nameVal = item.Name ?? item.templeName ?? localStorage.getItem('TempleName') ?? '';
          const addressVal = item.Address ?? item.templeAddress ?? localStorage.getItem('Address') ?? '';
          const phoneVal = item.phone ?? item.Phone ?? '';
          const emailVal = item.email ?? item.Email ?? '';
          const counterVal = item.Counter ?? localStorage.getItem('Counter') ?? '';
          const languageVal = item.Language ?? item.language ?? localStorage.getItem('Language') ?? '';
          const printerVal = item.Printer ?? item.printer ?? localStorage.getItem('Printer') ?? '';

          this.settingsForm.patchValue({
            templeName: nameVal,
            templeAddress: addressVal,
            language: languageVal,
            printer: printerVal,
            logo: logoVal,
            Counter: counterVal,
            phone: phoneVal,
            email: emailVal,
            InstallationDate: item.InstallationDate
              ? new Date(item.InstallationDate)
                .toISOString()
                .split('T')[0]
              : '',
            ExpiryDate: item.ExpiryDate
              ? new Date(item.ExpiryDate)
                .toISOString()
                .split('T')[0]
              : '',
            StartTime: item.StartTime
              ? item.StartTime.substring(0, 5)
              : '',
            EndTime: item.EndTime
              ? item.EndTime.substring(0, 5)
              : '',
            Notification: item.Notification || '',
          });

          // Bind logo from localStorage or API
          const isCachedBase64 = cachedLogo && cachedLogo.startsWith('data:image');
          const finalLogo = isCachedBase64 ? cachedLogo : (logoVal || cachedLogo);
          if (finalLogo) {
            this.imagePreview = this.formatLogoUrl(finalLogo);
            localStorage.setItem('Logo', finalLogo);
            this.masterService.setLogo(finalLogo);
            if (!isCachedBase64) {
              this.masterService.cacheLogoAsBase64(this.imagePreview);
            }
          } else {
            this.imagePreview = this.getLogoPreview();
          }

          if (nameVal) {
            this.templeName = nameVal;
            localStorage.setItem('TempleName', nameVal);
          }
          if (addressVal) localStorage.setItem('Address', addressVal);
          if (counterVal) localStorage.setItem('Counter', String(counterVal));
          if (languageVal) localStorage.setItem('Language', languageVal);
          if (printerVal) localStorage.setItem('Printer', printerVal);
        }
        this.loading = false;
        setTimeout(() => this.checkScroll(), 200);
      },
      error: (err) => {
        const cachedLogo = localStorage.getItem('Logo') || '';
        const cachedName = localStorage.getItem('TempleName') || '';
        const cachedAddress = localStorage.getItem('Address') || '';
        const cachedCounter = localStorage.getItem('Counter') || '';
        const cachedLanguage = localStorage.getItem('Language') || '';
        const cachedPrinter = localStorage.getItem('Printer') || '';

        this.settingsForm.patchValue({
          templeName: cachedName,
          templeAddress: cachedAddress,
          language: cachedLanguage,
          printer: cachedPrinter,
          logo: cachedLogo,
          Counter: cachedCounter,
        });

        if (cachedLogo) {
          if (
            cachedLogo.startsWith('data:image') ||
            cachedLogo.startsWith('http://') ||
            cachedLogo.startsWith('https://')
          ) {
            this.imagePreview = cachedLogo;
          } else {
            this.imagePreview = `${window.location.origin}/apis/TempleLogo/${cachedLogo}`;
          }
          this.masterService.setLogo(cachedLogo);
        }
        this.loading = false;
      }
    });
  }

  changeSettings(updatedData?: any) {
    const cachedLogo = localStorage.getItem('Logo');
    const isCachedBase64 = cachedLogo && cachedLogo.startsWith('data:image');
    const currentLogo = isCachedBase64
      ? cachedLogo
      : (updatedData?.logo || updatedData?.Logo || this.settingsForm.value.logo || cachedLogo);
    if (currentLogo) {
      localStorage.setItem('Logo', currentLogo);
      this.masterService.setLogo(currentLogo);
    }
    this.getTempleDetails(updatedData);
    if (this.templeDetails?.Language) {
      localStorage.setItem('Language', this.templeDetails.Language);
    }
  }

  unLockBillNumber() {
    console.log(this.billType);
    if (this.billType) {
      const payLoad = {
        Type: this.billType,
        code: '',
      };
      this.masterService.getMaster(payLoad).subscribe({
        next: (data) => {
          console.log(data);
          if (data) {
            this.notification.success('Bill number unlocked successfully');
          }
        },
        error: (err) => {
          this.notification.error(err);
        },
      });
    } else {
      this.notification.error('Please select Bill type to unLock ');
    }
  }

  formatLogoUrl(logo: string): string {
    if (!logo || logo === 'null' || logo === 'undefined') {
      return '';
    }
    const cleanLogo = logo.trim();
    if (
      cleanLogo.startsWith('data:image') ||
      cleanLogo.startsWith('http://') ||
      cleanLogo.startsWith('https://') ||
      cleanLogo.startsWith('assets/')
    ) {
      return cleanLogo;
    }
    return `${window.location.origin}/apis/TempleLogo/${cleanLogo}`;
  }

  private extractBase64Payload(value: string | null | undefined): string {
    if (!value || typeof value !== 'string') {
      return '';
    }
    const trimmed = value.trim();
    if (!trimmed) {
      return '';
    }
    if (trimmed.startsWith('data:image')) {
      const commaIndex = trimmed.indexOf(',');
      const payload = commaIndex >= 0 ? trimmed.slice(commaIndex + 1).replace(/\s+/g, '') : '';
      return payload.length % 4 === 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(payload) ? payload : '';
    }
    const normalized = trimmed.replace(/\s+/g, '');
    if (normalized.length % 4 === 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(normalized)) {
      return normalized;
    }
    return '';
  }

  extractFileName(pathOrUrl: string): string {
    if (!pathOrUrl) return '';
    const clean = pathOrUrl.trim();
    const lastSlash = Math.max(clean.lastIndexOf('/'), clean.lastIndexOf('\\'));
    return lastSlash >= 0 ? clean.substring(lastSlash + 1) : clean;
  }

  getDisplayLogoName(): string {
    if (this.uploadedFileName && this.uploadedFileName.trim() !== '') {
      return this.uploadedFileName;
    }
    const apiLogo = this.templeDetails?.logo || (this.templeDetails as any)?.Logo;
    if (apiLogo && typeof apiLogo === 'string' && apiLogo.trim() !== '' && apiLogo !== 'null' && apiLogo !== 'undefined' && !apiLogo.startsWith('data:image')) {
      return this.extractFileName(apiLogo);
    }
    const formLogo = this.settingsForm?.get('logo')?.value;
    if (formLogo && typeof formLogo === 'string' && formLogo.trim() !== '' && formLogo !== 'null' && formLogo !== 'undefined' && !formLogo.startsWith('data:image')) {
      return this.extractFileName(formLogo);
    }
    const cachedFileName = localStorage.getItem('LogoFileName');
    if (cachedFileName && cachedFileName.trim() !== '' && cachedFileName !== 'null' && cachedFileName !== 'undefined') {
      return cachedFileName;
    }
    const cachedLogo = localStorage.getItem('Logo');
    if (cachedLogo && typeof cachedLogo === 'string' && cachedLogo.trim() !== '' && cachedLogo !== 'null' && cachedLogo !== 'undefined') {
      if (!cachedLogo.startsWith('data:image')) {
        return this.extractFileName(cachedLogo);
      }
    }
    if (this.getLogoPreview()) {
      return 'siva.png';
    }
    return 'No file chosen';
  }

  getLogoPreview(): string {
    if (this.imagePreview && typeof this.imagePreview === 'string' && this.imagePreview.trim() !== '') {
      return this.formatLogoUrl(this.imagePreview);
    }
    const cachedLogo = localStorage.getItem('Logo');
    if (cachedLogo && cachedLogo !== 'null' && cachedLogo !== 'undefined' && cachedLogo.trim() !== '') {
      return this.formatLogoUrl(cachedLogo);
    }
    const formLogo = this.settingsForm?.get('logo')?.value;
    if (formLogo && typeof formLogo === 'string' && formLogo !== 'null' && formLogo !== 'undefined' && formLogo.trim() !== '') {
      return this.formatLogoUrl(formLogo);
    }
    const apiLogo = this.templeDetails?.logo || (this.templeDetails as any)?.Logo;
    if (apiLogo && apiLogo !== 'null' && apiLogo !== 'undefined' && apiLogo.trim() !== '') {
      return this.formatLogoUrl(apiLogo);
    }
    return '';
  }

  previewImage(event: any) {
    const file = event.target.files?.[0];
    if (file) {
      this.fileInputMessageFlag = false;

      // Allow image file types
      if (!file.type.startsWith('image/')) {
        this.errorMessage = 'Only image files (PNG, JPG, etc.) are allowed.';
        this.imagePreview = '';
        if (this.fileInput?.nativeElement) {
          this.fileInput.nativeElement.value = '';
        }
        this.fileInputMessageFlag = true;
        return;
      }
      // Dimension and size check (2MB)
      const maxSizeInBytes = 2 * 1024 * 1024;
      if (file.size > maxSizeInBytes) {
        this.errorMessage = 'File size should not exceed 2MB.';
        this.imagePreview = '';
        if (this.fileInput?.nativeElement) {
          this.fileInput.nativeElement.value = '';
        }
        this.fileInputMessageFlag = true;
        return;
      }

      this.uploadedFileName = file.name || 'temple_logo.png';
      localStorage.setItem('LogoFileName', this.uploadedFileName);
      const img = new Image();
      img.onload = () => {
        this.errorMessage = '';
        const targetMaxWidth = 300;
        const targetMaxHeight = 300;
        let width = img.width;
        let height = img.height;

        if (width > targetMaxWidth || height > targetMaxHeight) {
          if (width > height) {
            height = Math.round((height * targetMaxWidth) / width);
            width = targetMaxWidth;
          } else {
            width = Math.round((width * targetMaxHeight) / height);
            height = targetMaxHeight;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, width, height);
          const mimeType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
          const compressedBase64 = canvas.toDataURL(mimeType, 0.85);

          this.imagePreview = compressedBase64;
          this.settingsForm.patchValue({ logo: compressedBase64 });
          localStorage.setItem('Logo', compressedBase64);
          this.masterService.setLogo(compressedBase64);
        } else {
          const reader = new FileReader();
          reader.onload = (e) => {
            const base64Image = e.target?.result as string;
            this.imagePreview = base64Image;
            this.settingsForm.patchValue({ logo: base64Image });
            localStorage.setItem('Logo', base64Image);
            this.masterService.setLogo(base64Image);
          };
          reader.readAsDataURL(file);
        }
        URL.revokeObjectURL(img.src);
      };

      img.src = URL.createObjectURL(file);
    } else {
      this.errorMessage = 'No file selected.';
      this.imagePreview = '';
      this.fileInputMessageFlag = true;
    }
  }

  // cancel uploaded image only
  removeImagePreview() {
    if (this.fileInput?.nativeElement) {
      this.fileInput.nativeElement.value = '';
    }
    this.fileInputMessageFlag = true;
    this.imagePreview = '';
    this.errorMessage = '';
    this.uploadedFileName = '';
    this.settingsForm.patchValue({ logo: '' });
    localStorage.removeItem('Logo');
    localStorage.removeItem('LogoFileName');
    localStorage.removeItem('LogoFileName');
    this.masterService.setLogo('');
    if (this.templeDetails) {
      this.templeDetails.logo = '';
      (this.templeDetails as any).Logo = '';
    }
  }

  clearAllBrowserData() {
    localStorage.setItem('loggedIn', 'false');
    localStorage.removeItem('name');
    localStorage.removeItem('Role');
    localStorage.removeItem('alertmsg');
    localStorage.removeItem('LoginId');
    localStorage.removeItem('username');
    localStorage.removeItem('password');

    localStorage.removeItem('counterId');
    localStorage.removeItem('Address');
    localStorage.removeItem('Counter');
    localStorage.removeItem('Days');
    localStorage.removeItem('Language');
    localStorage.removeItem('Logo');
    localStorage.removeItem('Printer');
    localStorage.removeItem('TempleName');
  }
}
