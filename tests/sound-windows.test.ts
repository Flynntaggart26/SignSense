import {describe,expect,it,vi} from 'vitest';
import {windows} from '../src/sound/windows';

describe('sound windows',()=>{
  it('emits overlapping windows at 7680 samples across uneven blocks',()=>{
    const push=vi.fn();
    const step=windows(push);
    const data=new Float32Array(23280);
    let offset=0;
    for(const n of [137,4096,1,8000,3000,8046]) {
      step(data.subarray(offset,offset+n));
      offset+=n;
    }
    expect(push).toHaveBeenCalledTimes(2);
    expect(push.mock.calls.map(c=>c[1])).toEqual([0,7680]);
    expect(push.mock.calls.every(c=>c[0].length===15600)).toBe(true);
  });
  it('clears buffered audio after a discontinuous sample count',()=>{
    const push=vi.fn(), step=windows(push);
    step(new Float32Array(8000));
    step(new Float32Array(8000),20000);
    expect(push).not.toHaveBeenCalled();
  });
});
