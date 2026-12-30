import type {Passage,Reader} from './reader';
import {announce} from './actions';
import {foldSearchText,highlightTerms} from './search';
import {t,onUiLangChange} from './ui/strings';
import type {Command} from './study';
export type Card={question:string,answer:string,sourceId:string|null};
export function fromPassage(p:Passage):Card{return {question:t(`What did you highlight on page ${p.page}?`,`Sayfa ${p.page} için ne işaretlediniz?`),answer:p.text,sourceId:p.id};}
const samples:Card[]=[
 {question:'What is the capital of Türkiye?',answer:'Ankara',sourceId:null},
 {question:'Which city spans two continents?',answer:'Istanbul',sourceId:null},
 {question:'Which sea lies north of Türkiye?',answer:'Black Sea',sourceId:null},
];
export function mountCards(host:HTMLElement,reader:Reader){
 const root=host.closest<HTMLElement>('#app')??host.parentElement!;
 const mine:Card[]=[];
 let deck:Card[]=samples,index=0,flipped=false,query='';
 host.innerHTML='<label class="card-find">Find in my cards<input id="card-find" type="search" maxlength="120" autocomplete="off"></label><p id="card-find-count" role="status" aria-live="polite"></p><div class="card-decks"><button type="button" id="sample-deck" data-action="sample-deck">Sample cards</button><button type="button" id="mine-deck" data-action="my-deck">My cards</button></div><div class="flashcard"><span id="card-count"></span><h2 id="card-text"></h2><p id="card-hint"></p></div><button id="source-return" data-action="source-return" type="button" hidden>Return to source</button>';
 const q=<T extends HTMLElement>(s:string)=>host.querySelector<T>(s)!;
 const needle=()=>foldSearchText(query).trim();
 const matching=()=>{
  const n=needle();
  if(!n)return mine;
  return mine.filter(c=>foldSearchText(c.question+' '+c.answer).includes(n));
 };
 const shownDeck=()=>deck===mine&&needle()?matching():deck;
 function render(animate=false,silent=false){
  const shown=shownDeck();
  if(index>=shown.length)index=Math.max(0,shown.length-1);
  q('#sample-deck').setAttribute('aria-pressed',String(deck===samples));
  q('#mine-deck').setAttribute('aria-pressed',String(deck===mine));
  host.dataset.face=flipped?'answer':'question';
  const c=shown[index];
  host.dataset.empty=String(!c);
  if(animate&&c){
   const card=q('.flashcard');
   card.classList.remove('is-flipping');
   if(!(typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches)){
    void card.offsetWidth;
    card.classList.add('is-flipping');
   }
  }
  const count=q('#card-count');
  count.textContent=!shown.length?t('EMPTY DECK','BOŞ DESTE'):shown===samples?t(`SAMPLE CARD ${index+1} OF ${shown.length}`,`ÖRNEK KART ${index+1} / ${shown.length}`):t(`MY CARD ${index+1} OF ${shown.length}`,`KARTIM ${index+1} / ${shown.length}`);
  const cardText=q('#card-text');
  cardText.textContent=c?(flipped?c.answer:c.question):t('No cards yet. Highlight a passage and choose Make card.','Henüz kart yok. Bir pasaj işaretleyip Kart oluştur seçin.');
  if(deck===mine&&needle()&&c)highlightTerms(cardText,query,'search-hit');
  const hint=q('#card-hint');
  hint.textContent=c?(flipped?t('Answer','Cevap'):t('Question','Soru')):(deck===mine&&needle()?t('No cards match your search.','Aramanızla eşleşen kart yok.'):t('My cards stays on this device for this session.','Kartlarım bu oturum boyunca bu cihazda kalır.'));
  const filterCount=q('#card-find-count');
  const matchCount=needle()?matching().length:0;
  filterCount.dataset.empty=String(!!needle()&&!matchCount);
  filterCount.textContent=!needle()?'':t(`${matchCount} of ${mine.length} cards match`,`${mine.length} karttan ${matchCount} tanesi eşleşiyor`);
  q<HTMLButtonElement>('#source-return').hidden=!c||!flipped||!c.sourceId;
  if(root.dataset.tab==='Cards')for(const id of ['flip','back','next']){
   const button=root.querySelector<HTMLButtonElement>(`.actions #${id}`);
   if(button)button.disabled=!c;
  }
  if(!silent)announce(root,c?(flipped?t(`Answer, card ${index+1} of ${shown.length}. ${cardText.textContent}`,`Cevap, ${shown.length} karttan ${index+1}. ${cardText.textContent}`):t(`Question, card ${index+1} of ${shown.length}. ${cardText.textContent}`,`Soru, ${shown.length} karttan ${index+1}. ${cardText.textContent}`)):t('No cards in this deck.','Bu destede kart yok.'));
 }
 const move=(cmd:Command)=>{
  const shown=shownDeck();
  if(!shown.length)return;
  if(cmd==='flip')flipped=!flipped;
  else if(cmd==='next'){index=(index+1)%shown.length;flipped=false;}
  else if(cmd==='back'){index=(index-1+shown.length)%shown.length;flipped=false;}
  render(true);
 };
 q('#card-find').addEventListener('input',()=>{query=q<HTMLInputElement>('#card-find').value;index=0;flipped=false;render();});
 q('#sample-deck').onclick=()=>{deck=samples;index=0;flipped=false;render();};
 q('#mine-deck').onclick=()=>{deck=mine;index=0;flipped=false;render();};
 q('#source-return').onclick=()=>{const c=shownDeck()[index];if(c?.sourceId){root.querySelector<HTMLElement>('.tab[data-tab="PDF"]')?.click();reader.go(c.sourceId);}};
 const localize=()=>{
  const label=host.querySelector('.card-find');
  if(label)for(const node of Array.from(label.childNodes)){if(node.nodeType===Node.TEXT_NODE&&node.textContent?.trim()){node.textContent=t('Find in my cards','Kartlarımda bul')+' ';break;}}
  q('#sample-deck').textContent=t('Sample cards','Örnek kartlar');
  q('#mine-deck').textContent=t('My cards','Kartlarım');
  q('#source-return').textContent=t('Return to source','Kaynağa dön');
  render();
 };
 onUiLangChange(localize);
 localize();
 return {
  isEmpty:()=>!shownDeck().length,
  add(card:Card){if(mine.some(c=>c.question===card.question&&c.sourceId===card.sourceId))return;mine.push({...card});deck=mine;index=mine.length-1;flipped=false;render(true);},
  move,
  clearMine(){mine.splice(0);if(deck===mine){index=0;flipped=false;}render();},
  hasMine:()=>mine.length>0,
  myCards:()=>mine.map(c=>({...c})),
  setMine(list:Card[]){mine.splice(0,mine.length,...list.map(c=>({...c})));deck=mine;index=0;flipped=false;render();},
  updateSourceTexts(texts:ReadonlyMap<string,string>){let changed=false;for(const card of mine){if(!card.sourceId)continue;const next=texts.get(card.sourceId);if(next!==undefined&&card.answer!==next){card.answer=next;changed=true;}}if(changed)render(false,root.dataset.tab!=='Cards');},
  reset(){deck=samples;index=0;flipped=false;render();},
 };
}
