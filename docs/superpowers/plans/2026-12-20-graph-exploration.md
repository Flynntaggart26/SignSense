# SignSense • Sesli ve Dokunsal Grafik Keşfi Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Öğrencinin bir veya iki eğriyi ses, dokunma, klavye, isteğe bağlı baş takibi ve metinle keşfedip çalışmasına kayıpsız dönmesini sağlamak.

**Architecture:** Tek mod yöneticisi etkin girişlerin sahibini belirler. Grafik modülü ayrı bir Worker’da analiz yapar ve çizim, ses, dokunma ve metin için aynı örnekleri paylaşır. Baş açısı bağımsız bir adaptörden gelir ve okumanın sayfa komutlarıyla karışmaz.

**Tech Stack:** Mevcut TypeScript, Vite, Vitest, Playwright, axe, MediaPipe Tasks Vision, yeni mathjs, Canvas 2D, Web Audio, Pointer Events, Vibration API.

**Spec:** [Grafik keşfi tasarım ve kabul belgesi](../specs/2026-12-20-graph-exploration.md)

## Global Constraints

- Başlangıç modu READING_MODE. Grafik modunda hiçbir giriş okuma sayfasını değiştiremez.
- Mevcut dosyaları taşıma veya yeniden adlandırma. Yeni üretim modüllerini src/graph/ altında tut.
- Kullanıcının açık eylemi olmadan kamera, mikrofon, ses veya titreşim başlatma. Harici çalışma zamanı isteği, telemetri ve kalıcı kullanıcı verisi yok.
- Grafik sesini yalnız Web Audio API ile üret. Pan aralığı [−1,+1], frekans aralığı [220,880] Hz, otomatik tarama süresi 3500 ms.
- Kamera, stereo çıkış ve titreşim olmadan da tüm grafik bilgilerine klavye ve metinle erişilebilmeli.
- Mevcut İngilizce arayüzü koru. Türkçe kullanım ve sunum rehberi ekle.

## Review Focus

1. T1 • Grafik açıkken sayfa komutu sızması veya çıkınca çift sayfa geçilmesi.
2. T3 • Asimptotun kök sanılması ya da işaret değiştirmeyen köklerin atlanması.
3. T5 • Hızlı taramada kritik noktanın atlanması, hareketsizken tekrar veya çıkıştan sonra ses.
4. T6 • Baş kalibrasyonunda titreme, gecikmiş veri ve asimetrik X aralığında yön hatası.
5. T8 • Space tuşunun hem tek anahtarı hem oynatmayı çalıştırması veya diyalogda odak kaybı.

---

## Uygulama öncesi dosya haritası

| Sorumluluk | Yeni kaynaklar, src/graph/ altında | Mevcut bağlantı |
|---|---|---|
| Mod ve yaşam döngüsü | mode.ts | src/main.ts, src/study.ts, src/access.ts |
| İfade, CSV ve analiz | types.ts, expressions.ts, csv.ts, mathAnalyzer.ts, analysis.worker.ts, analyze.ts | package.json, package-lock.json |
| Panel | GraphModePanel.ts, canvas.ts, graph.css | src/main.ts |
| Ses ve olaylar | sonificationEngine.ts, cues.ts, playback.ts | src/sound/controller.ts, src/sound/haptics.ts |
| Baş ve adaptör | headFilter.ts, headSource.ts, face.worker.ts | scripts/assets.mjs ve public/vision/ yalnız kaynak yoksa |
| Tek anahtar | graphActions.ts | src/switch.ts, src/actions.ts |
| Doğrulama | tests/graph-* ve docs/presentation/graph-guide.md | README.md |

**Korunan alan.** src/reader.ts, src/gesture.ts, src/vision.worker.ts, src/camera.ts, ses model dosyaları ve mevcut eğitim koduna dokunma. Okuma bileşenini yeniden mount etme. Yeni bağımlılıklar yalnız mathjs ve gerekiyorsa doğrulanmış yerel yüz modeli. Matematik motorunu ilk grafik açılışında yükle.

**Başlangıç.** git status -sb, git log -1 --oneline ve git grep -inE 'yaw|headPose|FaceLandmarker|headTilt' -- src tests ile hedef sürümü kaydet. Yeni codex/graph-exploration dalı kullan. npm ci, npm test, npm run build ve npx playwright test sonuçlarını kaydet. Üretim testlerinin ayrı SOUND_BASE koşulunu T9’da uygula. Mevcut testleri silme veya gevşetme.

**Test düzeni.** Her dosyada Vitest veya Playwright adlarını ve ilgili modülün dışa aktarımlarını içe aktar. Tarayıcı testlerinin başına test.beforeEach(async({page})=>{await page.goto('./');await expect(page.locator('#reader .focused').first()).toBeAttached()}) ekle. Varsayılan örnek paraboldür. Tarayıcı testleri Chromium sahte medya aygıtlarıyla çalışır. Her adımda kurulum hatasını davranış hatasından ayır. Görevler sıralı ve ayrı commit olarak ilerler. İsimleri İngilizce olan test kontrolleri arayüzün erişilebilir adlarıdır.

### Task 1: Okuma akışını koruyan mod sınırı

**Files**
- Create: src/graph/mode.ts
- Modify: src/main.ts src/study.ts src/access.ts
- Test: tests/graph-mode.spec.ts

**Interfaces**
- Consumes: Mevcut mountStudy(root:HTMLElement):(cmd:Command)=>void, shortcut, dispatchLive, #app ve #study-workspace.
- Produces: Mode="READING_MODE"|"GRAPH_MODE". installMode(root:HTMLElement):{get:()=>Mode,set:(m:Mode)=>void,read:(action:()=>void)=>void}. root.dataset.mode tek gerçek durumdur.

- [ ] **Step 1.** `tests/graph-mode.spec.ts` içinde testi yaz.

```ts
test('one owner, same reader',async({page})=>{
 const step=page.locator('#reader [aria-current=true]')
 const id=await step.getAttribute('data-passage')
 await expect(page.locator('#reader [data-passage]').nth(1)).toBeAttached()
 await page.keyboard.press('h')
 for(let i=0;i<3;i++){
   await page.keyboard.press('m')
   await expect(page.locator('#app')).toHaveAttribute('data-mode','GRAPH_MODE')
   await page.keyboard.press('ArrowDown')
   await page.locator('#graph-panel h2').focus()
   await page.keyboard.press('m')
   await expect(step).toHaveAttribute('data-passage',id!)
   await expect(page.locator('#reader mark')).toHaveCount(1)
 }
 const second=await page.locator('#reader [data-passage]').nth(1).getAttribute('data-passage')
 await page.keyboard.press('ArrowDown')
 await expect(step).toHaveAttribute('data-passage',second!)
})
```

- [ ] **Step 2.** `npx playwright test tests/graph-mode.spec.ts` çalıştır. Beklenen hata — M mod değiştirmiyor.

- [ ] **Step 3.** Varsa mevcut baş hareketi kaynağında yalnız sayfa komutunun gönderildiği sınırı read ile sar. Kaynak yoksa yapay sayfa geçişi yazma. Tüm mevcut okuma komutları ve canlı el hareketleri yalnız READING_MODE içinde kabul edilsin. Aktif olmayan modun bekleyen komutlarını at.

- [ ] **Step 4.** Üst çubukta kalıcı Graph exploration düğmesi, #graph-panel ve tabindex=-1 olan erişilebilir h2 ekle. T1 sonunda mod düğmesi, başlık ve boş durum açıklaması kullanılabilir olsun. Mevcut çalışma içeriğini hidden ve inert yap, navigasyon ve açık sensör durdurma kontrollerini erişilebilir tut. Tur, toplama, öğretim ve açık diyalog sırasında geçişi engelle. Geçişte oynayan dersi duraklat, odağı ve okuma durumunu koru.

- [ ] **Step 5.** access.ts içinde kısayol korumalarını ortaklaştır. M yalnız tek kez mod değiştirsin. Sadece çalışma alanındaki okuma komutlarını engelle. Ayarlar ve tek anahtar etkin kalsın. Çıkışta el hareketi kapısını yeniden nötr konuma al.

- [ ] **Step 6.** `npx playwright test tests/graph-mode.spec.ts` ve `npm run build` başarılı olmalı. npx playwright test tests/study.spec.ts tests/access.spec.ts tests/tour.spec.ts geçmeli. Varsa başla sayfa komutunu aynı kayıtlı giriş dizisiyle önce ve sonra karşılaştır.

- [ ] **Step 7.** Doğrulanmış değişikliği kaydet.

```sh
git add -- src/graph/mode.ts src/main.ts src/study.ts src/access.ts tests/graph-mode.spec.ts
git commit -m "Isolate graph mode from existing reader commands"
```

### Task 2: Güvenli ifade ve CSV girişi

**Files**
- Create: src/graph/types.ts src/graph/expressions.ts src/graph/csv.ts
- Modify: package.json package-lock.json
- Test: tests/graph-inputs.test.ts

**Interfaces**
- Consumes: Bir veya iki ifade ya da tek yerel CSV.
- Produces: Bounds={xMin:number,xMax:number,yMin:number,yMax:number}, XY={x:number,y:number}, Fn=(x:number)=>number|null, Source={f:string,g?:string}|{rows:XY[]}. compileCurve(s:string):Fn, parseCSV(s:string):XY[], validateBounds(b:Bounds):Bounds.

- [ ] **Step 1.** `tests/graph-inputs.test.ts` içinde testi yaz.

```ts
it('limits the mathematical language',()=>{
 expect(compileCurve('x^3 - 3*x')(2)).toBe(2)
 expect(compileCurve('1/x')(0)).toBeNull()
 expect(compileCurve('sqrt(x)')(-1)).toBeNull()
 for(const s of ['x=1','f(x)=x','[1,2]','a.b','1;2','random()','2^3^4'])
   expect(()=>compileCurve(s)).toThrow()
 expect(parseCSV('X,Y\n0,1\n2,3')).toEqual([{x:0,y:1},{x:2,y:3}])
 expect(()=>parseCSV('0,1\n0,2')).toThrow()
 expect(()=>validateBounds({xMin:1,xMax:1,yMin:0,yMax:1})).toThrow()
})
```

- [ ] **Step 2.** `npm test -- tests/graph-inputs.test.ts` çalıştır. Beklenen hata — compileCurve yok.

- [ ] **Step 3.** npm install --save-exact mathjs ile uyumlu sürümü kilitle. Girdiyi ayrıştırmadan önce 256 karakterle sınırla. Yalnız gerçek sabit, x, pi, e, parantez, + − * / ^ ve tek argümanlı sin, cos, tan, sqrt, abs, exp, log işlevlerini kabul et. AST en çok 96 düğüm, derinlik 16, üs sabit ve mutlak değeri ≤12. Diğer düğümleri derlemeden reddet. Yalnız sonlu gerçek sayı döndür.

- [ ] **Step 4.** Sonlu, artan sınırlar iste. Mutlak sınır 10⁶, minimum genişlik 10⁻⁶. CSV için en çok 1 MiB, 2–5000 veri satırı, isteğe bağlı X,Y başlığı, UTF-8, noktalı ondalık ve artan benzersiz X. Boş alan, fazladan sütun, formül ve sonsuz değerde satır numaralı hata ver.

- [ ] **Step 5.** `npm test -- tests/graph-inputs.test.ts` ve `npm run build` başarılı olmalı. Aşırı uzun ifade, x dışı değişken, BOM, eksik sütun ve ters eksen testleri ekle.

- [ ] **Step 6.** Doğrulanmış değişikliği kaydet.

```sh
git add -- src/graph/types.ts src/graph/expressions.ts src/graph/csv.ts package.json package-lock.json tests/graph-inputs.test.ts
git commit -m "Validate bounded math expressions and local coordinate data"
```

### Task 3: Kritik noktalar ve süreksizlikler

**Files**
- Create: src/graph/mathAnalyzer.ts src/graph/analysis.worker.ts src/graph/analyze.ts
- Modify: src/graph/types.ts
- Test: tests/graph-math.test.ts

**Interfaces**
- Consumes: T2 Source, Bounds, Fn ve XY.
- Produces: Curve="f"|"g". Point=XY & {kind:"root"|"min"|"max"|"intersection",curve:Curve|"both"}. Plot={bounds:Bounds,segments:Record<Curve,XY[][]>,points:Point[],notes:string[]}. analyze(s:Source,b:Bounds):Plot, sample(p:Plot,c:Curve,x:number):number|null. createAnalyzer():{run:(s:Source,b:Bounds)=>Promise<Plot>,cancel:()=>void}.

- [ ] **Step 1.** `tests/graph-math.test.ts` içinde testi yaz.

```ts
it('distinguishes poles, roots and tangencies',()=>{
 const b={xMin:-4,xMax:4,yMin:-6,yMax:12}
 const roots=(f:string)=>analyze({f},b).points.filter(p=>p.kind==='root')
 expect(roots('x^2-4').map(p=>p.x)).toEqual([-2,2])
 expect(roots('1/(x-0.123)')).toHaveLength(0)
 expect(roots('(x-0.3)^2')[0].x).toBeCloseTo(.3,5)
 expect(sample(analyze({f:'1/x'},b),'f',0)).toBeNull()
 const cross=(g:string)=>analyze({f:'x^2',g},b).points.filter(p=>p.kind==='intersection')
 expect(cross('2*x+3').map(p=>p.x)).toEqual([-1,3])
 expect(cross('0')).toHaveLength(1)
 expect(cross('x^2')).toHaveLength(0)
})
```

- [ ] **Step 2.** `npm test -- tests/graph-math.test.ts` çalıştır. Beklenen hata — analyze yok.

- [ ] **Step 3.** Worker’da 4096 eşit alt aralık ve uçları örnekle. Sonlu olmayan değerlerde parçayı ayır. Orta nokta sapması Y açıklığının %0,25’ini aşarsa en fazla 8 düzey böl. Belirsiz aralıkta çizgiyi kes, 65.536 değerlendirmede durup uyar. CSV düğümlerini aynen kullan. Parça dışında ekstrapolasyon yapma.

- [ ] **Step 4.** f, g ve fark için tam sıfırlar ve zıt işaretli aralıkları incele. En fazla 60 ikiye bölme adımı ve mutlak kalıntı ≤10⁻⁷ iste. Tek taraflı değerler ve iç noktalar sonlu olmalı. Ardışık eğimlerin yön değiştirdiği aralıklarda sayısal türev ve sınırlı minimum aramasıyla tepe, çukur ve teğet adaylarını hassaslaştır. CSV’de doğrusal kökü doğrudan hesapla. Sabit sıfır ve çakışan aralığı notes içinde tek aralık olarak açıkla.

- [ ] **Step 5.** Aynı eğri ve türde X farkı ≤10⁻⁷ × X açıklığı olanları birleştir. Farklı türleri koru. X’e göre sırala, özel noktaları örnek dizisine ekle. sample yalnız kesintisiz parça içinde doğrusal ara değer döndürsün. Her yeni çalıştırmada eski Worker’ı sonlandır, bekleyen Promise’i AbortError ile reddet. Hazır Worker için 2 saniye işlem sınırı koy.

- [ ] **Step 6.** `npm test -- tests/graph-math.test.ts` ve `npm run build` başarılı olmalı. Dört örneğin tamamını, tan(x) kutuplarını, sabit sıfırı ve CSV kırılma noktasını tasarım tablosuyla karşılaştır.

- [ ] **Step 7.** Doğrulanmış değişikliği kaydet.

```sh
git add -- src/graph/mathAnalyzer.ts src/graph/analysis.worker.ts src/graph/analyze.ts src/graph/types.ts tests/graph-math.test.ts
git commit -m "Analyze continuous segments and critical points in a worker"
```

### Task 4: Görsel ve metinsel grafik paneli

**Files**
- Create: src/graph/GraphModePanel.ts src/graph/canvas.ts src/graph/graph.css
- Modify: src/main.ts
- Test: tests/graph-panel.spec.ts

**Interfaces**
- Consumes: T1 mod durumu, T3 createAnalyzer, Plot, Curve ve sample.
- Produces: mountGraph(host:HTMLElement):{enter:()=>void,leave:()=>void,move:(x:number,source:Input)=>void}. Input="key"|"pointer"|"head"|"play"|"point". draw(canvas:HTMLCanvasElement,p:Plot,x:number,c:Curve):void.

- [ ] **Step 1.** `tests/graph-panel.spec.ts` içinde testi yaz.

```ts
test('nonvisual access and invalid edit',async({page})=>{
 await page.keyboard.press('m')
 const slider=page.getByRole('slider',{name:'X position'})
 await expect(slider).toHaveValue('0')
 await page.getByRole('button',{name:'Next point',exact:true}).click()
 await expect(slider).toHaveValue('2')
 await page.locator('#graph-f').fill('x=')
 await page.getByRole('button',{name:'Plot',exact:true}).click()
 await expect(page.locator('#graph-error')).toBeVisible()
 await expect(slider).toHaveValue('2')
 await expect(page.locator('#graph-summary')).toContainText('minimum')
})
```

- [ ] **Step 2.** `npx playwright test tests/graph-panel.spec.ts` çalıştır. Beklenen hata — X position kaydırıcısı yok.

- [ ] **Step 3.** GraphModePanel.ts içinde ilk açılışta dört hazır örnek, f/g, sınırlar, CSV, Plot, etkin eğri ve kritik nokta listesini bağla. Başlangıç X’i sıfır veya aralık ortası yap. Nokta düğmeleri mevcut X’i katı biçimde geçsin. Son başarılı Plot’u ancak yeni analiz tamamlanınca değiştir. Worker hatasını ilgili girdiye bağla.

- [ ] **Step 4.** canvas.ts içinde ResizeObserver ve cihaz piksel oranı ile yeniden boyutlandır. Eksenler, sayısal ölçek, kalın düz ve kesikli çizgi, görünür noktalar ve halka çiz. Her parça yeni path ile başlasın. Pointer koordinatından kenar boşluklarını çıkar, X’i sınırla, sürüklemede pointer capture ve pointercancel kullan.

- [ ] **Step 5.** Tek move yolunda görsel koordinatlar, örnek veya ara değer ayrımı, en yakın nokta, özet ve erişilebilir listeyi güncelle. Kaydırıcı step=any. Ok, Home/End, önceki/sonraki ve tıklama davranışlarını spec ile eşle. Sürekli konuşmayı önlemek için gecikmeli son güncelleme dahil 500 ms sınırı uygula. CSS’i #graph-panel altında sınırla.

- [ ] **Step 6.** `npx playwright test tests/graph-panel.spec.ts` ve `npm run build` başarılı olmalı. 320×640 ve masaüstünde tıklama, dokunma, yatay sürükleme, 200% metin, eğri değiştirme ve hatalı CSV sonrası konum korunmasını doğrula.

- [ ] **Step 7.** Doğrulanmış değişikliği kaydet.

```sh
git add -- src/graph/GraphModePanel.ts src/graph/canvas.ts src/graph/graph.css src/main.ts tests/graph-panel.spec.ts
git commit -m "Expose a high contrast canvas with equivalent text navigation"
```

### Task 5: Ses motoru, kritik işaretler ve tarama

**Files**
- Create: src/graph/sonificationEngine.ts src/graph/cues.ts src/graph/playback.ts tests/graph-playback.spec.ts
- Modify: src/graph/GraphModePanel.ts src/sound/controller.ts src/sound/haptics.ts
- Test: tests/graph-audio.test.ts

**Interfaces**
- Consumes: T3 Plot, Point ve sample, T4 move, ortam sesi kontrolünün active(), training(), stop() işlemleri.
- Produces: tone(b:Bounds,x:number,y:number|null):{pan:number,hz:number,wave:OscillatorType}|null. cueGate(): (points:Point[],x:number,width:number)=>Point[]. createEngine():{unlock:()=>Promise<void>,update:(t:ReturnType<typeof tone>)=>void,cue:(p:Point)=>void,level:(v:number)=>void,stop:()=>void,dispose:()=>Promise<void>}. sweepX(b:Bounds,elapsedMs:number):number.

- [ ] **Step 1.** `tests/graph-audio.test.ts` içinde testi yaz.

```ts
it('maps pitch, pan, silence and fast crossings',()=>{
 const b={xMin:-2,xMax:2,yMin:-1,yMax:1}
 expect(tone(b,-2,-1)).toEqual({pan:-1,hz:220,wave:'triangle'})
 expect(tone(b,0,0)).toEqual({pan:0,hz:440,wave:'sine'})
 expect(tone(b,2,1)?.hz).toBe(880)
 for(const y of [null,NaN,Infinity,2]) expect(tone(b,0,y)).toBeNull()
 expect(sweepX(b,1750)).toBe(0)
 expect(sweepX(b,3500)).toBe(2)
 const gate=cueGate(), p:Point[]=[{kind:'root',curve:'f',x:0,y:0}]
 gate(p,-1,4)
 expect(gate(p,.1,4)).toHaveLength(1)
 expect(gate(p,.1,4)).toHaveLength(0)
})
```

- [ ] **Step 2.** `npm test -- tests/graph-audio.test.ts` çalıştır. Beklenen hata — tone yok.

- [ ] **Step 3.** Web Audio grafiğini açık Play graph veya Enable sound eyleminde eşzamanlı oluştur veya resume et. Tek sürekli osilatör, StereoPannerNode ve ana GainNode kullan. Başlangıç kullanıcı seviyesi %20, ana kazanç üst sınırı 0,15. 12 ms yumuşatma, boşlukta 8 ms sessize geçiş, dalga türü değişiminde kısa çapraz geçiş uygula. Pan yoksa mono kullan. Çıkışta tüm düğümleri, planlı sesleri ve context’i bırak.

- [ ] **Step 4.** cues.ts içinde giriş yarıçapı X açıklığının %0,5’i, yeniden kurulma %1,5. Önceki ve yeni X arasındaki geçişleri iki yönde bul. İlk konumda sadece yakın olanları tetikle. Etkin eğri ve ortak kesişimleri al. Çakışan işaretleri tasarımdaki öncelikle tekleştir. Çok yoğun olaylarda 120 ms içinde tek işaret, tüm olaylar metin listesinde. Grafik yaşarken ortam uyarısı titreşim önceliğini korusun.

- [ ] **Step 5.** playback.ts içinde monoton zaman ve requestAnimationFrame kullan. Her Play xMin’den başlasın, 3500 ms’de xMax’ta dursun. Son nokta işaretinin bitmesine izin ver. Stop, yeni çizim, gizlenme ve mod değişimi bekleyen işi iptal etsin. Mute, düzey, titreşim ve Quiet exploration ayarları ayrı çalışsın. Mikrofon açıksa sessiz kal veya kullanıcı onayıyla Stop listening çağır. Grafiğin sesi sürerken mikrofon açılırsa önce grafiği sustur.

- [ ] **Step 6.** tests/graph-playback.spec.ts içinde Playwright saatiyle 1750 ms’de parabol X≈0, 3500 ms artı bir karede X=4, Stop sonrası sabit X doğrula. Sahte AudioContext ile etkileşim öncesi sıfır oluşturma, susturmada sıfır kazanç, çıkışta kapanma ve desteklenmeyen titreşimde kesintisiz kullanım bekle.

- [ ] **Step 7.** `npm test -- tests/graph-audio.test.ts` ve `npm run build` başarılı olmalı. npx playwright test tests/graph-playback.spec.ts tests/sound-panel.spec.ts geçmeli. OfflineAudioContext ile ses örneği üzerinde kutup aralığının sessizliğini ayrıca ölç.

- [ ] **Step 8.** Doğrulanmış değişikliği kaydet.

```sh
git add -- src/graph/sonificationEngine.ts src/graph/cues.ts src/graph/playback.ts tests/graph-playback.spec.ts src/graph/GraphModePanel.ts src/sound/controller.ts src/sound/haptics.ts tests/graph-audio.test.ts
git commit -m "Sonify bounded curves and prevent repeated cues"
```

### Task 6: Baş hareketini filtreleme ve kalibrasyon

**Files**
- Create: src/graph/headFilter.ts
- Test: tests/graph-head.test.ts

**Interfaces**
- Consumes: Derece cinsinden sağa doğru pozitif yatay açı, monoton milisaniye ve T2 Bounds.
- Produces: createHeadFilter(b:Bounds,opts:{range:number,dead:number,invert:boolean}):{calibrate:(yaw:number)=>void,move:(yaw:number|null,ms:number)=>number|null,reset:()=>void}.

- [ ] **Step 1.** `tests/graph-head.test.ts` içinde testi yaz.

```ts
it('centers and rejects jitter or stale input',()=>{
 const h=createHeadFilter({xMin:-2,xMax:8,yMin:-1,yMax:1},
   {range:20,dead:2,invert:false})
 h.calibrate(10)
 expect(h.move(11,0)).toBe(0)
 for(let i=1;i<=30;i++) h.move(30,i*40)
 expect(h.move(30,1240)).toBeCloseTo(8,2)
 expect(h.move(30,1600)).toBeNull()
 expect(h.move(30,1640)).toBeNull()
 h.calibrate(30)
 expect(h.move(30,1680)).toBe(0)
})
```

- [ ] **Step 2.** `npm test -- tests/graph-head.test.ts` çalıştır. Beklenen hata — createHeadFilter yok.

- [ ] **Step 3.** Kalibrasyonda son geçerli açıyı merkez yap ve filtreyi sıfırla. Varsayılan 20° hareket, 2° ölü bölge. Aralık 5–35°, ölü bölge 0–4° ve aralıktan küçük. Başlangıçta kalibrasyon yoksa null. dt milisaniye için α=1−exp(−dt/90) ile EMA uygula.

- [ ] **Step 4.** Fark d için t=sign(d)×clamp((abs(d)−dead)/(range−dead),0,1). Ters yön seçiliyse t işaretini çevir. Merkez c için t≥0 iken c+t×(xMax−c), aksi halde c+t×(c−xMin). Eksik veya geçersiz veri, sırasız zaman veya 250 ms üstü boşlukta reset et.

- [ ] **Step 5.** `npm test -- tests/graph-head.test.ts` ve `npm run build` başarılı olmalı. Tam sol uç, ters yön, yalnız pozitif aralık, 15/30/60 FPS benzerliği ve merkezde 100 titreme örneği için beklenen X’i karşılaştır.

- [ ] **Step 6.** Doğrulanmış değişikliği kaydet.

```sh
git add -- src/graph/headFilter.ts tests/graph-head.test.ts
git commit -m "Map calibrated horizontal head input without touching reader thresholds"
```

### Task 7: Mevcut baş kaynağını bağlama veya grafik kamerası

**Files**
- Create: src/graph/headSource.ts src/graph/face.worker.ts tests/graph-head-source.test.ts public/vision/face_landmarker.task public/vision/face-NOTICE.md
- Modify: scripts/assets.mjs src/main.ts src/graph/GraphModePanel.ts
- Test: tests/graph-head-source.spec.ts

**Interfaces**
- Consumes: T1 Mode, T6 filtre ve T4 move. Mevcut bir yatay kaynak bulunursa onun sözleşmesine dönüştür.
- Produces: HeadFrame={yaw:number|null,at:number}. HeadSource={subscribe:(fn:(frame:HeadFrame)=>void)=>()=>void}. createFaceSource():HeadSource yalnız bağımsız kamera gerekiyorsa. Bağlantıyı kesme işlemi idempotent olmalı.

- [ ] **Step 1.** `tests/graph-head-source.spec.ts` içinde testi yaz.

```ts
test('denial leaves manual navigation intact',async({page})=>{
 await page.evaluate(()=>{
   navigator.mediaDevices.getUserMedia=async()=>{
     throw new DOMException('Denied','NotAllowedError')
   }
 })
 await page.keyboard.press('m')
 await page.getByRole('button',{name:'Enable head control'}).click()
 await expect(page.locator('#graph-head-status')).toContainText('Camera unavailable')
 const x=page.getByRole('slider',{name:'X position'})
 await x.press('ArrowRight')
 expect(Number(await x.inputValue())).toBeCloseTo(.08,6)
 await page.locator('#graph-panel h2').focus()
 await page.keyboard.press('m')
 await expect(page.locator('#reader')).toBeVisible()
})
```

- [ ] **Step 2.** `npx playwright test tests/graph-head-source.spec.ts` çalıştır. Beklenen hata — baş kontrolü yok.

- [ ] **Step 3.** Ön kontrol başka sürümde yatay veri bulduysa aynı kamerayı paylaş, face.worker.ts, model, NOTICE ve assets.mjs adımlarını ve git add yollarını çıkar. Red testini paylaşılan kaynağın izin reddiyle yürüt. Yalnız dikey olay varsa bunu yaw sayma. Tek kameranın sahibi açıkça belirlenemiyorsa ikinci akış açma.

- [ ] **Step 4.** Mevcut 8973b0e için scripts/assets.mjs ile resmî Face Landmarker dosyasının sabit sürümünü, lisansını ve SHA-256 özetini doğrula. Yerel vision paketini kullanan ayrı klasik Worker’da VIDEO, numFaces=2 ve outputFacialTransformationMatrixes=true kullan. Tek yüz varsa 4×4 matrisin ileri yönünü yatay düzleme izdüşür, atan2 ile yaw derecesi üret. Satır/sütun düzenini ve aynalama işaretini bilinen ±20° matrisleriyle doğrula. Bir seferde tek ImageBitmap, finally içinde close.

- [ ] **Step 5.** Kamera yalnız Enable head control ile video:true, audio:false açılır. El takibi veya mikrofon açıksa önce kullanıcıya seçim ver. C ve Calibrate yalnız son 250 ms’de alınmış güvenilir tek yüzle çalışsın. 250 ms yeni veri yoksa zamanlayıcı sesi kessin. Yeniden kalibrasyon gereksinimini yaz. Grafik çıkışı, pagehide, gizlenme, track sonu, geç izin ve hata yollarında edinilen tüm kaynakları bırak.

- [ ] **Step 6.** tests/graph-head-source.test.ts içinde sahte kaynak ile merkez, tek yüz kaybı, ikinci yüz, sağ-sol, geciken izin ve çıkış sonrası mesajı sınayıp tek abonelik, sıfır sayfa komutu, kapatılan track ve sıfır artakalan Worker bekle.

- [ ] **Step 7.** `npx playwright test tests/graph-head-source.spec.ts` ve `npm run build` başarılı olmalı. npm test -- tests/graph-head-source.test.ts ve npx playwright test tests/camera-runtime.spec.ts geçmeli. Gerçek yön testi yapılmadıysa bunu açıkça işaretle.

- [ ] **Step 8.** Doğrulanmış değişikliği kaydet.

```sh
git add -- src/graph/headSource.ts src/graph/face.worker.ts tests/graph-head-source.test.ts public/vision/face_landmarker.task public/vision/face-NOTICE.md scripts/assets.mjs src/main.ts src/graph/GraphModePanel.ts tests/graph-head-source.spec.ts
git commit -m "Connect optional graph head input behind a separate adapter"
```

### Task 8: Tek anahtar, kısayollar ve erişilebilirlik

**Files**
- Create: src/graph/graphActions.ts tests/graph-a11y.spec.ts
- Modify: src/switch.ts src/actions.ts src/access.ts src/graph/GraphModePanel.ts
- Test: tests/graph-switch.spec.ts

**Interfaces**
- Consumes: Mevcut Action, available(root), #switch-choice, T1 geçişi ve T4–T7 paneli.
- Produces: graphActions(root:HTMLElement,level:"main"|"points"|"settings"|"examples"):Action[]. Varsayılan okuma listesi korunur, More choices üzerinden giriş yapılır.

- [ ] **Step 1.** `tests/graph-switch.spec.ts` içinde testi yaz.

```ts
test('one Space has one owner',async({page})=>{
 await page.clock.install()
 await page.keyboard.press('m')
 await page.getByRole('button',{name:'Start switch control',exact:true}).click()
 const choice=page.locator('#switch-choice')
 await expect(choice).toHaveText('Next point')
 await page.keyboard.press('Space')
 await expect(page.getByRole('slider',{name:'X position'})).toHaveValue('2')
 await page.clock.runFor(4000)
 await expect(page.getByRole('slider',{name:'X position'})).toHaveValue('2')
 await expect(choice).toBeFocused()
})
```

- [ ] **Step 2.** `npx playwright test tests/graph-switch.spec.ts` çalıştır. Beklenen hata — tarayıcı grafik eylemlerini sunmuyor.

- [ ] **Step 3.** Tek anahtar panelini gizlenen okuma içeriğinin dışındaki ortak alanda tut. Ana sıra Next point, Play graph veya Stop, Points, Settings, Reading, Pause. Points içinde önceki, sonraki, f/g ve liste. Settings içinde örnekler, ses, titreşim ve kalibrasyon alt menüleri. Her sayfa en çok altı eylem, Back ve Pause dahil. Kamera ve ses açmak için ayrı açık seçim gerekiyor.

- [ ] **Step 4.** Space için mevcut capture dinleyicisinin önceliğini koru. Grafik işleyicisi defaultPrevented veya switchActive ise Space işlemesin. M, C ve oklar giriş alanında veya kapatılmış kısayollarda yakalanmasın. Manuel müdahale, modal açma ve sekme kaybında hareket sahipliğini bırak.

- [ ] **Step 5.** tests/graph-a11y.spec.ts içinde axe ile normal, yüksek kontrast ve 320 px görünümü tara. Sıfır ihlal ve yatay taşma, form içinde m/c yazılması, odaklı düğmede Space ile tek eylem, Shift+ok hassas adımı, çıkışta odağın geri dönmesi ve tek anahtarla Reading’e ulaşma bekle.

- [ ] **Step 6.** `npx playwright test tests/graph-switch.spec.ts` ve `npm run build` başarılı olmalı. npx playwright test tests/graph-a11y.spec.ts tests/switch.spec.ts tests/access-audit.spec.ts geçmeli. Ekran okuyucuda sürekli tarama ve kritik olay duyurularını ayrıca dinle.

- [ ] **Step 7.** Doğrulanmış değişikliği kaydet.

```sh
git add -- src/graph/graphActions.ts tests/graph-a11y.spec.ts src/switch.ts src/actions.ts src/access.ts src/graph/GraphModePanel.ts tests/graph-switch.spec.ts
git commit -m "Keep switch scanning and native controls in charge of their keys"
```

### Task 9: Üretim regresyonu ve üniversite demosu

**Files**
- Create: docs/presentation/graph-guide.md tests/graph-offline.spec.ts
- Modify: README.md playwright.sound.config.ts
- Test: tests/graph-regression.spec.ts

**Interfaces**
- Consumes: T1–T8, mevcut PW_PORT, SOUND_BASE, prepareOffline ve demo materyalleri.
- Produces: Türkçe tuş tablosu, doğrulama kaydı ve üretim testi. Yeni bir uygulama arayüzü ekleme.

- [ ] **Step 1.** `tests/graph-regression.spec.ts` içinde testi yaz.

```ts
test('same lesson, no autoplay after return',async({page})=>{
 await page.locator('[data-tab=Lecture]').click()
 const video=page.locator('video.lesson')
 await video.evaluate(async v=>{
   const media=v as HTMLVideoElement
   media.muted=true
   await media.play()
 })
 await page.keyboard.press('m')
 await expect(page.locator('#app')).toHaveAttribute('data-mode','GRAPH_MODE')
 await expect(video).toHaveJSProperty('paused',true)
 const time=await video.evaluate(v=>(v as HTMLVideoElement).currentTime)
 await page.keyboard.press('m')
 await expect(video).toHaveJSProperty('paused',true)
 expect(await video.evaluate(v=>(v as HTMLVideoElement).currentTime)).toBeCloseTo(time,1)
})
```

- [ ] **Step 2.** `npx playwright test tests/graph-regression.spec.ts` çalıştır. Beklenen hata — mevcut davranış doğruysa bu koruma testi yeşil olabilir. Testin grafiğe gerçekten girdiğini de doğrula.

- [ ] **Step 3.** Aynı test dosyasında 20 giriş/çıkış, gezinme, seçili kart yüzü, PDF konumu, kamera reddi, gizlenme, iptal ve gecikmiş Worker dönüşünü doğrula. Çıkışta etkin ses, kamera track’i, zamanlayıcı ve grafik Worker sayısı sıfır olmalı. Tek okuma komutu bir kez uygulanmalı.

- [ ] **Step 4.** playwright.sound.config.ts testMatch alanına yalnız graph-offline.spec.ts üretim testini de ekle. Normal koşuda SOUND_BASE yoksa bu dosyayı açıklamayla atla. Üretimde önbelleği hazırla, kontrolü service worker’a geçir, offline yeniden yükle. İlk kez grafik aç, dört örneği çalıştır, yerel yüz modeli yolunu kontrol et. Dış istek, CSV, fonksiyon veya kare yüklemesi sıfır olmalı. /signsense/ alt yolunda da tekrar et.

- [ ] **Step 5.** graph-guide.md içinde üç temiz oturumda 60 saniyelik demo kaydı tut. 0–10 s pasaj işaretle ve M, 10–25 s parabolü çal, 25–40 s iki kök ve minimumu tek tek seç, 40–50 s kesişim örneği, 50–60 s M ve aynı pasaja dönüş. Beklenen ve ölçülen değerler ile emülasyon ve fiziksel testleri ayır. README.md bağlantısını ekle.

- [ ] **Step 6.** `npx playwright test tests/graph-regression.spec.ts` ve `npm run build` başarılı olmalı. npm test, npx playwright test ve PowerShell’de $env:SOUND_BASE="http://127.0.0.1:5342/"; npx playwright test -c playwright.sound.config.ts çalıştır. Üretim testinde grafik dosyasının gerçekten koştuğunu doğrula.

- [ ] **Step 7.** Doğrulanmış değişikliği kaydet.

```sh
git add -- docs/presentation/graph-guide.md tests/graph-offline.spec.ts README.md playwright.sound.config.ts tests/graph-regression.spec.ts
git commit -m "Verify graph isolation offline and document the accessible demo"
```

## Son kabul ve raporlama

- [ ] Dört örnek için beklenen ve hesaplanan kritik noktaları yan yana kaydet. Basit örneklerde X hatası en fazla 10⁻⁵. Örneklemeli sayısal analizi cebirsel ispat olarak tanıtma.
- [ ] Pan uçları, 220/440/880 Hz, 3500 ms ± bir çizim karesi, işaret sıralaması, boşlukta sessizlik ve kapanışta kaynak bırakmayı ölç. Sahte titreşim çağrısı fiziksel titreşimi kanıtlamaz.
- [ ] Fiziksel kulaklık, mono hoparlör, gerçek baş hareketi, titreşimli telefon, NVDA/VoiceOver ve donanım anahtarını ayrı satırlarda raporla. Yapılmayan deneye “test edilmedi” yaz.
- [ ] Mevcut başla sayfa değiştirme başka bir sürümdeyse o sürümde önce/sonra doğrulama tamamlanana kadar uyumluluk iddiasını açık tut. Kod incelemesinde mevcut okuyucu ve kamera dosyalarını başlangıç commit’i ile karşılaştır.
