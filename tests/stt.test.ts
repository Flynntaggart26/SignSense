import {describe,it,expect,afterEach} from 'vitest';
import {
  isSttSupported,
  stopTranscription,
  clearTranscriptCues,
  getTranscriptCues,
  normalizeSttLang,
  describeSttProgress,
} from '../src/stt';
import {formatCueTime, cuesFromChunks} from '../src/sttCues';

describe('stt module',()=>{
  afterEach(()=>{
    stopTranscription();
    clearTranscriptCues();
  });
  it('exports isSttSupported',()=>{
    expect(typeof isSttSupported).toBe('function');
    expect([true,false]).toContain(isSttSupported());
  });
  it('exports stopTranscription and clearTranscriptCues',()=>{
    expect(typeof stopTranscription).toBe('function');
    expect(typeof clearTranscriptCues).toBe('function');
  });
  it('getTranscriptCues returns empty array initially',()=>{
    expect(getTranscriptCues()).toEqual([]);
  });
  it('normalizes interface languages for Whisper',()=>{
    expect(normalizeSttLang('tr')).toBe('tr');
    expect(normalizeSttLang('tr-TR')).toBe('tr');
    expect(normalizeSttLang('en')).toBe('en');
    expect(normalizeSttLang('en-US')).toBe('en');
    expect(normalizeSttLang('de')).toBe('en');
  });
  it('describes local transcription progress',()=>{
    expect(describeSttProgress({stage:'decode'})).toContain('video audio');
    expect(describeSttProgress({stage:'model',percent:0.42})).toContain('42%');
    expect(describeSttProgress({stage:'transcribe'})).toContain('device');
  });
});

describe('stt cue helpers',()=>{
  it('formats cue timestamps',()=>{
    expect(formatCueTime(0)).toBe('0:00');
    expect(formatCueTime(65.7)).toBe('1:05');
    expect(formatCueTime(Number.NaN)).toBe('0:00');
  });
  it('turns Whisper chunks into timestamped cues',()=>{
    const cues=cuesFromChunks([
      {timestamp:[0,2.5],text:' Ankara is the capital'},
      {timestamp:[2.5,5],text:' of Turkey.'},
    ],'Ankara is the capital of Turkey.',12);
    expect(cues).toEqual([
      {start:0,end:2.5,text:'Ankara is the capital'},
      {start:2.5,end:5,text:'of Turkey.'},
    ]);
  });
  it('estimates missing and invalid timestamps within the media duration',()=>{
    const cues=cuesFromChunks([
      {timestamp:null,text:'First line'},
      {timestamp:[4,4],text:'Second line'},
      {timestamp:[9,20],text:'Third line'},
    ],'First line Second line Third line',10);
    expect(cues[0].start).toBe(0);
    expect(cues[0].end).toBeGreaterThan(0);
    expect(cues[1].start).toBe(4);
    expect(cues[1].end).toBeGreaterThan(4);
    expect(cues[2].end).toBe(10);
  });
  it('falls back to the full text when chunks are absent',()=>{
    expect(cuesFromChunks([],'  hello   world  ',5)).toEqual([{start:0,end:5,text:'hello world'}]);
    expect(cuesFromChunks([],'   ',5)).toEqual([]);
  });
});
