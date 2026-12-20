// @vitest-environment jsdom
import {afterEach,describe,expect,it,vi} from 'vitest';
import {listen} from '../src/sound/capture';

afterEach(()=>vi.unstubAllGlobals());
describe('sound capture model gate',()=>{
  it('does not ask for microphone permission without a verified model',async()=>{
    const media={getUserMedia:vi.fn()};
    const emit=vi.fn(), state=vi.fn();
    const session=listen(['bell'],emit,state,media as unknown as MediaDevices);
    await session.ready;
    expect(media.getUserMedia).not.toHaveBeenCalled();
    expect(state).toHaveBeenCalledWith('error');
    expect(state).not.toHaveBeenCalledWith('listening');
    session.stop();
    expect(emit).not.toHaveBeenCalled();
  });
});
