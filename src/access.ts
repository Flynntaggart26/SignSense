import type {Command} from './study';
import {t,onUiLangChange} from './ui/strings';
export function shortcut(e:KeyboardEvent,enabled:boolean):Command|'demo'|null {
 if(!shortcutEligible(e,enabled))return null;
 return ({ArrowUp:'back',ArrowDown:'next',f:'flip',h:'mark',F2:'demo'} as Record<string,Command|'demo'>)[e.key]??null;
}
export function shortcutEligible(e:KeyboardEvent,enabled:boolean):boolean {
 const el=e.target instanceof Element?e.target:null;
 return enabled&&!e.defaultPrevented&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.shiftKey&&!e.isComposing&&!e.repeat&&!document.querySelector('dialog[open]')&&!el?.closest('input,textarea,select,video,audio,[contenteditable]:not([contenteditable="false"])');
}
export function mountAccess(root:HTMLElement):{shortcuts:()=>boolean} {
 const skip=document.createElement('a');skip.href='#study-workspace';skip.className='skip-link';skip.textContent='Skip to study workspace';root.prepend(skip);
 const workspace=root.querySelector<HTMLElement>('.workspace') ?? root.querySelector<HTMLElement>('.content-left') ?? root.querySelector<HTMLElement>('.main-content') ?? root.querySelector<HTMLElement>('.app-shell');
 if(workspace){workspace.id='study-workspace';workspace.tabIndex=-1;}
 const open=document.createElement('button');open.type='button';open.className='access-open';open.setAttribute('aria-label', t('Access','Erişim'));
  const topbar = root.querySelector('.nav-desktop') ?? root.querySelector('.actions') ?? root.querySelector('.topbar') ?? root.querySelector('.app-shell');
  if (topbar) topbar.append(open); else root.append(open);
 const dialog=document.createElement('dialog');
 dialog.innerHTML='<h2>Access</h2><label><input id="study-shortcuts" type="checkbox" checked> Study shortcuts</label><label><input id="study-contrast" type="checkbox"> High contrast</label><label><input id="access-resume" type="checkbox"> Resume where I left off</label><label>Display style <select id="display-style"><option value="standard">Standard</option><option value="calm">Calm</option></select></label><details class="access-shortcuts"><summary id="access-shortcuts-title"></summary><p id="access-shortcuts-list"></p></details><button type="button" id="access-reset">Restore defaults</button><form method="dialog"><button>Close</button></form>';
 const applyAccessLabels=()=>{
  const label=t('Access','Erişim');
  open.textContent=label;
  dialog.setAttribute('aria-label',label);
  dialog.querySelector('h2')!.textContent=label;
  const contrastLabel=dialog.querySelector<HTMLLabelElement>('label:has(#study-contrast)');
  if(contrastLabel&&contrastLabel.lastChild&&contrastLabel.lastChild.nodeType===Node.TEXT_NODE)contrastLabel.lastChild.textContent=' '+t('High contrast','Yüksek kontrast');
  const resumeLabel=dialog.querySelector<HTMLLabelElement>('label:has(#access-resume)');
  if(resumeLabel&&resumeLabel.lastChild&&resumeLabel.lastChild.nodeType===Node.TEXT_NODE)resumeLabel.lastChild.textContent=' '+t('Resume where I left off','Kaldığım yerden devam et');
  const displayLabel=dialog.querySelector<HTMLLabelElement>('label:has(#display-style)');
  if(displayLabel&&displayLabel.firstChild&&displayLabel.firstChild.nodeType===Node.TEXT_NODE)displayLabel.firstChild.textContent=t('Display style','Görünüm stili')+' ';
  const options=dialog.querySelector<HTMLSelectElement>('#display-style')!.querySelectorAll('option');
  if(options[0])options[0].textContent=t('Standard','Standart');
  if(options[1])options[1].textContent=t('Calm','Sakin');
  dialog.querySelector<HTMLButtonElement>('#access-reset')!.textContent=t('Restore defaults','Varsayılanları geri yükle');
  dialog.querySelector('form button')!.textContent=t('Close','Kapat');
 };
 applyAccessLabels();onUiLangChange(applyAccessLabels);
 const applyShortcutHelp=()=>{
  dialog.querySelector('#access-shortcuts-title')!.textContent=t('Keyboard shortcuts','Klavye kısayolları');
  dialog.querySelector('#access-shortcuts-list')!.textContent=t('↑ / ↓ Navigate · F Flip or play/pause · H Highlight · F2 Demo · M Graph mode','↑ / ↓ Gezin · F Çevir veya oynat/duraklat · H İşaretle · F2 Demo · M Grafik modu');
 };
 applyShortcutHelp();onUiLangChange(applyShortcutHelp);
 root.append(dialog);
 const shortcuts=dialog.querySelector<HTMLInputElement>('#study-shortcuts')!,contrast=dialog.querySelector<HTMLInputElement>('#study-contrast')!;
 const syncShortcuts=()=>{root.dataset.studyShortcuts=String(shortcuts.checked)};syncShortcuts();shortcuts.onchange=syncShortcuts;
 contrast.onchange=()=>root.classList.toggle('high-contrast',contrast.checked);
 const display=dialog.querySelector<HTMLSelectElement>('#display-style')!;const syncDisplay=()=>{root.dataset.displayStyle=display.value};syncDisplay();display.onchange=syncDisplay;
 dialog.querySelector<HTMLButtonElement>('#access-reset')!.onclick=()=>{shortcuts.checked=true;syncShortcuts();contrast.checked=false;root.classList.remove('high-contrast');display.value='standard';syncDisplay();};
 open.onclick=()=>dialog.showModal();dialog.addEventListener('close',()=>open.focus());
 const status=document.createElement('p');status.id='study-status';status.className='sr-only';status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.setAttribute('aria-atomic','true');root.append(status);
 return {shortcuts:()=>shortcuts.checked};
}
