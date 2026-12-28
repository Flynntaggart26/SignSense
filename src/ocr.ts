// OCR (Optical Character Recognition) for scanned PDF pages.
// Uses Tesseract.js loaded dynamically from local assets (public/ocr/) so the
// initial bundle stays small and recognition never calls a third-party server.
import {t, getUiLang, onUiLangChange} from './ui/strings';
import {toast} from './ui/toast';

export type OcrLang = 'en' | 'tr';
type TesseractLang = 'eng' | 'tur';

const TESSERACT_LANGS: Record<OcrLang, TesseractLang> = {
  en: 'eng',
  tr: 'tur',
};

export const tessLangFor = (lang: string): TesseractLang => {
  const code = lang.toLowerCase().split('-')[0];
  if (code === 'tr' || code === 'tur') return TESSERACT_LANGS.tr;
  return TESSERACT_LANGS.en;
};

let worker: any = undefined;
let workerLang: TesseractLang | undefined;
let workerPromise: Promise<any> | undefined;
let epoch = 0;
let queue: Promise<void> = Promise.resolve();

const assetBase = (): string => new URL('ocr/', document.baseURI).href;

export const isOcrSupported = (): boolean =>
  typeof window !== 'undefined' &&
  typeof document !== 'undefined' &&
  typeof Worker !== 'undefined' &&
  typeof WebAssembly !== 'undefined';

const ensureWorker = async (lang: TesseractLang): Promise<any> => {
  if (worker && workerLang === lang) return worker;
  if (worker) {
    const old = worker;
    worker = undefined;
    workerLang = undefined;
    try { await old.terminate(); } catch {}
  }
  if (!workerPromise) {
    const startedAt = epoch;
    const base = assetBase();
    workerPromise = (async () => {
      const {createWorker} = await import('tesseract.js');
      const created = await createWorker(lang, undefined, {
        workerPath: `${base}worker.min.js`,
        corePath: `${base}core`,
        langPath: `${base}tessdata`,
      });
      if (startedAt !== epoch) {
        try { await created.terminate(); } catch {}
        throw new Error('OCR terminated');
      }
      worker = created;
      workerLang = lang;
      return created;
    })().finally(() => {
      workerPromise = undefined;
    });
  }
  return workerPromise;
};

export const ocrPage = (canvas: HTMLCanvasElement, langCode: string): Promise<string> => {
  const lang = tessLangFor(langCode);
  const run = async (): Promise<string> => {
    const current = await ensureWorker(lang);
    const result = await current.recognize(canvas);
    return String(result.data?.text ?? '')
      .replace(/\r\n?/g, '\n')
      .split('\n')
      .map(line => line.replace(/\s+/g, ' ').trim())
      .filter(Boolean)
      .join('\n');
  };
  const next = queue.then(run, run);
  queue = next.then(() => undefined, () => undefined);
  return next;
};

export const terminateOcr = (): void => {
  epoch += 1;
  const current = worker;
  worker = undefined;
  workerLang = undefined;
  if (current) {
    try { void current.terminate(); } catch {}
  }
};

// UI integration: adds an OCR button next to scanned (image-only) PDF pages.
// When clicked, runs OCR and hands the extracted text to the caller.
export const mountOcrButton = (
  canvas: HTMLCanvasElement,
  pageNumber: number,
  onText: (text: string) => void,
): HTMLButtonElement => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'ocr-button';

  let running = false;
  const supported = () => isOcrSupported();
  const localize = () => {
    button.setAttribute('aria-label', t('Recognize text on this page', 'Bu sayfadaki metni tanı'));
    button.textContent = running
      ? t('Recognizing…', 'Tanımlanıyor…')
      : t('Recognize text', 'Metni tanı');
    if (!supported()) {
      button.disabled = true;
      button.title = t('Text recognition is not available in this browser.', 'Metin tanıma bu tarayıcıda kullanılamıyor.');
    } else {
      button.disabled = running;
      button.removeAttribute('title');
    }
  };
  localize();
  onUiLangChange(localize);

  button.onclick = async () => {
    if (running || !supported()) return;
    running = true;
    localize();
    try {
      const text = await ocrPage(canvas, getUiLang());
      if (text) {
        onText(text);
      } else {
        toast(t('No text found on page {n}.', '{n}. sayfada metin bulunamadı.').replace('{n}', String(pageNumber)), {
          tone: 'error',
        });
      }
    } catch (error) {
      toast(t('OCR failed: {0}', 'OCR başarısız: {0}').replace('{0}', error instanceof Error ? error.message : String(error)), {
        tone: 'error',
      });
    } finally {
      running = false;
      localize();
    }
  };

  return button;
};
