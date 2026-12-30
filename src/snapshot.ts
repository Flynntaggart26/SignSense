import type {Passage} from './reader';
import type {Card} from './cards';
import {t} from './ui/strings';

export const SNAPSHOT_VERSION=1;
// A snapshot is small JSON study state; keep a firm ceiling before parsing.
export const SNAPSHOT_MAX_BYTES=200_000;

export type SnapshotTab='PDF'|'Cards'|'Lecture';
export type GraphSnapshot={
  f:string;
  g:string;
  xMin:number;
  xMax:number;
  yMin:number;
  yMax:number;
  curve:'f'|'g';
  soundStyle:'soft'|'detailed';
  sweepMs:number;
  timbre:'auto'|'sine'|'triangle'|'square'|'sawtooth';
  level:number;
  mute:boolean;
  haptics:boolean;
  quiet:boolean;
};
export type SnapshotPreferences={
  uiLang:'en'|'tr';
  autoRead:boolean;
  voice:string|null;
};
export type SessionSnapshot={
  version:1;
  exportedAt:string;
  marks:Passage[];
  cards:Card[];
  reading:{tab:SnapshotTab;passageId:string|null;page:number|null};
  graph:GraphSnapshot|null;
  preferences:SnapshotPreferences;
};

function fail(message:string):never{throw new Error(message);}
const isRecord=(value:unknown):value is Record<string,unknown>=>typeof value==='object'&&value!==null&&!Array.isArray(value);
const noExtraKeys=(value:Record<string,unknown>,allowed:readonly string[],label:string)=>{
  for(const key of Object.keys(value)){
    if(!allowed.includes(key))fail(t(`${label} has an unexpected field: ${key}`,`${label} beklenmeyen bir alan içeriyor: ${key}`));
  }
};
const text=(value:unknown,label:string,max:number,allowEmpty=false)=>{
  if(typeof value!=='string'||value.length>max||(!allowEmpty&&!value.trim())){
    fail(t(`${label} must be text of at most ${max} characters.`,`${label} en fazla ${max} karakterlik metin olmalı.`));
  }
  return value;
};
const optionalText=(value:unknown,label:string,max:number)=>{
  if(value===null)return null;
  return text(value,label,max);
};
const flag=(value:unknown,label:string)=>{
  if(typeof value!=='boolean')fail(t(`${label} must be true or false.`,`${label} doğru ya da yanlış olmalı.`));
  return value;
};
const oneOf=<T extends string|number>(value:unknown,choices:readonly T[],label:string):T=>{
  if(!choices.includes(value as T))fail(t(`${label} is not a supported value.`,`${label} desteklenen bir değer değil.`));
  return value as T;
};
const integer=(value:unknown,label:string,min:number,max:number)=>{
  if(typeof value!=='number'||!Number.isInteger(value)||value<min||value>max){
    fail(t(`${label} must be a whole number between ${min} and ${max}.`,`${label} ${min} ile ${max} arasında bir tam sayı olmalı.`));
  }
  return value;
};
const finite=(value:unknown,label:string,min:number,max:number)=>{
  if(typeof value!=='number'||!Number.isFinite(value)||value<min||value>max){
    fail(t(`${label} must be a number between ${min} and ${max}.`,`${label} ${min} ile ${max} arasında bir sayı olmalı.`));
  }
  return value;
};

function validatePassage(value:unknown,index:number):Passage{
  const label=`marks[${index}]`;
  if(!isRecord(value))fail(t(`${label} must be an object.`,`${label} bir nesne olmalı.`));
  noExtraKeys(value,['id','page','text','scan'],label);
  return {
    id:text(value.id,`${label}.id`,200),
    page:integer(value.page,`${label}.page`,1,100000),
    text:text(value.text,`${label}.text`,20000,true),
    scan:flag(value.scan,`${label}.scan`),
  };
}

function validateCard(value:unknown,index:number):Card{
  const label=`cards[${index}]`;
  if(!isRecord(value))fail(t(`${label} must be an object.`,`${label} bir nesne olmalı.`));
  noExtraKeys(value,['question','answer','sourceId'],label);
  return {
    question:text(value.question,`${label}.question`,2000),
    answer:text(value.answer,`${label}.answer`,20000),
    sourceId:optionalText(value.sourceId,`${label}.sourceId`,200),
  };
}

function validateGraph(value:unknown):GraphSnapshot{
  const label='graph';
  if(!isRecord(value))fail(t(`${label} must be an object.`,`${label} bir nesne olmalı.`));
  noExtraKeys(value,[
    'f','g','xMin','xMax','yMin','yMax','curve','soundStyle','sweepMs','timbre','level','mute','haptics','quiet',
  ],label);
  const xMin=finite(value.xMin,`${label}.xMin`,-1e9,1e9);
  const xMax=finite(value.xMax,`${label}.xMax`,-1e9,1e9);
  const yMin=finite(value.yMin,`${label}.yMin`,-1e9,1e9);
  const yMax=finite(value.yMax,`${label}.yMax`,-1e9,1e9);
  if(!(xMin<xMax)||!(yMin<yMax))fail(t('Graph bounds must have a minimum below the maximum.','Grafik sınırlarında en düşük değer en yüksekten küçük olmalı.'));
  return {
    f:text(value.f,`${label}.f`,1000),
    g:text(value.g,`${label}.g`,1000,true),
    xMin,xMax,yMin,yMax,
    curve:oneOf(value.curve,['f','g'] as const,`${label}.curve`),
    soundStyle:oneOf(value.soundStyle,['soft','detailed'] as const,`${label}.soundStyle`),
    sweepMs:oneOf(value.sweepMs,[2000,3500,5000] as const,`${label}.sweepMs`),
    timbre:oneOf(value.timbre,['auto','sine','triangle','square','sawtooth'] as const,`${label}.timbre`),
    level:finite(value.level,`${label}.level`,0,1),
    mute:flag(value.mute,`${label}.mute`),
    haptics:flag(value.haptics,`${label}.haptics`),
    quiet:flag(value.quiet,`${label}.quiet`),
  };
}

function validatePreferences(value:unknown):SnapshotPreferences{
  const label='preferences';
  if(!isRecord(value))fail(t(`${label} must be an object.`,`${label} bir nesne olmalı.`));
  noExtraKeys(value,['uiLang','autoRead','voice'],label);
  return {
    uiLang:oneOf(value.uiLang,['en','tr'] as const,`${label}.uiLang`),
    autoRead:flag(value.autoRead,`${label}.autoRead`),
    voice:optionalText(value.voice,`${label}.voice`,200),
  };
}

export function validateSnapshot(value:unknown):SessionSnapshot{
  if(!isRecord(value))fail(t('The snapshot must be a JSON object.','Anlık görüntü bir JSON nesnesi olmalı.'));
  noExtraKeys(value,['version','exportedAt','marks','cards','reading','graph','preferences'],'snapshot');
  if(value.version!==SNAPSHOT_VERSION){
    fail(t(`Unsupported snapshot version: ${String(value.version)}. This build reads version ${SNAPSHOT_VERSION}.`,`Desteklenmeyen anlık görüntü sürümü: ${String(value.version)}. Bu sürüm ${SNAPSHOT_VERSION} okur.`));
  }
  const exportedAt=text(value.exportedAt,'exportedAt',64);
  if(Number.isNaN(Date.parse(exportedAt)))fail(t('exportedAt must be an ISO date.','exportedAt bir ISO tarihi olmalı.'));
  if(!Array.isArray(value.marks))fail(t('marks must be a list.','marks bir liste olmalı.'));
  if(value.marks.length>500)fail(t('The snapshot has too many highlights (maximum 500).','Anlık görüntüde çok fazla işaretli pasaj var (en fazla 500).'));
  if(!Array.isArray(value.cards))fail(t('cards must be a list.','cards bir liste olmalı.'));
  if(value.cards.length>1000)fail(t('The snapshot has too many cards (maximum 1000).','Anlık görüntüde çok fazla kart var (en fazla 1000).'));
  const marks=value.marks.map((item,index)=>validatePassage(item,index));
  const cards=value.cards.map((item,index)=>validateCard(item,index));
  if(!isRecord(value.reading))fail(t('reading must be an object.','reading bir nesne olmalı.'));
  noExtraKeys(value.reading,['tab','passageId','page'],'reading');
  const reading={
    tab:oneOf(value.reading.tab,['PDF','Cards','Lecture'] as const,'reading.tab'),
    passageId:optionalText(value.reading.passageId,'reading.passageId',200),
    page:value.reading.page===null?null:integer(value.reading.page,'reading.page',1,100000),
  };
  if(value.graph!==null&&value.graph!==undefined&&!isRecord(value.graph))fail(t('graph must be an object or null.','graph bir nesne ya da null olmalı.'));
  const graph=value.graph?validateGraph(value.graph):null;
  const preferences=validatePreferences(value.preferences);
  return {version:SNAPSHOT_VERSION,exportedAt,marks,cards,reading,graph,preferences};
}

export function parseSnapshot(raw:string):SessionSnapshot{
  if(typeof raw!=='string')fail(t('The snapshot file could not be read.','Anlık görüntü dosyası okunamadı.'));
  const bytes=new TextEncoder().encode(raw).length;
  if(bytes>SNAPSHOT_MAX_BYTES)fail(t('The snapshot file is too large (maximum 200 KB).','Anlık görüntü dosyası çok büyük (en fazla 200 KB).'));
  let parsed:unknown;
  try{parsed=JSON.parse(raw);}catch{fail(t('The snapshot file is not valid JSON.','Anlık görüntü dosyası geçerli JSON değil.'));}
  return validateSnapshot(parsed);
}

export function createSnapshot(input:{
  marks:Passage[];
  cards:Card[];
  reading:SessionSnapshot['reading'];
  graph:GraphSnapshot|null;
  preferences:SnapshotPreferences;
  exportedAt?:string;
}):SessionSnapshot{
  return validateSnapshot({
    version:SNAPSHOT_VERSION,
    exportedAt:input.exportedAt??new Date().toISOString(),
    marks:input.marks,
    cards:input.cards,
    reading:input.reading,
    graph:input.graph,
    preferences:input.preferences,
  });
}

export const serializeSnapshot=(snapshot:SessionSnapshot):string=>JSON.stringify(snapshot,null,2)+'\n';

export const snapshotFilename=(date=new Date()):string=>`signsense-session-${date.toISOString().slice(0,10)}.json`;

export function downloadSnapshot(snapshot:SessionSnapshot,date=new Date()):void{
  const blob=new Blob([serializeSnapshot(snapshot)],{type:'application/json'});
  const url=URL.createObjectURL(blob);
  const anchor=document.createElement('a');
  anchor.href=url;
  anchor.download=snapshotFilename(date);
  anchor.click();
  window.setTimeout(()=>URL.revokeObjectURL(url),0);
}

export type GraphBridge={
  get:()=>GraphSnapshot;
  set:(state:GraphSnapshot)=>Promise<void>|void;
};
let graphBridge:GraphBridge|undefined;
let pendingGraphSnapshot:GraphSnapshot|null=null;

export function registerGraphBridge(bridge:GraphBridge):()=>void{
  graphBridge=bridge;
  if(pendingGraphSnapshot){
    const pending=pendingGraphSnapshot;pendingGraphSnapshot=null;
    void Promise.resolve().then(()=>bridge.set(pending)).catch(()=>{});
  }
  return ()=>{if(graphBridge===bridge)graphBridge=undefined;};
}

export function currentGraphSnapshot():GraphSnapshot|null{
  try{return graphBridge?.get()??pendingGraphSnapshot;}catch{return null;}
}

export async function applyGraphSnapshot(state:GraphSnapshot|null):Promise<boolean>{
  if(!state)return false;
  if(!graphBridge){pendingGraphSnapshot=state;return true;}
  await graphBridge.set(state);
  return true;
}
