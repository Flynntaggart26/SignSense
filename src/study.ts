import {createMarks} from './marks';
import {mountAccess,shortcut,shortcutEligible} from './access';
import {mountReader} from './reader';
import {available} from './actions';
import {mountCards,fromPassage} from './cards';
import {mountLecture} from './lecture';
import {mountSwitch} from './switch';
import {mountDesk} from './desk';
import {mountA11yUi} from './a11yPanel';
import {getA11y} from './a11y/index';
import {createSnapshot,parseSnapshot,downloadSnapshot,snapshotFilename,currentGraphSnapshot,applyGraphSnapshot,SNAPSHOT_MAX_BYTES,type SnapshotTab} from './snapshot';
import {getUiLang,setUiLang,t,onUiLangChange} from './ui/strings';
import {toast} from './ui/toast';
import {mountOcrButton} from './ocr';
import {normalizeOcrLines,planLineEdits} from './ocrEdit';
import {foldSearchText,highlightTerms} from './search';
import {fileKeyFor,getPosition,isResumeEnabled,savePosition,setResumeEnabled,forgetPosition,type ReadingPosition} from './reading-position';
import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { PDFDocumentProxy, PDFDocumentLoadingTask, RenderTask, TextItem } from 'pdfjs-dist/types/src/display/api';
pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
export type Command = 'next'|'back'|'flip'|'mark'|'read-pdf'|'controls'|'open-file'|'play-pause'|'transcript'|'save'|'graph-play'|'graph-listen'|'graph-settings';
const cards=[['What is the capital of Türkiye?','Ankara'],['Which city spans two continents?','Istanbul'],['Which sea lies north of Türkiye?','Black Sea']];
const resets=new WeakMap<HTMLElement,()=>Promise<boolean>>();
export function resetStudy(root:HTMLElement):Promise<boolean>{return resets.get(root)?.()??Promise.resolve(false);}

const NAV_ITEMS = [
  { tab: 'PDF', icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M6 3h9l4 4v14H6zM9 12h7M9 16h7"/></svg>', labelKey: 'handout' },
  { tab: 'Cards', icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M8 8h12v12H8zM4 16V4h12"/></svg>', labelKey: 'cards' },
  { tab: 'Lecture', icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 5h16v14H4zM10 9l5 3-5 3z"/></svg>', labelKey: 'lecture' },
  { tab: 'Graph', icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 4v16h16M7 15l4-5 3 3 5-7"/></svg>', labelKey: 'graph' },
  { tab: 'Settings', icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 7h16M4 17h16M9 4v6M15 14v6"/></svg>', labelKey: 'settings' },
] as const;

const SQUARE_ACTIONS: Record<string, {icon: string; labelKey: string; action?: string}[]> = {
  PDF: [
    { icon: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9zM17 9a4 4 0 0 1 0 6"/></svg>', labelKey: 'readAloud', action: 'read-pdf' },
    { icon: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 20h16M7 16l9-12 3 3-9 12H7z"/></svg>', labelKey: 'highlightPassage', action: 'mark' },
    { icon: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9zM17 9a4 4 0 0 1 0 6"/></svg>', labelKey: 'openFile', action: 'open-file' },
    { icon: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 12s4-7 9-7 9 7 9 7-4 7-9 7-9-7-9-7zM12 10v4"/></svg>', labelKey: 'controls', action: 'controls' },
  ],
  Cards: [
    { icon: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M8 8h12v12H8zM4 16V4h12"/></svg>', labelKey: 'myCards' },
    { icon: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>', labelKey: 'newCard' },
    { icon: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9zM17 9a4 4 0 0 1 0 6"/></svg>', labelKey: 'readAloud', action: 'read-pdf' },
  ],
  Lecture: [
    { icon: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg>', labelKey: 'play', action: 'play-pause' },
    { icon: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M8 8h12v12H8zM4 16V4h12"/></svg>', labelKey: 'transcript', action: 'transcript' },
    { icon: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 20h16M7 16l9-12 3 3-9 12H7z"/></svg>', labelKey: 'save', action: 'save' },
  ],
  Graph: [
    { icon: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg>', labelKey: 'play', action: 'graph-play' },
    { icon: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9zM17 9a4 4 0 0 1 0 6"/></svg>', labelKey: 'listen', action: 'graph-listen' },
    { icon: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 7h16M4 17h16M9 4v6M15 14v6"/></svg>', labelKey: 'settings', action: 'graph-settings' },
  ],
  Settings: [
    { icon: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9zM17 9a4 4 0 0 1 0 6"/></svg>', labelKey: 'voices' },
    { icon: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 12s4-7 9-7 9 7 9 7-4 7-9 7-9-7-9-7zM12 10v4"/></svg>', labelKey: 'controls' },
    { icon: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 4v12M7 11l5 5 5-5M5 20h14"/></svg>', labelKey: 'exportSession' },
  ],
};

const SUMMARY: Record<string, {eyebrow: string; valueKey: string}> = {
  PDF: { eyebrow: 'workspaceEyebrow', valueKey: 'page 1 / 2' },
  Cards: { eyebrow: 'workspaceEyebrow', valueKey: '1 / 3 kart' },
  Lecture: { eyebrow: 'workspaceEyebrow', valueKey: 'Ders · 00:12' },
  Graph: { eyebrow: 'workspaceEyebrow', valueKey: 'y = x² - 4' },
  Settings: { eyebrow: 'workspaceEyebrow', valueKey: 'Türkçe · Fahrettin' },
};

export function mountStudy(root:HTMLElement,options:{preview?:boolean,signal?:AbortSignal}={}):(command:Command)=>void {
  root.dataset.markable='true';
  root.innerHTML=`<div class="app-shell" style="width:1280px;height:800px;box-sizing:border-box;display:flex;overflow:hidden;background:var(--page-bg);color:#FFFFFF;font-family:var(--font-sans)">
<nav class="nav-desktop" aria-label="Main navigation" style="width:220px;box-sizing:border-box;padding:24px 14px;display:flex;flex-direction:column;gap:4px;background:var(--nav-bg);border-right:1px solid var(--nav-border)">
  <b style="font-size:18px;padding:0 12px 20px;color:var(--nav-brand-color)">SignSense</b>
  <button class="tab active" data-tab="PDF" aria-current="page" style="background:var(--nav-item-bg-selected);color:var(--nav-item-color-selected);border:0;border-radius:10px;min-height:44px;padding:0 18px;font:600 14px var(--font-sans);cursor:pointer;display:flex;align-items:center;gap:10px">${NAV_ITEMS[0].icon}<span data-i18n="handout">Handout</span></button>
  <button class="tab" data-tab="Cards" style="background:var(--nav-item-bg);color:var(--nav-item-color);border:0;border-radius:10px;min-height:44px;padding:0 18px;font:600 14px var(--font-sans);cursor:pointer;display:flex;align-items:center;gap:10px">${NAV_ITEMS[1].icon}<span data-i18n="cards">Cards</span></button>
  <button class="tab" data-tab="Lecture" style="background:var(--nav-item-bg);color:var(--nav-item-color);border:0;border-radius:10px;min-height:44px;padding:0 18px;font:600 14px var(--font-sans);cursor:pointer;display:flex;align-items:center;gap:10px">${NAV_ITEMS[2].icon}<span data-i18n="lecture">Lecture</span></button>
  <button class="tab" data-tab="Graph" style="background:var(--nav-item-bg);color:var(--nav-item-color);border:0;border-radius:10px;min-height:44px;padding:0 18px;font:600 14px var(--font-sans);cursor:pointer;display:flex;align-items:center;gap:10px">${NAV_ITEMS[3].icon}<span data-i18n="graph">Graph</span></button>
  <button class="tab" data-tab="Settings" style="background:var(--nav-item-bg);color:var(--nav-item-color);border:0;border-radius:10px;min-height:44px;padding:0 18px;font:600 14px var(--font-sans);cursor:pointer;display:flex;align-items:center;gap:10px">${NAV_ITEMS[4].icon}<span data-i18n="settings">Settings</span></button>
</nav>
<nav class="nav-mobile" aria-label="Main navigation (mobile)" style="display:none;position:fixed;bottom:0;left:0;right:0;z-index:100;background:var(--nav-bg);border-top:1px solid var(--nav-border);padding:8px;gap:4px;flex-direction:row">
  ${NAV_ITEMS.map((item,i)=>`<button class="tab${i===0?' active':''}" data-tab="${item.tab}" style="flex:1;background:${i===0?'var(--nav-item-bg-selected)':'var(--nav-item-bg)'};color:${i===0?'var(--nav-item-color-selected)':'var(--nav-item-color)'};border:0;border-radius:10px;min-height:48px;padding:6px 4px;font:600 13px var(--font-sans);cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:2px">${item.icon}<span style="font-size:10px" data-i18n="${item.labelKey}">${item.labelKey}</span></button>`).join('')}
</nav>
<main class="main-content" style="flex:1;min-width:0;display:flex;flex-direction:column;gap:20px;padding:24px 32px">
  <div class="summary-box" style="flex:none;display:flex;flex-direction:column;align-items:center;gap:4px;padding:14px 24px 16px;border-radius:28px;background:var(--summary-bg);box-shadow:var(--summary-shadow)">
    <div class="summary-eyebrow" style="font-size:14px;font-weight:600;color:var(--summary-label-color)"><span data-i18n="workspaceEyebrow">FIELD NOTES / 01</span></div>
    <div class="summary-value" style="font-size:30px;font-weight:700;letter-spacing:-.5px;color:var(--summary-value-color)" id="summary-value">Sayfa 1 / 2</div>
    <div class="summary-actions" style="display:flex;align-items:center;gap:12px;margin-top:8px;flex-wrap:wrap;justify-content:center" role="group" aria-label="Quick actions" id="summary-actions"></div>
  </div>
  <div class="content-area" style="display:flex;align-items:center;gap:12px;flex:1;align-items:stretch;gap:32px;min-height:0">
    <div class="content-left" style="display:flex;flex-direction:column;gap:16px;min-width:0;flex:1">
      <section id="reader" aria-label="PDF reader" data-i18n-aria="pdfReader" style="flex:1;min-width:0;display:flex;flex-direction:column;min-height:0"><article class="paper" style="flex:1;display:flex;flex-direction:column"><p class="eyebrow">FIELD NOTES · 01</p><h2 id="mode">Türkiye, in layers</h2><span id="hint">Select a passage to focus it</span><div class="text-lines" style="flex:1;overflow:auto"><p tabindex="0">Türkiye connects southeastern Europe and western Asia across a varied landscape.</p><p tabindex="0">Its capital, Ankara, sits in the central Anatolian plateau.</p><p tabindex="0">Istanbul links the Bosporus and the two continents with a long history of trade.</p></div></article></section>
      <section id="cards" hidden style="flex:1;min-width:0;display:flex;flex-direction:column"><div class="flashcard" style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;margin:24px;padding:48px;border:1px solid #ded6c5;border-radius:10px;background:radial-gradient(ellipse at 50% 18%,#eef0e6,#f7f2e8 68%);text-align:center"><span id="card-count" style="color:#b76543;font-size:9px;font-weight:800;letter-spacing:.2em">CARD 1 OF 3</span><h2 id="card-text" style="max-width:540px;margin:27px 0 13px;font-size:clamp(27px,4vw,42px);line-height:1.12">What is the capital of Türkiye?</h2><p style="color:#72786f;font-size:12px">Use Flip to reveal the answer.</p></div></section>
      <section id="lecture" hidden style="flex:1;min-width:0;display:flex;flex-direction:column"><div class="video-wrap" style="padding:22px 46px 10px;background:#263d34;flex:1;display:flex;flex-direction:column"><video class="lesson" controls playsinline preload="auto" poster="./demo/cover.svg" style="display:block;width:100%;max-height:520px;margin:auto;border:1px solid #53675c;border-radius:6px;background:#121b16"><source src="./demo/lesson.mp4" type="video/mp4"><track kind="captions" src="./demo/lesson.vtt" srclang="en" label="English" default></video></div><p class="caption" style="margin:0;padding:12px 46px;color:#71776d;font-family:Georgia,serif;font-size:13px">A short original introduction to Türkiye's geography.</p><label class="upload upload-quiet" style="margin:0 0 22px 46px;position:relative;display:inline-flex;align-items:center;justify-content:center;min-height:38px;padding:0 12px;border:1px solid #b7c6b9;border-radius:8px;background:#f8f6ef;color:#153f35;font-size:11px;font-weight:700;cursor:pointer"><span data-i18n="openVideo">Open a video</span><input type="file" accept="video/*" id="video-file" style="position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer"></label><p id="play-error" role="status"></p></section>
    </div>
    <aside class="content-right" style="display:flex;flex-direction:column;gap:16px;min-width:0;width:360px;flex-shrink:0">
      <div class="sidebar" aria-label="Study tools" data-i18n-aria="studyTools" style="flex:1;min-width:0;display:flex;flex-direction:column;gap:16px">
        <div class="sidebar-section" style="display:flex;flex-direction:column;gap:8px"><div class="panel" style="border-radius:20px;background:linear-gradient(170deg,#FFFFFF 40%,#E8E9FF);border:1px solid #DCDDF5;padding:0 20px;color:#111827"><div class="panel-section" style="font-size:13px;color:#E5E7EB;padding-left:20px;margin-bottom:8px" data-i18n="onDesk">ON YOUR DESK</div><div class="panel-item" style="display:flex;align-items:center;gap:12px;min-height:54px;padding:0 20px;border-bottom:1px solid #E3E6EC"><span class="panel-label" style="flex:1;font-size:16px;margin-right:auto" data-i18n="fieldNotes">Field notes</span><span class="panel-value" style="color:#5B6270;font-size:15px" data-i18n="fieldPages">Türkiye · 2 pages</span></div><div class="panel-item" style="display:flex;align-items:center;gap:12px;min-height:54px;padding:0 20px"><label class="upload upload-quiet" style="position:relative;display:inline-flex;align-items:center;justify-content:center;min-height:38px;padding:0 12px;border:1px solid #b7c6b9;border-radius:8px;background:#f8f6ef;color:#153f35;font-size:11px;font-weight:700;cursor:pointer"><span data-i18n="choosePdf">Choose a PDF</span><input type="file" accept=".pdf" id="pdf-file" style="position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer"></label></div></div></div>
        <details class="assist-details" id="assist-details" style="margin-top:13px;border:1px solid #d8d3c6;border-radius:10px;background:#f8f5ed"><summary style="min-height:58px;display:grid;grid-template-columns:33px 1fr 16px;align-items:center;gap:8px;padding:8px 10px;list-style:none;cursor:pointer"><span class="assist-symbol" aria-hidden="true" style="display:grid;place-items:center;width:30px;height:30px;border-radius:50%;background:#e1e8db;color:#205b4b;font-size:17px">✳</span><span><span data-i18n="handControls">Hand controls</span><small data-i18n="handControlsNote" style="display:block;margin-top:3px;color:#72786f;font-size:10px;font-weight:400">Optional · on device</small></span><span class="summary-plus" aria-hidden="true" style="color:#b76543;font-size:17px">＋</span></summary><div id="assist-controls"></div></details>
        <p class="sidebar-note" style="display:flex;gap:8px;align-items:flex-start;margin:15px 4px;color:#74796f;font-size:10px;line-height:1.55"><span class="lock-mark" aria-hidden="true" style="color:#205b4b;font-size:9px">◆</span> <span data-i18n="privacyNote">Your files and camera stay on this device.</span></p>
      </div>
    </aside>
  </div>
</main>
<div class="actions" aria-label="Workspace actions" data-i18n-aria="workspaceActions" style="display:flex;align-items:center;justify-content:flex-end;gap:8px;padding:10px 16px;border-top:1px solid #e6e0d4;background:#fffdf8;min-height:64px"><button id="back" type="button" style="min-height:38px;padding:0 12px;border:1px solid #d8d5ca;border-radius:7px;background:#fffdf8;color:#4d574e;font-size:11px;cursor:pointer"><span aria-hidden="true">←</span> <span data-i18n="back">Back</span> <kbd aria-hidden="true" style="margin-left:3px;padding:2px 4px;border:1px solid #d8d4c9;border-radius:3px;color:#827d70;font:600 9px/1.1 var(--font-sans)">↑</kbd></button><button id="mark" type="button" style="min-height:38px;padding:0 12px;border:1px solid #d8d5ca;border-radius:7px;background:#fffdf8;color:#4d574e;font-size:11px;cursor:pointer"><span aria-hidden="true">✳</span> <span data-i18n="highlightPassage">Highlight passage</span> <kbd aria-hidden="true" style="margin-left:3px;padding:2px 4px;border:1px solid #d8d4c9;border-radius:3px;color:#827d70;font:600 9px/1.1 var(--font-sans)">H</kbd></button><button id="flip" type="button" hidden style="min-height:38px;padding:0 12px;border:1px solid #d8d5ca;border-radius:7px;background:#fffdf8;color:#4d574e;font-size:11px;cursor:pointer">Flip <kbd aria-hidden="true" style="margin-left:3px;padding:2px 4px;border:1px solid #d8d4c9;border-radius:3px;color:#827d70;font:600 9px/1.1 var(--font-sans)">F</kbd></button><button id="next" type="button" style="min-height:38px;padding:0 12px;border:1px solid #d8d5ca;border-radius:7px;background:#fffdf8;color:#4d574e;font-size:11px;cursor:pointer"><span data-i18n="next">Next</span> <span aria-hidden="true">→</span> <kbd aria-hidden="true" style="margin-left:3px;padding:2px 4px;border:1px solid #d8d4c9;border-radius:3px;color:#827d70;font:600 9px/1.1 var(--font-sans)">↓</kbd></button></div>
<p id="demo-state" class="demo-state" role="status" hidden data-i18n="demoState" style="margin:0;padding:8px 16px;border-bottom:1px solid #d9dfd1;background:#edf0e6;color:#4d6252;font-size:10px;line-height:1.4">Demo is simulated; it never uses the camera.</p>
</div>`;

  const navItems = [...root.querySelectorAll('.tab')] as HTMLButtonElement[];
  const summaryValue = root.querySelector('#summary-value')!;
  const summaryActions = root.querySelector('#summary-actions')!;
  const contentRight = root.querySelector('.content-right')!;

  let section = 'PDF';
  let card = 0;
  let face = false;
  let pdfUrl: string|undefined;
  let videoUrl: string|undefined;
  let pdfLoad: Promise<boolean>|undefined;

  const q = <T extends HTMLElement>(s:string) => root.querySelector<T>(s)!;

  const setTab = (tab: string) => {
    if (section === 'Lecture' && tab !== 'Lecture') lecture.leave();
    section = tab;
    root.dataset.tab = tab;
    navItems.forEach(btn => {
      const active = btn.dataset.tab === tab;
      btn.classList.toggle('active', active);
      if (active) {
        btn.style.background = 'var(--nav-item-bg-selected)';
        btn.style.color = 'var(--nav-item-color-selected)';
      } else {
        btn.style.background = 'var(--nav-item-bg)';
        btn.style.color = 'var(--nav-item-color)';
      }
    });
    // Update summary box
    const s = SUMMARY[tab] || SUMMARY.PDF;
    root.querySelector('.summary-eyebrow')!.textContent = t(s.eyebrow, s.eyebrow);
    summaryValue.textContent = t(s.valueKey, s.valueKey);
    // Update square actions
    const actions = SQUARE_ACTIONS[tab] || SQUARE_ACTIONS.PDF;
    summaryActions.innerHTML = actions.map(a => `<button class="btn-square" data-action="${a.action || ''}" aria-label="${t(a.labelKey, a.labelKey)}">${a.icon}<span>${t(a.labelKey, a.labelKey)}</span></button>`).join('');
    summaryActions.querySelectorAll('.btn-square').forEach((btn: Element) => {
      const hbtn = btn as HTMLElement;
      hbtn.addEventListener('click', () => {
        const act = hbtn.dataset.action;
        if (act) dispatch(act as Command);
      });
    });

    q('#reader').hidden = tab !== 'PDF';
    q('#cards').hidden = tab !== 'Cards';
    q('#lecture').hidden = tab !== 'Lecture';
    q('#mode').textContent = tab === 'PDF' ? 'Türkiye, in layers' : tab === 'Cards' ? t('Flashcards','Kartlar') : t('Lecture','Ders');
    q('#hint').textContent = tab === 'PDF' ? t('Select a passage to focus it','Odaklamak için bir pasaj seçin') : tab === 'Cards' ? t('Flip a card to check your answer.','Yanıtı görmek için kartı çevirin.') : !video?.poster ? t('Local video','Yerel video') : t('A short captioned lesson','Altyazılı kısa bir ders');
    q<HTMLButtonElement>('.actions #back').hidden = tab === 'Lecture';
    q<HTMLButtonElement>('.actions #next').hidden = tab === 'Lecture';
    q<HTMLButtonElement>('#mark').hidden = tab !== 'PDF';
    q<HTMLButtonElement>('.actions #flip').hidden = tab === 'PDF';
    for (const button of root.querySelectorAll<HTMLButtonElement>('.actions #flip,.actions #next,.actions #back')) {
      button.disabled = tab === 'Cards' && deck.isEmpty();
    }
    const kbdStyle = 'margin-left:3px;padding:2px 4px;border:1px solid #d8d4c9;border-radius:3px;color:#827d70;font:600 9px/1.1 var(--font-sans)';
    const flipBtn = q<HTMLButtonElement>('.actions #flip');
    flipBtn.innerHTML = tab === 'Lecture' 
      ? t('Play / pause <kbd aria-hidden="true" style="'+kbdStyle+'">F</kbd>','Oynat / duraklat <kbd aria-hidden="true" style="'+kbdStyle+'">F</kbd>')
      : t('Flip <kbd aria-hidden="true" style="'+kbdStyle+'">F</kbd>','Çevir <kbd aria-hidden="true" style="'+kbdStyle+'">F</kbd>');
  };

  const updateFlipButton = () => {
    const kbdStyle = 'margin-left:3px;padding:2px 4px;border:1px solid #d8d4c9;border-radius:3px;color:#827d70;font:600 9px/1.1 var(--font-sans)';
    const flipBtn = q<HTMLButtonElement>('.actions #flip');
    flipBtn.innerHTML = section === 'Lecture' 
      ? t('Play / pause <kbd aria-hidden="true" style="'+kbdStyle+'">F</kbd>','Oynat / duraklat <kbd aria-hidden="true" style="'+kbdStyle+'">F</kbd>')
      : t('Flip <kbd aria-hidden="true" style="'+kbdStyle+'">F</kbd>','Çevir <kbd aria-hidden="true" style="'+kbdStyle+'">F</kbd>');
  };
  onUiLangChange(updateFlipButton);

  navItems.forEach(btn => {
    const tab = btn.dataset.tab!;
    btn.addEventListener('click', () => setTab(tab));
  });

  // Initial
  setTab('PDF');

  const host = q('#reader');
  const reader = mountReader(host, file => replaceSource(file));
  const deck = mountCards(q('#cards'), reader);
  const marks = createMarks();
  type OcrEditSession = {layer:HTMLElement;toolbar:HTMLElement;editButton:HTMLButtonElement;page:number;pageTexts:{page:number;text:string[]}[];valid:()=>boolean};
  let ocrEditSession: OcrEditSession|undefined;
  let request = 0;
  let generation = 0;
  let task: PDFDocumentLoadingTask | undefined;
  let observer: IntersectionObserver | undefined;
  let renders = new Map<HTMLCanvasElement, RenderTask>();
  let video = q<HTMLVideoElement>('video.lesson');

  const setMarkable = (enabled: boolean) => {
    root.dataset.markable = String(enabled);
    q<HTMLButtonElement>('#mark').disabled = !enabled || root.dataset.collecting === 'true';
  };

  const releasePdf = () => {
    request++;
    generation++;
    const openEditor = root.querySelector<HTMLDialogElement>('#ocr-editor');
    if (openEditor?.open) openEditor.close();
    observer?.disconnect();
    observer = undefined;
    for (const render of renders.values()) render.cancel();
    renders.clear();
    const previous = task;
    task = undefined;
    if (previous) void previous.destroy().catch(() => {});
    setMarkable(false);
    host.dataset.loading = 'false';
    host.removeAttribute('aria-busy');
    for (const el of host.querySelectorAll('.pdf-loading-bar,.pdf-skeleton')) el.remove();
    host.replaceChildren();
  };

  const clearReaderLoading = () => {
    for (const el of host.querySelectorAll('.pdf-loading-bar,.pdf-skeleton')) el.remove();
  };

  const setReaderLoading = (loading: boolean) => {
    host.dataset.loading = String(loading);
    host.setAttribute('aria-busy', String(loading));
    clearReaderLoading();
    if (!loading) return;
    const keepExisting = host.querySelector('.pdf-page,.text-lines [data-passage]');
    if (!keepExisting) host.replaceChildren();
    const bar = document.createElement('div');
    bar.className = 'pdf-loading-bar';
    bar.setAttribute('aria-hidden', 'true');
    host.prepend(bar);
    if (keepExisting) return;
    const skeleton = document.createElement('div');
    skeleton.className = 'pdf-skeleton';
    skeleton.setAttribute('aria-hidden', 'true');
    const label = document.createElement('p');
    label.className = 'pdf-skeleton-label';
    label.textContent = t('Opening document.','Belge açılıyor.');
    skeleton.append(label);
    host.append(skeleton);
  };

  const openPdf = async (src: string, isDemo = false): Promise<boolean> => {
    releasePdf();
    setReaderLoading(true);
    if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    try {
      const task = await pdfjs.getDocument({ url: src, verbosity: 0 }).promise;
      pdfUrl = src;
      const pageCount = task.numPages;
      for (let i = 1; i <= pageCount; i++) {
        const page = await task.getPage(i);
        const viewport = page.getViewport({ scale: 1.5 });
        const canvas = document.createElement('canvas');
        canvas.className = 'pdf-page';
        canvas.dataset.rendered = 'true';
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext('2d')!;
        await page.render({ canvasContext: ctx, viewport }).promise;
        const textContent = await page.getTextContent();
        const textItems = textContent.items as TextItem[];
        const pageText = textItems.map(t => t.str).join(' ');
        canvas.dataset.page = String(i);
        canvas.dataset.text = pageText;
        host.appendChild(canvas);
      }
      setReaderLoading(false);
      const passageEl = host.querySelector('[data-passage]') as HTMLElement | null;
      const firstEl = host.firstElementChild as HTMLElement | null;
      reader.go(passageEl?.dataset.passage || firstEl?.getAttribute('data-passage') || '');
      return true;
    } catch (e) {
      setReaderLoading(false);
      reportReplacement(t('Could not open document','Belge açılamadı'), 'error');
      return false;
    }
  };

  const replaceSource = async (file: File|string): Promise<boolean> => {
    reportReplacement('');
    if (typeof file === 'string') {
      const paragraphs = file.trim().split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
      if (!paragraphs.length) { reportReplacement(t('Enter some text','Biraz metin girin'), 'error'); return false; }
      ++request; releasePdf();
      const layer = document.createElement('div'); layer.className = 'text-lines';
      paragraphs.forEach((text, i) => {
        const p = document.createElement('p');
        p.textContent = text;
        p.dataset.page = '1';
        p.dataset.passage = `${generation}:1:${i+1}`;
        p.tabIndex = -1;
        p.onclick = p.onfocus = () => reader.go(p.dataset.passage!);
        layer.append(p);
      });
      host.append(layer);
      marks.clear(); deck.clearMine(); renderMarks();
      reader.go(layer.firstElementChild!.getAttribute('data-passage')!);
      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
      pdfUrl = undefined;
      toast(t('Document opened.','Belge açıldı.'), {tone:'success'});
      return true;
    }
    const url = URL.createObjectURL(file);
    const ok = await openPdf(url, false);
    if (ok) {
      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
      pdfUrl = url;
      deck.clearMine();
      const fileKey = fileKeyFor(file);
      const currentFileKey = fileKey;
      const pos = getPosition(fileKey);
      if (pos && isResumeEnabled()) {
      } else {
        reader.go(host.querySelector<HTMLElement>('[data-passage]')!.dataset.passage!);
        host.scrollTo({top:0,behavior:'instant'});
      }
      toast(t('Document opened.','Belge açıldı.'), {tone:'success'});
    } else {
      URL.revokeObjectURL(url);
    }
    return ok;
  };

  const renderMarks = () => {
    const list = q('#saved-list');
    list.innerHTML = '';
    for (const [index, passage] of marks.list().entries()) {
      const item = document.createElement('li');
      const excerpt = document.createElement('p');
      excerpt.textContent = passage.text.slice(0, 120);
      excerpt.style.margin = '0 0 4px';
      excerpt.style.fontSize = '13px';
      excerpt.style.lineHeight = '1.4';
      excerpt.style.color = '#404941';
      const select = document.createElement('button');
      select.textContent = t(`Saved item ${index+1}`,`İşaretli öğe ${index+1}`);
      select.setAttribute('aria-label', t(`Saved item ${index+1}: page ${passage.page}, ${passage.text}`,`İşaretli öğe ${index+1}: sayfa ${passage.page}, ${passage.text}`));
      select.id = 'saved-item-'+passage.id;
      select.dataset.action = 'saved-item';
      select.onclick = () => { root.dataset.switchSaved = passage.id; q('#return-'+passage.id)!.hidden = false; q('#make-card-'+passage.id)!.hidden = false; };
      const back = document.createElement('button');
      back.textContent = t('Return to passage','Pasaja dön');
      back.id = 'return-'+passage.id;
      back.dataset.action = 'return-passage';
      back.hidden = root.dataset.switchActive === 'true';
      back.onclick = () => { setTab('PDF'); reader.go(passage.id); closeSaved(); };
      const make = document.createElement('button');
      make.textContent = t('Make card','Kart oluştur');
      make.id = 'make-card-'+passage.id;
      make.dataset.action = 'make-card';
      make.hidden = root.dataset.switchActive === 'true';
      make.onclick = () => {
        const editor = q<HTMLDialogElement>('#card-editor');
        q<HTMLInputElement>('#card-question').value = t(`What did you highlight on page ${passage.page}?`,`Sayfa ${passage.page} için ne işaretlediniz?`);
        q<HTMLTextAreaElement>('#card-answer').value = passage.text;
        q('#card-source').textContent = t(`Page ${passage.page}: ${passage.text}`,`Sayfa ${passage.page}: ${passage.text}`);
        editor.dataset.source = passage.id;
        editor.showModal();
      };
      const remove = document.createElement('button');
      remove.textContent = t('Remove','Kaldır');
      remove.onclick = () => {
        const position = Array.from(list.children).indexOf(item);
        marks.toggle(passage);
        renderMarks();
        (list.children[position]?.querySelector('button') ?? q('#saved-heading')).focus();
      };
      item.append(excerpt, select, back, make, remove);
      list.append(item);
    }
  };

  const closeSaved = () => {
    q('#saved-panel').hidden = true;
    q('#saved-passages').focus();
  };

  const reportReplacement = (message: string, tone: 'info'|'success'|'error' = 'error') => {
    q('#replacement-status').textContent = '';
    if (message) toast(message, {tone});
  };

  const reportSnapshot = (message: string, tone: 'success'|'error') => {
    q('#snapshot-status').textContent = message;
    toast(message, {tone});
  };

  const dispatch = (command: Command) => {
    if (root.dataset.collecting === 'true') return;
    if (section === 'PDF') {
      const selected = host.querySelector<HTMLElement>('[aria-current=true]');
      const step = selected ? { element: selected, scan: selected.dataset.scan === 'true' } : undefined;
      if (!step) return;
      if (command === 'next' || command === 'back') {
        const delta = command === 'next' ? 1 : -1;
        reader.move(delta);
      }
      if (command === 'mark' && !step.scan) {
        marks.toggle(reader.current()!); renderMarks();
      }
      if (command === 'read-pdf') {
        getA11y()?.pdf.readCurrent();
      }
      if (command === 'controls') {
        document.querySelector<HTMLElement>('.access-open')?.click();
      }
      if (command === 'open-file') {
        q<HTMLInputElement>('#pdf-file').click();
      }
    } else if (section === 'Cards') {
      deck.move(command);
    } else if (section === 'Lecture' && command === 'flip') {
      const v = q<HTMLVideoElement>('video.lesson');
      if (v.paused) v.play().catch(() => q('#play-error').textContent = t('Playback was blocked. Press Play on the video to retry.','Oynatma engellendi. Videodaki Oynat düğmesine basın.'));
      else v.pause();
    } else if (command === 'play-pause') {
      const v = q<HTMLVideoElement>('video.lesson');
      if (v.paused) v.play().catch(() => q('#play-error').textContent = t('Playback was blocked. Press Play on the video to retry.','Oynatma engellendi. Videodaki Oynat düğmesine basın.'));
      else v.pause();
    } else if (command === 'transcript') {
      q<HTMLButtonElement>('#transcript-toggle')?.click();
    } else if (command === 'save') {
    } else if (command === 'graph-play') {
    } else if (command === 'graph-listen') {
    } else if (command === 'graph-settings') {
    }
  };

  const access = options.preview ? { shortcuts: () => false } : mountAccess(root);
  if (!options.preview) mountSwitch(root);
  for (const id of ['back','next','flip','mark']) q(id.startsWith('#')?id:'#'+id).dataset.action = id;

  if (!options.preview) document.addEventListener('keydown', e => {
    const demoStart = root.querySelector<HTMLButtonElement>('#demo-start');
    const enabled = access.shortcuts() && root.dataset.collecting !== 'true' && (!demoStart || !demoStart.hidden);
    if (e.key === 'm' && shortcutEligible(e, enabled)) { e.preventDefault(); root.dispatchEvent(new CustomEvent('graph-toggle')); return; }
    if (root.dataset.mode === 'GRAPH_MODE') return;
    const command = shortcut(e, enabled);
    if (!command) return;
    if (command === 'demo' && demoStart && !demoStart.disabled && demoStart.getClientRects().length) { e.preventDefault(); demoStart.click(); return; }
    const action = available(root).find(a => a.id === command); if (action) { e.preventDefault(); action.run(); }
  }, options.signal ? { signal: options.signal } : undefined);

  const tools = document.createElement('div'); tools.className = 'passage-tools';
  tools.innerHTML = `<button id="saved-passages" data-action="saved-passages" data-i18n="savedPassages">Saved passages</button><button id="paste-text" data-action="paste-text" data-i18n="pasteText">Paste text</button><button id="undo-highlight" data-action="undo-highlight" data-i18n="undoHighlight">Undo highlight change</button><p data-i18n="passagesNote">Passages are saved for this session only. PDF extraction may omit text or change reading order; scanned pages cannot be highlighted.</p><p id="replacement-status" role="status"></p><section id="saved-panel" hidden><h2 id="saved-heading" tabindex="-1" data-i18n="savedPassages">Saved passages</h2><label><span data-i18n="findSaved">Find in saved passages</span><input id="saved-filter" type="search" maxlength="120" autocomplete="off"></label><p id="saved-filter-count" role="status" aria-live="polite"></p><ul id="saved-list"></ul><p id="saved-empty" class="saved-empty" data-i18n="savedEmpty" hidden>No saved passages yet. Select a passage and choose Highlight passage.</p><button id="close-saved" data-action="close-saved" data-i18n="closeSaved">Close saved passages</button></section><dialog id="paste-dialog" aria-label="Paste text" data-i18n-aria="pasteText"><label><span data-i18n="passageText">Passage text</span><textarea id="passage-text"></textarea></label><button id="use-text" data-action="use-text" data-i18n="useText">Use text</button><button id="cancel-paste" data-i18n="cancel">Cancel</button></dialog><dialog id="replace-dialog" aria-label="Replace document" data-i18n-aria="replaceDocument"><p data-i18n="replaceConfirm">Replace this document? Saved passages will be cleared after a successful replacement.</p><button id="confirm-replace" data-i18n="replaceDocument">Replace document</button><button id="cancel-replace" data-i18n="cancel">Cancel</button></dialog>`;
  tools.insertAdjacentHTML('beforeend', `<dialog id="card-editor" aria-label="Make card" data-i18n-aria="makeCard"><label><span data-i18n="question">Question</span><input id="card-question"></label><label><span data-i18n="answer">Answer</span><textarea id="card-answer"></textarea></label><p id="card-source"></p><p id="card-error" role="alert"></p><button id="save-card" data-i18n="saveCard">Save card</button><button id="cancel-card" data-i18n="cancel">Cancel</button></dialog>`);
  tools.insertAdjacentHTML('beforeend', `<dialog id="ocr-editor" aria-labelledby="ocr-editor-title" aria-describedby="ocr-editor-hint"><h2 id="ocr-editor-title" data-i18n="editOcrTitle">Edit recognized text</h2><p id="ocr-editor-hint" data-i18n="editOcrHint">Each line becomes a passage. Correct mistakes, remove lines, or add new ones; existing passage links and highlights stay with their lines.</p><label><span data-i18n="editOcrLabel">Page text</span><textarea id="ocr-editor-text" maxlength="50000" spellcheck="true" autocomplete="off"></textarea></label><p id="ocr-editor-error" role="alert" hidden></p><div class="dialog-actions"><button type="button" id="save-ocr-edit" data-action="save-ocr-edit" data-i18n="saveChanges">Save changes</button><button type="button" id="cancel-ocr-edit" data-action="cancel-ocr-edit" data-i18n="cancel">Cancel</button></div></dialog>`);
  tools.insertAdjacentHTML('beforeend', `<dialog id="resume-dialog" aria-labelledby="resume-title" aria-describedby="resume-desc"><h2 id="resume-title" data-i18n="resumeTitle">Resume reading</h2><p id="resume-desc" data-i18n="resumePrompt">Return to page {page}?</p><p id="resume-preview" class="resume-preview"></p><div class="dialog-actions"><button type="button" id="resume-resume" data-action="resume-resume" data-i18n="resumeResume">Resume</button><button type="button" id="resume-restart" data-action="resume-restart" data-i18n="resumeRestart">Start from beginning</button><button type="button" id="resume-forget" data-action="resume-forget" data-i18n="resumeForget">Forget position</button></div></dialog>`);
  host.before(tools);

  const sessionTools = document.createElement('div'); sessionTools.className = 'sidebar-section session-tools';
  sessionTools.innerHTML = `<p class="eyebrow" data-i18n="session">SESSION</p><button id="snapshot-export" data-action="snapshot-export" type="button" data-i18n="exportSession">Export session</button><label class="snapshot-import"><span data-i18n="importSession">Import session</span><input id="snapshot-import" type="file" accept="application/json,.json"></label><div class="handout-find"><label><span data-i18n="findHandout">Find in handout</span><input id="find-handout" type="search" maxlength="120" autocomplete="off"></label><div class="find-row"><button id="find-handout-prev" type="button" data-i18n="previous">Previous</button><button id="find-handout-next" type="button" data-i18n="nextMatch">Next</button></div><span id="find-handout-count" role="status" aria-live="polite"></span></div><p id="snapshot-status" role="status" aria-live="polite"></p>`;
  contentRight.querySelector('.sidebar')?.append(sessionTools);

  const copy: Record<string,[string,string]> = {
    brandTag:['PRIVATE STUDY DESK','ÖZEL ÇALIŞMA MASASI'],
    onDevice:['ON THIS DEVICE','BU CİHAZDA'],
    noCloud:['NO ACCOUNT · NO CLOUD INFERENCE','HESAP YOK · BULUT ÇIKARIMI YOK'],
    welcomeEyebrow:['A QUIETER WAY TO STUDY','DAHA SAKIN BİR ÇALIŞMA YOLU'],
    studyDesk:['Study desk','Çalışma masası'],
    welcomeSub:['A handout, three cards, one short lecture. Kept on this device.','Bir broşür, üç kart, kısa bir ders. Bu cihazda saklanır.'],
    fieldNote:['FIELD NOTE 01','SAHA NOTU 01'],
    studyTools:['Study tools','Çalışma araçları'],
    workspaces:['WORKSPACES','ÇALIŞMA ALANLARI'],
    studyWorkspaces:['Study workspaces','Çalışma alanları'],
    handout:['Handout','Broşür'],
    cards:['Cards','Kartlar'],
    lecture:['Lecture','Ders'],
    onDesk:['ON YOUR DESK','MASANIZDA'],
    fieldNotes:['Field notes','Saha notları'],
    fieldPages:['Türkiye · 2 pages','Türkiye · 2 sayfa'],
    choosePdf:['Choose a PDF','PDF seç'],
    handControls:['Hand controls','El kontrolleri'],
    handControlsNote:['Optional · on device','İsteğe bağlı · cihazda'],
    privacyNote:['Your files and camera stay on this device.','Dosyalarınız ve kameranız bu cihazda kalır.'],
    currentWorkspace:['Current study workspace','Geçerli çalışma alanı'],
    workspaceEyebrow:['FIELD NOTES / 01','SAHA NOTLARI / 01'],
    startDemo:['Start demo','Demoyu başlat'],
    demoStopAria:['Stop demo','Demoyu durdur'],
    stopPreview:['Stop preview','Önizlemeyi durdur'],
    demoState:['Demo is simulated; it never uses the camera.','Demo simüle edilir; kamerayı asla kullanmaz.'],
    pdfReader:['PDF reader','PDF okuyucu'],
    openVideo:['Open a video','Video aç'],
    workspaceActions:['Workspace actions','Çalışma alanı eylemleri'],
    back:['Back','Geri'],
    highlightPassage:['Highlight passage','Pasajı işaretle'],
    next:['Next','İleri'],
    savedPassages:['Saved passages','İşaretli pasajlar'],
    pasteText:['Paste text','Metin yapıştır'],
    editOcrTitle:['Edit recognized text','Tanınan metni düzenle'],
    editOcrHint:['Each line becomes a passage. Correct mistakes, remove lines, or add new ones; existing passage links and highlights stay with their lines.','Her satır bir pasaja dönüşür. Hataları düzeltin, satırları kaldırın veya yeni satır ekleyin; mevcut pasaj bağlantıları ve işaretler kendi satırlarında kalır.'],
    editOcrLabel:['Page text','Sayfa metni'],
    saveChanges:['Save changes','Değişiklikleri kaydet'],
    undoHighlight:['Undo highlight change','İşaretleme değişikliğini geri al'],
    savedEmpty:['No saved passages yet. Select a passage and choose Highlight passage.','Henüz işaretli pasaj yok. Bir pasaj seçip Pasajı işaretle seçeneğini seçin.'],
    passagesNote:['Passages are saved for this session only. PDF extraction may omit text or change reading order; scanned pages cannot be highlighted.','Pasajlar sadece bu oturum için saklanır. PDF metin çıkarma metni atlayabilir veya okuma sırasını değiştirebilir; taranmış sayfalar işaretlenemez.'],
    findSaved:['Find in saved passages','İşaretli pasajlarda bul'],
    closeSaved:['Close saved passages','İşaretli pasajları kapat'],
    passageText:['Passage text','Pasaj metni'],
    useText:['Use text','Metni kullan'],
    cancel:['Cancel','İptal'],
    replaceDocument:['Replace document','Belgeyi değiştir'],
    replaceConfirm:['Replace this document? Saved passages will be cleared after a successful replacement.','Bu belge değiştirilsin mi? Başarılı bir değiştirmeden sonra işaretli pasajlar temizlenir.'],
    makeCard:['Make card','Kart oluştur'],
    question:['Question','Soru'],
    answer:['Answer','Cevap'],
    saveCard:['Save card','Kartı kaydet'],
    session:['SESSION','OTURUM'],
    exportSession:['Export session','Oturumu dışa aktar'],
    importSession:['Import session','Oturumu içe aktar'],
    findHandout:['Find in handout','Broşürde bul'],
    previous:['Previous','Önceki'],
    nextMatch:['Next','Sonraki'],
    resumeTitle:['Resume reading','Okumaya devam et'],
    resumePrompt:['Return to page {page}?','{page}. sayfaya dönülsün mü?'],
    resumeResume:['Resume','Devam et'],
    resumeRestart:['Start from beginning','Baştan başla'],
    resumeForget:['Forget position','Konumu unut'],
    updateAvailable:['Update available','Güncelleme mevcut'],
    readAloud:['Sesli oku','Sesli oku'],
    myCards:['Kartlarım','Kartlarım'],
    newCard:['Yeni kart','Yeni kart'],
    play:['Oynat','Oynat'],
    transcript:['Transkript','Transkript'],
    save:['Kaydet','Kaydet'],
    listen:['Dinle','Dinle'],
    controls:['Kontrol','Kontrol'],
    openFile:['Dosya aç','Dosya aç'],
    voices:['Sesler','Sesler'],
    readAloudAction:['Sesli oku','Sesli oku'],
  } as const;

  const applyCopy = () => {
    for (const [key, [en, tr]] of Object.entries(copy)) {
      const els = root.querySelectorAll(`[data-i18n="${key}"]`);
      els.forEach(el => { if (el.textContent?.includes(en) || el.textContent?.includes(tr)) el.textContent = tr; });
      const ariaEls = root.querySelectorAll(`[data-i18n-aria="${key}"]`);
      ariaEls.forEach(el => { if (el.getAttribute('aria-label')?.includes(en) || el.getAttribute('aria-label')?.includes(tr)) el.setAttribute('aria-label', tr); });
    }
  };
  applyCopy();
  onUiLangChange(applyCopy);

  console.log('[study] calling mountA11yUi with root:', root, 'root.querySelector(.sidebar):', root.querySelector('.sidebar'));
  const a11y = mountA11yUi(root);
  const videoEl = q<HTMLVideoElement>('video.lesson');
  const lecture = mountLecture(videoEl, q('#lecture'));
  mountDesk(root, dispatch);

  // Load demo PDF on initial mount
  openPdf('./demo/notes.pdf');

  const resetsFn = async () => {
    setTab('PDF');
    deck.reset();
    q('#reader').scrollTop = 0;
    if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    pdfUrl = undefined;
    q<HTMLInputElement>('#pdf-file').value = '';
    const pdfReady = openPdf('./demo/notes.pdf');
    lecture.leave();
    return await pdfReady;
  };
  resets.set(root, resetsFn);

  return dispatch;
}