import {it,expect,vi,afterEach} from 'vitest';
import {trialCapture,csv,type Trial} from '../src/collect';
it('exports metadata and 63 features only',()=>{const row:Trial={session:1,trial:1,label:'neutral',x:Array(63).fill(0)};const lines=csv([row]).trim().split('\n');expect(lines[0].split(',')).toHaveLength(66);expect(lines[1].split(',').slice(0,3)).toEqual(['1','1','neutral']);expect(()=>csv([row,row])).toThrow();});
it('rejects malformed, sparse and nonfinite feature vectors',()=>{expect(()=>csv([{session:1,trial:1,label:'point',x:[1]}])).toThrow();expect(()=>csv([{session:1,trial:1,label:'point',x:Array(62).fill(Infinity).concat([0])}])).toThrow();const sparse=Array(63);sparse[0]=0;expect(()=>csv([{session:1,trial:1,label:'point',x:sparse}])).toThrow();});

afterEach(() => vi.useRealTimers());
const trial = {session:1, trial:1, label:'fist'} as const;
const x = Array(63).fill(.2);
it('saves one fresh post-countdown frame from the requesting camera session', () => {
  vi.useFakeTimers({toFake:['performance','setTimeout','clearTimeout']});
  const save = vi.fn(), capture = trialCapture(save, vi.fn());
  capture.begin(trial, 2);
  vi.advanceTimersByTime(3010);
  capture.observe(2, 2999, x);
  capture.observe(1, 3000, x);
  capture.observe(2, 3000, null);
  vi.advanceTimersByTime(200);
  capture.observe(2, 3010, x);
  expect(save).not.toHaveBeenCalled();
  capture.observe(2, 3200, x);
  capture.observe(2, 3210, x);
  expect(save).toHaveBeenCalledTimes(1);
  expect(save).toHaveBeenCalledWith({...trial, x});
  expect(vi.getTimerCount()).toBe(0);
});
it('expires requests at the deadline and cancels both countdown and waiting phases', () => {
  vi.useFakeTimers({toFake:['performance','setTimeout','clearTimeout']});
  const save = vi.fn(), status = vi.fn(), capture = trialCapture(save, status);
  capture.begin(trial, 1);
  vi.advanceTimersByTime(5000);
  capture.observe(1, 4999, x);
  expect(status).toHaveBeenLastCalledWith('expired');
  for (const elapsed of [1000, 3000]) {
    capture.begin(trial, 1);
    vi.advanceTimersByTime(elapsed);
    capture.cancel();
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(3000);
    capture.observe(1, performance.now(), x);
    capture.observe(2, performance.now(), x);
  }
  expect(save).not.toHaveBeenCalled();
});
