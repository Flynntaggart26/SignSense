// @vitest-environment jsdom
import {afterEach,describe,expect,it,vi} from 'vitest';
import {mountSound} from '../src/sound/panel';

afterEach(()=>{vi.unstubAllGlobals();document.body.replaceChildren();});

describe('sound alert panel queue',()=>{
 it('prioritizes an alarm and presents earlier events in FIFO order after dismiss',()=>{
  const root=document.createElement('div');document.body.append(root);const panel=mountSound(root);
  panel.show({kind:'knock',at:1},false);panel.show({kind:'phone',at:2},false);panel.show({kind:'bell',at:3},false);
  expect(root.querySelector('#sound-alert-title')?.textContent).toBe('Possible knock');
  panel.show({kind:'alarm',at:4},false);expect(root.querySelector('#sound-alert-title')?.textContent).toBe('Possible alarm sound');
  expect(root.querySelector('#sound-repeat')?.textContent).toBe('3 earlier alerts waiting');
  root.querySelector<HTMLButtonElement>('#sound-dismiss')!.click();
  expect(root.querySelector('#sound-alert-title')?.textContent).toBe('Possible phone ring');
  root.querySelector<HTMLButtonElement>('#sound-dismiss')!.click();
  expect(root.querySelector('#sound-alert-title')?.textContent).toBe('Possible doorbell');
  root.querySelector<HTMLButtonElement>('#sound-dismiss')!.click();
  expect(root.querySelector('#sound-alert-title')?.textContent).toBe('Possible knock');
 });

 it('never enables live alarm-like monitoring, even during a development trial',()=>{
  const root=document.createElement('div');document.body.append(root);mountSound(root);
  root.querySelector<HTMLInputElement>('#sound-dev-trial')!.checked=true;
  root.querySelector<HTMLInputElement>('.sound-category[value="alarm"]')!.checked=true;
  root.querySelector<HTMLInputElement>('.sound-category[value="alarm"]')!.dispatchEvent(new Event('change'));
  expect(root.querySelector<HTMLButtonElement>('#sound-start')!.disabled).toBe(true);
 });
});
