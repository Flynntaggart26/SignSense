# Grafiğin erişilebilir anlatımı Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Öğrenci grafiğin yükseldiği ve düştüğü aralıkları ekran okuyucuyla öğrenir, ardından istediği kritik noktaya gider.

**Architecture:** Mevcut Plot çıktısını kullanarak kısa bir metin üret. Kullanıcı açıklamayı açtığında taramayı durdur ve odağı açıklamaya taşı. Eğriye ilişkin yorumlar yalnız görünür örnekleri kapsar.

**Tech Stack:** TypeScript, Vite, Vitest, Playwright, Chromium, axe-core.

**Spec:** [docs/superpowers/specs/2026-12-21-signsense-graph-guide.md](../specs/2026-12-21-signsense-graph-guide.md)

## Global Constraints

- Mevcut TypeScript ve Vite yapısını koru. Yeni paket, sunucu, harici istek veya telemetri ekleme.
- Yeni tercihler yalnızca açık sekmenin belleğinde yaşar. Ses, görüntü ve belge içeriğini kaydetme.
- Mevcut İngilizce arayüzü koru. Yeni kontroller klavye ile çalışır, görünür odak taşır ve 320 CSS pikselde yatay sayfa kaydırması gerektirmez.
- Yalnız etkin eğriyi ve ortak kesişimleri kullan. Ayrı segmentler, sonlu olmayan veya pencere dışı değerler aralığı keser.
- Y farkı toleransı 1e-8 × max(1, yMax − yMin). Aynı yönleri birleştir. Koordinatları üç ondalık göster, eksi sıfırı sıfır yap. İlk 8 aralık ve toplam sayı görünür.
- Başlık “Graph overview”. “Approximate · Visible samples only” uyarısı görünür. Yeni TTS oturumu veya otomatik konuşma başlatma.

## Review Focus

- R1 · Parabolde düşüş ve yükseliş ayrı, kökler sıralı olmalı.
- R2 · Boşluğun iki yanında aynı yön olsa da aralıklar birleşmez.
- R3 · Sabit CSV, görünüm dışı değerler ve boş veri yanlış trend üretmez.
- R4 · Etkin eğri değişince yalnız ilgili noktalar ve ortak kesişimler görünür.
- R5 · Özeti açmak taramayı durdurur. Hatalı formül son geçerli özeti korur.

## Dosya haritası

- `src/graph/overview.ts` — Saf aralık analizi.
- `src/graph/overviewPanel.ts` — Metin ve liste.
- `src/graph/GraphModePanel.ts` — İmleç ve oynatma.
- `src/studio.ts` — Panel yerleşimi.
- `src/studio.css` — Odak ve liste stilleri.
- `tests/graph-overview.test.ts` — Sayısal örnekler.
- `tests/graph-overview.spec.ts` — Klavye ve odak.

---

### Task 1: Görünen örneklerden aralık üret

**Files:**
- Create: `src/graph/overview.ts`
- Test: `tests/graph-overview.test.ts`

**Interfaces:**
- Consumes: `Plot, Curve, Point` tipleri `src/graph/types.ts` içinden.
- Produces: `type Run={from:number,to:number,direction:'rising'|'falling'|'flat'}` ve `describePlot(plot:Plot,curve:Curve):{runs:Run[],total:number,points:Point[]}`.

- [ ] **Step 1: R1–R4 için başarısız testleri yaz**

```ts
import {it,expect} from 'vitest';
import {describePlot} from '../src/graph/overview';
import {analyze} from '../src/graph/mathAnalyzer';
import type {Plot} from '../src/graph/types';
const bounds={xMin:-4,xMax:4,yMin:-6,yMax:12};
const p=analyze({f:'x^2-4'},bounds);
it('R1 parabola',()=>{
 const d=describePlot(p,'f');
 expect(d.runs.map(r=>r.direction)).toEqual(['falling','rising']);
 expect(d.points.filter(x=>x.kind==='root').map(x=>Math.round(x.x))).toEqual([-2,2]);
});
it('R2 gaps',()=>{
 const segments={f:[[{x:-2,y:0},{x:-1,y:1}],[{x:1,y:2},{x:2,y:3}]],g:[]};
 expect(describePlot({...p,segments},'f').runs.map(r=>[r.from,r.to])).toEqual([[-2,-1],[1,2]]);
});
it('R3 flat, clipped, empty and capped',()=>{
 const csv=analyze({rows:[{x:0,y:1},{x:1,y:1}]},bounds);
 expect(describePlot(csv,'f').runs[0].direction).toBe('flat');
 const make=(ys:number[]):Plot=>({...csv,segments:{f:[ys.map((y,i)=>({x:i/4,y}))],g:[]}});
 for(const ys of [[],[1,13,2],[1,NaN,2]])expect(describePlot(make(ys),'f').total).toBe(0);
 const d=describePlot(make([0,1,0,1,0,1,0,1,0,1]),'f');
 expect(d.total).toBe(9);expect(d.runs).toHaveLength(8);
});
it('R4 filters f while keeping intersections',()=>{
 const d=describePlot(analyze({f:'x^2',g:'2*x+3'},bounds),'g');
 expect(d.points.some(x=>x.curve==='f')).toBe(false);
 expect(d.points.filter(x=>x.kind==='intersection')).toHaveLength(2);
});
```

- [ ] **Step 2: Başlangıç hatasını doğrula**

Run: `npm test -- tests/graph-overview.test.ts`

Expected: FAIL — `overview` henüz yok.

- [ ] **Step 3:** `src/graph/overview.ts` içinde `describePlot` tanımla. Her segmentte, iki ucu da pencere içinde olan ardışık çiftlerde Δy ile yönü belirle. Segment sonunda veya geçersiz çiftte açık aralığı bitir. Yuvarlama yalnız gösterimde yapılır.

- [ ] **Step 4:** Noktaları pencereye ve `curve` veya `both` değerine göre süz. Kopyayı artan X ile sırala. Aralık sayısını kesmeden önce hesapla ve ilk sekizi döndür.

- [ ] **Step 5: Testleri yeniden çalıştır**

Run: `npm test -- tests/graph-overview.test.ts`

Expected: PASS — Parabol, parçalı, CSV, 9 aralık ve iki eğri doğrulanır.

- [ ] **Step 6: Değişiklikleri kaydet**

```bash
git add src/graph/overview.ts tests/graph-overview.test.ts
git commit -m "Derive graph overviews without bridging gaps"
```

### Task 2: Özetten kritik noktaya git

**Files:**
- Create: `src/graph/overviewPanel.ts`
- Modify: `src/graph/GraphModePanel.ts`
- Modify: `src/studio.ts`
- Modify: `src/studio.css`
- Test: `tests/graph-overview.spec.ts`

**Interfaces:**
- Consumes: Task 1 `describePlot`, mevcut `move(x:number,source:Input):void` ve `stopTransient():void`.
- Produces: `mountOverview(host:HTMLElement,stop:()=>void,jump:(x:number)=>void):{update:(plot:Plot,curve:Curve)=>void}`.

- [ ] **Step 1: R5 ve klavye erişimi için başarısız testleri yaz**

```ts
import {test,expect} from '@playwright/test';
test('R5 explain, preserve, jump',async({page})=>{
 await page.goto('./');await page.keyboard.press('m');
 await expect(page.locator('#graph-value')).toContainText('f(x)',{timeout:15000});
 await page.click('#graph-play');await page.click('#overview-open');
 await expect(page.locator('#graph-stop')).toBeDisabled();
 const body=page.locator('#overview-body');
 await expect(body).toBeFocused();await expect(body).toContainText('falling');
 await expect(body).toContainText('rising');const before=await body.innerText();
 await page.locator('.graph-form summary').click();
 await page.fill('#graph-f','x +');await page.click('#graph-plot');
 await expect(page.locator('#graph-error')).toBeVisible();expect(await body.innerText()).toBe(before);
 await body.getByRole('button',{name:'Root at x -2.000'}).press('Enter');
 await expect(page.locator('#graph-x')).toBeFocused();
 expect(Number(await page.inputValue('#graph-x'))).toBeCloseTo(-2,3);
});
```

- [ ] **Step 2: Başlangıç hatasını doğrula**

Run: `npx playwright test tests/graph-overview.spec.ts --workers=1 --timeout=150000`

Expected: FAIL — `#overview-open` yok.

- [ ] **Step 3:** `src/graph/overviewPanel.ts` içinde `mountOverview` oluştur. `#overview-open` için `aria-expanded`, `aria-controls` ekle. `#overview-body` için `tabindex=-1` ve başlık bağlantısı kullan. Açarken `stop()` çağır. Escape ile kapatıp odağı düğmeye ver.

- [ ] **Step 4:** `update` içinde `textContent` ile “falling from -4.000 to 0.000” biçiminde aralıkları yaz. Boşsa “No continuous samples in view” göster. Her nokta için “Root at x -2.000” biçiminde tür ve X içeren düğme oluştur. Aynı yerdeki farklı türleri koru.

- [ ] **Step 5:** GraphModePanel.ts içinde #overview bölümünü #graph-summary arkasına bağla. src/studio.ts içinde .plot-area taşıma listesine aynı sırada ekle. jump önce move(x,'point'), sonra slider.focus() çağırır. Son başarılı yüklemede ve eğri değişiminde update çağır. İmleç hareketi ve geçersiz girdide listeyi değiştirme.

- [ ] **Step 6:** `src/studio.css` içinde listeyi tek sütunda sardır, düğmeleri en az 44 CSS piksel yüksek yap.

- [ ] **Step 7: Testleri yeniden çalıştır**

Run: `npx playwright test tests/graph-overview.spec.ts --workers=1 --timeout=150000`

Expected: PASS — Tarama durur, açıklama korunur, Enter köke gider ve odak kaydırıcıya döner.

- [ ] **Step 8: Değişiklikleri kaydet**

```bash
git add src/graph/overviewPanel.ts src/graph/GraphModePanel.ts src/studio.ts src/studio.css tests/graph-overview.spec.ts
git commit -m "Expose graph overview and keyboard point navigation"
```

## Son doğrulama

- [ ] `npm test` — yeni testler dahil sıfır hata. Mevcut koşullu atlamaları raporla.
- [ ] `npm run build` — tip denetimi ve üretim derlemesi çıkış kodu 0.
- [ ] `npx playwright test --workers=1 --timeout=150000` — sıfır hata. Üretim koşullu testleri ayrıca çalıştır.
- [ ] PowerShell ile `$env:SOUND_BASE="http://127.0.0.1:5542/signsense/"; npx playwright test --config=playwright.sound.config.ts` — boş portta çevrimdışı ve gizlilik testleri geçer.
- [ ] Öğrencinin ekrana bakmadan parabolün yön değiştirdiği noktayı söyleyip sol köke gitmesini iste. NVDA veya VoiceOver ile odak sırasını ve eşzamanlı ses olmadığını kontrol et. Sentetik testleri gerçek kullanıcı sonucu olarak sunma.

