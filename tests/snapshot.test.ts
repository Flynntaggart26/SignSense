import {describe,it,expect} from 'vitest';
import {createSnapshot,parseSnapshot,serializeSnapshot,validateSnapshot,SNAPSHOT_MAX_BYTES,type SessionSnapshot} from '../src/snapshot';

const base=():SessionSnapshot=>createSnapshot({
 marks:[{id:'1:1:2',page:1,text:'Türkiye connects two continents.',scan:false}],
 cards:[{question:'Capital?',answer:'Ankara',sourceId:'1:1:2'}],
 reading:{tab:'PDF',passageId:'1:1:2',page:1},
 graph:{f:'x^2 - 4',g:'',xMin:-4,xMax:4,yMin:-6,yMax:12,curve:'f',soundStyle:'soft',sweepMs:3500,timbre:'auto',level:0.2,mute:false,haptics:false,quiet:false},
 preferences:{uiLang:'tr',autoRead:true,voice:'neural:tr_TR-fahrettin-medium'},
 exportedAt:'2026-01-02T03:04:05.000Z',
});

describe('session snapshot',()=>{
 it('round-trips a valid snapshot through JSON',()=>{
  const snapshot=base();
  const parsed=parseSnapshot(serializeSnapshot(snapshot));
  expect(parsed).toEqual(snapshot);
  expect(parsed.marks[0].text).toContain('Türkiye');
  expect(parsed.cards).toHaveLength(1);
  expect(parsed.preferences.uiLang).toBe('tr');
 });

 it('accepts a null graph and null reading passage',()=>{
  const snapshot=base();
  snapshot.graph=null;
  snapshot.reading={tab:'Cards',passageId:null,page:null};
  expect(validateSnapshot(snapshot)).toEqual(snapshot);
 });

 it('rejects malformed JSON without throwing something other than a clear error',()=>{
  expect(()=>parseSnapshot('{not json')).toThrow(/valid JSON/i);
 });

 it('rejects oversized files before parsing',()=>{
  const huge='{"x":"'+'a'.repeat(SNAPSHOT_MAX_BYTES+10)+'"}';
  expect(()=>parseSnapshot(huge)).toThrow(/too large/i);
 });

 it('rejects unsupported versions, extra fields and wrong types',()=>{
  const badVersion={...base(),version:2};
  expect(()=>validateSnapshot(badVersion)).toThrow(/Unsupported snapshot version/);
  const extra={...base(),unexpected:true};
  expect(()=>validateSnapshot(extra)).toThrow(/unexpected field/);
  const badPrefs={...base(),preferences:{...base().preferences,uiLang:'de'}};
  expect(()=>validateSnapshot(badPrefs)).toThrow(/supported value/);
  const badBounds=base();
  badBounds.graph!.xMin=10;
  expect(()=>validateSnapshot(badBounds)).toThrow(/minimum below the maximum/);
  const badMark=base();
  badMark.marks[0]={...badMark.marks[0],page:0};
  expect(()=>validateSnapshot(badMark)).toThrow(/whole number/);
  const badSweep=base();
  (badSweep.graph as any).sweepMs=1234;
  expect(()=>validateSnapshot(badSweep)).toThrow(/supported value/);
 });

 it('rejects too many marks or cards',()=>{
  const many=base();
  many.cards=Array.from({length:1001},(_,i)=>({question:`Q${i}`,answer:'A',sourceId:null}));
  expect(()=>validateSnapshot(many)).toThrow(/too many cards/);
  const marks=base();
  marks.marks=Array.from({length:501},(_,i)=>({id:String(i),page:1,text:'x',scan:false}));
  expect(()=>validateSnapshot(marks)).toThrow(/too many highlights/);
 });

 it('sanitizes nothing silently: unknown nested fields fail',()=>{
  const snapshot=base() as any;
  snapshot.cards[0].html='<img onerror=alert(1)>';
  expect(()=>validateSnapshot(snapshot)).toThrow(/unexpected field: html/);
 });
});
