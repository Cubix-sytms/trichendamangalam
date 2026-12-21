import {
  Directive, ElementRef, HostListener, Input, OnDestroy, Renderer2
} from '@angular/core';

/** Transliteration for an existing Angular reactive form input. */
@Directive({
  selector: 'input[appNameTransliteration]',
  standalone: true
})
export class NameTransliterationDirective implements OnDestroy {
  @Input('appNameTransliteration') language: 'en' | 'ml' | 'hi' = 'ml';

  private timer?: ReturnType<typeof setTimeout>;
  private blurTimer?: ReturnType<typeof setTimeout>;
  private revision = 0;
  private menu: HTMLElement | null = null;
  private removeListeners: Array<() => void> = [];
  private suggestions: string[] = [];
  private activeIndex = 0;
  private target: { start: number; end: number; word: string } | null = null;
  private destroyed = false;

  constructor(
    private element: ElementRef<HTMLInputElement>,
    private renderer: Renderer2
  ) {}

  private get input(): HTMLInputElement { return this.element.nativeElement; }

  @HostListener('input') onInput(): void {
    if (this.input.getAttribute('data-autofilled') === 'true') {
      this.input.removeAttribute('data-autofilled');
    }
    this.invalidate();
    if (this.language === 'en' || this.input.readOnly || this.input.disabled) return;
    const word = this.wordAtCaret();
    if (word) this.timer = setTimeout(() => void this.loadSuggestions(word), 280);
  }

  @HostListener('keydown', ['$event']) onKeydown(event: KeyboardEvent): void {
    if (this.input.getAttribute('data-autofilled') === 'true' && (event.key === ' ' || event.code === 'Space')) {
      this.invalidate();
      return;
    }

    if (this.language === 'en' || this.input.readOnly || this.input.disabled || event.isComposing) return;
    if (event.key === 'Escape') { this.invalidate(); return; }

    if (this.suggestions.length && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      event.stopImmediatePropagation();
      this.activeIndex = (this.activeIndex + (event.key === 'ArrowDown' ? 1 : -1) + this.suggestions.length) % this.suggestions.length;
      this.renderMenu();
      return;
    }
    if (this.suggestions.length && event.key === 'Enter') {
      event.preventDefault();
      event.stopImmediatePropagation();
      this.useSuggestion(this.suggestions[this.activeIndex]);
      return;
    }
    if (event.key !== ' ' || event.ctrlKey || event.altKey || event.metaKey) return;

    const word = this.wordAtCaret();
    if (!word) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const chosen = this.target?.start === word.start && this.target.word === word.word
      ? this.suggestions[this.activeIndex] : undefined;
    this.invalidate();
    // Insert space; updates the existing formControlName through the input event.
    this.replace(word.end, word.end, ' ');
    if (chosen) this.replace(word.start, word.end, chosen);
    else void this.convertOnSpace(word, this.revision, this.language);
  }

  @HostListener('focus') onFocus(): void {
    if (this.blurTimer) clearTimeout(this.blurTimer);
  }
  @HostListener('blur') onBlur(): void {
    this.blurTimer = setTimeout(() => this.invalidate(), 180);
  }

  private wordAtCaret(): { start: number; end: number; word: string } | null {
    const cursor = this.input.selectionStart ?? this.input.value.length;
    if (this.input.selectionStart !== this.input.selectionEnd) return null;
    const match = this.input.value.slice(0, cursor).match(/[A-Za-z]+$/);
    if (!match || /[A-Za-z]/.test(this.input.value.charAt(cursor))) return null;
    return { start: cursor - match[0].length, end: cursor, word: match[0] };
  }

  private async candidates(word: string, language: 'en' | 'ml' | 'hi'): Promise<string[]> {
    const itc = language === 'hi' ? 'hi-t-i0-und' : 'ml-t-i0-und';
    const url = `https://inputtools.google.com/request?text=${encodeURIComponent(word)}&itc=${itc}&num=5`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Input Tools HTTP ${response.status}`);
    const data: unknown = await response.json();
    if (!Array.isArray(data) || data[0] !== 'SUCCESS') return [];
    const groups = data[1];
    if (!Array.isArray(groups) || !Array.isArray(groups[0]) || !Array.isArray(groups[0][1])) return [];
    return groups[0][1].filter((v: unknown): v is string => typeof v === 'string');
  }

  private async loadSuggestions(word: { start: number; end: number; word: string }): Promise<void> {
    const request = ++this.revision;
    const lang = this.language;
    try {
      const list = await this.candidates(word.word, lang);
      if (this.destroyed || request !== this.revision || lang !== this.language) return;
      const current = this.wordAtCaret();
      if (document.activeElement !== this.input || !current || current.start !== word.start || current.end !== word.end || current.word !== word.word) return;
      this.suggestions = list;
      this.target = word;
      this.activeIndex = 0;
      this.renderMenu();
    } catch (error) {
      console.warn('Name suggestions unavailable (network/CORS):', error);
    }
  }

  private async convertOnSpace(word: { start: number; end: number; word: string }, request: number, lang: 'en' | 'ml' | 'hi'): Promise<void> {
    try {
      const list = await this.candidates(word.word, lang);
      if (this.destroyed || request !== this.revision || lang !== this.language || !list.length) return;
      const value = this.input.value;
      if (value.slice(word.start, word.end) !== word.word || value.charAt(word.end) !== ' ') return;
      this.replace(word.start, word.end, list[0]);
    } catch (error) {
      console.warn('Name conversion unavailable (network/CORS):', error);
    }
  }

  private useSuggestion(text: string): void {
    const target = this.target;
    if (!target || this.input.value.slice(target.start, target.end) !== target.word) return;
    this.replace(target.start, target.end, text);
    this.invalidate();
    this.input.focus();
  }

  private replace(start: number, end: number, text: string): void {
    const input = this.input;
    const previousCursor = input.selectionStart ?? end;
    const delta = text.length - (end - start);
    const updated = input.value.slice(0, start) + text + input.value.slice(end);
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    if (setter) setter.call(input, updated);
    else input.value = updated;
    const caret = previousCursor >= end ? previousCursor + delta : start + text.length;
    input.setSelectionRange(caret, caret);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }

  private renderMenu(): void {
    this.removeMenu();
    if (!this.suggestions.length || !this.target) return;
    const wrapper = this.renderer.createElement('div') as HTMLElement;
    this.renderer.addClass(wrapper, 'name-transliteration-suggestions');
    this.renderer.setAttribute(wrapper, 'role', 'listbox');
    // IMPORTANT: document.body is outside every table overflow/scroll container.
    // this.renderer.setStyle(wrapper, 'position', 'fixed');
    this.renderer.setStyle(wrapper, 'right', '50%');
    this.renderer.setStyle(wrapper, 'left', 'auto');
    this.renderer.setStyle(wrapper, 'top', '50%');
    
    this.renderer.setStyle(wrapper, 'transform', 'translateY(-50%)');
    this.renderer.setStyle(wrapper, 'width', 'min(340px, calc(100vw - 40px))');
    this.renderer.setStyle(wrapper, 'maxHeight', 'min(420px, calc(100dvh - 40px))');
    this.renderer.setStyle(wrapper, 'overflowY', 'auto');
    this.renderer.setStyle(wrapper, 'zIndex', '2147483000');
    this.renderer.setStyle(wrapper, 'background', '#ffffff');
    this.renderer.setStyle(wrapper, 'border', '1px solid #b9cee8');
    this.renderer.setStyle(wrapper, 'borderRadius', '14px');
    this.renderer.setStyle(wrapper, 'boxShadow', '0 18px 55px rgba(15, 36, 68, .30)');

    const header = this.renderer.createElement('div') as HTMLElement;
    this.renderer.addClass(header, 'name-transliteration-heading');
    this.renderer.setProperty(header, 'textContent', this.language === 'hi' ? 'हिन्दी · Name suggestions' : 'മലയാളം · Name suggestions');
    this.renderer.appendChild(wrapper, header);

    this.suggestions.forEach((suggestion, i) => {
      const option = this.renderer.createElement('div') as HTMLElement;
      this.renderer.addClass(option, 'name-transliteration-option');
      if (i === this.activeIndex) this.renderer.addClass(option, 'selected');
      this.renderer.setAttribute(option, 'role', 'option');
      this.renderer.setProperty(option, 'textContent', `${i + 1}.  ${suggestion}`);
      this.removeListeners.push(this.renderer.listen(option, 'mousedown', (event: MouseEvent) => {
        event.preventDefault();
        this.useSuggestion(suggestion);
      }));
      this.renderer.appendChild(wrapper, option);
    });
    this.renderer.appendChild(document.body, wrapper);
    this.menu = wrapper;
  }

  private removeMenu(): void {
    this.removeListeners.forEach(unlisten => unlisten());
    this.removeListeners = [];
    if (this.menu?.parentElement) this.renderer.removeChild(this.menu.parentElement, this.menu);
    this.menu = null;
  }

  private invalidate(): void {
    this.revision++;
    if (this.timer) clearTimeout(this.timer);
    this.removeMenu();
    this.suggestions = [];
    this.target = null;
    this.activeIndex = 0;
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    if (this.blurTimer) clearTimeout(this.blurTimer);
    this.invalidate();
  }
}
