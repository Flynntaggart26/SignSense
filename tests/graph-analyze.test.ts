import {afterEach,describe,expect,it,vi} from 'vitest';
import {createAnalyzer} from '../src/graph/analyze';

class FakeWorker {
 static instances:FakeWorker[]=[];
 onmessage:((event:MessageEvent)=>void)|null=null;
 onerror:( (()=>void) )|null=null;
 terminated=false;
 constructor(){FakeWorker.instances.push(this)}
 postMessage(){}
 terminate(){this.terminated=true}
 send(data:unknown){this.onmessage?.({data} as MessageEvent)}
}

describe('graph analysis worker lifecycle',()=>{
 afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();FakeWorker.instances=[]});
 it('waits for worker readiness before starting the compute timeout',async()=>{
  vi.useFakeTimers();vi.stubGlobal('Worker',FakeWorker);
  const analyzer=createAnalyzer();const pending=analyzer.run({f:'x'},{xMin:-1,xMax:1,yMin:-1,yMax:1});
  await vi.advanceTimersByTimeAsync(3000);
  expect(FakeWorker.instances[0].terminated).toBe(false);
  FakeWorker.instances[0].send({ready:true});
  FakeWorker.instances[0].send({id:1,plot:{points:[],segments:{f:[]},notes:[]}});
  await expect(pending).resolves.toMatchObject({points:[]});
 });
 it('rejects explicit cancellation with AbortError',async()=>{
  vi.stubGlobal('Worker',FakeWorker);const analyzer=createAnalyzer();
  const pending=analyzer.run({f:'x'},{xMin:-1,xMax:1,yMin:-1,yMax:1});analyzer.cancel();
  await expect(pending).rejects.toMatchObject({name:'AbortError'});
 });
});
