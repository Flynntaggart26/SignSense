import {describe,it,expect,afterEach} from 'vitest';
import {isOcrSupported,terminateOcr,mountOcrButton} from '../src/ocr';

describe('ocr module',()=>{
  afterEach(()=>{
    terminateOcr();
  });
  it('exports isOcrSupported',()=>{
    expect(typeof isOcrSupported).toBe('function');
    expect([true,false]).toContain(isOcrSupported());
  });
  it('exports terminateOcr',()=>{
    expect(typeof terminateOcr).toBe('function');
  });
  it('mountOcrButton creates a button with aria-label',()=>{
    const canvas=document.createElement('canvas');
    const btn=mountOcrButton(canvas,1,'eng',()=>{});
    expect(btn.tagName).toBe('BUTTON');
    expect(btn.getAttribute('aria-label')).toBe('Recognize text on this page');
    expect(btn.textContent).toBe('Recognize text');
    terminateOcr();
  });
});
