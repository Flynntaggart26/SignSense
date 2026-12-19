import {cp, mkdir, writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const target=new URL('../public/vision/',import.meta.url);await mkdir(target,{recursive:true});
const wasm=new URL('../node_modules/@mediapipe/tasks-vision/wasm/',import.meta.url);await cp(wasm,target,{recursive:true});
await cp(new URL('../node_modules/@mediapipe/tasks-vision/vision_bundle.cjs',import.meta.url),new URL('vision_bundle.cjs',target));
const url='https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const response=await fetch(url);if(!response.ok)throw new Error(`Model download failed: ${response.status}`);const bytes=Buffer.from(await response.arrayBuffer());await writeFile(new URL('hand_landmarker.task',target),bytes);
const checksum=createHash('sha256').update(bytes).digest('hex');await writeFile(new URL('NOTICE.md',target),`Hand Landmarker model\nSource: ${url}\nMediaPipe model license: Apache-2.0 (see https://github.com/google-ai-edge/mediapipe/blob/master/LICENSE)\nSHA-256: ${checksum}\n\nvision_bundle.cjs and WASM files are copied from @mediapipe/tasks-vision 0.10.18, Apache-2.0.\n`);
