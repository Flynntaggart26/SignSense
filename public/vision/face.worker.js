/* Classic local worker: MediaPipe's CJS bundle relies on importScripts. */
let detector;
let loading;
let busy = false;
const scope = self;

scope.onmessage = async (event) => {
  const message = event.data;
  if (message.type === 'init') {
    try {
      if (!loading) loading = (async () => {
        const assetBase = new URL('.', new URL('vision_bundle.js', message.base));
        const exports = {};
        scope.exports = exports;
        scope.module = { exports };
        importScripts(new URL('vision_bundle.js', assetBase).href);
        const api = scope.module.exports;
        const files = await api.FilesetResolver.forVisionTasks(assetBase.href.replace(/\/+$/, ''));
        detector = await api.FaceLandmarker.createFromOptions(files, {
          baseOptions: { modelAssetPath: new URL('face_landmarker.task', assetBase).href },
          runningMode: 'VIDEO', numFaces: 2, outputFacialTransformationMatrixes: true,
        });
      })();
      await loading;
      scope.postMessage({ type: 'ready' });
    } catch (error) {
      scope.postMessage({ type: 'error', message: error instanceof Error ? error.message : 'Face model initialization failed' });
    }
    return;
  }
  if (message.type === 'close') {
    detector?.close(); detector = undefined; scope.close(); return;
  }
  const { image, at } = message;
  if (!image) return;
  if (busy) { image.close(); return; }
  busy = true;
  try {
    if (!detector) throw new Error('Face model is not initialized');
    const result = detector.detectForVideo(image, at);
    const matrices = result.facialTransformationMatrixes ?? [];
    let yaw = null;
    if (matrices.length === 1) {
      const values = matrices[0].data;
      const x = values[8], z = values[10];
      if (Number.isFinite(x) && Number.isFinite(z) && Math.hypot(x, z) > 1e-6) yaw = Math.atan2(x, z) * 180 / Math.PI;
    }
    let pitch = null;
    if (matrices.length === 1) {
      const values = matrices[0].data;
      const y = values[9], z = values[10];
      if (Number.isFinite(y) && Number.isFinite(z) && Math.hypot(y, z) > 1e-6) pitch = Math.atan2(-y, z) * 180 / Math.PI;
    }
    let gazeX = null, gazeY = null;
    const landmarks = result.faceLandmarks?.[0];
    // Nose tip height relative to the eyes and chin. Translation and camera
    // distance cancel out, so a downward nod raises this ratio and an upward
    // nod lowers it without depending on where the face sits in the frame.
    let noseY = null;
    if (landmarks && landmarks.length > 152) {
      const nose = (landmarks[1].y + landmarks[4].y) / 2;
      const eye = (landmarks[33].y + landmarks[133].y + landmarks[362].y + landmarks[263].y) / 4;
      const span = landmarks[152].y - eye;
      if (Number.isFinite(span) && span > 0.02) {
        const ratio = (nose - eye) / span;
        if (Number.isFinite(ratio)) noseY = ratio;
      }
    }
    // Measure each iris inside its eye, independent of where the face is in the frame.
    if (matrices.length === 1 && landmarks?.length >= 478) {
      const ratios = [[468,33,133,159,145],[473,362,263,386,374]].map(([center,a,b,top,bottom])=>{
        const width = landmarks[b].x - landmarks[a].x;
        const opening = landmarks[bottom].y - landmarks[top].y;
        if (width < .008 || opening < .11 * width) return null;
        return (landmarks[center].x-landmarks[a].x)/width;
      });
      if (ratios.every(r=>r !== null && r >= 0 && r <= 1))
        gazeX = (ratios[0]+ratios[1])/2 - .5;
    }
    scope.postMessage({ type: 'frame', yaw, pitch, gazeX, gazeY, noseY, at });
  } catch (error) {
    scope.postMessage({ type: 'error', message: error instanceof Error ? error.message : 'Face tracking failed' });
  } finally { image.close(); busy = false; }
};
