// @vitest-environment jsdom
import {it,expect,vi} from 'vitest';
import {start} from '../src/camera';
it('reports permission denial',async()=>{const media={getUserMedia:async()=>{throw new Error('denied');}} as unknown as MediaDevices;await expect(start(document.createElement('video'),vi.fn(),media).ready).rejects.toThrow('denied');});
it('stops a stream granted after cancellation',async()=>{const stop=vi.fn(),media={getUserMedia:async()=>({getTracks:()=>[{stop}]})} as unknown as MediaDevices;const c=start(document.createElement('video'),vi.fn(),media);c.stop();await c.ready;expect(stop).toHaveBeenCalledOnce();});
