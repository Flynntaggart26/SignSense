import type {Passage,Reader} from './reader';
import {announce} from './actions';
export type Card={question:string,answer:string,sourceId:string|null};
export function fromPassage(p:Passage):Card{return {question:`What did you highlight on page ${p.page}?`,answer:p.text,sourceId:p.id};}
const samples:Card[]=[{question:'What is the capital of Türkiye?',answer:'Ankara',sourceId:null},{question:'Which city spans two continents?',answer:'Istanbul',sourceId:null},{question:'Which sea lies north of Türkiye?',answer:'Black Sea',sourceId:null}];
export function mountCards(host:HTMLElement,reader:Reader){
 const root=host.closest<HTMLElement>('#app')??host.parentElement!;const mine:Card[]=[];let deck:Card[]=samples,index=0,flipped=false;
 host.innerHTML='<div class="card-decks"><button type="button" id="sample-deck" data-action="sample-deck">Sample cards</button><button type="button" id="mine-deck" data-action="my-deck">My cards</button></div><div class="flashcard"><span id="card-count"></span><h2 id="card-text"></h2><p id="card-hint"></p></div><button id="source-return" data-action="source-return" type="button" hidden>Return to source</button>';
 const q=<T extends HTMLElement>(s:string)=>host.querySelector<T>(s)!;
 function render(){
   q('#sample-deck').setAttribute('aria-pressed',String(deck===samples));
   q('#mine-deck').setAttribute('aria-pressed',String(deck===mine));
   host.dataset.face=flipped?'answer':'question';
   const c=deck[index];q('#card-count').textContent=!deck.length?'EMPTY DECK':deck===samples?`SAMPLE CARD ${index+1} OF ${deck.length}`:`MY CARD ${index+1} OF ${deck.length}`;q('#card-text').textContent=c?(flipped?c.answer:c.question):'No cards yet. Highlight a passage and choose Make card.';q('#card-hint').textContent=c?(flipped?'Answer':'Question'):'My cards stays on this device for this session.';q<HTMLButtonElement>('#source-return').hidden=!c||!flipped||!c.sourceId;if(root.dataset.tab==='Cards')for(const id of ['flip','back','next']){const button=root.querySelector<HTMLButtonElement>(`.actions #${id}`);if(button)button.disabled=!c;}announce(root,c?`${flipped?'Answer':'Question'}, card ${index+1} of ${deck.length}. ${q('#card-text').textContent}`:'No cards in this deck.');}
 const move=(cmd:'next'|'back'|'flip'|'mark')=>{if(!deck.length)return;if(cmd==='flip')flipped=!flipped;else if(cmd==='next'){index=(index+1)%deck.length;flipped=false;}else if(cmd==='back'){index=(index-1+deck.length)%deck.length;flipped=false;}render();};
 q('#sample-deck').onclick=()=>{deck=samples;index=0;flipped=false;render();};q('#mine-deck').onclick=()=>{deck=mine;index=0;flipped=false;render();};q('#source-return').onclick=()=>{const c=deck[index];if(c?.sourceId){root.querySelector<HTMLElement>('.tab[data-tab="PDF"]')?.click();reader.go(c.sourceId);}};render();
 return {isEmpty:()=>!deck.length,add(card:Card){if(mine.some(c=>c.question===card.question&&c.sourceId===card.sourceId))return;mine.push({...card});deck=mine;index=mine.length-1;flipped=false;render();},move,clearMine(){mine.splice(0);if(deck===mine){index=0;flipped=false;}render();},hasMine:()=>mine.length>0,reset(){deck=samples;index=0;flipped=false;render();}};
}
