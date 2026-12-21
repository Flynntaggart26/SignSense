import {it,expect} from 'vitest';
import {createStudySession} from '../src/sound/studySession';
it('R1 only a live stream can be pinned',()=>{
 const s=createStudySession(); expect(s.pin()).toBe(false);
 const id=s.begin();
 for(const v of ['permission','loading','warming'] as const){s.state(id,v);expect(s.pin()).toBe(false)}
 s.state(id,'listening');expect(s.pin()).toBe(true);
});
it('R4 late hits and callbacks cannot rearm',()=>{
 for(const v of ['stopped','error','interrupted'] as const){
  const s=createStudySession(),id=s.begin();s.state(id,'listening');s.pin();
  s.state(id,v);s.state(id,'listening');
  expect(s.accepts(id)).toBe(false);expect(s.pinned()).toBe(false);
  const next=s.begin();s.state(next,'listening');s.state(id,'error');
  expect(s.accepts(next)).toBe(true);s.end();expect(s.accepts(next)).toBe(false);
 }
});

