// OCR (Optical Character Recognition) for scanned PDF pages.
// Uses Tesseract.js loaded dynamically to keep the initial bundle small.
// All processing runs locally in the browser; no images or text leave the device.
import {t, onUiLangChange} from './ui/strings';
import {toast} from './ui/toast';

type Lang = 'eng' | 'tur';

const TESSERACT_LANGS: Record<string, Lang> = {
  en: 'eng',
  tr: 'tur',
};

let worker: any = undefined;
let loadPromise: Promise<void> | undefined;
let active = false;

const loadWorker = async (): Promise<void> => {
  if (worker) return;
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    const {createWorker} = await import('tesseract.js');
    worker = await createWorker();
    active = true;
  })();
  return loadPromise;
};

const setLang = async (lang: Lang): Promise<void> => {
  await loadWorker();
  if (!worker) return;
  await worker.loadLanguage(lang);
  await worker.initialize(lang);
};

export const isOcrSupported = (): boolean => {
  return typeof Worker !== 'undefined' && typeof importScripts !== 'undefined';
};

export const ocrPage = async (
  canvas: HTMLCanvasElement,
  langCode: string,
): Promise<string> => {
  const lang = TESSERACT_LANGS[langCode] ?? 'eng';
  await setLang(lang);
  if (!worker) throw new Error(t('OCR engine failed to load.', 'OCR altyapısı yüklenemedi.'));
  const result = await worker.recognize(canvas);
  return (result.data?.text ?? '').trim();
};

export const terminateOcr = (): void => {
  active = false;
  if (worker) {
    void worker.terminate().catch(() => {});
    worker = undefined;
  }
  loadPromise = undefined;
};

// UI integration: adds an OCR button next to scanned (image-only) PDF pages.
// When clicked, runs OCR and replaces the scan placeholder with extracted text,
// making the page highlightable and markable.
export const mountOcrButton = (
  canvas: HTMLCanvasElement,
  pageNumber: number,
  langCode: string,
  onText: (text: string) => void,
): HTMLButtonElement => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'ocr-button';
  button.setAttribute('aria-label', t('Recognize text on this page', 'Bu sayfadaki metni tanı'));
  button.textContent = t('Recognize text', 'Metni tanı');

  let running = false;
  const localize = () => {
    button.setAttribute('aria-label', t('Recognize text on this page', 'Bu sayfadaki metni tanı'));
    button.textContent = running
      ? t('Recognizing…', 'Tanımlanıyor…')
      : t('Recognize text', 'Metni tanı');
  };
  localize();
  onUiLangChange(localize);

  button.onclick = async () => {
    if (running) return;
    running = true;
    localize();
    button.disabled = true;
    try {
      const text = await ocrPage(canvas, langCode);
      if (text) {
        onText(text);
        toast(t('Text recognized on page {n}.', '{n}. sayfadaki metin tanındı.').replace('{n}', String(pageNumber)), {
          tone: 'success',
        });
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
      button.disabled = false;
    }
  };

  return button;
};
