# SignSense • Kişisel ses öğrenme Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Öğrenci üç bağımsız örnekle kendi kapı zilini veya çaydanlık düdüğünü tanıtıp dördüncüyle sınayabilsin.

**Architecture:** YAMNet temsilleri Worker içinde karşılaştırılır. Genel model değişmez. Kişisel ses için ayrı eşik, silme ve yeniden deneme akışı kullanılır.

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

1. B1 • Sessiz, bozuk veya arka plana çok benzeyen ses kabul edilmemeli.
2. B1 • Tek sesin üst üste binen pencereleri üç farklı örnek sayılmamalı.
3. B2 • Başarısız bağımsız deneme mevcut profili bozmamalı.
4. B3 • Depolama reddi veya model değişimi dinlemeyi kilitlememeli.
5. B4 • Aynı zil iki uyarı üretmemeli ve kişisel eşleşme alarmı gizlememeli.

---

## Dosya haritası ve yürütme

[Ortam sesleri planı](2026-12-20-sound-alerts.md) A1–A6 önce tamamlanır. A7 yayın kısıtları bu aşamada da geçerli. B1 profile.ts saf örnek hesabı, B2 teach.ts öğretme ekranı, B3 store.ts izinli kalıcılık, B4 events.ts birleşik uyarı. Öğretimi laboratuvar ses dosyalarıyla test et. Gerçek öğrenci sesi veya kişisel profil test deposuna girmez.

Yeni bir codex/ dalında çalış. Ana uygulamanın dili İngilizce. Yollar depo köküne göre. Her test bloğunda gerekli dışa aktarımları ilgili modülden al. Birim testlerinde vitest, tarayıcı testlerinde @playwright/test kullan. Tarayıcı testleri aksi belirtilmedikçe page.goto('./') ile başlar. Boş test portunu PW_PORT üzerinden seç. Gerçek mikrofon açma. Kırmızı adımda beklenen davranış dışında bir kurulum hatası varsa önce ortamı düzelt. Her görev sonunda yalnız belirtilen dosyaları ekle.

### Task 1: B1 • Birbirinden bağımsız üç örnek

**Files**
- Create: src/sound/profile.ts
- Test: tests/sound-profile.test.ts

**Interfaces**
- Consumes: A3 embedding, her yakalamada yeni kimlik, doğrulanmış 1024 elemanlı arka plan temsili.
- Produces: Trial={id:number,v:Float32Array,rmsDb:number,clipped:number}, Profile={center:Float32Array,background:Float32Array,threshold:number}, fit(t:Trial[],bg:Float32Array):Profile, match(p:Profile,v:Float32Array):number.

- [ ] **Step 1.** `tests/sound-profile.test.ts` içinde şu testi yaz.

```ts
it('rejects repeats, silence and background',()=>{
 const v=new Float32Array(1024), bg=new Float32Array(1024)
 v[0]=bg[1]=1
 const t=[1,2,3].map(id=>({id,v,rmsDb:-20,clipped:0}))
 expect(()=>fit([t[0],t[0],t[2]],bg)).toThrow()
 expect(()=>fit([{...t[0],rmsDb:-80},...t.slice(1)],bg)).toThrow()
 expect(()=>fit(t,v)).toThrow()
 expect(match(fit(t,bg),v)).toBeCloseTo(1)
 expect(match(fit(t,bg),bg)).toBe(0)
})
```

- [ ] **Step 2.** `npm test -- tests/sound-profile.test.ts` çalıştır. Beklenen ilk hata — fit ve match yok.

- [ ] **Step 3.** Her açık yakalama için tek kimlik üret. 3 saniyelik akışta geçerli en yüksek RMS penceresini kullan. Öğrenmede sonlu olmayan, sıfır normlu veya yanlış boyutlu vektörleri, −50 dBFS altını ve örneklerin %1 veya daha fazlasının mutlak genlik 0,99 üstünde olduğu yakalamaları reddet.

- [ ] **Step 4.** Üç farklı kimlik için L2 normalize et. Her örneğin diğer ikisinin normalleştirilmiş ortalamasına kosinüs benzerliğini hesapla. Minimum 0,70 altında ise yeniden öğret. Merkezi üç birim vektörün normalize ortalaması yap. Eşik max(0,70, minimum−0,05, merkez ile arka plan kosinüsü+0,10). Eşik minimumu aşarsa reddet.

- [ ] **Step 5.** match içinde merkez benzerliği eşikten küçük veya arka plan benzerliğine farkı 0,10 altındaysa 0 döndür. Aksi halde merkez benzerliğini [0,1] içine sınırla. Başlangıç değerlerini kilitli testte değiştirme.

- [ ] **Step 6.** `npm test -- tests/sound-profile.test.ts` ve `npm run build` başarılı olmalı. Bozuk uzunluk, NaN, kırpılma, aynı ortamın arka planı ve farklı yönlü vektörlerle sınırları test et.

- [ ] **Step 7.** Değişikliği kaydet.

```sh
git add -- src/sound/profile.ts tests/sound-profile.test.ts
git commit -m "Reject weak personal sound examples and estimate a local prototype"
```

### Task 2: B2 • Öğretme ve bağımsız deneme

**Files**
- Create: src/sound/teach.ts tests/fixtures/teach-stream.ts
- Modify: src/sound/panel.ts src/sound/controller.ts src/sound/capture.ts src/sound/inference.worker.ts src/switch.ts
- Test: tests/sound-teach.spec.ts

**Interfaces**
- Consumes: A4 yaşam döngüsü, B1 fit ve match. installTeaching(page:Page,results:string[]):Promise<void> yalnız testte Worker çıktılarını taklit eder.
- Produces: teach.ts içinde beginTeaching(root:HTMLElement):{cancel:()=>void}. Worker komutları background, example, verify, accept, cancel. Her mesaj runId ve trialId taşır.

- [ ] **Step 1.** `tests/sound-teach.spec.ts` içinde şu testi yaz.

```ts
test('fourth attempt cannot train itself',async({page})=>{
 await installTeaching(page,['background','ok','ok','ok','miss'])
 await page.goto('./')
 for(const name of ['Sound alerts','Teach a sound','Sample background',
   'Capture example 1','Capture example 2','Capture example 3','Test sound'])
   await page.getByRole('button',{name,exact:true}).click()
 await expect(page.locator('#teach-status')).toContainText('Try again')
 await expect(page.locator('#use-profile')).toBeDisabled()
 await page.getByRole('button',{name:'Cancel training'}).click()
 await expect(page.locator('#sound-state')).toHaveText('Stopped')
})
```

- [ ] **Step 2.** `npx playwright test tests/sound-teach.spec.ts` çalıştır. Beklenen ilk hata — Teach a sound bulunamıyor.

- [ ] **Step 3.** Ayarlarda açık başlangıç, ses türü, isteğe bağlı 40 karakterlik ad ve mahremiyet metni göster. Bir arka plan ve üç ayrı 3 saniyelik yakalama kullan. Her yakalamayı ayrı eylemle başlat. Geri sayım, yazılı ilerleme ve yeniden deneme sağla. Süre bitiminde mikrofonu bırak. Aynı pencereyi hiçbir durumda yeniden kullanma.

- [ ] **Step 4.** Geçici merkezi Worker içinde tut. Öğretim boyunca Worker korunur, her yakalama için ayrı track ve context açılıp kapanır. Worker kapatılırken yalnız onaylanmış merkezi, arka planı ve eşiği oturum profiline aktar. Dördüncü yakalamayı canlı karar kuralıyla değerlendir. Son üç pencerenin ikisinde match pozitif olmalı. Başarısızlıkta önceki profili ve ilk üç örneği değiştirme. Dördüncü denemeyi modele dahil etme. Yalnız başarılı deneme ve Use this sound onayından sonra profili değiştir.

- [ ] **Step 5.** İptal, sekme gizlenmesi ve hata durumunda bekleyen mesajları geçersiz kıl, geçici örnekleri temizle ve mikrofonu bırak. Tek anahtarla ad girmeden tamamlama, Pause ve Cancel sun. Öğretimde normal alarmların kapalı olduğunu açıkça bildir.

- [ ] **Step 6.** `npx playwright test tests/sound-teach.spec.ts` ve `npm run build` başarılı olmalı. Önceden etkin profil ile başarısız deneme sonrası aynı profil kimliğinin korunduğunu doğrula. Başarılı denemede dördüncü örnek değişse dahi aynı merkezi bekle.

- [ ] **Step 7.** Değişikliği kaydet.

```sh
git add -- src/sound/teach.ts tests/fixtures/teach-stream.ts src/sound/panel.ts src/sound/controller.ts src/sound/capture.ts src/sound/inference.worker.ts src/switch.ts tests/sound-teach.spec.ts
git commit -m "Add consent-based sound teaching with independent verification"
```

### Task 3: B3 • Yerel kaydetme ve unutma

**Files**
- Create: src/sound/store.ts
- Modify: src/sound/teach.ts src/sound/controller.ts src/sound/panel.ts
- Test: tests/sound-store.spec.ts

**Interfaces**
- Consumes: B1 Profile, A3 manifest sürümü ve kullanıcının açık onayı.
- Produces: Stored={model:string,schema:1,name:string,kind:"bell"|"kettle",profile:Profile}. store.ts içinde save(x:Stored):Promise<void>, load(model:string):Promise<Stored|null>, forget():Promise<void>.

- [ ] **Step 1.** `tests/sound-store.spec.ts` içinde şu testi yaz.

```ts
test('empty store, version mismatch and deletion',async({page})=>{
 await page.goto('./')
 const checks=await page.evaluate(async()=>{
   const path='./src/sound/store.ts'
   const s=await import(path), v=new Float32Array(1024), b=v.slice()
   v[0]=b[1]=1
   const x={schema:1,model:'v1',name:'bell',kind:'bell',
     profile:{center:v,background:b,threshold:.8}}
   const first=await s.load('v1')
   await s.save(x)
   const mismatch=await s.load('v2')
   await s.forget()
   return [first,mismatch,await s.load('v1')]
 })
 expect(checks).toEqual([null,null,null])
})
```

- [ ] **Step 2.** `npx playwright test tests/sound-store.spec.ts` çalıştır. Beklenen ilk hata — store.ts yok.

- [ ] **Step 3.** IndexedDB signsense-sounds-v1 içinde tek kayıt current kullan. Şema, tip, norm, eşik ve model sürümünü yüklemede doğrula. Uyumsuz veriyi çalıştırma. Kullanıcıya yeniden öğret veya unut seçenekleri ver. Açılışta otomatik mikrofon izni isteme.

- [ ] **Step 4.** Açık onay öncesinde yalnız RAM kullan. Uygulama katmanında save hatasını yakala. Oturum profilini koru ve kaydedilemediğini bildir. Forget işleminde eski Worker sonucunu engelle, profil kartını ve geçmişini temizle. Başarısız silmeyi başarılı diye bildirme.

- [ ] **Step 5.** Aynı test dosyasında indexedDB.open çağrısını SecurityError ile reddet. Başarılı öğretme ardından kaydetmeye çalış. “Session only” görünür ve mikrofon kapalı kalmalı. Yeni oturumda kaydetme onayı verilmediyse profil bulunmamalı.

- [ ] **Step 6.** `npx playwright test tests/sound-store.spec.ts` ve `npm run build` başarılı olmalı. Tarayıcıyı yenileyip izinli profili yükle, sil ve tekrar yenile. Depoda dalga biçimi veya tekil eğitim vektörü bulunmadığını kontrol et.

- [ ] **Step 7.** Değişikliği kaydet.

```sh
git add -- src/sound/store.ts src/sound/teach.ts src/sound/controller.ts src/sound/panel.ts tests/sound-store.spec.ts
git commit -m "Keep personal sound profiles optional and removable"
```

### Task 4: B4 • Çakışmalar ve değerlendirme

**Files**
- Modify: src/sound/events.ts src/sound/inference.worker.ts src/sound/panel.ts docs/presentation/sound-evidence.md docs/presentation/sound-demo.md
- Test: tests/sound-merge.test.ts

**Interfaces**
- Consumes: A1 detector, B1 match ve B3 Stored.kind.
- Produces: detector(enabled:Kind[],personalKind?:"bell"|"kettle") mevcut dönüş tipini korur. Üçüncü skor parametresi match sonucudur.

- [ ] **Step 1.** `tests/sound-merge.test.ts` içinde şu testi yaz.

```ts
it('one bell, independent alarm',()=>{
 const step=detector(['alarm','bell','personal'],'bell')
 const s=new Float32Array(521)
 s[349]=s[394]=.95
 step(s,0,.95)
 expect(step(s,480,.95).map(x=>x.kind)).toEqual(['alarm','personal'])
 expect(step(s,960,.95)).toEqual([])
})
```

- [ ] **Step 2.** `npm test -- tests/sound-merge.test.ts` çalıştır. Beklenen ilk hata — kişisel ve genel zil birleşmiyor.

- [ ] **Step 3.** Personal için iki pozitif pencereyi üçlü geçmişte ara. Üç sıfırla yeniden kur. Kişisel zil ile bell için ortak aktif kilit kullan. Aynı pencerede personal öncelikli. Geç gelen kişisel eşleşmede ikinci titreşim üretme. Kettle profilini genel ıslıkla birleştirme. Alarm her zaman bağımsız.

- [ ] **Step 4.** İkinci günde veya farklı odada eğitim dışı örneklerle karşılaştırma yap. Genel zil ile kişiselleştirilmiş sürümü aynı seslerde çalıştır. Çaydanlıkta insan ıslığı, müzik, ders sesi ve benzer sinyalleri olumsuz örnek olarak raporla. Tek başarılı dördüncü denemeyi doğruluk oranı diye sunma.

- [ ] **Step 5.** `npm test -- tests/sound-merge.test.ts` ve `npm run build` başarılı olmalı. A7 koşullarını tekrar çalıştır. Kişisel profili olan ve olmayan iki oturumda ses kapatma, silme, çevrimdışı yükleme ve mevcut tek anahtar yolunu doğrula.

- [ ] **Step 6.** Değişikliği kaydet.

```sh
git add -- src/sound/events.ts src/sound/inference.worker.ts src/sound/panel.ts docs/presentation/sound-evidence.md docs/presentation/sound-demo.md tests/sound-merge.test.ts
git commit -m "Merge overlapping sound events and document personal evaluation"
```
