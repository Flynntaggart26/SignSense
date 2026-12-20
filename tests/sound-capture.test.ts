// @vitest-environment jsdom
import {afterEach,describe,expect,it,vi} from 'vitest';
import {listen} from '../src/sound/capture';

class FakeWorker {
  onmessage:((e:{data:unknown})=>void)|null=null; onerror:(()=>void)|null=null;
  postMessage(message:{type:string;session:number}) { if(message.type==='init')queueMicrotask(()=>this.onmessage?.({data:{type:'ready',session:message.session}})); }
  terminate=vi.fn();
}
afterEach(()=>{vi.unstubAllGlobals();vi.restoreAllMocks();});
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
});
