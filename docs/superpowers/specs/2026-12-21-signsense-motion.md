# Kişiye uyarlanabilen sayfa kontrolü

Öğrenci kendi hareket aralığı ve bekleme süresini seçip gerçek sayfayı değiştirmeden prova yapabilir.

## Kullanım ve sınırlar

Okuma denetiminde şu an baş için 12 derece, bakış için 0,09 ve her iki yöntem için 700 ms sabit. Eşik ve bekleme kararını saf bir işleve taşı. Mevcut kamera kaynağını ve nötr pozisyona dönüş kuralını koru.

- Mevcut TypeScript ve Vite yapısını koru. Yeni paket, sunucu, harici istek veya telemetri ekleme.
- Yeni tercihler yalnızca açık sekmenin belleğinde yaşar. Ses, görüntü ve belge içeriğini kaydetme.
- Mevcut İngilizce arayüzü koru. Yeni kontroller klavye ile çalışır, görünür odak taşır ve 320 CSS pikselde yatay sayfa kaydırması gerektirmez.
- Hassasiyet profilleri “Small movement” 7° / 0,06, “Standard” 12° / 0,09, “Large movement” 18° / 0,14. Başlangıç Standard. Bekleme seçenekleri 500, 700 ve 1100 ms. Başlangıç 700 ms.
- Komuttan sonra eşik büyüklüğünün %55’inden küçük harekette kesintisiz 350 ms kalmak gerekir. Geçersiz kare veya 350 ms üstü boşluk beklemeyi keser. 1000 ms üstü takip kaybı kalibrasyonu geçersiz kılar.
- Prova varsayılan olarak kapalıdır. Prova, ayar veya yön değişince yeniden kalibrasyon gerekir. Prova sırasında sayfa, kart ve seçili pasaj değişmez. Grafik kontrol ayarları bağımsızdır.

## Kabul koşulları

- R1 · Baş ve göz eşikleri birbirine karışmaz.
- R2 · Süre eşiğinin tam üzerinde bir komut çıkar, hareketi sürdürmek tekrar üretmez.
- R3 · Nötr süre dolmadan ikinci komut oluşmaz.
- R4 · Kayıp kare veya yön değiştirme eski beklemeyi devralmaz.
- R5 · Prova tamamlandığında gerçek sayfaya kendiliğinden geçilmez.

## Öğrenciyle doğrulama

İzinli bir denemede kullanıcının seçtiği profille beş ileri, beş geri hareket yaptır. İstenmeyen ve kaçırılan adımları ayrı say. Standard ile aynı görevde karşılaştır. Kişisel görüntü kaydetme.
