# Ders sırasında görsel ses uyarıları Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** İşitme engelli öğrenci, açıkça izin verdiğinde PDF okurken veya kart çözerken çevre sesi uyarılarını görür ve mikrofonu aynı ekrandan kapatır.

**Architecture:** Bugün Study desk düğmesi closeAlerts üzerinden dinlemeyi bitiriyor. Varsayılanı koru ve yalnız Listening durumunda ayrı bir “Study with alerts” eylemi sun. Mevcut uyarı bileşenini ve mikrofon oturumunu taşı, ikinci bir dinleyici oluşturma.

**Tech Stack:** TypeScript, Vite, Vitest, Playwright, Chromium, axe-core.

**Spec:** [docs/superpowers/specs/2026-12-21-signsense-alerts.md](../specs/2026-12-21-signsense-alerts.md)

## Global Constraints

- Mevcut TypeScript ve Vite yapısını koru. Yeni paket, sunucu, harici istek veya telemetri ekleme.
- Yeni tercihler yalnızca açık sekmenin belleğinde yaşar. Ses, görüntü ve belge içeriğini kaydetme.
- Mevcut İngilizce arayüzü koru. Yeni kontroller klavye ile çalışır, görünür odak taşır ve 320 CSS pikselde yatay sayfa kaydırması gerektirmez.
- Yalnızca PDF ve Cards desteklenir. Sekme gizlenince, sayfa kapanınca, grafik, ders videosu, sesli okuma, kamera, demo veya tek anahtar taraması başlarken dinleme durur. Kendiliğinden yeniden başlatma yok.
- Deneysel canlı tanımaya açık onay gerekir. Alarm yalnız simülasyondur. Arayüzde “Experimental · May miss sounds” görünür. Gece koruması veya güvenlik garantisi verme.
- Sabit şeritte “Listening”, “Stop listening” ve “Alert settings” bulunur. Uyarıda renk, simge ve yazı birlikte kullanılır. Odak zorla taşınmaz.

## Review Focus

- R1 · İzin beklenirken veya simülasyonda dersle dinleme başlatılamaz.
- R2 · PDF ile kartlar arasında geçiş bir mikrofon akışı kullanır.
- R3 · Uyarı geldiğinde seçili pasajı ve klavye odağını koru.
- R4 · Durma veya kesintiden sonra gecikmiş sonuç eski şeridi diriltemez.
- R5 · Çakışan araç veya gizlenen sekme mikrofonu kapatır ve geri dönmek yeniden izin istemez.

## Dosya haritası

- `src/sound/studySession.ts` — Saf oturum geçişleri ve geçersizleştirme.
- `src/sound/controller.ts` — Yakalama kimliği ve durum yayını.
- `src/sound/studyStrip.ts` — Şerit, durum, durdurma ve aynı uyarı düğümlerinin taşınması.
- `src/sound/studyStrip.css` — Mobil ve yüksek kontrast yerleşimi.
- `src/desk.ts` — Açık geçişle standart dönüşü ayırma.
- `src/main.ts` — Mevcut denetleyiciyi bağlama.
- `tests/study-session.test.ts` — Durum sözleşmesi.
- `tests/study-strip.spec.ts` — Sahte mikrofon ve gerçek arayüz.

---

### Task 1: Oturum geçişlerini tek yerde doğrula

**Files:**
- Create: `src/sound/studySession.ts`
- Modify: `src/sound/controller.ts`
- Test: `tests/study-session.test.ts`

**Interfaces:**
- Consumes: `State` ve `Capture` tipleri `src/sound/capture.ts`, `Hit` tipi `src/sound/events.ts`.
- Produces: `createStudySession(): {begin():number, state(id:number,s:State):void, pin():boolean, pinned():boolean, accepts(id:number):boolean, end():void}`. `mountSoundController` mevcut dönüş nesnesine `session: ReturnType<typeof createStudySession>` ekler.

- [ ] **Step 1: R1 ve R4 için başarısız testleri yaz**

```ts
import {it,expect} from 'vitest';
import {createStudySession} from '../src/sound/studySession';
it('R1 only a live stream can be pinned',()=>{
 const s=createStudySession(); expect(s.pin()).toBe(false);
 const id=s.begin();
 for(const v of ['permission','loading','warming'] as const){s.state(id,v);expect(s.pin()).toBe(false)}
 s.state(id,'listening');expect(s.pin()).toBe(true);
});
it('R4 late hits and callbacks cannot rearm',()=>{
 for(const v of ['stopped','error','interrupted'] as const){
  const s=createStudySession(),id=s.begin();s.state(id,'listening');s.pin();
  s.state(id,v);s.state(id,'listening');
  expect(s.accepts(id)).toBe(false);expect(s.pinned()).toBe(false);
  const next=s.begin();s.state(next,'listening');s.state(id,'error');
  expect(s.accepts(next)).toBe(true);s.end();expect(s.accepts(next)).toBe(false);
 }
});
```

- [ ] **Step 2: Başlangıç hatasını doğrula**

Run: `npm test -- tests/study-session.test.ts`

Expected: FAIL — `studySession` modülü henüz yok.

- [ ] **Step 3:** `src/sound/studySession.ts` içinde artan kimlik ve tek etkin oturum tut. `begin` loading ile başlar. `pin` yalnız etkin listening oturumunda true döner. `accepts` yalnız güncel listening kimliğini kabul eder. Terminal durum ve `end` kimliği siler.

- [ ] **Step 4:** `src/sound/controller.ts` içinde mevcut izin denetimlerinden sonra `begin` çağır. `listen` geri çağrılarını güncel kimlikle sınırla. `state` güncellemesini mevcut `status` yayınından önce yap. `stop` eski yakalamayı kapatırken terminal durumu bir kez yayınlasın. Simülasyonu bu yola bağlama.

- [ ] **Step 5: Testleri yeniden çalıştır**

Run: `npm test -- tests/study-session.test.ts`

Expected: PASS — Bekleme, kesinti ve eski oturum örneklerinin tamamı geçer.

- [ ] **Step 6: Değişiklikleri kaydet**

```bash
git add src/sound/studySession.ts src/sound/controller.ts tests/study-session.test.ts
git commit -m "Guard live sound sessions against stale results"
```

### Task 2: Ders üstünde tek mikrofonlu uyarı şeridi

**Files:**
- Create: `src/sound/studyStrip.ts`
- Create: `src/sound/studyStrip.css`
- Modify: `src/main.ts`
- Modify: `src/desk.ts`
- Test: `tests/study-strip.spec.ts`

**Interfaces:**
- Consumes: Task 1 `session`, mevcut `soundController.stop():void`, `installMic(page:Page):Promise<void>` ve `sound-capture-state` olayı.
- Produces: `mountStudyStrip(root:HTMLElement, controller:ReturnType<typeof mountSoundController>, enter:()=>void, settings:()=>void):void`.

- [ ] **Step 1: R2, R3 ve R5 için başarısız testleri yaz**

```ts
import {test,expect} from '@playwright/test';
import {installMic} from './fixtures/sound-stream';
for(const exit of ['#graph-mode-toggle','#workspace-lecture','#switch-start','#demo-start','#camera-start','#voice-play','hidden','#strip-stop']){
 test('R2 R3 R5 '+exit,async({page})=>{
  await installMic(page);
  await page.addInitScript(()=>{
    const send=Worker.prototype.postMessage;
    Worker.prototype.postMessage=function(message,options){
      if(message?.type==='pcm-port') Reflect.set(window,'testHit',()=>this.dispatchEvent(
        new MessageEvent('message',{data:{type:'hit',session:message.session,hit:{kind:'bell',at:performance.now()}}})
      ));
      return Reflect.apply(send,this,options===undefined?[message]:[message,options]);
    } as Worker['postMessage'];
  });
  await page.goto('./');await page.click('#sound-open');
  await expect(page.locator('#study-with-alerts')).toBeDisabled();
  await page.check('#sound-dev-trial');await page.click('#sound-start');
  await expect(page.locator('#sound-state')).toHaveText('Listening',{timeout:120000});
  await page.click('#study-with-alerts');await page.click('#workspace-cards');await page.click('#workspace-pdf');
  const p=page.locator('#reader [aria-current=true]');await p.focus();
  const id=await p.getAttribute('data-passage');
  await expect(page.locator('#study-strip #sound-alert')).toHaveCount(1);
  await page.evaluate(()=>Reflect.get(window,'testHit')());
  await expect(page.locator('#study-strip #sound-alert')).toBeVisible();
  await expect(p).toBeFocused();await expect(p).toHaveAttribute('data-passage',id!);
  if(exit==='#camera-start')await page.click('#assist-details summary');
  if(exit==='#voice-play')await page.click('#read-aloud');
  if(exit==='hidden')await page.evaluate(()=>{Object.defineProperty(document,'hidden',{value:true});document.dispatchEvent(new Event('visibilitychange'))});
  else await page.locator(exit).dispatchEvent('click');
  await expect(page.locator('#study-strip')).toBeHidden();
  await expect(page.locator('#sound-stop')).toBeDisabled();
  expect(await page.evaluate(()=>Reflect.get(window,'micCalls'))).toBe(1);
 });
}
```

- [ ] **Step 2: Başlangıç hatasını doğrula**

Run: `npx playwright test tests/study-strip.spec.ts --workers=1 --timeout=150000`

Expected: FAIL — `#study-with-alerts` bulunamaz.

- [ ] **Step 3:** `src/main.ts` içinde `mountDesk(app,dispatch,soundController)` çağır. `src/desk.ts` imzasına `controller:ReturnType<typeof mountSoundController>` ekle. `enter` yalnız `session.pin()` başarılıysa ayarları gizleyip `sync()` çağırır. `settings` aynı akışı koruyarak ses alanını açar. Normal Study desk dönüşü durdurmaya devam eder.

- [ ] **Step 4:** `src/desk.ts` içindeki `mountDesk` sonunda `mountStudyStrip(app,controller,enter,settings)` çağır. `src/sound/studyStrip.ts` içinde `#study-with-alerts` düğmesini durum yayınıyla etkinleştir. `#study-strip` öğesini `.workspace-top` önüne koy. `#sound-alert` ve `#sound-repeat` düğümlerini önceki yerlerine geri taşımak için yer tutucu kullan. `#strip-stop` ile durdur. Kesintiyi `#study-status` üzerinden bildir.

- [ ] **Step 5:** Çakışan düğmelerin click olayında yakalama aşamasında ve `graph-toggle`, `visibilitychange`, `pagehide` olaylarında durdur. `#motion-start` ve `#graph-head-enable` dahil. `#sound-open` ve `#strip-settings` aynı ayarlara tek kez gider. Gösterilen öğeleri `#study-strip` içinde tut, `#strip-stop` sonrası odağı mevcut çalışma alanına döndür. Şerit kapalıyken müdahale etme. `#sound-open` ile ayarlara dönüldüğünde düğümleri iade et.

- [ ] **Step 6:** `studyStrip.css` dosyasını şerit modülünden yükle. Şeridi belgeyi örtmeden üstte tut. 320 pikselde düğmeleri alt satıra geçir ve uyarı metnini sar.

- [ ] **Step 7: Testleri yeniden çalıştır**

Run: `npx playwright test tests/study-strip.spec.ts --workers=1 --timeout=150000`

Expected: PASS — Her çıkışta tek mikrofon çağrısı, pasif durdurma ve gizli şerit.

- [ ] **Step 8: Değişiklikleri kaydet**

```bash
git add src/sound/studyStrip.ts src/sound/studyStrip.css src/main.ts src/desk.ts tests/study-strip.spec.ts
git commit -m "Offer explicit visual sound monitoring while studying"
```

## Son doğrulama

- [ ] `npm test` — yeni testler dahil sıfır hata. Mevcut koşullu atlamaları raporla.
- [ ] `npm run build` — tip denetimi ve üretim derlemesi çıkış kodu 0.
- [ ] `npx playwright test --workers=1 --timeout=150000` — sıfır hata. Üretim koşullu testleri ayrıca çalıştır.
- [ ] PowerShell ile `$env:SOUND_BASE="http://127.0.0.1:5542/signsense/"; npx playwright test --config=playwright.sound.config.ts` — boş portta çevrimdışı ve gizlilik testleri geçer.
- [ ] Öğrenciye simülasyon etiketiyle bir kapı zili göster. Metindeki yerini kaybetmeden türü söylemesini ve mikrofonu tek eylemle kapatmasını iste. Sonucu görev başarısı olarak kaydet. Canlı doğruluk ölçümüyle karıştırma.

