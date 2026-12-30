import {describe,it,test,expect,vi,beforeEach,afterEach} from 'vitest';
import {initUpdater} from '../src/updateUi';
import {isTauriRuntime,isVersionSkipped,markVersionSkipped} from '../src/updater';

const invoke=vi.fn();
vi.mock('@tauri-apps/api/core',()=>({invoke}));

vi.mock('../src/updater',async(importOriginal)=>{
  const actual=await importOriginal<typeof import('../src/updater')>();
  return {
    ...actual,
    isTauriRuntime:vi.fn(()=>false),
    isVersionSkipped:vi.fn(()=>false),
    markVersionSkipped:vi.fn(),
  };
});

const flush=()=>new Promise<void>(r=>setTimeout(r,0));

// jsdom's HTMLDialogElement does not implement close(), so shim it for the
// dialogs the updater UI creates.
const shimDialogClose=(dlg:HTMLElement)=>{(dlg as any).close=()=>{(dlg as any).open=false;};};

beforeEach(()=>{
  vi.mocked(isTauriRuntime).mockReturnValue(false);
  vi.mocked(isVersionSkipped).mockReturnValue(false);
  vi.mocked(markVersionSkipped).mockClear();
  invoke.mockClear();
});
afterEach(()=>{
  vi.clearAllTimers();
});

test('does nothing outside the Tauri runtime',()=>{
  const app=document.createElement('div');
  app.innerHTML='<div></div>';
  initUpdater(app);
  expect(app.querySelector('#update-dialog')).toBeNull();
  expect(invoke).not.toHaveBeenCalled();
});

test('shows an update dialog when an update is available',async()=>{
  vi.mocked(isTauriRuntime).mockReturnValue(true);
  invoke.mockResolvedValueOnce('UPDATE_AVAILABLE|1.2.3|a new build');
  const app=document.createElement('div');
  initUpdater(app);
  await flush();
  await flush();
  const dlg=app.querySelector<HTMLElement>('#update-dialog');
  expect(dlg).not.toBeNull();
  expect(dlg!.querySelector('#update-title')!.textContent).toBe('Update available');
  expect(dlg!.querySelector('#update-body')!.textContent).toContain('1.2.3');
  expect(dlg!.querySelector('#update-body')!.textContent).toContain('a new build');
  expect(dlg!.querySelector('#update-download')).not.toBeNull();
  expect(dlg!.querySelector('#update-skip')).not.toBeNull();
  expect(dlg!.querySelector('#update-later')).not.toBeNull();
});

test('download calls the Tauri command and closes the dialog on success',async()=>{
  vi.mocked(isTauriRuntime).mockReturnValue(true);
  invoke.mockResolvedValueOnce('UPDATE_AVAILABLE|1.2.3|notes');
  const app=document.createElement('div');
  initUpdater(app);
  await flush();
  await flush();
  const dlg=app.querySelector<HTMLElement>('#update-dialog')!;
  shimDialogClose(dlg);
  const download=dlg.querySelector('#update-download') as HTMLButtonElement;
  invoke.mockResolvedValueOnce(undefined);
  download.click();
  await flush();
  await flush();
  expect(invoke).toHaveBeenLastCalledWith('download_and_update');
  expect(dlg.open).toBe(false);
});

test('skip marks the version as skipped and closes the dialog',async()=>{
  vi.mocked(isTauriRuntime).mockReturnValue(true);
  invoke.mockResolvedValueOnce('UPDATE_AVAILABLE|1.2.3|notes');
  const app=document.createElement('div');
  initUpdater(app);
  await flush();
  await flush();
  const dlg=app.querySelector<HTMLElement>('#update-dialog')!;
  shimDialogClose(dlg);
  const skip=dlg.querySelector('#update-skip') as HTMLButtonElement;
  skip.click();
  await flush();
  expect(vi.mocked(markVersionSkipped)).toHaveBeenCalledWith('1.2.3');
  expect(dlg.open).toBe(false);
});

test('up-to-date results do not show a dialog',async()=>{
  vi.mocked(isTauriRuntime).mockReturnValue(true);
  invoke.mockResolvedValueOnce('UP_TO_DATE');
  const app=document.createElement('div');
  initUpdater(app);
  await flush();
  await flush();
  expect(app.querySelector('#update-dialog')).toBeNull();
});
