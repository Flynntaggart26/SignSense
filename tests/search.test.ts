// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import {foldSearchText,matchIndices,matchRanges,highlightTerms} from '../src/search';
import {matchCues} from '../src/transcriptSearch';

describe('search normalization and highlights',()=>{
 it('folds Turkish dotted/dotless i and accents',()=>{
  expect(foldSearchText('Türkiye TIP İstanbul ışık')).toBe('turkiye tip istanbul isik');
  expect(foldSearchText('CAFÉ café')).toBe('cafe cafe');
  expect(matchIndices(['Türkiye bağlantıları','İstanbul','Ankara'],'turkiye')).toEqual([0]);
  expect(matchIndices(['Türkiye bağlantıları','İstanbul','Ankara'],'ISTANBUL')).toEqual([1]);
  expect(matchIndices(['Türkiye','Ankara'],'   ')).toEqual([]);
 });

 it('maps folded ranges back to original character offsets',()=>{
  const text='Türkiye: İstanbul';
  const ranges=matchRanges(text,'turkiye');
  expect(ranges).toEqual([[0,7]]);
  expect(text.slice(...ranges[0])).toBe('Türkiye');
  expect(matchRanges('a café', 'CAFE')).toEqual([[2,6]]);
 });

 it('wraps matches in marks, preserves text and unwraps previous marks',()=>{
  const el=document.createElement('p');
  el.innerHTML='<mark>Türkiye</mark> and Türkiye again';
  const first=highlightTerms(el,'turkiye');
  expect(first).toBe(2);
  expect(el.textContent).toBe('Türkiye and Türkiye again');
  expect(el.querySelectorAll('mark.search-hit')).toHaveLength(2);
  expect(el.querySelectorAll('mark.search-hit')[0].textContent).toBe('Türkiye');
  const second=highlightTerms(el,'istanbul');
  expect(second).toBe(0);
  expect(el.querySelectorAll('mark.search-hit')).toHaveLength(0);
  expect(el.textContent).toBe('Türkiye and Türkiye again');
 });

 it('transcript search uses Turkish folding',()=>{
  expect(matchCues(['Türkiye’nin başkenti','İstanbul','Ankara'],'TURKIYE')).toEqual([0]);
  expect(matchCues(['İstanbul','Ankara'],'istanbul')).toEqual([0]);
 });
});
