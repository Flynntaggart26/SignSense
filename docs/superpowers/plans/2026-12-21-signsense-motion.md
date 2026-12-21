# Kişiye uyarlanabilen sayfa kontrolü Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Öğrenci kendi hareket aralığı ve bekleme süresini seçip gerçek sayfayı değiştirmeden prova yapabilir.

**Architecture:** Okuma denetiminde şu an baş için 12 derece, bakış için 0,09 ve her iki yöntem için 700 ms sabit. Eşik ve bekleme kararını saf bir işleve taşı. Mevcut kamera kaynağını ve nötr pozisyona dönüş kuralını koru.

**Tech Stack:** TypeScript, Vite, Vitest, Playwright, Chromium, axe-core.

**Spec:** [docs/superpowers/specs/2026-12-21-signsense-motion.md](../specs/2026-12-21-signsense-motion.md)

## Global Constraints

- Mevcut TypeScript ve Vite yapısını koru. Yeni paket, sunucu, harici istek veya telemetri ekleme.
- Yeni tercihler yalnızca açık sekmenin belleğinde yaşar. Ses, görüntü ve belge içeriğini kaydetme.
- Mevcut İngilizce arayüzü koru. Yeni kontroller klavye ile çalışır, görünür odak taşır ve 320 CSS pikselde yatay sayfa kaydırması gerektirmez.
- Hassasiyet profilleri “Small movement” 7° / 0,06, “Standard” 12° / 0,09, “Large movement” 18° / 0,14. Başlangıç Standard. Bekleme seçenekleri 500, 700 ve 1100 ms. Başlangıç 700 ms.
- Komuttan sonra eşik büyüklüğünün %55’inden küçük harekette kesintisiz 350 ms kalmak gerekir. Geçersiz kare veya 350 ms üstü boşluk beklemeyi keser. 1000 ms üstü takip kaybı kalibrasyonu geçersiz kılar.
- Prova varsayılan olarak kapalıdır. Prova, ayar veya yön değişince yeniden kalibrasyon gerekir. Prova sırasında sayfa, kart ve seçili pasaj değişmez. Grafik kontrol ayarları bağımsızdır.

## Review Focus

- R1 · Baş ve göz eşikleri birbirine karışmaz.
- R2 · Süre eşiğinin tam üzerinde bir komut çıkar, hareketi sürdürmek tekrar üretmez.
- R3 · Nötr süre dolmadan ikinci komut oluşmaz.
- R4 · Kayıp kare veya yön değiştirme eski beklemeyi devralmaz.
- R5 · Prova tamamlandığında gerçek sayfaya kendiliğinden geçilmez.

## Dosya haritası

- `src/motionGate.ts` — Birimlerden bağımsız bekleme ve nötrleşme.
- `src/readingFace.ts` — Tercihler, kalibrasyon ve prova geri bildirimi.
- `src/studio.css` — Mobil kontrol sırası.
- `tests/motion-gate.test.ts` — Sınır değerleri.
- `tests/reading-face.test.ts` — Prova ve gerçek yönlendirme.

---

### Task 1: Ayarları ve bekleme kurallarını ayır

**Files:**
- Create: `src/motionGate.ts`
- Test: `tests/motion-gate.test.ts`

**Interfaces:**
- Consumes: `delta` kalibrasyon merkezinden yönü düzeltilmiş fark, `at` monoton milisaniye.
- Produces: `threshold(method:'tilt'|'gaze',profile:'small'|'standard'|'large'):number` ve `makeGate(limit:number,hold:500|700|1100):{step(delta:number|null,at:number):'next'|'back'|null,reset():void}`.

- [ ] **Step 1: R1–R4 için başarısız testleri yaz**

```ts
import {it,expect} from 'vitest';
import {makeGate,threshold} from '../src/motionGate';
it('R1 distinct units',()=>{
 for(const [p,t,g] of [['small',7,.06],['standard',12,.09],['large',18,.14]] as const){
  expect(threshold('tilt',p)).toBe(t);expect(threshold('gaze',p)).toBe(g);
 }
});
it('R2 R3 one step per hold, then rearm',()=>{
 const gate=makeGate(12,700),step=gate.step;
 expect([0,350,699].map(t=>step(-12,t))).toEqual([null,null,null]);
 expect(step(-12,700)).toBe('next');
 for(const t of [900,1200,1500])expect(step(-12,t)).toBeNull();
 step(0,1600);step(0,1949);
 for(const t of [1950,2300,2650])expect(step(13,t)).toBeNull();
 step(0,2700);step(0,3050);step(12,3100);step(12,3450);
 expect(step(12,3800)).toBe('back');
});
it('R4 gaps and reversal discard prior dwell',()=>{
 const {step}=makeGate(7,500);
 step(-8,0);step(-8,250);step(null,300);expect(step(-8,500)).toBeNull();
 expect(step(-8,900)).toBeNull();step(8,1100);expect(step(8,1400)).toBeNull();
 expect(step(8,1600)).toBe('back');
});
```

- [ ] **Step 2: Başlangıç hatasını doğrula**

Run: `npm test -- tests/motion-gate.test.ts`

Expected: FAIL — `motionGate` bulunamaz.

- [ ] **Step 3:** `src/motionGate.ts` içinde `threshold` için şartnamedeki iki sütunlu tabloyu uygula.

- [ ] **Step 4:** `makeGate` içinde adayı yalnız aynı yönün aralıksız süresine göre üret. Negatif next, pozitif back. Null ve sonlu olmayan fark beklemeyi temizler. `reset` başlangıç durumuna döner.

- [ ] **Step 5: Testleri yeniden çalıştır**

Run: `npm test -- tests/motion-gate.test.ts`

Expected: PASS — Üç test, iki yöntem, üç profil ve sınır süreleri doğru.

- [ ] **Step 6: Değişiklikleri kaydet**

```bash
git add src/motionGate.ts tests/motion-gate.test.ts
git commit -m "Isolate configurable motion dwell and neutral rearming"
```

### Task 2: Prova ve kişisel ayarları okumaya bağla

**Files:**
- Modify: `src/readingFace.ts`
- Modify: `src/studio.css`
- Test: `tests/reading-face.test.ts`

**Interfaces:**
- Consumes: Task 1 `threshold` ve `makeGate`, mevcut testteki `emit(frame:HeadFrame)` ve `mountReadingFace`.
- Produces: `mountReadingFace(host:HTMLElement,navigate:(direction:'next'|'back')=>void):{stop:()=>void,active:()=>boolean}` değişmez.

- [ ] **Step 1: R5 ve kalibrasyon kaybı için başarısız testleri yaz**

```ts
it('R5 practice never navigates and exiting requires calibration',async()=>{
 const host=document.createElement('div'),go=vi.fn(),api=mountReadingFace(host,go);
 const click=(id:string)=>host.querySelector<HTMLButtonElement>('#'+id)!.click();
 const choose=(id:string,v:string)=>{const el=host.querySelector<HTMLSelectElement>('#'+id)!;
 el.value=v;el.dispatchEvent(new Event('change'))};
 let at=0;const clock=vi.spyOn(performance,'now').mockImplementation(()=>at);
 const feed=(pitch:number,n:number)=>{for(let i=0;i<n;i++)emit({at:at+=100,pitch,yaw:0})};
 try{
  choose('motion-profile','small');choose('motion-hold','500');click('motion-practice');
  click('motion-start');await Promise.resolve();feed(0,5);click('motion-calibrate');feed(-8,6);
  expect(host.querySelector('[role=status]')!.textContent).toContain('Practice: next');
  click('motion-practice');feed(-8,10);expect(go).not.toHaveBeenCalled();
  feed(0,10);click('motion-calibrate');feed(-8,6);expect(go).toHaveBeenCalledTimes(1);
  at+=1100;feed(0,6);feed(8,8);expect(go).toHaveBeenCalledTimes(1);
 }finally{api.stop();clock.mockRestore()}
});
```

- [ ] **Step 2: Başlangıç hatasını doğrula**

Run: `npm test -- tests/reading-face.test.ts`

Expected: FAIL — `#motion-profile` yok.

- [ ] **Step 3:** `src/readingFace.ts` içinde `#motion-profile`, `#motion-hold` etiketli seçimlerini ve `#motion-practice` onay kutusunu ekle. Mevcut yöntem, yön ve yeni tercih değişimlerini aynı sıfırlama işlevine yönlendir. Seçim değişimi kamerayı açmaz.

- [ ] **Step 4:** Eski aday ve süre hesaplarını kaldır. Kalibrasyon sonrası `step` çağır. Eksik karede `step(null,frame.at)` kullan. Mevcut 1000 ms kayıp ve görünürlük denetimini koru. Prova komutunda yalnız mevcut durum alanına “Practice: next” veya “Practice: back” yaz.

- [ ] **Step 5:** `src/studio.css` içinde 620 piksel altında seçenekleri tek sütuna geçir. `tests/desk-navigation.spec.ts` içindeki mevcut baş ve bakış testlerini varsayılanlarla koru.

- [ ] **Step 6: Testleri yeniden çalıştır**

Run: `npm test -- tests/reading-face.test.ts`

Expected: PASS — Prova sıfır, yeniden kalibrasyon sonrası bir gezinme. Eski iki yöntem testi geçer.

- [ ] **Step 7: Değişiklikleri kaydet**

```bash
git add src/readingFace.ts src/studio.css tests/reading-face.test.ts
git commit -m "Let students rehearse and tune page turns locally"
```

## Son doğrulama

- [ ] `npm test` — yeni testler dahil sıfır hata. Mevcut koşullu atlamaları raporla.
- [ ] `npm run build` — tip denetimi ve üretim derlemesi çıkış kodu 0.
- [ ] `npx playwright test --workers=1 --timeout=150000` — sıfır hata. Üretim koşullu testleri ayrıca çalıştır.
- [ ] PowerShell ile `$env:SOUND_BASE="http://127.0.0.1:5542/signsense/"; npx playwright test --config=playwright.sound.config.ts` — boş portta çevrimdışı ve gizlilik testleri geçer.
- [ ] İzinli bir denemede kullanıcının seçtiği profille beş ileri, beş geri hareket yaptır. İstenmeyen ve kaçırılan adımları ayrı say. Standard ile aynı görevde karşılaştır. Kişisel görüntü kaydetme.

