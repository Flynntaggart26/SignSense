import {describe,it,expect,afterEach} from 'vitest';
import {isOcrSupported,terminateOcr,mountOcrButton,tessLangFor} from '../src/ocr';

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
  it('maps interface language codes to Tesseract language data',()=>{
    expect(tessLangFor('en')).toBe('eng');
    expect(tessLangFor('en-US')).toBe('eng');
    expect(tessLangFor('tr')).toBe('tur');
    expect(tessLangFor('tr-TR')).toBe('tur');
    expect(tessLangFor('de')).toBe('eng');
  });
  it('mountOcrButton creates a button with aria-label',()=>{
    const canvas=document.createElement('canvas');
    const btn=mountOcrButton(canvas,1,()=>{});
    expect(btn.tagName).toBe('BUTTON');
    expect(btn.className).toBe('ocr-button');
    expect(btn.getAttribute('aria-label')).toBe('Recognize text on this page');
    expect(btn.textContent).toBe('Recognize text');
    terminateOcr();
  });
});
