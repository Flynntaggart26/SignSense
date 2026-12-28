import {describe,it,expect} from 'vitest';
import {normalizeOcrLines,planLineEdits} from '../src/ocrEdit';
import {createMarks} from '../src/marks';
import type {Passage} from '../src/reader';

describe('OCR line editing helpers',()=>{
  it('normalizes whitespace while keeping meaningful lines',()=>{
    expect(normalizeOcrLines('  HELLO   world \r\n\r\n Ankara\tcity  \r\n')).toEqual(['HELLO world','Ankara city']);
    expect(normalizeOcrLines('   \n \n')).toEqual([]);
  });
  it('keeps passage identities for corrected lines',()=>{
    const oldLines=['Hello world','Ankara is the capital','Second page line'];
    const newLines=['Hello world','Ankara is the capital city','Second page line'];
    expect(planLineEdits(oldLines,newLines)).toEqual([
      {newIndex:0,oldIndex:0},
      {newIndex:1,oldIndex:1},
      {newIndex:2,oldIndex:2},
    ]);
  });
  it('assigns new ids to inserted lines without shifting neighbours',()=>{
    const oldLines=['Alpha','Gamma'];
    const newLines=['Alpha','Beta','Gamma'];
    expect(planLineEdits(oldLines,newLines)).toEqual([
      {newIndex:0,oldIndex:0},
      {newIndex:1,oldIndex:null},
      {newIndex:2,oldIndex:1},
    ]);
  });
  it('drops deleted lines and pairs remaining edits inside a changed block',()=>{
    expect(planLineEdits(['Alpha','Beta','Gamma'],['Alpha','Delta'])).toEqual([
      {newIndex:0,oldIndex:0},
      {newIndex:1,oldIndex:1},
    ]);
    expect(planLineEdits(['One','Two','Three'],['One','Three'])).toEqual([
      {newIndex:0,oldIndex:0},
      {newIndex:1,oldIndex:2},
    ]);
    expect(planLineEdits([],['First','Second'])).toEqual([
      {newIndex:0,oldIndex:null},
      {newIndex:1,oldIndex:null},
    ]);
  });
});

describe('highlight synchronization after OCR edits',()=>{
  it('updates saved mark text and removes marks for deleted lines',()=>{
    const marks=createMarks();
    const kept:Passage={id:'1:1:1',page:1,text:'Helo wrld',scan:false};
    const removed:Passage={id:'1:1:2',page:1,text:'Old second line',scan:false};
    const other:Passage={id:'1:2:1',page:2,text:'Other page',scan:false};
    marks.toggle(kept);marks.toggle(removed);marks.toggle(other);
    marks.syncPage(1,new Map([['1:1:1','Hello world']]));
    expect(marks.list()).toEqual([
      {id:'1:1:1',page:1,text:'Hello world',scan:false},
      {id:'1:2:1',page:2,text:'Other page',scan:false},
    ]);
  });
});
