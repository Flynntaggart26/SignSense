import {describe,it,expect} from 'vitest';
import {yawFromMatrix} from '../src/graph/headSource';

describe('yawFromMatrix',()=>{
 it('projects the forward axis into horizontal yaw and rejects malformed matrices',()=>{
  const matrix=(yaw:number)=>{const a=yaw*Math.PI/180;return [Math.cos(a),0,-Math.sin(a),0, 0,1,0,0, Math.sin(a),0,Math.cos(a),0, 0,0,0,1]};
  expect(yawFromMatrix(matrix(20))).toBeCloseTo(20,5);
  expect(yawFromMatrix(matrix(-20))).toBeCloseTo(-20,5);
  expect(yawFromMatrix([])).toBeNull();
 });
});
import {describe,it,expect} from 'vitest';
import {notifyHeadClosed} from '../src/graph/headSource';

describe('head source shutdown',()=>{
 it('publishes a null frame with the shutdown reason before closing listeners',()=>{
  const frames:Array<{yaw:number|null;at:number;status?:string}>=[];
  let closed=false;
  notifyHeadClosed(frame=>{frames.push(frame);expect(closed).toBe(false)},123,'camera-ended',()=>{closed=true});
  expect(frames).toEqual([{yaw:null,at:123,status:'camera-ended'}]);
  expect(closed).toBe(true);
 });
});
