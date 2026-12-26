import { equationBody } from './voiceMath';
import {mountOverview} from './overviewPanel';
import { createAnalyzer } from './analyze';
import { sample } from './mathAnalyzer';
import { draw } from './canvas';
import { createEngine, tone } from './sonificationEngine';
import { cueGate } from './cues';
import { createPlayback } from './playback';
import { vibrateGraph } from './haptics';
import { createFaceSource } from './headSource';
import { createHeadFilter } from './headFilter';
import { parseCSV } from './csv';
import type { Bounds, Curve, Plot, Point, Source, XY } from './types';
import './graph.css';
import {mountGraphVoice} from './graphVoice';
import {getA11y} from '../a11y/index';
const priority = (kind: Point['kind']) => kind === 'intersection' ? 3 : kind === 'root' ? 2 : 1;
export type Input = 'key' | 'pointer' | 'head' | 'play' | 'point';
const examples = [{ name: 'Parabola', f: 'x^2 - 4', b: { xMin: -4, xMax: 4, yMin: -6, yMax: 12 } }, { name: 'Sine', f: 'sin(x)', b: { xMin: -Math.PI, xMax: Math.PI, yMin: -1, yMax: 1 } }, { name: 'Cubic', f: 'x^3 - 3*x', b: { xMin: -2, xMax: 2, yMin: -3, yMax: 3 } }, { name: 'Two curves', f: 'x^2', g: '2*x+3', b: { xMin: -2, xMax: 4, yMin: -2, yMax: 16 } }];
export function mountGraph(host: HTMLElement): {
    enter: () => void;
    leave: () => void;
    move: (x: number, source: Input) => void;
} {
    host.innerHTML = `
      <h2 id="graph-title" tabindex="-1">Graph exploration</h2>
      <nav class="graph-switch-menus" aria-label="Graph switch menus">
        <button id="graph-points-menu" data-action="graph-points-menu" type="button">Points</button>
        <button id="graph-settings-menu" data-action="graph-settings-menu" type="button">Settings</button>
        <button id="graph-example-next" data-action="graph-example-next" type="button">Next example</button>
        <button id="graph-curve-toggle" data-action="graph-curve-toggle" type="button">Switch curve</button>
        <button id="graph-mute-toggle" data-action="graph-mute-toggle" type="button">Mute audio</button>
        <button id="graph-back-menu" data-action="graph-back-menu" type="button" hidden>Back</button>
      </nav>
      <section class="curve-editor" aria-label="Curve equations">
        <label>f(x) <input id="graph-f" aria-label="f(x) equation" value="x^2 - 4"></label>
        <label>g(x), optional <input id="graph-g" aria-label="g(x) equation" placeholder="2*x + 3"></label>
        <label>Active curve <select id="graph-curve"><option value="f">f(x), solid</option><option value="g">g(x), dashed</option></select></label>
        <button id="graph-plot" data-action="graph-plot">Plot</button>
      </section>
      <details class="graph-form">
        <summary>Function, bounds and CSV settings</summary>
        <div class="graph-controls">
          <label>Example <select id="graph-example"></select></label>
          <label>X minimum <input id="graph-xmin" type="number" value="-4"></label>
          <label>X maximum <input id="graph-xmax" type="number" value="4"></label>
          <label>Y minimum <input id="graph-ymin" type="number" value="-6"></label>
          <label>Y maximum <input id="graph-ymax" type="number" value="12"></label>

          <label>CSV file <input id="graph-csv" type="file" accept=".csv,text/csv"></label>
          <button id="graph-csv-clear" type="button">Use expressions</button>
        </div>
      </details>
      <p id="graph-error" role="alert" hidden></p>
      <span id="graph-loading" role="status"></span>
      <p id="graph-expression" class="graph-equation"></p>
      <p id="graph-value" class="graph-coordinate" role="status"></p>
      <p id="graph-summary"></p><div id="overview"></div><p id="graph-spoken-summary"></p>
      <details class="graph-voice"><summary>Voice and Desmos</summary><div class="voice-fields">
        <label>Equation spoken as <select id="graph-speak-curve"><option value="f">f(x)</option><option value="g">g(x)</option></select></label>
        <label>Language <select id="graph-speak-language"><option value="en-US">English</option><option value="tr-TR">Türkçe</option></select></label>
        <button type="button" id="graph-listen">Speak equation</button>
        <label>Typed equation <input id="graph-spoken-text" placeholder="x squared minus 4"></label><button type="button" id="graph-apply-spoken">Plot typed equation</button>
        <label>Read aloud voice <select id="graph-voice"></select></label><button type="button" id="graph-voice-preview">Preview voice</button>
        <p id="graph-voice-status" role="status">Speech uses installed or neural voice models.</p>
        <label>Desmos LaTeX or JSON <textarea id="graph-desmos-json" rows="3" placeholder="Paste getExpressions() JSON"></textarea></label><button type="button" id="graph-desmos-import">Import expressions</button>
        <label>Desmos API key, optional <input type="password" id="graph-desmos-key" autocomplete="off"></label><button type="button" id="graph-desmos-connect">Connect official calculator</button>
        <p>Connecting loads Desmos online. Only equations entered in the calculator go to Desmos. Pasting data works offline.</p></div>
      </details>
      <canvas id="graph-canvas" role="img" tabindex="0" aria-label="Graph canvas. Values and critical points are available below."></canvas>
      <label class="graph-slider-label">X position <input id="graph-x" type="range" step="any"></label>
      <div class="graph-nav"><button id="graph-prev" data-action="graph-prev">Previous point</button><button id="graph-next" data-action="graph-next">Next point</button></div>
      <ol id="graph-points"></ol>
      <p id="graph-live" class="graph-sr" aria-live="polite"></p>`;
    const audio = document.createElement('fieldset');
    audio.className = 'graph-audio';
    audio.innerHTML = `
      <legend>Audio</legend>
      <button type="button" id="graph-sound" data-action="graph-sound">Enable sound</button>
      <button type="button" id="graph-play" data-action="graph-play" disabled>Play graph</button>
      <button type="button" id="graph-stop" data-action="graph-stop" disabled>Stop</button>
      <label>Sound level <input id="graph-level" type="range" min="0" max="1" step="0.05" value="0.2"></label>
      <label>Tone timbre <select id="graph-timbre"><option value="auto">Curve tone</option><option value="sine">Sine</option><option value="triangle">Triangle</option><option value="square">Square</option><option value="sawtooth">Sawtooth</option></select></label>
      <label><input id="graph-mute" type="checkbox"> Mute</label>
      <label><input id="graph-haptics" type="checkbox"> Vibration</label>
      <label><input id="graph-quiet" type="checkbox"> Quiet exploration</label>`;
    host.querySelector('#graph-live')?.before(audio);
    const voiceChoice=host.querySelector('#graph-voice')?.parentElement;
    const voicePreview=host.querySelector('#graph-voice-preview');
    if(voiceChoice&&voicePreview){voiceChoice.classList.add('local-voice');audio.append(voiceChoice,voicePreview,host.querySelector('#graph-voice-status')!);}
    const head = document.createElement('fieldset');
    head.className = 'graph-head';
    head.innerHTML = `
      <legend>Optional head control</legend>
      <button type="button" id="graph-head-enable">Enable head control</button>
      <button type="button" id="graph-head-disable" disabled>Disable head control</button>
      <button type="button" id="graph-head-calibrate" data-action="graph-head-calibrate" disabled>Calibrate</button>
      <label>Sensitivity <input id="graph-head-range" type="range" min="5" max="60" step="1" value="20"></label>
      <label>Dead zone <input id="graph-head-dead" type="range" min="0" max="10" step="0.5" value="2"></label>
      <label><input id="graph-head-invert" type="checkbox"> Invert direction</label>
      <p id="graph-head-status" role="status">Camera off. Enable head control to request camera access.</p>`;
    audio.after(head);
    const graphCanvas = host.querySelector("#graph-canvas");
    graphCanvas?.before(audio);
    graphCanvas?.after(head);
    const controls = host.querySelector(".graph-controls");
    for (const selector of ["#graph-example-next", "#graph-curve-toggle", "#graph-mute-toggle"])
        controls?.append(host.querySelector(selector)!);
    const sliderLabel = host.querySelector(".graph-slider-label"), graphNav = host.querySelector(".graph-nav");
    if (graphCanvas && sliderLabel && graphNav) {
        graphCanvas.before(sliderLabel, graphNav);
    }
    const q = <T extends HTMLElement>(sel: string) => host.querySelector<T>(sel)!;
    const headOptions = () => ({ range: +q<HTMLInputElement>("#graph-head-range").value, dead: +q<HTMLInputElement>("#graph-head-dead").value, invert: q<HTMLInputElement>("#graph-head-invert").checked });
    const setGraphMenu = (menu: string) => { const root = document.querySelector<HTMLElement>("#app")!; if (menu)
        root.dataset.switchMenu = menu;
    else
        delete root.dataset.switchMenu; q<HTMLButtonElement>("#graph-back-menu").hidden = !menu; q<HTMLDetailsElement>(".graph-form").open=menu==="graph-settings"; };
    q<HTMLButtonElement>("#graph-points-menu").onclick = () => setGraphMenu("graph-points");
    q<HTMLButtonElement>("#graph-settings-menu").onclick = () => setGraphMenu("graph-settings");
    q<HTMLButtonElement>("#graph-back-menu").onclick = () => setGraphMenu("");
    q<HTMLButtonElement>("#graph-example-next").onclick = () => { const example = q<HTMLSelectElement>("#graph-example"); example.value = String((Number(example.value) + 1) % examples.length); example.dispatchEvent(new Event("change")); };
    q<HTMLButtonElement>("#graph-curve-toggle").onclick = () => { curve.value = curve.value === "f" ? "g" : "f"; curve.dispatchEvent(new Event("change")); };
    q<HTMLButtonElement>("#graph-mute-toggle").onclick = () => { const mute = q<HTMLInputElement>("#graph-mute"); mute.checked = !mute.checked; mute.dispatchEvent(new Event("change")); };
    const analyzer = createAnalyzer(), engine = createEngine(), headSource = createFaceSource();
    let headUnsubscribe: (() => void) | undefined, headFilter = createHeadFilter({ xMin: -4, xMax: 4, yMin: -6, yMax: 12 }, { range: 20, dead: 2, invert: false }), latestHead: {
        yaw: number;
        at: number;
    } | undefined, headWatch: ReturnType<typeof setInterval> | undefined;
    let audioEnabled = false;
    let plottedG=false;
    // Keep the last plot visible, but play only a result matching the current editor.
    let loaded = false;
    let editTimer: ReturnType<typeof setTimeout> | undefined;
    const cancelEdit=()=>{clearTimeout(editTimer);editTimer=undefined};
    let csvRows: XY[] | undefined;
    let csvRead = 0;
    let readingFile = false;
    let plot: Plot | null = null;
    let previousX: number | undefined;
    let gate = cueGate();
    let summaryTimer: ReturnType<typeof setTimeout> | undefined;
    const pendingCues: Point[] = [];
    let cueTimer: ReturnType<typeof setTimeout> | undefined;
    const queueCue = (point: Point) => { if (!pendingCues.some(p => p.kind === point.kind && p.curve === point.curve && Math.abs(p.x - point.x) < 1e-9))
        pendingCues.push(point); if (cueTimer)
        return; const flush = () => { cueTimer = undefined; if (!pendingCues.length)
        return; pendingCues.sort((a, b) => priority(b.kind) - priority(a.kind)); const p = pendingCues.shift()!; if (audioEnabled && !q<HTMLInputElement>('#graph-quiet').checked)
        engine.cue(p); vibrateGraph(p.kind === 'intersection' ? [40, 40, 40] : p.kind === 'root' ? 40 : 60, q<HTMLInputElement>('#graph-haptics').checked); if (pendingCues.length)
        cueTimer = setTimeout(flush, 120); }; cueTimer = setTimeout(flush, 0); };
    const playback = createPlayback((x, done) => { move(x, 'play'); if (done) {
        // Let final-frame cues ring out before the spoken summary.
        engine.update(null);
        const finish=()=>{
            if(cueTimer || pendingCues.length){summaryTimer=setTimeout(finish,160);return}
            summaryTimer=undefined;
            q<HTMLButtonElement>('#graph-play').disabled = !loaded;
            q<HTMLButtonElement>('#graph-stop').disabled=true;
            if(plot)voice.summary(plot,curve.value as Curve);
        };
        summaryTimer=setTimeout(finish,160);
    } });
    const canvas = q<HTMLCanvasElement>('#graph-canvas'), slider = q<HTMLInputElement>('#graph-x'), f = q<HTMLInputElement>('#graph-f'), g = q<HTMLInputElement>('#graph-g'), curve = q<HTMLSelectElement>('#graph-curve');
    const voice=mountGraphVoice(host);
    let lastLiveAt = -500, liveTimer: ReturnType<typeof setTimeout> | undefined;
    const announce = () => { const now = performance.now(), live = q('#graph-live'); if (now - lastLiveAt >= 500) {
        if (liveTimer)
            clearTimeout(liveTimer);
        liveTimer = undefined;
        live.textContent = [q('#graph-value').textContent, q('#graph-summary').textContent].filter(Boolean).join('. ');
        lastLiveAt = now;
    }
    else if (!liveTimer) {
        liveTimer = setTimeout(() => { liveTimer = undefined; live.textContent = [q('#graph-value').textContent, q('#graph-summary').textContent].filter(Boolean).join('. '); lastLiveAt = performance.now(); }, 500 - (now - lastLiveAt));
    } };
    const update = (x: number, source: Input) => { if (!plot)
        return; const b = plot.bounds, c = curve.value as Curve, y = sample(plot, c, x); slider.value = String(x); const other = c === 'f' ? 'g' : 'f', hasG=plottedG, otherY = hasG ? sample(plot, other, x) : null; q('#graph-value').textContent = `x = ${x.toFixed(3)} · f(x) = ${c === 'f' ? (y === null ? 'Undefined or outside view' : y.toFixed(3)) : (otherY === null ? 'Undefined or outside view' : otherY.toFixed(3))}${hasG ? ` · g(x) = ${c === 'g' ? (y === null ? 'Undefined or outside view' : y.toFixed(3)) : (otherY === null ? 'Undefined or outside view' : otherY.toFixed(3))}` : ''}`; const pts = plot.points.filter(p => p.curve === c || p.curve === 'both'); const near = pts.slice().sort((a, z) => Math.abs(a.x - x) - Math.abs(z.x - x))[0]; const epsilon = (b.xMax - b.xMin) * 1e-6, delta = near ? near.x - x : 0, kind = near?.kind === 'min' ? 'minimum' : near?.kind === 'max' ? 'maximum' : near?.kind ?? 'critical point'; const coordinate = near ? `(${near.x.toFixed(3)}, ${near.y.toFixed(3)})` : ''; const summary = near ? (Math.abs(delta) <= epsilon ? `At ${kind} ${coordinate} · current position` : `Nearest ${kind} at ${coordinate} · ${delta > 0 ? 'ahead' : 'behind'} by ${Math.abs(delta).toFixed(3)}`) : 'No detected critical points in this view.'; q('#graph-summary').textContent = [summary, ...plot.notes].filter(Boolean).join(' '); q<HTMLOListElement>('#graph-points').replaceChildren(...pts.map(p => { const li = document.createElement('li'); li.textContent = `${p.kind}: (${p.x.toFixed(4)}, ${p.y.toFixed(4)})`; return li; })); draw(canvas, plot, x, c); if (loaded && previousX !== undefined) {
        for (const p of gate(pts, x, b.xMax - b.xMin, source === 'play'))
            queueCue(p);
    } previousX = x; if (source !== 'play')
        announce(); };
    const suspendHeadForManual = () => { if (q<HTMLButtonElement>('#graph-head-disable').disabled)
        return; stopHead(); q('#graph-head-status').textContent = 'Head control paused by manual navigation. Select Enable head control to resume.'; };
    const move = (x: number, source: Input) => { if (!plot || host.hidden)
        return; if (source !== 'head' && source !== 'play') {
        voice.cancel();if(summaryTimer)clearCueQueue();
        playback.stop();
        engine.stop();
        q<HTMLButtonElement>('#graph-play').disabled = !loaded;
        q<HTMLButtonElement>('#graph-stop').disabled = true;
        suspendHeadForManual();
    } x = Math.max(plot.bounds.xMin, Math.min(plot.bounds.xMax, x)); update(x, source); if (loaded && audioEnabled) {
        const selected=q<HTMLSelectElement>('#graph-timbre').value as OscillatorType|'auto';
        const sound=tone(plot.bounds, x, sample(plot, curve.value as Curve, x));
        engine.update(q<HTMLInputElement>('#graph-quiet').checked ? null : sound&&selected!=='auto'?{...sound,wave:selected}:sound);
    } };
    const stopHead = () => { if (headWatch)
        clearInterval(headWatch); headWatch = undefined; headUnsubscribe?.(); headUnsubscribe = undefined; headSource.stop(); headFilter.reset(); latestHead = undefined; q<HTMLButtonElement>('#graph-head-calibrate').disabled = true; q<HTMLButtonElement>('#graph-head-disable').disabled = true; };
    q<HTMLButtonElement>('#graph-head-enable').onclick = () => { const status = q('#graph-head-status'); status.textContent = 'Waiting for camera permission…'; void headSource.start().then(() => { status.textContent = 'Camera on. Sit comfortably, then select Calibrate.'; q<HTMLButtonElement>('#graph-head-disable').disabled = false; headUnsubscribe = headSource.subscribe(frame => { if (frame.yaw === null) {
        latestHead = undefined;
        engine.update(null);
        q<HTMLButtonElement>('#graph-head-calibrate').disabled = true;
        status.textContent = frame.status === 'camera-ended' ? 'Camera track ended. Enable head control to reconnect.' : frame.status === 'worker-error' ? 'Face tracking worker failed. Enable head control to retry.' : frame.status === 'camera-error' ? 'Camera stopped after an error. Enable head control to retry.' : frame.status === 'stopped' ? 'Head control stopped.' : 'Face unavailable. Recalibrate when one face is visible.';
        if (frame.status === 'worker-error' || frame.status === 'camera-error' || frame.status === 'camera-ended') {
            if (headWatch)
                clearInterval(headWatch);
            headWatch = undefined;
            headUnsubscribe?.();
            headUnsubscribe = undefined;
            q<HTMLButtonElement>('#graph-head-disable').disabled = true;
        }
        return;
    } latestHead = { yaw: frame.yaw, at: frame.at }; q<HTMLButtonElement>('#graph-head-calibrate').disabled = performance.now() - frame.at > 250; const x = headFilter.move(frame.yaw, frame.at); if (x !== null)
        move(x, 'head'); }); headWatch = setInterval(() => { if (!latestHead || performance.now() - latestHead.at > 250) {
        engine.update(null);
        q<HTMLButtonElement>('#graph-head-calibrate').disabled = true;
        status.textContent = 'Head data is stale. Recalibrate when ready.';
    } }, 100); }).catch(error => { status.textContent = `Camera unavailable: ${error instanceof Error ? error.message : 'permission denied'}. You can still use buttons and keys.`; }); };
    q<HTMLButtonElement>('#graph-head-calibrate').onclick = () => { if (latestHead && performance.now() - latestHead.at <= 250) {
        const b = plot?.bounds ?? { xMin: +q<HTMLInputElement>('#graph-xmin').value, xMax: +q<HTMLInputElement>('#graph-xmax').value, yMin: +q<HTMLInputElement>('#graph-ymin').value, yMax: +q<HTMLInputElement>('#graph-ymax').value };
        headFilter = createHeadFilter(b, headOptions());
        headFilter.calibrate(latestHead.yaw);
        q('#graph-head-status').textContent = 'Calibrated. Recalibrate any time your position changes.';
    } };
    q<HTMLButtonElement>('#graph-head-disable').onclick = () => { stopHead(); q('#graph-head-status').textContent = 'Head control stopped. Camera off.'; };
    const refreshHeadFilter = () => { const b = plot?.bounds ?? { xMin: +q<HTMLInputElement>('#graph-xmin').value, xMax: +q<HTMLInputElement>('#graph-xmax').value, yMin: +q<HTMLInputElement>('#graph-ymin').value, yMax: +q<HTMLInputElement>('#graph-ymax').value }; headFilter = createHeadFilter(b, headOptions()); if (latestHead)
        headFilter.calibrate(latestHead.yaw); };
    for (const id of ['#graph-head-range', '#graph-head-dead', '#graph-head-invert'])
        q<HTMLInputElement>(id).onchange = refreshHeadFilter;
    const calibrateKey = (event: KeyboardEvent) => {
        const root = document.querySelector<HTMLElement>('#app');
        const target = event.target instanceof Element ? event.target : null;
        const editable = target?.closest('input:not([type="range"]),textarea,select,[contenteditable="true"]');
        if (event.key.toLowerCase() === 'c' && !event.repeat && !event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey && !event.isComposing && !editable && root?.dataset.mode === 'GRAPH_MODE' && root.dataset.studyShortcuts !== 'false')
            q<HTMLButtonElement>('#graph-head-calibrate').click();
        if (root?.dataset.mode !== 'GRAPH_MODE' || root.dataset.switchActive === 'true' || editable || event.ctrlKey || event.altKey || event.metaKey || event.isComposing)
            return;
        const navigable = target === slider || target === canvas || target === q('#graph-title');
        if (event.code === 'Space' && !event.repeat && navigable) {
            event.preventDefault();
            if (q<HTMLButtonElement>('#graph-stop').disabled)
                q<HTMLButtonElement>('#graph-play').click();
            else
                q<HTMLButtonElement>('#graph-stop').click();
            return;
        }
        if (!navigable)
            return;
        if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
            event.preventDefault();
            q<HTMLButtonElement>(event.key === 'ArrowUp' ? '#graph-prev' : '#graph-next').click();
            return;
        }
        if (event.key === 'Home' || event.key === 'End') {
            event.preventDefault();
            move(event.key === 'Home' ? plot?.bounds.xMin ?? +slider.min : plot?.bounds.xMax ?? +slider.max, 'key');
            return;
        }
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault();
            if (!plot)
                return;
            const step = (plot.bounds.xMax - plot.bounds.xMin) * (event.shiftKey ? 0.001 : 0.01);
            move(+slider.value + (event.key === 'ArrowRight' ? step : -step), 'key');
        }
    };
    document.addEventListener('keydown', calibrateKey);
    const visibility = () => { if (document.hidden)
        stopTransient(); };
    window.addEventListener('pagehide', () => stopTransient());
    document.addEventListener('visibilitychange', visibility);

    const overview=mountOverview(q('#overview'),()=>stopTransient(),x=>{
        move(x,'point');
        slider.focus();
    });
    const load = async () => { ++csvRead; loaded = false; cancelEdit();voice.cancel();q("#graph-spoken-summary").textContent=""; const b: Bounds = { xMin: +q<HTMLInputElement>('#graph-xmin').value, xMax: +q<HTMLInputElement>('#graph-xmax').value, yMin: +q<HTMLInputElement>('#graph-ymin').value, yMax: +q<HTMLInputElement>('#graph-ymax').value }; const error = q('#graph-error'); playback.stop(); clearCueQueue(); engine.stop(); q<HTMLButtonElement>('#graph-play').disabled = true; q<HTMLButtonElement>('#graph-stop').disabled = true; try {
        const source: Source = csvRows ? { rows: csvRows } : { f: equationBody(f.value), ...(g.value.trim() ? { g: equationBody(g.value) } : {}) };
        q('#graph-loading').textContent = 'Updating graph…';
        const next = await analyzer.run(source, b);
        q('#graph-loading').textContent = '';
        plot = next; gate=cueGate();previousX=undefined;
        if(q('#graph-voice-status').textContent?.startsWith('Checking'))q('#graph-voice-status').textContent='Graph updated.';
        loaded = true;
        q<HTMLButtonElement>('#graph-play').disabled = false;
        slider.min = String(b.xMin);
        slider.max = String(b.xMax);
        slider.value = String(b.xMin <= 0 && b.xMax >= 0 ? 0 : (b.xMin + b.xMax) / 2);
        plottedG='g' in source && !!source.g;
        curve.disabled='rows' in source;
        if(!plottedG)curve.value='f';
        overview.update(next,curve.value as Curve,plottedG);
        error.hidden = true;
        q('#graph-expression').textContent = 'rows' in source ? `CSV data · ${source.rows.length} points` : `f(x) = ${source.f.trim()}${source.g ? ` · g(x) = ${source.g.trim()}` : ''}`;
        const a11y=getA11y();if(a11y&&'f' in source){const eqEl=q('#graph-expression');const spoken=`f x eşittir ${source.f.trim()}${source.g ? ` , g x eşittir ${source.g.trim()}` : ''}`;a11y.equations.register('graph-equation',source.f,spoken,eqEl);}
        q('#graph-summary').textContent = next.notes.join(' ');
        update(+slider.value, 'point');
    }
    catch (e) {
        engine.stop();
        if ((e as Error).name !== 'AbortError') {
            q('#graph-loading').textContent = '';
            error.textContent = `Unable to plot: ${(e as Error).message}`;
            error.hidden = false;
        }
    } };
    q<HTMLButtonElement>('#graph-sound').onclick = () => { void engine.unlock().then(() => { audioEnabled = true; q<HTMLButtonElement>('#graph-sound').textContent = 'Sound enabled'; move(+slider.value, 'point'); }); };
    q<HTMLInputElement>('#graph-level').oninput = e => engine.level(+(e.currentTarget as HTMLInputElement).value);
    q<HTMLInputElement>('#graph-mute').onchange = e => engine.mute((e.currentTarget as HTMLInputElement).checked);
    q<HTMLButtonElement>('#graph-play').onclick = () => { suspendHeadForManual(); void engine.unlock().then(() => { audioEnabled = true; if (!plot || !loaded || host.hidden)
        return; q<HTMLButtonElement>('#graph-play').disabled = true;
        voice.cancel();clearCueQueue();engine.stop();gate=cueGate();previousX=plot.bounds.xMin;
        q<HTMLButtonElement>('#graph-stop').disabled=false;
        move(plot.bounds.xMin,'play');playback.play(plot.bounds); }); };
    const clearCueQueue = () => { if(summaryTimer)clearTimeout(summaryTimer);summaryTimer=undefined; if (cueTimer) clearTimeout(cueTimer); cueTimer = undefined; pendingCues.length = 0; };
    const stopTransient = () => { voice.cancel(); stopHead(); playback.stop(); clearCueQueue(); engine.stop(); q<HTMLButtonElement>('#graph-play').disabled = !loaded; q<HTMLButtonElement>('#graph-stop').disabled = true; try { navigator.vibrate?.(0); } catch { } };
    const stopAudio = () => { playback.stop(); voice.cancel(); clearCueQueue(); engine.stop(); q<HTMLButtonElement>('#graph-play').disabled = !loaded; q<HTMLButtonElement>('#graph-stop').disabled = true; };
    q<HTMLInputElement>('#graph-x').min = q<HTMLInputElement>('#graph-xmin').value;
    q<HTMLButtonElement>('#graph-stop').onclick = stopAudio;
    q<HTMLInputElement>('#graph-x').max = q<HTMLInputElement>('#graph-xmax').value;
    q<HTMLInputElement>('#graph-x').value = '0';
    q<HTMLSelectElement>('#graph-example').innerHTML = examples.map((e, i) => `<option value="${i}">${e.name}</option>`).join('');
    q<HTMLSelectElement>('#graph-example').onchange = () => { csvRows = undefined; q<HTMLInputElement>('#graph-csv').value = ''; const e = examples[+q<HTMLSelectElement>('#graph-example').value]; f.value = e.f; g.value = e.g ?? ''; for (const [id, k] of [['xmin', 'xMin'], ['xmax', 'xMax'], ['ymin', 'yMin'], ['ymax', 'yMax']] as const)
        q<HTMLInputElement>(`#graph-${id}`).value = String(e.b[k]); void load(); };
    q<HTMLInputElement>('#graph-csv').onchange = async () => {
        const request = ++csvRead;
        readingFile = false;
        const file = q<HTMLInputElement>('#graph-csv').files?.[0];
        if (!file) return;
        cancelEdit();
        try {
        readingFile = true;
        const text = await file.text();
        if (request !== csvRead) return;
        readingFile = false;
        csvRows = parseCSV(text);
        q<HTMLButtonElement>('#graph-stop').click();
        await load();
    }
    catch (error) {
        if (request !== csvRead) return;
        readingFile = false;
        q<HTMLInputElement>('#graph-csv').value = '';
        const alert = q('#graph-error');
        alert.textContent = "Unable to read CSV.";
        alert.hidden = false;
    } };
    q<HTMLButtonElement>('#graph-csv-clear').onclick = () => { csvRows = undefined; q<HTMLInputElement>('#graph-csv').value = ''; void load(); };
    q<HTMLButtonElement>('#graph-plot').onclick = () => { csvRows = undefined; q<HTMLInputElement>('#graph-csv').value = ''; q<HTMLButtonElement>('#graph-stop').click(); void load(); };

    for (const input of [f,g]) input.addEventListener('input',()=>{
      ++csvRead;
      loaded = false;
      csvRows = undefined;
      q<HTMLInputElement>('#graph-csv').value = '';
      analyzer.cancel();
      stopAudio();

      if(editTimer)clearTimeout(editTimer);
      editTimer=setTimeout(()=>{editTimer=undefined; q<HTMLButtonElement>('#graph-plot').click();},350);
    });
    for (const input of [f,g]) input.addEventListener('keydown',event=>{
      if(event.key==='Enter'){event.preventDefault();if(editTimer)clearTimeout(editTimer);editTimer=undefined;q<HTMLButtonElement>('#graph-plot').click();}
    });
    curve.onchange=()=>{
        if(curve.value==='g'&&(!g.value.trim()||csvRows)){
          q('#graph-error').textContent=csvRows?'Select expressions before choosing g(x).':'Enter a g(x) equation to select the second curve.';
          q('#graph-error').hidden=false;curve.value='f';g.focus();return;
        }
        if(editTimer || (curve.value==='g'&&!plottedG)){
            q<HTMLButtonElement>('#graph-plot').click();
            return;
        }
        if(plot)overview.update(plot,curve.value as Curve,plottedG);
        move(+slider.value,'point');
    };
    q<HTMLSelectElement>('#graph-timbre').onchange=()=>{
       if(audioEnabled&&!playback.active())move(+slider.value,'point');
    };
    slider.oninput = () => { q<HTMLButtonElement>('#graph-stop').click(); move(+slider.value, 'key'); };
    slider.onkeydown = e => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        q<HTMLButtonElement>(e.key === 'ArrowUp' ? '#graph-prev' : '#graph-next').click();
    } };
    q<HTMLButtonElement>('#graph-prev').onclick = () => { if (!plot)
        return; const eps = (plot.bounds.xMax - plot.bounds.xMin) * 1e-6; const p = plot.points.filter(p => p.curve === curve.value || p.curve === 'both').filter(p => p.x < +slider.value - eps).at(-1); if (p)
        move(p.x, 'point'); };
    q<HTMLButtonElement>('#graph-next').onclick = () => { if (!plot)
        return; const eps = (plot.bounds.xMax - plot.bounds.xMin) * 1e-6; const p = plot.points.find(p => (p.curve === curve.value || p.curve === 'both') && p.x > +slider.value + eps); if (p)
        move(p.x, 'point'); };
    let dragging = false;
    const pointerMove = (e: PointerEvent) => { if (!plot)
        return; const r = canvas.getBoundingClientRect(), fraction = Math.max(0, Math.min(1, (e.clientX - r.left - 48) / (r.width - 64))); move(plot.bounds.xMin + fraction * (plot.bounds.xMax - plot.bounds.xMin), 'pointer'); };
    canvas.onpointerdown = e => { q<HTMLButtonElement>('#graph-stop').click(); dragging = true; canvas.setPointerCapture(e.pointerId); pointerMove(e); };
    canvas.onpointermove = e => { if (dragging)
        pointerMove(e); };
    canvas.onpointerup = canvas.onpointercancel = e => { dragging = false; if (canvas.hasPointerCapture(e.pointerId))
        canvas.releasePointerCapture(e.pointerId); };
    let ro: ResizeObserver | undefined;
    ro = new ResizeObserver(() => { if (plot)
        draw(canvas, plot, +slider.value, curve.value as Curve); });
    ro.observe(canvas);
    return { enter: () => { q<HTMLElement>('#graph-title').focus(); if (!loaded)
            void load(); }, leave: () => {
        ++csvRead;
        if (readingFile) q<HTMLInputElement>('#graph-csv').value = '';
        readingFile = false;
        analyzer.cancel(); q('#graph-loading').textContent = ''; cancelEdit();voice.leave();stopTransient(); try {
        navigator.vibrate?.(0);
        }
        catch { } if (liveTimer)
            clearTimeout(liveTimer); liveTimer = undefined; if (cueTimer)
            clearTimeout(cueTimer); cueTimer = undefined; pendingCues.length = 0; }, move };
}
