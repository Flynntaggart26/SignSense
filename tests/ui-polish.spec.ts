import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';

test('first load shows a loading skeleton and clears it after the handout renders', async({page}) => {
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/demo/notes.pdf', async route => {
    await gate;
    await route.continue();
  });
  await page.goto('./', {waitUntil: 'domcontentloaded'});
  await expect(page.locator('#reader')).toHaveAttribute('aria-busy', 'true');
  await expect(page.locator('#reader .pdf-loading-bar')).toBeVisible();
  await expect(page.locator('#reader .pdf-skeleton')).toBeVisible();
  await expect(page.locator('.pdf-skeleton-label')).toHaveText('Opening document…');
  await expect(page.locator('.pdf-skeleton-page')).toHaveCount(2);
  release();
  await expect(page.locator('#reader canvas.pdf-page[data-rendered=true]').first()).toBeVisible({timeout: 20000});
  await expect(page.locator('#reader')).toHaveAttribute('aria-busy', 'false');
  await expect(page.locator('#reader .pdf-skeleton')).toHaveCount(0);
  await expect(page.locator('#reader .pdf-loading-bar')).toHaveCount(0);
});

test('replacing a document keeps the current page visible and shows the progress bar', async({page}) => {
  await page.goto('./');
  await expect(page.locator('#reader canvas.pdf-page[data-rendered=true]').first()).toBeVisible({timeout: 20000});
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/slow.pdf', async route => {
    await gate;
    await route.fulfill({body: readFileSync('tests/scan.pdf'), contentType: 'application/pdf'});
  });
  await page.evaluate(() => {
    const original = URL.createObjectURL;
    URL.createObjectURL = (blob: Blob) => blob instanceof File && blob.name === 'slow.pdf'
      ? location.origin + '/slow.pdf'
      : original(blob);
  });
  await page.locator('#pdf-file').setInputFiles({
    name: 'slow.pdf',
    mimeType: 'application/pdf',
    buffer: readFileSync('tests/scan.pdf'),
  });
  await expect(page.locator('#reader')).toHaveAttribute('aria-busy', 'true');
  await expect(page.locator('#reader .pdf-loading-bar')).toBeVisible();
  await expect(page.locator('#reader .pdf-skeleton')).toHaveCount(0);
  await expect(page.locator('#reader canvas.pdf-page').first()).toBeVisible();
  release();
  await expect(page.getByText('Image-only page', {exact: true})).toBeVisible({timeout: 20000});
  await expect(page.locator('#reader')).toHaveAttribute('aria-busy', 'false');
});

test('replacement errors appear once as a dismissible status toast', async({page}) => {
  await page.goto('./');
  await expect(page.locator('#reader canvas.pdf-page[data-rendered=true]').first()).toBeVisible({timeout: 20000});
  await page.locator('#pdf-file').setInputFiles({
    name: 'bad.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('bad'),
  });
  const toast = page.locator('.toast');
  await expect(toast).toHaveCount(1);
  const message = toast.locator('.toast-message');
  await expect(message).toHaveAttribute('role', 'status');
  await expect(message).toHaveText('Could not open document');
  await expect(page.getByText('Could not open document', {exact: true})).toHaveCount(1);
  await toast.getByRole('button', {name: 'Dismiss notification'}).click();
  await expect(page.locator('.toast')).toHaveCount(0);
});

test('empty deck and unmatched card search use the empty-state treatment', async({page}) => {
  await page.goto('./');
  await expect(page.locator('#reader [data-passage]').first()).toBeAttached({timeout: 20000});
  await page.locator('#workspace-cards').click();
  await page.locator('#mine-deck').click();
  await expect(page.locator('#cards')).toHaveAttribute('data-empty', 'true');
  await expect(page.locator('#card-text')).toContainText('No cards yet');
  await expect(page.locator('#card-hint')).toContainText('stays on this device');
  await expect(page.locator('#card-find-count')).toHaveAttribute('data-empty', 'false');
  await page.locator('#card-find').fill('zzzz');
  await expect(page.locator('#card-find-count')).toHaveAttribute('data-empty', 'true');
  await expect(page.locator('#card-find-count')).toContainText('0 of 0 cards match');
  await page.locator('#sample-deck').click();
  await expect(page.locator('#cards')).toHaveAttribute('data-empty', 'false');
});

test('saved passages panel and Access dialog explain empty and shortcut states', async({page}) => {
  await page.goto('./');
  await expect(page.locator('#reader [data-passage]').first()).toBeAttached({timeout: 20000});
  await page.locator('#saved-passages').click();
  await expect(page.locator('#saved-empty')).toBeVisible();
  await expect(page.locator('#saved-empty')).toContainText('No saved passages yet');
  await page.locator('#close-saved').click();
  await page.locator('#reader [data-passage]').first().click();
  await page.locator('#mark').click();
  await page.locator('#saved-passages').click();
  await expect(page.locator('#saved-empty')).toBeHidden();
  await page.locator('#close-saved').click();
  await page.getByRole('button', {name: 'Access', exact: true}).click();
  const shortcuts = page.locator('.access-shortcuts');
  await expect(shortcuts).toBeVisible();
  await shortcuts.locator('summary').click();
  await expect(shortcuts).toContainText('Keyboard shortcuts');
  await expect(shortcuts).toContainText('Navigate');
  await expect(shortcuts).toContainText('Flip or play/pause');
});

test('card moves animate only when motion is allowed', async({page}) => {
  await page.goto('./');
  await expect(page.locator('#reader [data-passage]').first()).toBeAttached({timeout: 20000});
  await page.locator('#workspace-cards').click();
  await page.locator('#sample-deck').click();
  await page.locator('#flip').click();
  await expect(page.locator('.flashcard')).toHaveClass(/is-flipping/);
  await page.locator('#next').click();
  await expect(page.locator('.flashcard')).toHaveClass(/is-flipping/);
  await page.emulateMedia({reducedMotion: 'reduce'});
  await page.locator('#next').click();
  await expect(page.locator('.flashcard')).not.toHaveClass(/is-flipping/);
});

test('toasts auto-dismiss after their timeout and pause while hovered', async ({page}) => {
  await page.goto('./');
  await expect(page.locator('#reader [data-passage]').first()).toBeAttached({timeout: 20000});
  await page.clock.install();
  await page.locator('#snapshot-import').setInputFiles({name:'broken.json', mimeType:'application/json', buffer: Buffer.from('{not json')});
  const toast = page.locator('.toast');
  await expect(toast).toHaveCount(1);
  await expect(toast.locator('.toast-message')).toHaveText('Import failed: The snapshot file is not valid JSON.');
  await toast.hover();
  await page.clock.runFor(10000);
  await expect(toast).toHaveCount(1);
  await page.mouse.move(5, 5);
  await page.clock.runFor(7200);
  await expect(page.locator('.toast')).toHaveCount(0);
});

test('identical toasts collapse and the stack keeps the newest three', async ({page}) => {
  await page.goto('./');
  await expect(page.locator('#reader [data-passage]').first()).toBeAttached({timeout: 20000});
  const importFile = (name:string, content:string) => page.locator('#snapshot-import').setInputFiles({name, mimeType:'application/json', buffer: Buffer.from(content)});
  await importFile('broken.json', '{not json');
  await expect(page.locator('.toast')).toHaveCount(1);
  await importFile('broken.json', '{still not json');
  await expect(page.locator('.toast')).toHaveCount(1);
  await expect(page.locator('.toast-message')).toHaveText('Import failed: The snapshot file is not valid JSON.');
  await importFile('version.json', '{"version":2}');
  await importFile('date.json', '{"version":1,"exportedAt":"nope"}');
  await expect(page.locator('.toast')).toHaveCount(3);
  await importFile('shape.json', '{"version":1,"exportedAt":"2026-12-26T10:00:00.000Z"}');
  await expect(page.locator('.toast')).toHaveCount(3);
  await expect(page.locator('.toast-message', {hasText:'not valid JSON'})).toHaveCount(0);
  await expect(page.locator('.toast-message', {hasText:'Unsupported snapshot version: 2'})).toHaveCount(1);
  await expect(page.locator('.toast-message', {hasText:'exportedAt must be an ISO date.'})).toHaveCount(1);
  await expect(page.locator('.toast-message', {hasText:'marks must be a list.'})).toHaveCount(1);
});

test('toasts follow the Turkish interface and clear when the language changes', async ({page}) => {
  await page.goto('./');
  await expect(page.locator('#reader [data-passage]').first()).toBeAttached({timeout: 20000});
  await page.locator('.access-open').click();
  await page.locator('#a11y-ui-lang').selectOption('tr');
  await page.keyboard.press('Escape');
  await expect(page.locator('.a11y-panel')).toBeHidden();
  await page.locator('#snapshot-import').setInputFiles({name:'broken.json', mimeType:'application/json', buffer: Buffer.from('{not json')});
  const region = page.locator('.toast-region');
  await expect(region).toHaveAttribute('aria-label', 'Bildirimler');
  const toast = page.locator('.toast');
  await expect(toast.locator('.toast-message')).toHaveText('İçe aktarma başarısız: Anlık görüntü dosyası geçerli JSON değil.');
  const dismiss = toast.getByRole('button', {name:'Bildirimi kapat'});
  await expect(dismiss).toBeVisible();
  await dismiss.click();
  await expect(page.locator('.toast')).toHaveCount(0);
  await page.locator('#snapshot-import').setInputFiles({name:'broken.json', mimeType:'application/json', buffer: Buffer.from('{not json')});
  await expect(page.locator('.toast')).toHaveCount(1);
  await page.locator('.access-open').click();
  await expect(page.locator('.a11y-panel')).toBeVisible();
  await page.locator('#a11y-ui-lang').selectOption('en');
  await expect(page.locator('.toast')).toHaveCount(0);
  await expect(region).toHaveAttribute('aria-label', 'Notifications');
});

test('forced colors and reduced motion keep skeleton, toast, card empty state and offline prompt legible', async ({page}) => {
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/demo/notes.pdf', async route => {
    await gate;
    await route.continue();
  });
  await page.emulateMedia({forcedColors:'active', reducedMotion:'reduce'});
  await page.goto('./', {waitUntil:'domcontentloaded'});
  const skeleton = page.locator('#reader .pdf-skeleton-page').first();
  await expect(skeleton).toBeVisible();
  const skeletonStyle = await skeleton.evaluate(el => {
    const s = getComputedStyle(el);
    return {border:s.borderTopStyle, animation:s.animationName};
  });
  expect(skeletonStyle).toEqual({border:'dashed', animation:'none'});
  release();
  await expect(page.locator('#reader canvas.pdf-page[data-rendered=true]').first()).toBeVisible({timeout: 20000});
  await page.locator('#snapshot-import').setInputFiles({name:'broken.json', mimeType:'application/json', buffer: Buffer.from('{not json')});
  const toast = page.locator('.toast');
  await expect(toast).toHaveCount(1);
  const toastStyle = await toast.evaluate(el => {
    const s = getComputedStyle(el);
    const m = getComputedStyle(el.querySelector('.toast-message')!);
    return {border:s.borderTopStyle, animation:s.animationName, color:s.color, message:m.color};
  });
  expect(toastStyle.border).toBe('solid');
  expect(toastStyle.animation).toBe('none');
  expect(toastStyle.message).toBe(toastStyle.color);
  const dismissBox = await toast.getByRole('button', {name:'Dismiss notification'}).boundingBox();
  expect(dismissBox!.width).toBeGreaterThanOrEqual(44);
  expect(dismissBox!.height).toBeGreaterThanOrEqual(44);
  const offline = page.locator('#offline-update');
  await offline.evaluate((el: HTMLElement) => { el.hidden = false; });
  const offlineStyle = await offline.evaluate(el => {
    const s = getComputedStyle(el);
    return {border:s.borderTopStyle, transition:s.transitionDuration};
  });
  expect(offlineStyle.border).toBe('solid');
  expect(offlineStyle.transition).toBe('0s');
  const offlineBox = await offline.boundingBox();
  expect(offlineBox!.height).toBeGreaterThanOrEqual(44);
  await page.locator('#workspace-cards').click();
  await page.locator('#mine-deck').click();
  const cardStyle = await page.locator('#cards[data-empty=true] .flashcard').evaluate(el => getComputedStyle(el).borderTopStyle);
  expect(cardStyle).toBe('dashed');
});

test('graph panel reports loading, empty critical points and CSV status', async ({page}) => {
  await page.addInitScript(() => {
    const NativeWorker = window.Worker;
    let released = false;
    let sendPending: (() => void) | null = null;
    window.addEventListener('release-graph-analysis', () => {
      released = true;
      sendPending?.();
      sendPending = null;
    });
    window.Worker = class DelayedWorker extends NativeWorker {
      postMessage(message: any, transfer?: any) {
        const data = message as {source?: unknown} | null;
        if (data && typeof data === 'object' && 'source' in data) {
          const send = () => {
            if (transfer) super.postMessage(message, transfer);
            else super.postMessage(message);
          };
          if (released) send();
          else sendPending = send;
          return;
        }
        if (transfer) super.postMessage(message, transfer);
        else super.postMessage(message);
      }
    } as any;
  });
  await page.goto('./');
  await page.keyboard.press('m');
  const loading = page.locator('#graph-loading');
  const area = page.locator('#graph-panel .plot-area');
  await expect(loading).toHaveText('Updating graph…');
  await expect(loading).toBeVisible();
  await expect(area).toHaveAttribute('aria-busy', 'true');
  const spinner = await loading.evaluate(el => getComputedStyle(el, '::before').animationName);
  expect(spinner).toBe('loading-spin');
  await page.evaluate(() => window.dispatchEvent(new Event('release-graph-analysis')));
  await expect(page.locator('#graph-value')).toContainText('f(x)', {timeout: 15000});
  await expect(loading).toBeEmpty();
  await expect(area).toHaveAttribute('aria-busy', 'false');
  await expect(page.locator('#graph-error')).toBeHidden();
  await page.getByText('Function, bounds and CSV settings').click();
  await page.locator('#graph-f').fill('2');
  await page.locator('#graph-f').press('Enter');
  await expect(page.locator('#graph-summary')).toContainText('No detected critical points in this view.', {timeout: 15000});
  await expect(page.locator('#graph-summary')).toHaveAttribute('data-empty', 'true');
  await expect(page.locator('#graph-points-empty')).toBeVisible();
  await expect(page.locator('#graph-points-empty')).toHaveText('No critical points to jump to.');
  await expect(page.locator('#graph-points li')).toHaveCount(0);
  await expect(page.locator('#graph-error')).toBeHidden();
  await page.locator('#graph-csv').setInputFiles({name:'bad.csv', mimeType:'text/csv', buffer: Buffer.from('x,y\n0,1\n1,oops')});
  await expect(page.locator('#graph-error')).toBeVisible();
  await expect(page.locator('#graph-error')).toHaveText('Unable to read CSV.');
  const failure = page.locator('.toast', {hasText:'CSV import failed.'});
  await expect(failure).toHaveCount(1);
  await expect(failure.locator('.toast-message')).not.toHaveAttribute('role', 'status');
  await page.locator('#graph-csv').setInputFiles({name:'good.csv', mimeType:'text/csv', buffer: Buffer.from('x,y\n0,1\n1,-1')});
  await expect(page.locator('#graph-value')).toContainText('f(x)', {timeout: 15000});
  await expect(page.locator('#graph-error')).toBeHidden();
  await expect(page.locator('#graph-points')).toContainText('root');
  const success = page.locator('.toast', {hasText:'CSV loaded — 2 points.'});
  await expect(success).toHaveCount(1);
  await expect(success.locator('.toast-message')).toHaveAttribute('role', 'status');
});

test('offline update prompt is reachable by keyboard with a visible focus ring', async ({page}) => {
  await page.goto('./');
  const offline = page.locator('#offline-update');
  await expect(offline).toBeHidden();
  await offline.evaluate((el: HTMLElement) => { el.hidden = false; });
  let reached = false;
  for (let i = 0; i < 80; i++) {
    await page.keyboard.press('Tab');
    if (await offline.evaluate(el => el === document.activeElement)) { reached = true; break; }
  }
  expect(reached).toBe(true);
  const style = await offline.evaluate(el => {
    const s = getComputedStyle(el);
    return {outline:s.outlineStyle, width:parseFloat(s.outlineWidth)};
  });
  expect(style.outline).not.toBe('none');
  expect(style.width).toBeGreaterThan(0);
  const box = await offline.boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(44);
});

test('keyboard-only flow reaches cards, lecture, graph and Turkish Access with visible focus', async ({page}) => {
  await page.goto('./');
  await expect(page.locator('#reader canvas.pdf-page[data-rendered=true]').first()).toBeVisible({timeout: 20000});
  const focusSelector = async (selector: string) => {
    for (let i = 0; i < 80; i++) {
      await page.keyboard.press('Tab');
      if (await page.evaluate(sel => document.activeElement?.matches(sel) ?? false, selector)) return;
    }
    throw new Error(`Tab navigation did not reach ${selector}`);
  };
  const focusStyle = () => page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return null;
    const s = getComputedStyle(el);
    return {outline:s.outlineStyle, width:parseFloat(s.outlineWidth)};
  });
  await focusSelector('#workspace-cards');
  let focus = await focusStyle();
  expect(focus?.outline).not.toBe('none');
  expect(focus?.width).toBeGreaterThan(0);
  await page.keyboard.press('Enter');
  await expect(page.locator('#cards')).toBeVisible();
  await focusSelector('#sample-deck');
  await page.keyboard.press('Enter');
  await page.keyboard.press('f');
  await expect(page.locator('.flashcard')).toBeVisible();
  await focusSelector('.tab[data-tab="Lecture"]');
  await page.keyboard.press('Enter');
  await expect(page.locator('#lecture')).toBeVisible();
  await page.keyboard.press('f');
  await expect(page.locator('video.lesson')).toHaveJSProperty('paused', false);
  await page.keyboard.press('f');
  await expect(page.locator('video.lesson')).toHaveJSProperty('paused', true);
  await page.keyboard.press('m');
  await expect(page.locator('#graph-value')).toContainText('f(x)', {timeout: 15000});
  await page.keyboard.press('End');
  await expect(page.locator('#graph-value')).toContainText('x = 4.000');
  await page.keyboard.press('Space');
  await expect(page.locator('#graph-stop')).toBeEnabled();
  await page.keyboard.press('Space');
  await expect(page.locator('#graph-stop')).toBeDisabled();
  await page.keyboard.press('m');
  await expect(page.locator('#graph-panel')).toBeHidden();
  await focusSelector('.access-open');
  focus = await focusStyle();
  expect(focus?.outline).not.toBe('none');
  await page.keyboard.press('Enter');
  const panel = page.locator('#a11y-panel');
  await expect(panel).toBeVisible();
  await focusSelector('#a11y-ui-lang');
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('html')).toHaveAttribute('lang', 'tr');
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(page.locator('.access-open')).toBeFocused();
});
