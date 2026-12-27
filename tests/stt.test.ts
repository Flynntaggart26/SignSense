import {describe,it,expect,afterEach,vi} from 'vitest';
import {isSttSupported,mountSttButton,stopTranscription,clearTranscriptCues,getTranscriptCues} from '../src/stt';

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
  it('mountSttButton creates a button with aria-label',()=>{
    const video=document.createElement('video');
    const btn=mountSttButton(video,'en',()=>{});
    expect(btn.tagName).toBe('BUTTON');
    expect(btn.getAttribute('aria-label')).toBe('Generate transcript from audio');
    expect(btn.textContent).toBe('Generate transcript');
    stopTranscription();
  });
  it('button is disabled when STT unsupported',()=>{
    const orig=window.SpeechRecognition;
    // @ts-expect-error - testing unsupported path
    delete window.SpeechRecognition;
    // @ts-expect-error - testing unsupported path
    delete window.webkitSpeechRecognition;
    try{
      const video=document.createElement('video');
      const btn=mountSttButton(video,'en',()=>{});
      expect(btn.disabled).toBe(true);
    }finally{
      if(orig)window.SpeechRecognition=orig;
      stopTranscription();
    }
  });
});
