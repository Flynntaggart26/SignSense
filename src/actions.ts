export type Action={id:string,label:string,element:HTMLButtonElement,run:()=>void};
export function available(root:HTMLElement):Action[]{
 const dialog=root.querySelector('dialog[open]');
 const scope=dialog??root.querySelector('.workspace')??root;
 const seen=new Set<string>();
 return Array.from(scope.querySelectorAll<HTMLButtonElement>('button[data-action]')).filter(b=>{
  if(!b.id||seen.has(b.id)||b.disabled||b.closest('[hidden],[inert]')||!b.getClientRects().length||getComputedStyle(b).visibility==='hidden'||/delete|clear|remove|file|camera|collect|demo/.test(b.dataset.action!))return false;
  seen.add(b.id);return true;
 }).map(b=>({id:b.id,label:b.getAttribute('aria-label')??b.textContent?.trim()??b.id,element:b,run:()=>{const current=available(root).find(a=>a.id===b.id);if(b.isConnected&&current?.element===b)b.click();}}));
}
export function announce(root:HTMLElement,text:string):void {const status=root.querySelector('#study-status');if(status)status.textContent=text;}
