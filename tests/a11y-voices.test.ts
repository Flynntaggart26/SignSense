import {test,expect} from 'vitest';
import {NEURAL_VOICES,findNeuralVoice,neuralLanguageLabel,splitTextIntoChunks} from '../src/a11y/voices';
import {AUTO_READ_KEY,mountAutoReadPreference} from '../src/a11y/preferences';

test('neural voice catalog offers a bundled Turkish voice and free downloadable voices',()=>{
  const keys=new Set(NEURAL_VOICES.map(voice=>voice.key));
  expect(keys.size).toBe(NEURAL_VOICES.length);
  expect(NEURAL_VOICES.length).toBeGreaterThanOrEqual(25);
  expect(NEURAL_VOICES.filter(voice=>voice.bundled).map(voice=>voice.id)).toEqual(['tr_TR-fahrettin-medium']);
  expect(findNeuralVoice('tr_TR-fettah-medium')?.key).toBe('neural:tr_TR-fettah-medium');
  expect(findNeuralVoice('neural:en_US-bryce-medium')?.lang).toBe('en-US');
  expect(findNeuralVoice('neural:de_DE-thorsten-medium')).toMatchObject({
    lang:'de-DE',
    remoteBase:'de/de_DE/thorsten/medium/de_DE-thorsten-medium',
    license:'CC0',
    bundled:false,
  });
  expect(findNeuralVoice('neural:en_GB-cori-high')?.remoteBase).toBe('en/en_GB/cori/high/en_GB-cori-high');
  expect(neuralLanguageLabel('tr-TR')).toBe('Türkçe');
  expect(neuralLanguageLabel('es-MX')).toBe('İspanyolca');
  const languages=new Set(NEURAL_VOICES.map(voice=>voice.lang.split('-')[0]));
  for(const language of ['tr','en','de','es','fr','pt','ru','uk','pl','nl','hu','el'])expect(languages.has(language)).toBe(true);
  for(const voice of NEURAL_VOICES){
    expect(['CC0','Kamu malı']).toContain(voice.license);
    expect(voice.sizeBytes).toBeGreaterThan(20_000_000);
    expect(voice.key).toBe(`neural:${voice.id}`);
    if(!voice.bundled){
      expect(voice.remoteBase.endsWith(`/${voice.id}`)).toBe(true);
      expect(voice.remoteBase.startsWith(`${voice.id.split('_')[0]}/`)).toBe(true);
      expect(voice.id.split('-')).toHaveLength(3);
    }
  }
});

test('splitTextIntoChunks keeps short text and splits long text at safe boundaries',()=>{
  expect(splitTextIntoChunks('  Merhaba   dünya.  ')).toEqual(['Merhaba dünya.']);
  const text=Array.from({length:60},(_,index)=>`Bu ${index+1}. cümle kısa bir denemedir.`).join(' ');
  const normalized=text.replace(/\s+/g,' ').trim();
  const chunks=splitTextIntoChunks(text,120);
  expect(chunks.length).toBeGreaterThan(1);
  expect(chunks.join(' ')).toBe(normalized);
  for(const chunk of chunks)expect(chunk.length).toBeLessThanOrEqual(120);
  const token='a'.repeat(260);
  const pieces=splitTextIntoChunks(token,120);
  expect(pieces.join('')).toBe(token);
  for(const piece of pieces)expect(piece.length).toBeLessThanOrEqual(120);
  expect(splitTextIntoChunks('   ')).toEqual([]);
});

test('auto-read preference defaults off and persists an explicit choice',()=>{
  const values=new Map<string,string>();
  const storage={
    getItem:(key:string)=>values.get(key)??null,
    setItem:(key:string,value:string)=>{values.set(key,value);},
  };
  const preference=mountAutoReadPreference(storage);
  expect(preference.enabled()).toBe(false);
  preference.set(true);
  expect(values.get(AUTO_READ_KEY)).toBe('true');
  expect(mountAutoReadPreference(storage).enabled()).toBe(true);
  preference.set(false);
  expect(mountAutoReadPreference(storage).enabled()).toBe(false);
});
