import {makeGate,makeScrollGate,threshold,horizontalThreshold,NOSE_COOLDOWN_MS,NOSE_UP_EASE,COMMAND_COOLDOWN_MS,type Profile,type Hold,type Method,type ScrollDirection} from './motionGate';
import {createFaceSource, type HeadFrame} from './graph/headSource';
import {t,onUiLangChange} from './ui/strings';

type Direction = 'next' | 'back';

const finite = (value: number | null | undefined): value is number => typeof value === 'number' && Number.isFinite(value);
const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
// Steady-face window for the automatic center calibration.
const CALIBRATION_DWELL_MS = 400;

// A sustained nose, head or eye movement produces one step. Vertical (nose tip
// or head pitch) and horizontal (head turn or eye gaze) run as two independent
// axes, so either one can step. Returning to center arms the next step; the
// nose method also pauses for NOSE_COOLDOWN_MS so the return motion after a
// step is never mistaken for the opposite direction.
export function mountReadingFace(host: HTMLElement, navigate: (direction: Direction) => void, scroll?: (direction: ScrollDirection) => void) {
  host.innerHTML = `
    <video class="motion-preview" muted playsinline autoplay aria-hidden="true" hidden></video>
    <label>Navigation method <select id="motion-method"><option value="nose" selected>Nose & head turn (down / up / left / right)</option><option value="tilt">Head tilt & turn</option><option value="gaze">Eye gaze</option></select></label>
    <label>Multi-page PDF <select id="motion-step"><option value="page">Turn page</option><option value="passage">Move by passage</option></select></label>
    <label>Movement <select id="motion-profile"><option value="small">Small movement</option><option value="standard" selected>Standard</option><option value="large">Large movement</option></select></label>
    <label>Hold for <select id="motion-hold"><option value="300">0.3 seconds</option><option value="500" selected>0.5 seconds</option><option value="700">0.7 seconds</option><option value="1100">1.1 seconds</option></select></label>
    <button type="button" id="motion-start">${t('Start','Başlat')}</button>
    <button type="button" id="motion-calibrate" disabled>${t('Calibrate','Kalibre et')}</button>
    <label><input type="checkbox"> Reverse direction</label>
    <label><input type="checkbox" id="motion-practice"> Practice without turning pages</label>
    <p role="status">${t('Start the camera and look straight ahead. Your nose tip and head turns control the page; video stays on this device.','Kamerayı başlatın ve doğrudan kameraya bakın. Burun ucunuz ve baş dönüşleriniz sayfayı kontrol eder; video bu cihazda kalır.')}</p>
    <p class="motion-help"></p>`;
  const preview = host.querySelector<HTMLVideoElement>('.motion-preview')!;
  const source = createFaceSource(preview);
  const select = host.querySelector('select')!;
  const reverse = host.querySelector<HTMLInputElement>('input[type=checkbox]')!;
  const start = host.querySelector<HTMLButtonElement>('#motion-start')!;
  const calibrate = host.querySelector<HTMLButtonElement>('#motion-calibrate')!;
  const status = host.querySelector<HTMLElement>('[role=status]')!;
  const help = host.querySelector<HTMLElement>('.motion-help')!;
  const practice = host.querySelector<HTMLInputElement>('#motion-practice')!;
  const profile = host.querySelector<HTMLSelectElement>('#motion-profile')!;
  const hold = host.querySelector<HTMLSelectElement>('#motion-hold')!;
  const method = () => select.value as Method;
  const newGates = () => {
    const current = method();
    const holdMs = Number(hold.value) as Hold;
    // Horizontal (page turns): requires hold. Vertical (scroll): immediate.
    const pageHold = 1000 as Hold;
    return {
      vertical: makeScrollGate(threshold(current, profile.value as Profile)),
      horizontal: makeGate(horizontalThreshold(current, profile.value as Profile), pageHold, 0),
    };
  };
  let gates = newGates();
  let running = false, ready = false, generation = 0, cooling = false;
  let center: number | undefined, hCenter: number | undefined, last = -Infinity;
  let lastCommandAt = -Infinity;
  let stableV: number | undefined, stableH: number | undefined;
  const samples: number[] = [];
  const yawSamples: number[] = [];
  const noseWord = (direction: Direction) => reverse.checked
    ? (direction === 'next' ? 'up' : 'down')
    : (direction === 'next' ? 'down' : 'up');
  const turnWord = (direction: Direction) => reverse.checked
    ? (direction === 'next' ? 'left' : 'right')
    : (direction === 'next' ? 'right' : 'left');
  const noseDirections = () => `Nose ${noseWord('next')} = next, nose ${noseWord('back')} = back.`;
  const turnDirections = () => `Turn your head ${turnWord('next')} = next, ${turnWord('back')} = back.`;
  const instructions = () => {
    const holdSeconds = Number(hold.value) / 1000;
    if (method() === 'nose') {
      help.textContent = noseDirections().replace(/\.$/, '') + '. ' + turnDirections().replace(/\.$/, '') + '. Hold for ' + holdSeconds + ' seconds, then return to center: a brief pause there arms the next step, and holding the opposite direction also steps once the short lockout passes. The return motion right after a step is ignored. Works with handouts and cards.';
      return;
    }
    const [next, back] = method() === 'tilt' ? ['Tilt down', 'tilt up'] : ['Look right', 'look left'];
    const turn = method() === 'tilt' ? ' ' + turnDirections().replace(/\.$/, '') + '.' : '';
    help.textContent = next + ' for ' + (reverse.checked ? 'back' : 'next') + ', ' + back + ' for ' + (reverse.checked ? 'next' : 'back') + '.' + turn + ' Hold for ' + holdSeconds + ' seconds, then return to center. Works with handouts and cards.';
  };
  const faceLostHint = () => {
    help.textContent = 'Yüz algılanamıyor. Işığı artırın, kameraya daha yaklaştırın veya yüzünüzün tam olarak görünür olduğundan emin olun.';
  };
  instructions();
  const verticalValue = (frame: HeadFrame): number | null => {
    const current = method();
    if (current === 'gaze') return null;
    if (current === 'tilt') return finite(frame.pitch) ? frame.pitch : null;
    // Downward nose movement raises the ratio, so negate it to keep negative = next.
    if (finite(frame.noseY)) return -frame.noseY;
    return finite(frame.pitch) ? frame.pitch : null;
  };
  const horizontalValue = (frame: HeadFrame): number | null => {
    if (method() === 'gaze') return finite(frame.gazeX) ? frame.gazeX : null;
    // Turning the head to the user's right lowers the yaw reading: negative = next,
    // matching "look right = next" from the gaze method.
    return finite(frame.yaw) ? frame.yaw : null;
  };
  function reset() {
    center = undefined; hCenter = undefined; gates = newGates();
    samples.length = 0; yawSamples.length = 0; last = -Infinity;
    calibrate.disabled = true;
    cooling = false; stableV = undefined; stableH = undefined;
  }
  function stop(message = 'Camera off. Select Start to resume.') {
    if (!running) return;
    generation++; running = false; ready = false; reset(); source.stop();
    preview.hidden = true; start.textContent = t('Start','Başlat'); status.textContent = message;
  }
  function adoptCenters() {
    const current = method();
    if (current === 'gaze') {
      if (yawSamples.length >= 3) hCenter = mean(yawSamples);
    } else {
      if (samples.length >= 3) center = mean(samples);
      if (yawSamples.length >= 3) hCenter = mean(yawSamples);
    }
    gates.vertical.reset(); gates.horizontal.reset();
    cooling = false; stableV = undefined; stableH = undefined;
  }
  start.onclick = async () => {
    if (running) { stop(); return; }
    const ticket = ++generation;
    running = true; start.textContent = t('Stop','Durdur'); preview.hidden = false; status.textContent = t('Starting camera.','Kamera başlatılıyor.');
    try {
      await source.start();
      if (ticket !== generation) return;
      ready = true;
      status.textContent = method() === 'nose' ? 'Look straight ahead at the camera. Tracking starts automatically.' : 'Look forward with both eyes open, then calibrate.';
    } catch { if (ticket === generation) stop('Camera unavailable. Check camera permission or use the arrow keys.'); }
  };
  const controlsChanged = () => {
    instructions(); reset();
    if (running) status.textContent = method() === 'nose' ? 'Look straight ahead at the camera to calibrate the nose tip.' : 'Controls changed. Look forward and calibrate again.';
  };
  host.querySelector<HTMLSelectElement>('#motion-step')!.onchange = profile.onchange = hold.onchange = practice.onchange = select.onchange = reverse.onchange = controlsChanged;
  calibrate.onclick = () => {
    const active = method() === 'gaze' ? yawSamples : samples;
    if (!ready || active.length < 3 || performance.now() - last > 350) {
      status.textContent = 'Waiting for a clear face. Look forward and try again.'; return;
    }
    adoptCenters();
    status.textContent = method() === 'nose'
      ? (practice.checked ? 'Nose tracking ready. Practice only.' : 'Tracking your nose. ' + noseDirections() + ' ' + turnDirections())
      : (practice.checked ? 'Calibrated. Practice only.' : 'Calibrated. Navigation is active.');
  };
  let faceLostSince = 0;
  source.subscribe((frame: HeadFrame) => {
    if (!running) return;
    if (frame.status) { stop('Camera unavailable. Check camera permission or use the arrow keys.'); return; }
    if (!ready) return;
    const current = method();
    const vertical = verticalValue(frame);
    const horizontal = horizontalValue(frame);
    if (frame.at - last > 350) { samples.length = 0; yawSamples.length = 0; stableV = undefined; stableH = undefined; }
    if (frame.at - last > 1000 && (center !== undefined || hCenter !== undefined)) {
      reset();
      status.textContent = current === 'nose' ? 'Tracking paused. Look straight ahead to resume.' : 'Tracking interrupted. Look forward and calibrate again.';
    }
    if ((vertical === null && horizontal === null) || performance.now() - frame.at > 350) {
      gates.vertical.step(null, frame.at); gates.horizontal.step(null, frame.at);
      calibrate.disabled = true; stableV = undefined; stableH = undefined;
      if (!faceLostSince) faceLostSince = frame.at;
      else if (frame.at - faceLostSince > 2000) faceLostHint();
      return;
    }
    faceLostSince = 0;
    last = frame.at;
    if (vertical !== null) { samples.push(vertical); if (samples.length > 10) samples.shift(); }
    if (horizontal !== null) { yawSamples.push(horizontal); if (yawSamples.length > 10) yawSamples.shift(); }
    calibrate.disabled = (current === 'gaze' ? yawSamples : samples).length < 3;
    if (current === 'nose') {
      if (center === undefined && vertical !== null) {
        stableV ??= frame.at;
        if (samples.length >= 5 && frame.at - stableV >= CALIBRATION_DWELL_MS) {
          center = mean(samples); gates.vertical.reset(); stableV = undefined;
          status.textContent = practice.checked ? 'Nose tracking ready. Practice only.' : 'Tracking your nose. ' + noseDirections() + ' ' + turnDirections();
        }
      }
      if (hCenter === undefined && horizontal !== null) {
        stableH ??= frame.at;
        if (yawSamples.length >= 5 && frame.at - stableH >= CALIBRATION_DWELL_MS) {
          hCenter = mean(yawSamples); gates.horizontal.reset(); stableH = undefined;
        }
      }
    }
    if (cooling && Math.max(gates.vertical.cooldownLeft(frame.at), gates.horizontal.cooldownLeft(frame.at)) <= 0) {
      cooling = false;
      status.textContent = 'Tracking again. ' + noseDirections() + ' ' + turnDirections();
    }
    const flip = reverse.checked ? -1 : 1;
    const now = performance.now();
    // Global cooldown: no new command within COMMAND_COOLDOWN_MS of the last one.
    if (now - lastCommandAt < COMMAND_COOLDOWN_MS) {
      gates.vertical.step(null, frame.at);
      gates.horizontal.step(null, frame.at);
      return;
    }
    const verticalStep = center !== undefined && vertical !== null
      ? gates.vertical.step((vertical - center) * flip, frame.at)
      : gates.vertical.step(null, frame.at);
    const horizontalStep = hCenter !== undefined && horizontal !== null
      ? gates.horizontal.step((horizontal - hCenter) * flip, frame.at)
      : gates.horizontal.step(null, frame.at);
    if (verticalStep) {
      lastCommandAt = now;
      if (practice.checked) status.textContent = 'Practice: scroll ' + verticalStep + '.';
      else if (scroll) {
        scroll(verticalStep);
        const pageStep = host.querySelector<HTMLSelectElement>('#motion-step')?.value === 'page';
        status.textContent = pageStep
          ? (verticalStep === 'down' ? 'Next' : 'Back') + '. Return to center to go back.'
          : 'Scroll ' + verticalStep + '.';
      }
      return;
    }
    if (horizontalStep) {
      lastCommandAt = now;
      const direction: Direction = horizontalStep;
      if (practice.checked) status.textContent = 'Practice: ' + direction + '. Return to center.';
      else {
        navigate(direction);
        status.textContent = (direction === 'next' ? 'Next' : 'Back') + '. Return to center to go back.';
      }
      return;
    }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  window.addEventListener('pagehide', () => stop());
  const localize=()=>{
    start.textContent=running?t('Stop','Durdur'):t('Start','Başlat');
    calibrate.textContent=t('Calibrate','Kalibre et');
    if(status.textContent==='Start the camera and look straight ahead. Your nose tip and head turns control the page; video stays on this device.'){
      status.textContent=t('Start the camera and look straight ahead. Your nose tip and head turns control the page; video stays on this device.','Kamerayı başlatın ve doğrudan kameraya bakın. Burun ucunuz ve baş dönüşleriniz sayfayı kontrol eder; video bu cihazda kalır.');
    }
  };
  localize();onUiLangChange(localize);
  return { stop: () => stop(), active: () => running };
}
