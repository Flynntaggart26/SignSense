// On-device speech-to-text for lecture videos.
// Decodes the video's own audio track to 16 kHz mono and transcribes it in a
// local worker with the quantized Whisper tiny model from /stt/. No audio,
// microphone stream, or text leaves the device.
import {t} from './ui/strings';
import {cuesFromChunks, type SttChunk, type SttCue} from './sttCues';

export type {SttCue} from './sttCues';
export {formatCueTime, cuesFromChunks} from './sttCues';

export type SttLang = 'en' | 'tr';
export type SttProgress =
  | {stage: 'decode'}
  | {stage: 'model'; percent: number}
  | {stage: 'transcribe'};

type Job = {
  onProgress?: (progress: SttProgress) => void;
  resolve: (cues: SttCue[]) => void;
  reject: (error: Error) => void;
};

let worker: Worker | undefined;
let activeJob: Job | undefined;
let cues: SttCue[] = [];
let jobCounter = 0;

export const isSttSupported = (): boolean =>
  typeof window !== 'undefined' &&
  typeof Worker !== 'undefined' &&
  typeof OfflineAudioContext !== 'undefined' &&
  typeof WebAssembly !== 'undefined';

export const normalizeSttLang = (lang: string): SttLang =>
  lang.toLowerCase().split('-')[0] === 'tr' ? 'tr' : 'en';

export const describeSttProgress = (progress: SttProgress): string => {
  if (progress.stage === 'decode') {
    return t('Reading the video audio…', 'Video sesi okunuyor…');
  }
  if (progress.stage === 'model') {
    const percent = Math.max(0, Math.min(100, Math.round(progress.percent * 100)));
    return t(`Loading the speech model… ${percent}%`, `Konuşma modeli yükleniyor… %${percent}`);
  }
  return t('Transcribing on this device…', 'Bu cihazda yazıya dökülüyor…');
};

const ensureWorker = (): Worker => {
  if (worker) return worker;
  const created = new Worker(new URL('./stt.worker.ts', import.meta.url), {type: 'module'});
  created.onmessage = (event: MessageEvent<any>) => {
    const data = event.data;
    const job = activeJob;
    if (!job || !data) return;
    if (data.type === 'progress') {
      if (data.stage === 'model') job.onProgress?.({stage: 'model', percent: Number(data.percent) || 0});
      else if (data.stage === 'transcribe') job.onProgress?.({stage: 'transcribe'});
      return;
    }
    if (data.type === 'result') {
      activeJob = undefined;
      cues = cuesFromChunks(data.chunks as SttChunk[], String(data.text ?? ''), Number(data.duration ?? 0));
      job.resolve(cues);
      return;
    }
    if (data.type === 'error') {
      activeJob = undefined;
      job.reject(new Error(String(data.message ?? t('Speech recognition failed.', 'Konuşma tanıma başarısız.'))));
    }
  };
  created.onerror = event => {
    const job = activeJob;
    activeJob = undefined;
    worker = undefined;
    created.terminate();
    job?.reject(new Error(event.message || t('The speech recognition worker failed to start.', 'Konuşma tanıma çalışanı başlatılamadı.')));
  };
  worker = created;
  return created;
};

const decodeAudio = async (source: string): Promise<{audio: Float32Array; duration: number}> => {
  let data: ArrayBuffer;
  try {
    const response = await fetch(source);
    if (!response.ok) throw new Error(String(response.status));
    data = await response.arrayBuffer();
  } catch {
    throw new Error(t('The video audio could not be read.', 'Videonun sesi okunamadı.'));
  }
  let buffer: AudioBuffer;
  try {
    // decodeAudioData resamples to the context's sample rate, giving Whisper
    // the 16 kHz mono input it expects.
    const context = new OfflineAudioContext(1, 1, 16000);
    buffer = await context.decodeAudioData(data);
  } catch {
    throw new Error(t("This video's audio format cannot be decoded in this browser.", 'Bu videonun ses biçimi bu tarayıcıda çözülemiyor.'));
  }
  const length = buffer.length;
  const mixed = new Float32Array(length);
  const channels = Math.max(1, buffer.numberOfChannels);
  for (let channel = 0; channel < channels; channel++) {
    const samples = buffer.getChannelData(channel);
    for (let i = 0; i < length; i++) mixed[i] += samples[i] / channels;
  }
  return {audio: mixed, duration: buffer.duration};
};

export const transcribeVideo = async (
  video: HTMLVideoElement,
  langCode: string,
  onProgress?: (progress: SttProgress) => void,
): Promise<SttCue[]> => {
  if (!isSttSupported()) {
    throw new Error(t('On-device transcription is not available in this browser.', 'Cihazda transkripsiyon bu tarayıcıda kullanılamıyor.'));
  }
  const source = video.currentSrc || video.src || video.querySelector('source')?.src || '';
  if (!source) {
    throw new Error(t('Open a video first.', 'Önce bir video açın.'));
  }
  if (activeJob) {
    // Interrupt a running transcription by replacing its worker.
    worker?.terminate();
    worker = undefined;
    const previous = activeJob;
    activeJob = undefined;
    previous.resolve([]);
  }
  const jobId = ++jobCounter;
  cues = [];
  onProgress?.({stage: 'decode'});
  const {audio, duration} = await decodeAudio(source);
  if (jobId !== jobCounter) return [];

  return new Promise<SttCue[]>((resolve, reject) => {
    const target = ensureWorker();
    activeJob = {onProgress, resolve, reject};
    target.postMessage(
      {type: 'transcribe', audio, lang: normalizeSttLang(langCode), baseUrl: document.baseURI, duration},
      [audio.buffer],
    );
  });
};

export const stopTranscription = (): void => {
  jobCounter += 1;
  const job = activeJob;
  activeJob = undefined;
  job?.resolve([]);
  if (worker) {
    worker.terminate();
    worker = undefined;
  }
};

export const getTranscriptCues = (): SttCue[] => [...cues];

export const clearTranscriptCues = (): void => {
  cues = [];
};
