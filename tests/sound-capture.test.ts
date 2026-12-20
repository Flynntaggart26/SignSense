// @vitest-environment jsdom
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {listen} from '../src/sound/capture';

class FakeWorker {
  onmessage:((e:{data:unknown})=>void)|null=null; onerror:(()=>void)|null=null;
  postMessage(message:{type:string;session:number}) { if(message.type==='init')queueMicrotask(()=>this.onmessage?.({data:{type:'ready',session:message.session}})); }
  terminate=vi.fn();
}
class FakePort {onmessage:((e:MessageEvent)=>void)|null=null;close=vi.fn();postMessage=vi.fn();start=vi.fn();}
class FakeMessageChannel {port1=new FakePort();port2=new FakePort();}
class FakeAudioContext extends EventTarget {
 sampleRate=16000;state='running';audioWorklet={addModule:vi.fn(async()=>{})};destination={};
 resume=vi.fn(async()=>{});close=vi.fn(async()=>{this.state='closed';});
 createMediaStreamSource(){return {connect:vi.fn(),disconnect:vi.fn()};}
}
class FakeWorklet {port=new FakePort();connect=vi.fn();disconnect=vi.fn();constructor(..._args:unknown[]) {}}
afterEach(()=>{vi.unstubAllGlobals();vi.restoreAllMocks();});
beforeEach(()=>{vi.stubGlobal('AudioContext',FakeAudioContext);vi.stubGlobal('AudioWorkletNode',FakeWorklet);vi.stubGlobal('MessageChannel',FakeMessageChannel);});
describe('sound capture lifecycle',()=>{
  it('waits for model readiness before asking for permission',async()=>{
    const media={getUserMedia:vi.fn(async()=>({getTracks:()=>[]} as unknown as MediaStream))};
    vi.stubGlobal('Worker',FakeWorker);
    const session=listen(['bell'],vi.fn(),vi.fn(),media as unknown as MediaDevices);
    await session.ready;
    expect(media.getUserMedia).toHaveBeenCalledOnce();
    session.stop();session.stop();
  });
  it('releases a microphone grant that arrives after stop',async()=>{
    const stop=vi.fn();let grant!:(s:MediaStream)=>void;
    const media={getUserMedia:vi.fn(()=>new Promise<MediaStream>(r=>grant=r))};
    vi.stubGlobal('Worker',FakeWorker);
    const emit=vi.fn(),state=vi.fn();
    const session=listen(['bell'],emit,state,media as unknown as MediaDevices);
    await vi.waitFor(()=>expect(media.getUserMedia).toHaveBeenCalledOnce());
    session.stop();grant({getTracks:()=>[{stop}]} as unknown as MediaStream);await session.ready;
    expect(stop).toHaveBeenCalledOnce();expect(emit).not.toHaveBeenCalled();expect(state).not.toHaveBeenCalledWith('listening');
  });
  it('does not request microphone when model initialization fails',async()=>{
    class BrokenWorker extends FakeWorker { override postMessage(message:{type:string;session:number}) {if(message.type==='init')queueMicrotask(()=>this.onmessage?.({data:{type:'error',session:message.session,message:'bad model'}}));} }
    vi.stubGlobal('Worker',BrokenWorker);const media={getUserMedia:vi.fn()};const state=vi.fn();
    await listen(['bell'],vi.fn(),state,media as unknown as MediaDevices).ready;
    expect(media.getUserMedia).not.toHaveBeenCalled();expect(state).toHaveBeenCalledWith('error');
  });
  it('stops fail-closed on a muted microphone track and reports manual restart',async()=>{
    class Track extends EventTarget {stop=vi.fn();}
    const track=new Track(),media={getUserMedia:vi.fn(async()=>({getTracks:()=>[track]} as unknown as MediaStream))};
    vi.stubGlobal('Worker',FakeWorker);const state=vi.fn();
    const session=listen(['bell'],vi.fn(),state,media as unknown as MediaDevices);await session.ready;
    track.dispatchEvent(new Event('mute'));
    expect(track.stop).toHaveBeenCalledOnce();expect(state).toHaveBeenCalledWith('interrupted');
  });
});
