
import {
  Component,
  ElementRef,
  EventEmitter,
  Input,
  Output,
  OnDestroy,
  ViewChild
} from '@angular/core';
import { CommonModule } from '@angular/common';

type Language = 'ml' | 'hi';

interface WordTarget {
  start: number;
  end: number;
  word: string;
}

@Component({
  selector: 'app-transliteration',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './transliteration.component.html',
  styleUrls: ['./transliteration.component.css']
})
export class TransliterationComponent implements OnDestroy {
  @ViewChild('textInput')
  textInput!: ElementRef<HTMLInputElement>;

  @Input() value = '';
  @Input() language: Language = 'hi';
  @Input() placeholder = 'Type here...';
  @Input() label = 'Name';
  @Input() disabled = false;

  @Output() valueChange = new EventEmitter<string>();

  suggestions: string[] = [];
  loading = false;

  private debounceTimer?: ReturnType<typeof setTimeout>;
  private requestId = 0;
  private activeWord: WordTarget | null = null;

  get languageCode(): string {
    return this.language === 'ml'
      ? 'ml-t-i0-und'
      : 'hi-t-i0-und';
  }

  onInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.value = input.value;
    this.valueChange.emit(this.value);

    this.clearSuggestions();

    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }

    const cursor = input.selectionStart ?? this.value.length;
    const word = this.getWordAt(cursor);

    if (!word) {
      return;
    }

    this.debounceTimer = setTimeout(() => {
      this.loadSuggestions(word);
    }, 300);
  }

  private getWordAt(cursor: number): WordTarget | null {
    const before = this.value.slice(0, cursor);
    const match = before.match(/[a-zA-Z]+$/);

    if (!match) {
      return null;
    }

    const start = cursor - match[0].length;

    // Don't transliterate part of a larger Roman word.
    if (/[a-zA-Z]/.test(this.value.charAt(cursor))) {
      return null;
    }

    return {
      start,
      end: cursor,
      word: match[0]
    };
  }

  private async fetchWords(word: string): Promise<string[]> {
    const url =
      'https://inputtools.google.com/request' +
      '?text=' + encodeURIComponent(word) +
      '&itc=' + this.languageCode +
      '&num=5';

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error('Google Input Tools request failed');
    }

    const data = await response.json();

    if (
      data?.[0] === 'SUCCESS' &&
      Array.isArray(data?.[1]?.[0]?.[1])
    ) {
      return data[1][0][1].filter(
        (item: unknown): item is string =>
          typeof item === 'string'
      );
    }

    return [];
  }

  private async loadSuggestions(target: WordTarget): Promise<void> {
    const id = ++this.requestId;
    this.loading = true;

    try {
      const results = await this.fetchWords(target.word);

      if (id !== this.requestId) {
        return;
      }

      if (
        this.value.slice(target.start, target.end) !==
        target.word
      ) {
        return;
      }

      this.activeWord = target;
      this.suggestions = results;
    } catch (error) {
      console.error('Transliteration error:', error);

      if (id === this.requestId) {
        this.clearSuggestions();
      }
    } finally {
      if (id === this.requestId) {
        this.loading = false;
      }
    }
  }

  async onKeyDown(event: KeyboardEvent): Promise<void> {
    if (event.key === 'Escape') {
      this.clearSuggestions();
      return;
    }

    if (event.key !== ' ' || event.ctrlKey || event.metaKey) {
      return;
    }

    const input = event.target as HTMLInputElement;

    if (input.selectionStart !== input.selectionEnd) {
      return;
    }

    const cursor = input.selectionStart ?? this.value.length;
    const word = this.getWordAt(cursor);

    if (!word) {
      return;
    }

    event.preventDefault();

    // Insert Space immediately, without waiting for network.
    this.replaceText(word.end, word.end, ' ', false);

    this.clearSuggestions();

    try {
      const results = await this.fetchWords(word.word);

      if (
        results.length &&
        this.value.slice(word.start, word.end) === word.word
      ) {
        this.replaceText(
          word.start,
          word.end,
          results[0],
          false
        );
      }
    } catch (error) {
      // Keep the original Roman word if API fails.
      console.error('Conversion failed:', error);
    }
  }

  selectSuggestion(suggestion: string): void {
    const target = this.activeWord;

    if (!target) {
      return;
    }

    if (
      this.value.slice(target.start, target.end) !==
      target.word
    ) {
      this.clearSuggestions();
      return;
    }

    const hasSpace = this.value.charAt(target.end) === ' ';

    this.replaceText(
      target.start,
      target.end,
      suggestion + (hasSpace ? '' : ' '),
      true
    );

    this.clearSuggestions();
  }

  private replaceText(
    start: number,
    end: number,
    replacement: string,
    moveCaret: boolean
  ): void {
    const input = this.textInput.nativeElement;

    const previousCursor = input.selectionStart ?? end;
    const delta = replacement.length - (end - start);

    this.value =
      this.value.slice(0, start) +
      replacement +
      this.value.slice(end);

    this.valueChange.emit(this.value);

    // Keep the cursor in the right position, even if
    // conversion completes after typing has continued.
    let cursor = previousCursor;

    if (moveCaret) {
      cursor = start + replacement.length;
    } else if (previousCursor >= end) {
      cursor = previousCursor + delta;
    } else if (previousCursor > start) {
      cursor = start + replacement.length;
    }

    input.value = this.value;
    input.setSelectionRange(cursor, cursor);

    if (moveCaret) {
      input.focus();
    }
  }

  private clearSuggestions(): void {
    this.requestId++;
    this.suggestions = [];
    this.activeWord = null;
    this.loading = false;
  }

  onBlur(): void {
    // Delay closing to allow suggestion clicks.
    setTimeout(() => this.clearSuggestions(), 180);
  }

  ngOnDestroy(): void {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }
  }
}
