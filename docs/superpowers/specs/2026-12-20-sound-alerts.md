# SignSense • Ortam sesleri tasarım belgesi

## Kullanıcı ve kapsam

İşitme engelli veya işitme kaybı olan bir öğrenci PDF okurken, kart çalışırken ya da altyazılı ders izlerken çevredeki sesi fark edebilsin. Belgeyi, seçili pasajı, kart yüzünü ve tek anahtar odağını kaybetmeden uyarıyı anlayıp kapatabilsin. Örnek senaryo yurtta ders çalışırken kapı çalması. Uygulama sesi tanımaya çalışır. Sesin nereden geldiği, içeride tehlike olup olmadığı veya kimin kapıda olduğu hakkında çıkarım yapmaz.

Mevcut temel sürüm `codex/accessible-study`, `5bb0da1`. Yeni modül mevcut çalışma ekranına eklenir. Görüşme sesi yazıya çevrilmez. Konuşmacı kimliği, konum, arka plan servisi, otomatik acil çağrı ve baş hareketi kapsam dışı. Tek cihazda bir dinleme oturumu hedeflenir. Ayrıca profil öğretme bağımsız ikinci aşamadır. İlk aşama onsuz çalışır.

## Değişmez kurallar

- SignSense çalışma akışı mikrofonsuz kullanılabilir kalacak. Kamera ve ses izinleri bağımsız olacak.
- Yalnız HTTPS veya localhost üzerinde, görünür sayfada, açık kullanıcı eylemiyle dinle. Kendiliğinden yeniden başlatma.
- Ses, spektrogram, ses vektörü ve olay geçmişini ağ üzerinden gönderme. Telemetri, bulut çıkarımı ve ham ses kaydı yok.
- Kalıcı depolama yalnız sürümlü uygulama dosyaları ve açıkça kaydedilen kişisel profiller için kullanılacak.
- Yanıp sönen ekran, sınırsız titreşim, yalnız renkle iletişim ve otomatik odak değişimi yok.
- Arayüz mevcut uygulamayla uyumlu İngilizce olacak. Üniversite sunum notları Türkçe olacak.
- Yangın veya duman alarmı benzeri ses uyarısı yalnız yardımcı ve deneysel. Uyandırma, acil durum algılama veya güvenlik garantisi yok.

## Öğrencinin göreceği akış

1. “Sound alerts” düğmesi durumuyla birlikte ana ekranda bulunur. Başlangıçta “Microphone off” görünür. “Try an alert” mikrofon izni istemeden sessiz bir örnek gösterir. Örnek her zaman “Simulation” etiketi taşır. Canlı modla eşzamanlı çalışmaz.
2. İlk girişte şu açıklama görünür. “Audio is processed on this device while this page is visible. Sounds may be missed or misidentified. This cannot replace a smoke alarm or wake-up device.” Kullanıcı kategorileri seçer. İlk seçim kapı zili ve kapı vuruşudur. Telefon isteğe bağlıdır. Deneysel alarm yalnız değerlendirme koşulları sağlanınca ayrıca etkinleştirilebilir.
3. “Start listening” düğmesi ses sistemini ve yalnız mikrofon iznini başlatır. Hazırlık, izin, ilk geçerli model sonucu ve dinleme birbirinden ayrılır. “Stop listening” beklerken de çalışır. Sekme gizlenince, sayfa kapanınca, cihaz bağlantısı kesilince veya işleme durunca kaynakları bırak. Geri gelince nedeni ve yeniden başlatma düğmesini göster.
4. Uyarı kalıcı olarak büyük simge, kısa başlık, yerel saat, metinle kategori ve “Dismiss” gösterir. Aktif çalışma alanını kapatmaz. Hareketli efekt yerine tek seferde belirginleşen sabit renkli kenarlık kullanılır. Kullanıcı titreşimi açabilir ve örneğini deneyebilir. Titreşim gönderilemezse “Visual alerts only” yazılır. API isteğinin kabul edilmesi fiziksel titreşimin doğrulandığı anlamına gelmez.
5. Oturumda en son 10 olay tutulur. Yalnız kategori, zaman ve tekrar sayısı. “Clear history” ve kapanışta silinir. Durdurma yeni algılamayı ve titreşimi keser. Görülmemiş uyarı silinmez. Örnekler gerçek olay listesine girmez. Kişisel profil silinince o profile ait aktif ve geçmiş kayıtları da kaldır.
6. Ders sesi hoparlörden mikrofona geri gelebilir. Aynı sesin çevreden mi videodan mı geldiği garanti edilemez. Video oynarken bu sınırlamayı görünür tut. “Pause lecture on alert” başlangıçta kapalıdır. Açılırsa yalnız yeni gerçek olay oynayan dersi duraklatır. Otomatik devam etmez. Kamera gerektirmeyen kullanım temel senaryodur. Pilot sürümde kamera ve mikrofon aynı anda çalışmaz. Diğerini sessizce kapatma, anlaşılır geçiş seçeneği sun. Eğitim ve rehberli önizleme başlamadan dinleme kapanır. Ses eğitimi sırasında önizleme engellenir.

## Kategoriler ve başlangıç parametreleri

| Kimlik | Model etiketleri | Görünen başlık ve simge | Sabit vurgu | İsteğe bağlı titreşim, ms |
|---|---|---|---|---|
| bell | 349 Doorbell, 350 Ding-dong | Possible doorbell · zil | mavi | [150,120,150] |
| knock | 353 Knock | Possible knock · kapı | mor | [90,110,90,110,90] |
| phone | 384 Telephone bell ringing, 385 Ringtone | Possible phone ring · telefon | turkuaz | [300,180,300] |
| alarm | 393 Smoke detector, smoke alarm, 394 Fire alarm | Possible alarm sound · uyarı üçgeni | koyu kırmızı | [180,90,180,90,180,90,180] |
| personal | Öğretilmiş ad, ör. My kettle | Possible match · dalga | kehribar | [400,150,100] |

Her kategoride en yüksek sınıf skorunu al. Prototip için bell ve phone en az 0,45, knock 0,35, alarm 0,40. Son üç ardışık pencereden ikisinde eşik aşılırsa olay aç. Tek kısa vuruş için knock skorunun 0,80 veya üstünde olması da yeterli. Çıkış için üç ardışık pencere boyunca giriş eşiğinin %60'ından düşük değer gerekir. Yeniden uyarı için ayrıca son olaydan itibaren knock 3, bell 6, phone 8, alarm 10, personal 6 saniye bekle. Aynı ses sürüyorsa yeni olay oluşturma. Kapatma algılayıcıyı yeniden kurmaz. Pencere kaybında kanıt birikimini sıfırla, aktif olay kilidini ve beklemeyi koru. Deneysel parametreler doğruluk iddiası taşımaz. Güven yüzdesi gösterme.

Alarm benzeri ses eşzamanlı uyarıların önüne geçer. Diğerleri zaman sırasını korur. Aynı olayda yalnız bir titreşim gönder. Kişisel zil ve genel zil aynı anda tanınırsa tek kart göster. Kişisel profil alarmı bastıramaz. Kapı sesi ders sırasında görülmek için kullanıcı müdahalesi bekler. Durdurulan sistemde son uyarı “Earlier alert” olur.

## Teknik seçimler ve gizlilik

16 kHz mono örnekler, 15.600 örneklik giriş, her 7.680 yeni örnekte bir çıkarım. 975 ms girdi, 480 ms adım. Sesin zaman-frekans özellikleri ve 1.024 boyutlu temsil aynı YAMNet ağıyla elde edilir. Model donanımdan bağımsız WASM yoluyla yerel Worker içinde çalışır. Ana ekrana hiçbir ses örneği dönmez. Gecikmiş sonucu bugün çalan bir ses gibi gösterme. İstemci üstünde biriken geçmişi işlemek yerine güncel pencereyi tut. Fiziksel bellek silme garantisi verme. Uygulama denetimindeki tamponları temizle ve bağlantıları bırak.

Önce yerel varlıkların sürüm ve bütünlük doğrulaması, sonra mikrofon. İlk kurulum dosya aktarımı gerektirir. Çevrimdışı hazır durumu ancak uygulama dosyaları, model, Worker, ses işlemcisi ve WASM birlikte doğrulanınca gösterilir. Önbellek yalnız açıkça listelenen uygulama dosyalarını kapsar. Öğrencinin dosyaları dahil edilmez. Tarayıcı depolamayı silebilir. Ağ yokken eksik kurulumda kullanıcıya çözüm göster. Ses özelliği bozulursa okuma, kart ve ders çalışır.

## Kişisel öğrenme

Varsayılan modelde özel çaydanlık sınıfı yoktur. Genel insan ıslığını çaydanlık diye adlandırma. Kullanıcı kendi zilini veya çaydanlık düdüğünü ayrı ayrı üç kez dinletir. Dördüncü örnek bağımsız denemedir. Düzeltmek için toplanan örneği aynı anda başarı ölçümü olarak sayma. Geniş sınıfları yeniden eğitmeden normalleştirilmiş örnek vektörlerini karşılaştır. Önce arka plan, sonra istenen ses. Sessiz, bozuk veya uyumsuz örnekte yeniden dene. Örnek alırken kullanıcı konuşmaması ve başkalarının konuşmalarını yakalamaması gerektiğini görür. Tehlikeli durum oluşturma, gerçek yangın veya duman kullanma. Güvenli örnek dosyalar tercih edilir.

Öntanımlı profil yalnız oturumda. “Save on this device” açık onayıyla tek profil saklanabilir. Özellik vektörü de hassas veridir. Ortak cihaz uyarısı, model sürümü, güncellemede uyumsuzluk, unutma ve alan yetersizliği için açık kurtarma yolları bulunur. Depolama hatası mevcut oturumdaki profilin kullanımını engellemez.

## Tasarımı belirleyen kaynaklar

- [TensorFlow YAMNet açıklaması](https://github.com/tensorflow/models/blob/master/research/audioset/yamnet/README.md) ve [sınıf tablosu](https://github.com/tensorflow/models/blob/master/research/audioset/yamnet/yamnet_class_map.csv) girdi ve etiket eşlemesini belirler.
- [TensorFlow ses aktarım öğrenmesi](https://www.tensorflow.org/tutorials/audio/transfer_learning_audio) katman çıktılarını açıklar. Üç örnekle yeterli başarı elde edilip edilemeyeceği deneyle ölçülecek.
- [ONNX Runtime Web dağıtımı](https://onnxruntime.ai/docs/tutorials/web/deploy.html), [mikrofon izinleri](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia), [titreşim sınırları](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/vibrate) ve [sayfa yaşam döngüsü](https://developer.chrome.com/docs/web-platform/page-lifecycle-api) yerel dağıtım ve izin kararlarını açıklar.
- [W3C ışık çakması rehberi](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html) nedeniyle tekrarlayan flaş yoktur. [USFA erişilebilir yangın uyarıları](https://www.usfa.fema.gov/prevention/home-fires/at-risk-audiences/people-with-disabilities/) bağımsız erişilebilir duman alarmı gereksinimini destekler.
