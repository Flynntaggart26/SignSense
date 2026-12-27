// STT (Speech-to-Text) for generating video transcripts from audio.
// Uses the browser's Web Speech API (SpeechRecognition) which runs locally.
// Supported in Chrome/Edge; unsupported browsers get a clear message.
import {t, onUiLangChange} from './ui/strings';
import {toast} from './ui/toast';

const SPEECH_LANGS: Record<string, string> = {
  en: 'en-US',
  tr: 'tr-TR',
};

type Cue = {start: number; end: number; text: string};

let recognition: any = undefined;
let active = false;
let transcriptCues: Cue[] = [];

const getRecognitionCtor = (): any => {
  const w = window as Window & {
    SpeechRecognition?: any;
    webkitSpeechRecognition?: any;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

export const isSttSupported = (): boolean => {
  return getRecognitionCtor() !== null;
};

export const transcribeVideo = async (
  video: HTMLVideoElement,
  langCode: string,
  onCue: (cue: Cue) => void,
  onStatus: (message: string) => void,
): Promise<void> => {
  const Recognition = getRecognitionCtor();
  if (!Recognition) {
    onStatus(t('Speech recognition is not supported in this browser.', 'Konuşma tanıma bu tarayıcıda desteklenmiyor.'));
    return;
  }

  active = true;
  transcriptCues = [];
  const rec = new Recognition();
  rec.lang = SPEECH_LANGS[langCode] ?? 'en-US';
  rec.continuous = true;
  rec.interimResults = false;
  rec.maxAlternatives = 1;

  const localizeStatus = (key: string, tr: string) => onStatus(t(key, tr));

  rec.onstart = () => {
    active = true;
    localizeStatus('Listening…', 'Dinleniyor…');
  };

  rec.onresult = (e: any) => {
    if (!active || recognition !== rec) return;
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const result = e.results[i];
      if (!result.isFinal) continue;
      const text = result[0].transcript.trim();
      if (!text) continue;
      const start = video.currentTime;
      const end = Math.min(start + 5, video.duration || start + 5);
      const cue: Cue = {start, end, text};
      transcriptCues.push(cue);
      onCue(cue);
    }
  };

  rec.onerror = (event: any) => {
    if (!active || recognition !== rec) return;
    active = false;
    let message = t('Speech recognition error.', 'Konuşma tanıma hatası.');
    if (event.error === 'not-allowed') message = t('Microphone access was denied.', 'Mikrofon erişimi reddedildi.');
    else if (event.error === 'no-speech') message = t('No speech detected.', 'Konuşma algılanamadı.');
    else if (event.error === 'audio-capture') message = t('No microphone available.', 'Mikrofon bulunamadı.');
    else if (event.error === 'not-supported') message = t('Speech recognition not supported.', 'Konuşma tanıma desteklenmiyor.');
    onStatus(message);
    try { rec.stop(); } catch {}
  };

  rec.onend = () => {
    if (!active || recognition !== rec) return;
    active = false;
    recognition = undefined;
    if (transcriptCues.length === 0) {
      onStatus(t('No speech was recognized.', 'Hiç konuşma tanınmadı.'));
    } else {
      onStatus(t('Transcript generated: {n} segment(s).', '{n} bölümlük transkript oluşturuldu.').replace('{n}', String(transcriptCues.length)));
    }
  };

  recognition = rec;
  try {
    rec.start();
  } catch (error) {
    active = false;
    recognition = undefined;
    onStatus(t('Could not start recognition: {0}', 'Tanıma başlatılamadı: {0}').replace('{0}', error instanceof Error ? error.message : String(error)));
  }
};

export const stopTranscription = (): void => {
  active = false;
  if (recognition) {
    try { recognition.stop(); } catch {}
    recognition = undefined;
  }
};

export const getTranscriptCues = (): Cue[] => {
  return [...transcriptCues];
};

export const clearTranscriptCues = (): void => {
  transcriptCues = [];
};

// UI integration: adds a "Generate transcript" button when no captions are available.
export const mountSttButton = (
  video: HTMLVideoElement,
  langCode: string,
  onCues: (cues: Cue[]) => void,
): HTMLButtonElement => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'stt-button';
  button.setAttribute('aria-label', t('Generate transcript from audio', 'Sesden transkript oluştur'));
  button.textContent = t('Generate transcript', 'Transkript oluştur');

  let running = false;
  const localize = () => {
    button.setAttribute('aria-label', t('Generate transcript from audio', 'Sesden transkript oluştur'));
    button.textContent = running
      ? t('Generating…', 'Oluşturuluyor…')
      : t('Generate transcript', 'Transkript oluştur');
    button.disabled = running || !isSttSupported();
    if (!isSttSupported()) button.title = t('Speech recognition is not supported in this browser.', 'Konuşma tanıma bu tarayıcıda desteklenmiyor.');
  };
  localize();
  onUiLangChange(localize);

  button.onclick = async () => {
    if (running) return;
    running = true;
    localize();
    clearTranscriptCues();
    onCues([]);
    try {
      await transcribeVideo(video, langCode, (cue) => {
        transcriptCues.push(cue);
        onCues(transcriptCues);
      }, (message) => {
        toast(message, {tone: 'info'});
      });
    } finally {
      running = false;
      localize();
    }
  };

  return button;
};
