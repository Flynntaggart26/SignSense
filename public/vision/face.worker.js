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
    scope.postMessage({ type: 'frame', yaw, at });
  } catch (error) {
    scope.postMessage({ type: 'error', message: error instanceof Error ? error.message : 'Face tracking failed' });
  } finally { image.close(); busy = false; }
};
