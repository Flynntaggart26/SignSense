import {makeGate,threshold,NOSE_COOLDOWN_MS,type Profile,type Hold,type Method} from './motionGate';
import {createFaceSource, type HeadFrame} from './graph/headSource';

type Direction = 'next' | 'back';

const finite = (value: number | null | undefined): value is number => typeof value === 'number' && Number.isFinite(value);

// A sustained nose, head or eye movement produces one step. Returning to center
// arms the next step; nose mode also pauses for NOSE_COOLDOWN_MS so the return
// motion after a step is never mistaken for the opposite direction.
export function mountReadingFace(host: HTMLElement, navigate: (direction: Direction) => void) {
  host.innerHTML = `
    <video class="motion-preview" muted playsinline autoplay aria-hidden="true" hidden></video>
    <label>Navigation method <select id="motion-method"><option value="nose" selected>Nose tip (down / up)</option><option value="tilt">Head tilt</option><option value="gaze">Eye gaze</option></select></label>
    <label>Multi-page PDF <select id="motion-step"><option value="page">Turn page</option><option value="passage">Move by passage</option></select></label>
    <label>Movement <select id="motion-profile"><option value="small">Small movement</option><option value="standard" selected>Standard</option><option value="large">Large movement</option></select></label>
    <label>Hold for <select id="motion-hold"><option value="500">0.5 seconds</option><option value="700" selected>0.7 seconds</option><option value="1100">1.1 seconds</option></select></label>
    <button type="button" id="motion-start">Start</button>
    <button type="button" id="motion-calibrate" disabled>Calibrate</button>
    <label><input type="checkbox"> Reverse direction</label>
    <label><input type="checkbox" id="motion-practice"> Practice without turning pages</label>
    <p role="status">Start the camera and look straight ahead. Your nose tip controls the page; video stays on this device.</p>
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
  const newGate = () => {
    const current = method();
    return makeGate(threshold(current, profile.value as Profile), Number(hold.value) as Hold, current === 'nose' ? NOSE_COOLDOWN_MS : 0);
  };
  let gate = newGate();
  let running = false, ready = false, generation = 0, cooling = false;
  let center: number | undefined, last = -Infinity, stableSince: number | undefined;
  const samples: number[] = [];
  const noseWord = (direction: Direction) => reverse.checked
    ? (direction === 'next' ? 'up' : 'down')
    : (direction === 'next' ? 'down' : 'up');
  const noseDirections = () => `Nose ${noseWord('next')} = next, nose ${noseWord('back')} = back.`;
  const instructions = () => {
    const holdSeconds = Number(hold.value) / 1000;
    if (method() === 'nose') {
      help.textContent = noseDirections().replace(/\.$/, '') + '. Hold for ' + holdSeconds + ' seconds, then look straight ahead. After each step tracking waits ' + NOSE_COOLDOWN_MS / 1000 + ' seconds so returning to center is ignored. Works with handouts and cards.';
      return;
    }
    const [next, back] = method() === 'tilt' ? ['Tilt down', 'tilt up'] : ['Look right', 'look left'];
    help.textContent = next + ' for ' + (reverse.checked ? 'back' : 'next') + ', ' + back + ' for ' + (reverse.checked ? 'next' : 'back') + '. Hold for ' + holdSeconds + ' seconds, then return to center. Works with handouts and cards.';
  };
  instructions();
  function reset() {
    center = undefined; gate = newGate();
    samples.length = 0; last = -Infinity; calibrate.disabled = true;
    cooling = false; stableSince = undefined;
  }
  function stop(message = 'Camera off. Select Start to resume.') {
    if (!running) return;
    generation++; running = false; ready = false; reset(); source.stop();
    preview.hidden = true; start.textContent = 'Start'; status.textContent = message;
  }
  function measure(frame: HeadFrame): number | null {
    const current = method();
    if (current === 'gaze') return finite(frame.gazeX) ? frame.gazeX : null;
    if (current === 'tilt') return finite(frame.pitch) ? frame.pitch : null;
    // Downward nose movement raises the ratio, so negate it to keep negative = next.
    if (finite(frame.noseY)) return -frame.noseY;
    return finite(frame.pitch) ? frame.pitch : null;
  }
  function adoptCenter() {
    center = samples.reduce((a, b) => a + b, 0) / samples.length;
    gate.reset(); cooling = false; stableSince = undefined;
  }
  start.onclick = async () => {
    if (running) { stop(); return; }
    const ticket = ++generation;
    running = true; start.textContent = 'Stop'; preview.hidden = false; status.textContent = 'Starting camera…';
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
    if (!ready || samples.length < 3 || performance.now() - last > 350) {
      status.textContent = 'Waiting for a clear face. Look forward and try again.'; return;
    }
    adoptCenter();
    status.textContent = method() === 'nose'
      ? (practice.checked ? 'Nose tracking ready. Practice only.' : 'Tracking your nose. ' + noseDirections())
      : (practice.checked ? 'Calibrated. Practice only.' : 'Calibrated. Navigation is active.');
  };
  source.subscribe((frame: HeadFrame) => {
    if (!running) return;
    if (frame.status) { stop('Camera unavailable. Check camera permission or use the arrow keys.'); return; }
    if (!ready) return;
    const current = method();
    const value = measure(frame);
    if (frame.at - last > 350) samples.length = 0;
    if (frame.at - last > 1000 && center !== undefined) {
      reset();
      status.textContent = current === 'nose' ? 'Tracking paused. Look straight ahead to resume.' : 'Tracking interrupted. Look forward and calibrate again.';
    }
    if (value === null || !Number.isFinite(value) || performance.now() - frame.at > 350) {
      gate.step(null, frame.at); calibrate.disabled = true; stableSince = undefined; return;
    }
    last = frame.at; samples.push(value); if (samples.length > 10) samples.shift();
    calibrate.disabled = samples.length < 3;
    if (center === undefined) {
      if (current === 'nose') {
        stableSince ??= frame.at;
        if (samples.length >= 5 && frame.at - stableSince >= 500) {
          adoptCenter();
          status.textContent = practice.checked ? 'Nose tracking ready. Practice only.' : 'Tracking your nose. ' + noseDirections();
        }
      }
      return;
    }
    if (cooling && gate.cooldownLeft(frame.at) <= 0) {
      cooling = false;
      status.textContent = 'Tracking again. ' + noseDirections();
    }
    const delta = (value - center) * (reverse.checked ? -1 : 1);
    const direction = gate.step(delta, frame.at);
    if (!direction) return;
    if (current === 'nose') cooling = true;
    if (practice.checked) status.textContent = 'Practice: ' + direction + '. ' + (current === 'nose' ? 'Wait a moment, then look straight ahead.' : 'Return to center.');
    else {
      navigate(direction);
      if (current === 'nose') status.textContent = (direction === 'next' ? 'Next' : 'Back') + '. Wait a moment, then look straight ahead.';
    }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  window.addEventListener('pagehide', () => stop());
  return { stop: () => stop(), active: () => running };
}
