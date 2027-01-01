import {t,onUiLangChange} from './ui/strings';
import {isTauriRuntime} from './updater';

export type OfflineButton=HTMLButtonElement;

type WorkerLike={state?:string;postMessage?:(message:unknown)=>void;addEventListener?:(type:string,listener:()=>void)=>void};
type RegistrationLike={waiting?:WorkerLike|null;installing?:WorkerLike|null;addEventListener:(type:string,listener:()=>void)=>void};

export function createOfflineButton(app:HTMLElement):OfflineButton{
  const button=document.createElement('button');
  button.type='button';
  button.id='offline-update';
  button.className='offline-update';
  button.hidden=true;
  button.setAttribute('aria-live','polite');
  const label=()=>t('Update ready – Reload','Güncelleme hazır – Yenile');
  button.textContent=label();
  onUiLangChange(()=>{button.textContent=label();});
  const bar=app.querySelector('.topbar');
  (bar??app).append(button);
  return button;
}

// Wire a registration (or any registration-like object) to the update button.
export function watchOfflineRegistration(
  button:OfflineButton,
  registration:RegistrationLike,
  serviceWorker:{controller?:unknown;addEventListener:(type:string,listener:()=>void)=>void},
  reload:()=>void=()=>window.location.reload(),
){
  let accepted=false;
  let pending:WorkerLike|null=null;
  const show=()=>{if(registration.waiting||pending)button.hidden=false;};
  const accept=()=>{
    const waiting=registration.waiting??pending;
    if(!waiting||typeof waiting.postMessage!=='function')return;
    accepted=true;
    waiting.postMessage({type:'SKIP_WAITING'});
  };
  button.addEventListener('click',accept);
  serviceWorker.addEventListener('controllerchange',()=>{
    if(accepted){accepted=false;reload();}
  });
  const track=(installing:WorkerLike|null|undefined)=>{
    if(!installing)return;
    const check=()=>{
      // An installed worker that is not controlling the page yet is the update.
      if((installing.state==='installed'||installing.state==='activated')&&serviceWorker.controller){pending=installing;show();}
      else if(registration.waiting)show();
    };
    installing.addEventListener?.('statechange',check);
    check();
  };
  track(registration.installing);
  registration.addEventListener('updatefound',()=>track(registration.installing));
  show();
  return {accept,show};
}

export function mountOffline(app:HTMLElement):OfflineButton{
  const button=createOfflineButton(app);
  if(typeof navigator==='undefined'||!('serviceWorker' in navigator))return button;
  // On Tauri desktop, the webview manages its own cache; a Service Worker can
  // serve a stale shell after auto-update. Skip SW registration entirely.
  if(isTauriRuntime())return button;
  // Only production builds register a worker; the dev server stays un-cached.
  if(typeof import.meta!=='undefined'&&import.meta.env&&!import.meta.env.PROD)return button;
  const start=()=>{
    void (async()=>{
      try{
        const base=document.baseURI;
        const registration=await navigator.serviceWorker.register(new URL('sw.js',base).href,{
          scope:new URL('./',base).href,
        });
        watchOfflineRegistration(button,registration as unknown as RegistrationLike,navigator.serviceWorker);
      }catch{}
    })();
  };
  if(document.readyState==='complete')start();
  else window.addEventListener('load',start,{once:true});
  return button;
}
