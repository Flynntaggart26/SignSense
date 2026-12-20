import {describe,expect,it} from 'vitest';
import {verifyPersonalWindows} from '../src/sound/verify';

const frame=(positive:boolean)=>({scores:new Float32Array(521),personal:positive ? 0.9 : 0});

describe('personal teaching verification',()=>{
 it('rejects one positive window in the verification stream',()=>{
  expect(verifyPersonalWindows([frame(false),frame(true),frame(false),frame(false),frame(false)],'bell')).toBe(false);
 });
 it('accepts only when the live rule passes in two independent rolling triples',()=>{
  expect(verifyPersonalWindows([frame(true),frame(true),frame(false),frame(true),frame(true)],'bell')).toBe(true);
 });
});
