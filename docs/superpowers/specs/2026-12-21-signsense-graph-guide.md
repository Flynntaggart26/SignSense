# Grafiğin erişilebilir anlatımı

Öğrenci grafiğin yükseldiği ve düştüğü aralıkları ekran okuyucuyla öğrenir, ardından istediği kritik noktaya gider.

## Kullanım ve sınırlar

Mevcut Plot çıktısını kullanarak kısa bir metin üret. Kullanıcı açıklamayı açtığında taramayı durdur ve odağı açıklamaya taşı. Eğriye ilişkin yorumlar yalnız görünür örnekleri kapsar.

- Mevcut TypeScript ve Vite yapısını koru. Yeni paket, sunucu, harici istek veya telemetri ekleme.
- Yeni tercihler yalnızca açık sekmenin belleğinde yaşar. Ses, görüntü ve belge içeriğini kaydetme.
- Mevcut İngilizce arayüzü koru. Yeni kontroller klavye ile çalışır, görünür odak taşır ve 320 CSS pikselde yatay sayfa kaydırması gerektirmez.
- Yalnız etkin eğriyi ve ortak kesişimleri kullan. Ayrı segmentler, sonlu olmayan veya pencere dışı değerler aralığı keser.
- Y farkı toleransı 1e-8 × max(1, yMax − yMin). Aynı yönleri birleştir. Koordinatları üç ondalık göster, eksi sıfırı sıfır yap. İlk 8 aralık ve toplam sayı görünür.
- Başlık “Graph overview”. “Approximate · Visible samples only” uyarısı görünür. Yeni TTS oturumu veya otomatik konuşma başlatma.

## Kabul koşulları

- R1 · Parabolde düşüş ve yükseliş ayrı, kökler sıralı olmalı.
- R2 · Boşluğun iki yanında aynı yön olsa da aralıklar birleşmez.
- R3 · Sabit CSV, görünüm dışı değerler ve boş veri yanlış trend üretmez.
- R4 · Etkin eğri değişince yalnız ilgili noktalar ve ortak kesişimler görünür.
- R5 · Özeti açmak taramayı durdurur. Hatalı formül son geçerli özeti korur.

## Öğrenciyle doğrulama

Öğrencinin ekrana bakmadan parabolün yön değiştirdiği noktayı söyleyip sol köke gitmesini iste. NVDA veya VoiceOver ile odak sırasını ve eşzamanlı ses olmadığını kontrol et. Sentetik testleri gerçek kullanıcı sonucu olarak sunma.
