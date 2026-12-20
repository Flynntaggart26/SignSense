# SignSense • Ortam sesleri Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Öğrenci ders çalışırken görsel ve isteğe bağlı dokunsal uyarılar alabilsin.

**Architecture:** Mikrofon bir AudioWorklet üzerinden yalnız yerel Worker’a veri sağlar. Sınıflandırma ve olay süzme ayrı çalışır. Uygulama yalnız olayları ve çalışma durumunu alır.

**Tech Stack:** TypeScript, Vite, Web Audio, AudioWorklet, Web Worker, YAMNet, ONNX Runtime Web, Vitest, Playwright, IndexedDB.

**Spec:** [Ortam sesleri tasarım belgesi](../specs/2026-12-20-sound-alerts.md)

## Global Constraints

- SignSense çalışma akışı mikrofonsuz kullanılabilir kalacak. Kamera ve ses izinleri bağımsız olacak.
- Yalnız HTTPS veya localhost üzerinde, görünür sayfada, açık kullanıcı eylemiyle dinle. Kendiliğinden yeniden başlatma.
- Ses, spektrogram, ses vektörü ve olay geçmişini ağ üzerinden gönderme. Telemetri, bulut çıkarımı ve ham ses kaydı yok.
- Kalıcı depolama yalnız sürümlü uygulama dosyaları ve açıkça kaydedilen kişisel profiller için kullanılacak.
- Yanıp sönen ekran, sınırsız titreşim, yalnız renkle iletişim ve otomatik odak değişimi yok.
- Arayüz mevcut uygulamayla uyumlu İngilizce olacak. Üniversite sunum notları Türkçe olacak.
- Yangın veya duman alarmı benzeri ses uyarısı yalnız yardımcı ve deneysel. Uyandırma, acil durum algılama veya güvenlik garantisi yok.

## Review Focus

1. A1 • Uzun süren tek ses veya üst üste iki ses bildirim yağmuruna dönüşmemeli.
2. A2 • Desteklenmeyen titreşim görsel uyarıyı engellememeli.
3. A3 • Eksik veya hatalı model gerçek sonuç üretiyormuş gibi görünmemeli.
4. A4 • Durdurma sonrası geç kalan izin veya çıkarım yeni dinleme başlatmamalı.
5. A6 • Yarım kalan çevrimdışı güncelleme son çalışan sürümü bozmamalı.

---

## Dosya haritası ve yürütme

Başlangıç 5bb0da1. Önce npm ci, npm test, npm run build ve npx playwright test ile başlangıç durumunu kaydet. A1 events.ts olay kuralları, A2 panel.ts arayüz, A3 model.ts sayısal doğrulama, A4 capture.ts yakalama, A5 controller.ts entegrasyon, A6 çevrimdışı dağıtım, A7 değerlendirme. Kaynaklar src/sound altındadır. [İkinci plan](2026-12-20-personal-sounds.md) yalnız A1–A6 tamamlandıktan sonra başlar. İlk plan tek başına genel sesleri ve simülasyonu sağlar.

Yeni bir codex/ dalında çalış. Ana uygulamanın dili İngilizce. Yollar depo köküne göre. Her test bloğunda gerekli dışa aktarımları ilgili modülden al. Birim testlerinde vitest, tarayıcı testlerinde @playwright/test kullan. Tarayıcı testleri aksi belirtilmedikçe page.goto('./') ile başlar. Boş test portunu PW_PORT üzerinden seç. Gerçek mikrofon açma. Kırmızı adımda beklenen davranış dışında bir kurulum hatası varsa önce ortamı düzelt. Her görev sonunda yalnız belirtilen dosyaları ekle.

### Task 1: A1 • Etiket ve olay kuralları

**Files**
- Create: src/sound/events.ts src/sound/catalog.ts
- Test: tests/sound-events.test.ts

**Interfaces**
- Consumes: Tasarım tablosundaki sayısal sınıflar, zaman için monoton milisaniye.
- Produces: Kind = "bell"|"knock"|"phone"|"alarm"|"personal", Hit={kind:Kind,at:number}, detector(enabled:Kind[]):(scores:Float32Array,at:number,personal?:number)=>Hit[]. catalog.ts içinde catalog:Record<Kind,{title:string,pattern:number[],color:string}>.

- [ ] **Step 1.** `tests/sound-events.test.ts` içinde şu testi yaz.

```ts
it('sustained and concurrent',()=>{
 const step=detector(['alarm','bell'])
 const x=new Float32Array(521)
 x[349]=x[394]=0.9
 expect(step(x,0)).toEqual([])
 expect(step(x,480).map(h=>h.kind)).toEqual(['alarm','bell'])
 for(let i=2;i<32;i++) expect(step(x,i*480)).toEqual([])
})
it('does not bridge lost frames',()=>{
 const step=detector(['bell']), x=new Float32Array(521)
 x[349]=1
 step(x,0)
 expect(step(x,1500)).toEqual([])
})
```

- [ ] **Step 2.** `npm test -- tests/sound-events.test.ts` çalıştır. Beklenen ilk hata — detector yok.

- [ ] **Step 3.** catalog.ts içinde tasarım tablosunu sabit tut. Vurgu renkleri sırasıyla #1556a3, #69379b, #00665c, #8b1a22, #885000.

- [ ] **Step 4.** events.ts içinde kategori başına üçlü pencere, aktif kilit ve yeniden kurma zamanını tut. Tasarım eşiklerini uygula. 720 ms üstü boşlukta ardışık kanıtı sıfırla. Sırasız, yanlış boyutlu veya sonlu olmayan dizileri reddet. Kişisel skor ikinci plana kadar yok. Deneysel alarm ve diğer kategorilerin yayın durumu A7 gelene dek varsayılan kapalı. A5–A6 otomasyonunda yalnız test derlemesinde kategori aç.

- [ ] **Step 5.** `npm test -- tests/sound-events.test.ts` ve `npm run build` başarılı olmalı. Aynı dosyada 0,80 tek vuruş, üç düşük skor sonrası bekleme ve devre dışı kategori sınırlarını doğrula.

- [ ] **Step 6.** Değişikliği kaydet.

```sh
git add -- src/sound/events.ts src/sound/catalog.ts tests/sound-events.test.ts
git commit -m "Gate local sound events and suppress repeats"
```

### Task 2: A2 • Sessiz örnek ve erişilebilir uyarı

**Files**
- Create: src/sound/panel.ts src/sound/panel.css src/sound/haptics.ts
- Modify: src/main.ts src/switch.ts
- Test: tests/sound-panel.spec.ts

**Interfaces**
- Consumes: A1 Hit ve catalog, mevcut #app ve switch seçim yüzeyi.
- Produces: mountSound(root:HTMLElement):SoundPanel. SoundPanel={show:(hit:Hit,simulated:boolean)=>void,state:(s:State)=>void,clear:()=>void}. State = "off"|"loading"|"permission"|"warming"|"listening"|"stopped"|"error".

- [ ] **Step 1.** `tests/sound-panel.spec.ts` içinde şu testi yaz.

```ts
test('no vibration and no microphone',async({page})=>{
 await page.addInitScript(()=>{
   Reflect.set(window,'micCalls',0)
   Object.defineProperty(navigator,'vibrate',{value:undefined})
   navigator.mediaDevices.getUserMedia=async()=>{Reflect.set(window,'micCalls',1);throw Error('unexpected mic')}
 })
 await page.goto('./')
 await page.getByRole('button',{name:'Sound alerts',exact:true}).click()
 const b=page.getByRole('button',{name:'Try an alert'})
 await b.click()
 await expect(page.locator('#sound-alert')).toContainText('Simulation')
 await expect(page.locator('#sound-alert')).toContainText('Possible doorbell')
 await expect(page.getByText('Visual alerts only')).toBeVisible()
 await expect(b).toBeFocused()
 expect(await page.evaluate(()=>Reflect.get(window,'micCalls'))).toBe(0)
})
```

- [ ] **Step 2.** `npx playwright test tests/sound-panel.spec.ts` çalıştır. Beklenen ilk hata — Sound alerts bulunamıyor.

- [ ] **Step 3.** panel.ts içindeki tek paneli main.ts ile gerçek #app içine bağla. Örnek alt ağacına ekleme. Durum, kategori, örnek seçimi ve geçmiş kullan. İlk örnek bell. Simülasyonda deneysel ve kişisel türler de denenebilir. Canlı başlatma A5’e kadar kapalı.

- [ ] **Step 4.** panel.css ve haptics.ts ile 44 px hedefler, sabit kenarlık, özgün SVG, anlamlı metin, tek duyuru ve tasarımdaki desenleri uygula. Olağan olayda role=status, alarmda tek role=alert. Titreşim varsayılan kapalı. Destek yoksa, false veya hata dönerse görsel yol sürsün. Durdur, kapat ve gizlenmede vibrate(0) çağrısını korumalı yap.

- [ ] **Step 5.** Uyarıyı otomatik kapatma. Açık yerel dialog varsa uyarı kontrollerini erişilebilir etkin kapsama al. Switch menüsüne Sound alerts, Dismiss ve Stop listening ekle. Altı seçenek sınırını ve Pause eylemini koru. Başlatma yalnız açık onay ekranından.

- [ ] **Step 6.** `npx playwright test tests/sound-panel.spec.ts` ve `npm run build` başarılı olmalı. 320 px, azaltılmış hareket, titreşim false ve zorunlu renkleri dene.

- [ ] **Step 7.** Değişikliği kaydet.

```sh
git add -- src/sound/panel.ts src/sound/panel.css src/sound/haptics.ts src/main.ts src/switch.ts tests/sound-panel.spec.ts
git commit -m "Add accessible sound simulations and optional haptics"
```

### Task 3: A3 • Gerçek model ve referans eşleşmesi

**Files**
- Create: tools/sound/export.py tools/sound/requirements.txt scripts/sound-assets.mjs public/sound/ tests/fixtures/sound-reference.json src/sound/model.ts
- Modify: package.json package-lock.json
- Test: tests/sound-model.spec.ts

**Interfaces**
- Consumes: Resmî YAMNet kodu, ağırlıkları ve 521 sınıflı CSV. Girdi Float32Array(15600).
- Produces: model.ts içinde openModel(base:URL):Promise<{infer:(pcm:Float32Array)=>Promise<{scores:Float32Array,embedding:Float32Array}>,close:()=>Promise<void>}>. Testler Vite geliştirme sunucusunda modülü içe aktarır.

- [ ] **Step 1.** `tests/sound-model.spec.ts` içinde şu testi yaz.

```ts
test('matches reference and rejects corrupt manifest',async({page})=>{
 await page.goto('./')
 const result=await page.evaluate(async()=>{
   const path='./src/sound/model.ts'
   const {openModel}=await import(path)
   const m=await openModel(new URL('./sound/',document.baseURI))
   const r=await m.infer(new Float32Array(15600))
   await m.close()
   return [r.scores.length,r.embedding.length]
 })
 expect(result).toEqual([521,1024])
 await page.route('**/sound/manifest.json',r=>r.fulfill({json:{version:0}}))
 await expect(page.evaluate(async()=>{
   const path='./src/sound/model.ts'
   return (await import(path)).openModel(new URL('./sound/',document.baseURI))
 })).rejects.toThrow()
})
```

- [ ] **Step 2.** `npx playwright test tests/sound-model.spec.ts` çalıştır. Beklenen ilk hata — model modülü bulunamıyor.

- [ ] **Step 3.** tools/sound altında ayrı Python ortamı kullan. Resmî YAMNet kaynak revizyonunu, ağırlık sürümünü, SHA-256 özetlerini, kullanım ve dağıtım izinlerini public/sound/NOTICE.md içinde doğrula. TensorFlow, tf2onnx, numpy ve onnxruntime sürümlerini çalışan denemeden sonra sabitle. Dağıtım izni yoksa ağırlığı yayımlama.

- [ ] **Step 4.** export.py ile sabit [1,15600] girdi grafiği kur. 96 adet 400 örneklik periyodik Hann pencereyi 160 örnek adımla çıkar. 512 noktalı gerçek/imaginer DFT sabit matrisleriyle büyüklüğü al, TensorFlow’un 125–7500 Hz aralıklı 64 mel filtresini ve log(mel+0.001) uygula. Resmî yamnet(features,params) katmanlarına doğrulanmış ağırlıkları aktar. [1,521] scores ve [1,1024] embedding çıktılarını ONNX olarak dışa aktar.

- [ ] **Step 5.** Sessizlik, tek darbe ve 440 Hz sentetik sinüs için resmî tam modelin ilk çerçeve çıktılarını JSON olarak üret. Bağımsız referansı dönüştürülmüş modelden türetme. Testte her skor için mutlak hata ≤0,001 ve sıfır olmayan temsiller için kosinüs ≥0,999 iste. Eşik aşılırsa canlı mod kapalı kalsın.

- [ ] **Step 6.** onnxruntime-web paketini sabitle. npm run prepare:sound komutunu scripts/sound-assets.mjs dosyasına bağla. Eşleşen WASM ve yükleyicileri, model ve etiketleri göreli sound/ yoluna yerleştir. manifest.json sürüm, dosya boyutu, özet ve etiket eşleşmelerini kapsasın. model.ts içinde her açılışta doğrula, tek iş parçacıklı WASM kullan, öğeleri kimlik ve boyut üzerinden kontrol et. CDN kullanma.

- [ ] **Step 7.** `npx playwright test tests/sound-model.spec.ts` ve `npm run build` başarılı olmalı. python tools/sound/export.py ve npm run prepare:sound ile yeniden üret. Üç örnek de tolerans içinde olmalı. Lisans ve model eşleşmesi sağlanmadan canlı desteği ilan etme.

- [ ] **Step 8.** Değişikliği kaydet.

```sh
git add -- tools/sound/export.py tools/sound/requirements.txt scripts/sound-assets.mjs public/sound/ tests/fixtures/sound-reference.json src/sound/model.ts package.json package-lock.json tests/sound-model.spec.ts
git commit -m "Verify a local YAMNet export against reference outputs"
```

### Task 4: A4 • Mikrofon yaşam döngüsü ve sinyal hattı

**Files**
- Create: src/sound/capture.ts src/sound/audio.worklet.js src/sound/inference.worker.ts src/sound/windows.ts tests/sound-windows.test.ts
- Test: tests/sound-capture.test.ts

**Interfaces**
- Consumes: A1 detector ve A3 openModel. Worker mesajları oturum kimliği içerir.
- Produces: capture.ts içinde listen(enabled:Kind[],emit:(hit:Hit)=>void,state:(s:State)=>void,devices:Pick<MediaDevices,"getUserMedia">=navigator.mediaDevices):{ready:Promise<void>,stop:()=>void}. windows.ts içinde windows(push:(pcm:Float32Array,firstSample:number)=>void):(block:Float32Array)=>void.

- [ ] **Step 1.** `tests/sound-capture.test.ts` içinde şu testi yaz. Step 3’teki test sahtelerini ilk çalıştırmadan önce kur.

```ts
// @vitest-environment jsdom
it('late permission releases the track',async()=>{
 const stop=vi.fn(), emit=vi.fn(), state=vi.fn()
 let grant!:(s:MediaStream)=>void
 const media={getUserMedia:vi.fn(()=>new Promise<MediaStream>(r=>grant=r))}
 const session=listen(['bell'],emit,state,media)
 await vi.waitFor(()=>expect(media.getUserMedia).toHaveBeenCalledOnce())
 session.stop()
 grant({getTracks:()=>[{stop}]} as unknown as MediaStream)
 await session.ready
 expect(stop).toHaveBeenCalledOnce()
 expect(emit).not.toHaveBeenCalled()
 expect(state).not.toHaveBeenCalledWith('listening')
})
```

- [ ] **Step 2.** `npm test -- tests/sound-capture.test.ts` çalıştır. Beklenen ilk hata — listen tanımsız.

- [ ] **Step 3.** Geç izin testinde vi.stubGlobal ile AudioContext ve Worker için hazır yanıtı döndüren sahteleri kur. Gerçek izin kullanma. Ayrı pencere testinde 23.280 örneği düzensiz bloklarla gönder. Tam iki pencere, başlangıçlar [0,7680] ve pencere boyu 15600 bekle.

- [ ] **Step 4.** Start tıklamasında 16 kHz AudioContext oluştur ve resume çağır. Gerçek context.sampleRate farklıysa desteklenmiyor göster. Kaynak düğümünden context hızına tarayıcı dönüştürsün. Model hazır olunca video:false, audio için channelCount:1, echoCancellation, noiseSuppression ve autoGainControl için ideal false iste. Desteklenen ayarları denetle.

- [ ] **Step 5.** Worklet’in mono çıkışını sessiz tut. MessageChannel ile PCM verisini doğrudan Worker’a aktar. Halka tampon ve tek bekleyen en yeni pencereyi kullan. Transfer kredisiyle kuyruk taşmasını sınırla. Örnek sayacında kopma olursa pencereyi sıfırla. Zamanı pencere sonundan türet. Sonuç 1000 ms’den eski ise at. İlk taze sonuçtan önce listening gösterme.

- [ ] **Step 6.** stop işlemini tekrarlanabilir yap. Oturum kimliğini önce geçersizleştir, tüm track, port, Worker, zamanlayıcı ve context kaynaklarını bırak. ended, mute, pagehide, gizlenme, askıya alınma, Worker hatası ve mikrofon izni verildikten sonra 3 saniye sonuçsuz kalma durumunda dur. İzin beklerken de iptal edilebilsin.

- [ ] **Step 7.** `npm test -- tests/sound-capture.test.ts` ve `npm run build` başarılı olmalı. npm test -- tests/sound-windows.test.ts geçmeli. İzin reddi, Stop’a çift basma, geç sonuç ve cihaz kopması için de aynı kaynak sayacı sıfıra dönmeli.

- [ ] **Step 8.** Değişikliği kaydet.

```sh
git add -- src/sound/capture.ts src/sound/audio.worklet.js src/sound/inference.worker.ts src/sound/windows.ts tests/sound-windows.test.ts tests/sound-capture.test.ts
git commit -m "Bound local microphone capture and inference lifecycle"
```

### Task 5: A5 • SignSense ile canlı entegrasyon

**Files**
- Create: src/sound/controller.ts tests/fixtures/sound-stream.ts
- Modify: src/main.ts src/sound/panel.ts src/switch.ts src/lecture.ts
- Test: tests/sound-live.spec.ts

**Interfaces**
- Consumes: A2 SoundPanel, A4 listen, #demo-start, #camera-start, video.lesson ve mevcut toplama durumu.
- Produces: controller.ts içinde mountSoundController(root:HTMLElement,panel:SoundPanel):{stop:()=>void,training:()=>boolean}. tests/fixtures/sound-stream.ts içinde installMic(page:Page):Promise<void>.

- [ ] **Step 1.** `tests/sound-live.spec.ts` içinde şu testi yaz.

```ts
test('real worker, fake mic, preserved study',async({page})=>{
 await installMic(page)
 await page.goto('./')
 await page.locator('#mark').click()
 await page.getByRole('button',{name:'Sound alerts',exact:true}).click()
 await page.getByRole('button',{name:'Start listening'}).click()
 await expect(page.locator('#sound-state')).toHaveText('Listening',{timeout:20000})
 await page.getByRole('button',{name:'Stop listening'}).click()
 await expect(page.locator('#sound-state')).toHaveText('Stopped')
 await expect(page.locator('#reader mark')).toHaveCount(1)
})
```

- [ ] **Step 2.** `npx playwright test tests/sound-live.spec.ts` çalıştır. Beklenen ilk hata — başlatma etkin değil.

- [ ] **Step 3.** installMic için addInitScript üzerinden AudioContext osilatörünü MediaStreamDestination’a bağla. Gerçek Worker ve model çalışsın. Testte PCM’i hoparlöre bağlama. Teste özel ayrı sahte Worker ile iki ardışık zil, eşzamanlı alarm ve gecikmiş sonuçları sırayla gönder. Uygulamaya test amaçlı genel API bırakma.

- [ ] **Step 4.** SoundPanel arayüzüne bind(start:(k:Kind[])=>void,stop:()=>void):void ekle. controller.ts durum makinesini bağla. Beklerken ikinci başlatmayı reddet. Reddedilen izin, cihaz yokluğu ve model hatası ayrı anlaşılır mesajlar versin. Her yol manuel çalışma ekranına dönsün.

- [ ] **Step 5.** main.ts üzerinden karşılıklı kamera, eğitim ve tur kısıtlarını uygula. Kullanıcı onayı olmadan kamera veya mikrofon açma. Uyarı konumunu #switch-choice odağından bağımsız tut. Derste duraklatmayı tasarıma göre uygula. Kategori değişince eski sonuçları iptal et ve seçimleri yeni oturumda uygula.

- [ ] **Step 6.** `npx playwright test tests/sound-live.spec.ts` ve `npm run build` başarılı olmalı. npx playwright test tests/switch.spec.ts tests/tour.spec.ts tests/privacy.spec.ts tests/sound-live.spec.ts geçmeli. Kamera isteği sıfır olmalı. Ders duraklatma açık ve kapalı yollarını doğrula.

- [ ] **Step 7.** Değişikliği kaydet.

```sh
git add -- src/sound/controller.ts tests/fixtures/sound-stream.ts src/main.ts src/sound/panel.ts src/switch.ts src/lecture.ts tests/sound-live.spec.ts
git commit -m "Connect foreground sound alerts to the accessible desk"
```

### Task 6: A6 • Çevrimdışı açılış ve gizlilik

**Files**
- Create: scripts/build-sound-cache.mjs src/sound/offline.ts tests/sound-privacy.spec.ts playwright.sound.config.ts
- Modify: package.json src/main.ts src/sound/panel.ts
- Test: tests/sound-offline.spec.ts

**Interfaces**
- Consumes: A3 manifest.json, Vite base ./ ve A5 installMic.
- Produces: offline.ts içinde prepareOffline():Promise<"ready"|"unavailable">. Derleme sonunda dist/sound-sw.js ve dist/sound-cache.json. Üretim testi ortamı SOUND_BASE.

- [ ] **Step 1.** `tests/sound-offline.spec.ts` içinde şu testi yaz. Step 3’teki üretim sunucusunu ilk testten önce hazırla.

```ts
test('verified installation works with browser offline',async({page,context})=>{
 await installMic(page)
 await page.goto(process.env.SOUND_BASE!)
 await page.getByRole('button',{name:'Prepare offline'}).click()
 await expect(page.locator('#offline-status')).toHaveText('Ready offline')
 await page.reload()
 await context.setOffline(true)
 await page.reload()
 await page.getByRole('button',{name:'Sound alerts',exact:true}).click()
 await page.getByRole('button',{name:'Start listening'}).click()
 await expect(page.locator('#sound-state')).toHaveText('Listening',{timeout:20000})
})
```

- [ ] **Step 2.** `npx playwright test -c playwright.sound.config.ts tests/sound-offline.spec.ts` çalıştır. Beklenen ilk hata — çevrimdışı hazırlama yok.

- [ ] **Step 3.** Üretim testinden önce npm run build ile dist üret. Ayrı terminalde npm run preview -- --host 127.0.0.1 --port 5231 --strictPort çalıştır. PowerShell oturumunda $env:SOUND_BASE="http://127.0.0.1:5231/". playwright.sound.config.ts içinde bu iki dosyayı üretim sunucusunda çalıştır. İki dosyada da SOUND_BASE yoksa açıklamalı test.skip kullan. Üretim doğrulamasında atlanan test kabul etme. Ortam değişkeni yokken yanlışlıkla geliştirme sunucusuna düşme.

- [ ] **Step 4.** Vite derlemesinden sonra scripts/build-sound-cache.mjs ile sürümlü dosya listesi ve aynı dizin kapsamlı service worker üret. Sadece bilinen statik GET yollarını al. HTML giriş, dinamik JS, CSS, PDF işçisi, örnek ders, ses işçisi, model ve WASM bağımlılıklarını dahil et. Video Range isteklerinde doğru 206 yanıtını test et. Kullanıcı dosyası, blob, kişisel profil ve bilinmeyen URL’leri saklama.

- [ ] **Step 5.** Kullanıcı Prepare offline seçince geçici sürümü indir ve bütünlük kontrolünden sonra etkinleştir. Eski sürümü yarım indirmede koru. Dinleme sırasında sürüm değiştirme. Önbellek eksilirse hazır etiketini kaldır. Yalnız bu uygulamanın kapsamına ve sürümüne ait önbelleği temizle.

- [ ] **Step 6.** İkinci üretim sürümünde model indirmesini test sunucusunda 503 yap. Çevrimdışı yeniden açılınca eski sürümün çalıştığını doğrula. sound-privacy.spec.ts içinde tarayıcı bağlamı ve yerel sunucu isteklerini birlikte izle. İzin öncesi mikrofon, dış istek, POST, WebSocket, beacon ve ses içeren saklama sayıları sıfır olmalı.

- [ ] **Step 7.** `npx playwright test -c playwright.sound.config.ts tests/sound-offline.spec.ts` ve `npm run build` başarılı olmalı. npx playwright test -c playwright.sound.config.ts tests/sound-privacy.spec.ts çalıştır. /signsense/ altında ilk yükleme sonrası tarayıcıyı aynı profille ağsız yeniden aç. İlk gerçek model sonucunu bekle.

- [ ] **Step 8.** Değişikliği kaydet.

```sh
git add -- playwright.sound.config.ts scripts/build-sound-cache.mjs src/sound/offline.ts tests/sound-privacy.spec.ts package.json src/main.ts src/sound/panel.ts tests/sound-offline.spec.ts
git commit -m "Cache verified app assets without retaining microphone content"
```

### Task 7: A7 • Yayın sınırları ve sunum

**Files**
- Create: tools/sound/evaluate.py tests/test_sound_metrics.py docs/presentation/sound-demo.md docs/presentation/sound-evidence.md src/sound/release.ts
- Modify: src/sound/catalog.ts README.md .gitignore
- Test: tests/sound-release.test.ts

**Interfaces**
- Consumes: A1 olayları ve ayrı etiketli, kullanım izni doğrulanmış yerel test kümesi.
- Produces: release.ts içinde eligible(m:{events:number,hours:number,precision:number,recall:number,falsePerHour:number,p95ms:number}|null):boolean. evaluate.py içinde evaluate(reference,events,duration_s) -> dict.

- [ ] **Step 1.** `tests/sound-release.test.ts` içinde şu testi yaz.

```ts
it('requires measured evidence',()=>{
 const m={events:30,hours:10,precision:.90,recall:.85,falsePerHour:.2,p95ms:2500}
 expect(eligible(null)).toBe(false)
 expect(eligible(m)).toBe(true)
 expect(eligible({...m,events:29})).toBe(false)
 expect(eligible({...m,p95ms:2501})).toBe(false)
})
```

- [ ] **Step 2.** `npm test -- tests/sound-release.test.ts` çalıştır. Beklenen ilk hata — eligible yok.

- [ ] **Step 3.** data/sound altında izinli pozitif klipler ve konuşma, müzik, video içindeki sesler, klavye ve benzer darbelerden oluşan olumsuz kayıtlar kullan. Kaynakları ve odaları geliştirme ve kilitli test grupları arasında ayır. Ham dosyaları ve yerel raporları Git dışında tut. Mikrofonla insan kaydetme.

- [ ] **Step 4.** Her referans başlangıcından bitiş+1,5 saniyeye kadar aynı sınıftan ilk eşleşmemiş olayı bir kez eşle. Tekrarlar yanlış pozitif. Zamanı başlangıçtan görünür uyarıya kadar ölç. tests/test_sound_metrics.py içinde iki referans, bir doğru ve bir yinelenen tahmin için TP=1, FP=1, FN=1 bekle. Yanlış uyarı/saat için yalnız ayrı olumsuz akıştaki olayları kullan.

- [ ] **Step 5.** Her kategori için en az 30 pozitif olay, 10 saat negatif akış, precision ≥0,90, recall ≥0,85, yanlış uyarı/saat ≤0,2 ve p95 ≤2500 ms gerektir. Geçersiz veya eksik sonuçta canlı dağıtıma açma. Bunlar proje hedefleridir. Alarm bu değerlerle dahi yalnız deneysel ve ayrıca onaylıdır. Eksik kanıtta canlı sürümü etiketli geliştirme denemesiyle sınırla, sunumda simülasyonu kullan.

- [ ] **Step 6.** docs/presentation içinde 60 saniyelik sunum yaz. İlk 10 saniye izin ve gizlilik, 20 saniye örnek zil, 15 saniye tek anahtarla kapatma, 15 saniye sınırlar ve kanıt. Üç temiz oturumda tekrarla. Sonuç tablosuna sürüm, cihaz, pil/CPU, 60 dakika boyunca gecikme, düşen pencere, bellek ve titreşim desteğini ekle. Ölçülmeyeni işaretle.

- [ ] **Step 7.** `npm test -- tests/sound-release.test.ts` ve `npm run build` başarılı olmalı. python -m pytest tests/test_sound_metrics.py, npm test ve npx playwright test geçmeli. Test verisi yoksa başarı yüzdesi yazma.

- [ ] **Step 8.** Değişikliği kaydet.

```sh
git add -- tools/sound/evaluate.py tests/test_sound_metrics.py docs/presentation/sound-demo.md docs/presentation/sound-evidence.md src/sound/release.ts src/sound/catalog.ts README.md .gitignore tests/sound-release.test.ts
git commit -m "Gate sound claims on event-level evidence"
```

## Birinci aşamanın kabulü

- [ ] 320 px ekran, %200 metin, %400 yakınlaştırma, klavye ve Space ile erişim, yüksek karşıtlık ve azaltılmış hareket sonuçlarını ayrı kaydet. NVDA, VoiceOver, fiziksel anahtar ve titreşimli telefon test edilmeden destek iddiası yazma.
- [ ] Uygulamanın ürettiği sesler ile dış ortam seslerini ayırt edemediğini sunumda söyle. Uyku, kilit ekranı veya arka planda çalışmayı vaat etme.
- [ ] Çevrimdışı açılış, güncelleme hatası, görünürlük kaybı ve eski SignSense testlerini son üretim sürümünde doğrula. Model verisi eksikse örnek arayüzü ile canlı özelliğin durumunu ayrı raporla.
