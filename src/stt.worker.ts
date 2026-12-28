// Local speech recognition worker. Loads the quantized Whisper tiny model from
// the app's own /stt/ directory and transcribes 16 kHz mono audio passed in by
// the main thread. No audio or text leaves the device.
import {pipeline, env} from '@huggingface/transformers';

type TranscribeRequest = {
  type: 'transcribe';
  audio: Float32Array;
  lang: 'en' | 'tr';
  baseUrl: string;
  duration: number;
};

const post = (message: unknown): void => {
  (self as unknown as {postMessage: (msg: unknown) => void}).postMessage(message);
};

let transcriber: any = undefined;
let configuredBase = '';

const configure = (baseUrl: string): void => {
  const root = new URL('stt/', baseUrl).href;
  env.allowLocalModels = true;
  env.allowRemoteModels = false;
  env.localModelPath = root;
  const wasm = (env.backends.onnx as any)?.wasm;
  if (wasm) {
    wasm.wasmPaths = root;
    wasm.numThreads = 1;
    wasm.proxy = false;
  }
  configuredBase = baseUrl;
};

const getPipeline = async (baseUrl: string): Promise<any> => {
  if (transcriber && configuredBase === baseUrl) return transcriber;
  configure(baseUrl);
  transcriber = await pipeline('automatic-speech-recognition', 'whisper-tiny', {
    dtype: 'q8',
    device: 'wasm',
    progress_callback: (progress: any) => {
      if (progress?.status === 'progress' && typeof progress.progress === 'number') {
        // transformers.js reports download progress as 0-100; normalize to 0-1.
        const raw = progress.progress;
        post({type: 'progress', stage: 'model', percent: raw > 1 ? raw / 100 : raw});
      }
    },
  });
  return transcriber;
};

self.onmessage = async (event: MessageEvent<TranscribeRequest>) => {
  const request = event.data;
  if (!request || request.type !== 'transcribe') return;
  try {
    const asr = await getPipeline(request.baseUrl);
    post({type: 'progress', stage: 'transcribe'});
    const output = await asr(request.audio, {
      language: request.lang,
      task: 'transcribe',
      return_timestamps: true,
      chunk_length_s: 30,
      stride_length_s: 5,
    });
    post({
      type: 'result',
      text: String(output?.text ?? ''),
      chunks: output?.chunks ?? [],
      duration: request.duration,
    });
  } catch (error) {
    post({type: 'error', message: error instanceof Error ? error.message : String(error)});
  }
};
