import {isTauriRuntime,isVersionSkipped,markVersionSkipped,parseUpdateResult} from './updater';
import {t} from './ui/strings';

export function initUpdater(app:HTMLElement):void{
const isTauri = isTauriRuntime();

let updateCheckInterval: number | undefined;
const CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000; // 6 hours

async function checkForUpdate(): Promise<void> {
  if (!isTauri) return;
  try {
    const {invoke} = await import('@tauri-apps/api/core');
    const result: string = await invoke('check_for_update');
    const update = parseUpdateResult(result);
    if (!update || isVersionSkipped(update.version)) return;
    showUpdateDialog(update.version, update.body);
  } catch {}
}

async function downloadAndUpdate(): Promise<boolean> {
  if (!isTauri) return false;
  const dlg = document.getElementById('update-dialog') as HTMLDialogElement | null;
  const bodyEl = dlg?.querySelector<HTMLElement>('#update-body') ?? null;
  const downloadBtn = dlg?.querySelector<HTMLButtonElement>('#update-download') ?? null;
  if (downloadBtn) {
    downloadBtn.disabled = true;
    downloadBtn.textContent = t('Downloading…','İndiriliyor…');
  }
  if (bodyEl) {
    bodyEl.textContent = t(
      'Downloading and installing the update… The app may restart when it finishes.',
      'Güncelleme indiriliyor ve kuruluyor… Bitince uygulama yeniden başlayabilir.'
    );
  }
  try {
    const {invoke} = await import('@tauri-apps/api/core');
    await invoke('download_and_update');
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (bodyEl) bodyEl.textContent = t('Download failed: {0}','İndirme başarısız: {0}').replace('{0}', message);
    if (downloadBtn) {
      downloadBtn.disabled = false;
      downloadBtn.textContent = t('Retry','Yeniden dene');
    }
    return false;
  }
}

function showUpdateDialog(version: string, body: string): void {
  let dlg = document.getElementById('update-dialog') as HTMLDialogElement | null;
  if (!dlg) {
    dlg = document.createElement('dialog');
    dlg.id = 'update-dialog';
    dlg.innerHTML = `
      <h2 id="update-title">${t('Update available','Güncelleme mevcut')}</h2>
      <p id="update-body"></p>
      <div class="dialog-actions">
        <button id="update-download">${t('Download','İndir')}</button>
        <button id="update-skip">${t('Skip this version','Bu sürümü atla')}</button>
        <button id="update-later">${t('Later','Daha sonra')}</button>
      </div>
    `;
    const titleEl = dlg.querySelector('#update-title') as HTMLElement;
    titleEl.textContent = t('Update available','Güncelleme mevcut');
    const dlEl = dlg.querySelector('#update-download') as HTMLElement;
    dlEl.textContent = t('Download','İndir');
    const skEl = dlg.querySelector('#update-skip') as HTMLElement;
    skEl.textContent = t('Skip this version','Bu sürümü atla');
    const ltEl = dlg.querySelector('#update-later') as HTMLElement;
    ltEl.textContent = t('Later','Daha sonra');
    app.appendChild(dlg);
  }
  const bodyEl = dlg.querySelector('#update-body')!;
  bodyEl.textContent = `${t('New version','Yeni sürüm')} ${version}.\n${body}`;
  const downloadBtn = dlg.querySelector('#update-download') as HTMLButtonElement;
  downloadBtn.disabled = false;
  downloadBtn.onclick = async () => {
    const installed = await downloadAndUpdate();
    if (installed) dlg.close();
  };
  const skipBtn = dlg.querySelector('#update-skip') as HTMLButtonElement;
  skipBtn.onclick = () => {
    markVersionSkipped(version);
    dlg.close();
  };
  const laterBtn = dlg.querySelector('#update-later') as HTMLButtonElement;
  laterBtn.onclick = () => { dlg.close(); };
  dlg.showModal();
}

if (isTauri) {
  checkForUpdate();
  updateCheckInterval = window.setInterval(checkForUpdate, CHECK_INTERVAL_MS);
}
}
