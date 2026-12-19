import {it,expect} from 'vitest';
import {csv,type Trial} from '../src/collect';
it('exports metadata and 63 features only',()=>{const row:Trial={session:1,trial:1,label:'neutral',x:Array(63).fill(0)};const lines=csv([row]).trim().split('\n');expect(lines[0].split(',')).toHaveLength(66);expect(lines[1].split(',').slice(0,3)).toEqual(['1','1','neutral']);expect(()=>csv([row,row])).toThrow();});
it('rejects malformed, sparse and nonfinite feature vectors',()=>{expect(()=>csv([{session:1,trial:1,label:'point',x:[1]}])).toThrow();expect(()=>csv([{session:1,trial:1,label:'point',x:Array(62).fill(Infinity).concat([0])}])).toThrow();const sparse=Array(63);sparse[0]=0;expect(()=>csv([{session:1,trial:1,label:'point',x:sparse}])).toThrow();});
