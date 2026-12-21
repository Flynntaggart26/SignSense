# Ders sırasında görsel ses uyarıları

İşitme engelli öğrenci, açıkça izin verdiğinde PDF okurken veya kart çözerken çevre sesi uyarılarını görür ve mikrofonu aynı ekrandan kapatır.

## Kullanım ve sınırlar

Bugün Study desk düğmesi closeAlerts üzerinden dinlemeyi bitiriyor. Varsayılanı koru ve yalnız Listening durumunda ayrı bir “Study with alerts” eylemi sun. Mevcut uyarı bileşenini ve mikrofon oturumunu taşı, ikinci bir dinleyici oluşturma.

- Mevcut TypeScript ve Vite yapısını koru. Yeni paket, sunucu, harici istek veya telemetri ekleme.
- Yeni tercihler yalnızca açık sekmenin belleğinde yaşar. Ses, görüntü ve belge içeriğini kaydetme.
- Mevcut İngilizce arayüzü koru. Yeni kontroller klavye ile çalışır, görünür odak taşır ve 320 CSS pikselde yatay sayfa kaydırması gerektirmez.
- Yalnızca PDF ve Cards desteklenir. Sekme gizlenince, sayfa kapanınca, grafik, ders videosu, sesli okuma, kamera, demo veya tek anahtar taraması başlarken dinleme durur. Kendiliğinden yeniden başlatma yok.
- Deneysel canlı tanımaya açık onay gerekir. Alarm yalnız simülasyondur. Arayüzde “Experimental · May miss sounds” görünür. Gece koruması veya güvenlik garantisi verme.
- Sabit şeritte “Listening”, “Stop listening” ve “Alert settings” bulunur. Uyarıda renk, simge ve yazı birlikte kullanılır. Odak zorla taşınmaz.

## Kabul koşulları

- R1 · İzin beklenirken veya simülasyonda dersle dinleme başlatılamaz.
- R2 · PDF ile kartlar arasında geçiş bir mikrofon akışı kullanır.
- R3 · Uyarı geldiğinde seçili pasajı ve klavye odağını koru.
- R4 · Durma veya kesintiden sonra gecikmiş sonuç eski şeridi diriltemez.
- R5 · Çakışan araç veya gizlenen sekme mikrofonu kapatır ve geri dönmek yeniden izin istemez.

## Öğrenciyle doğrulama

Öğrenciye simülasyon etiketiyle bir kapı zili göster. Metindeki yerini kaybetmeden türü söylemesini ve mikrofonu tek eylemle kapatmasını iste. Sonucu görev başarısı olarak kaydet. Canlı doğruluk ölçümüyle karıştırma.
