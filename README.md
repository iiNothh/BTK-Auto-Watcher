# BTK Auto Watcher v4

BTK Akademi'nin güncellenmiş oturum (`X-Session-Id`), raw JWT doğrulama ve sunucu taraflı izleme kotası (`__watchAllowance`: video başına 60sn kapasite, 2.5x/sn yenilenme ve %50 tamamlama eşiği) sistemine göre güncellenmiş tarayıcı konsol aracı.

## Kullanım

1. BTK Akademi'ye giriş yapın.
2. Tamamlamak istediğiniz kursa girin.
3. `F12` tuşuna basıp **Console** sekmesini açın.
4. Tarayıcı ilk kez izin istiyorsa `allow pasting` yazıp `Enter`'a basın.
5. `BTK-Auto-Watcher.js` dosyasının tüm içeriğini kopyalayıp konsola yapıştırın ve `Enter`'a basın.
6. Sağ altta beliren **🎓** butonuna tıklayın:
   - **Kurs ID** URL'den otomatik doldurulur (gerekirse manuel girin).
   - **Eşzamanlı Video Havuzu** ile aynı anda kaç videonun kotasının paralel doldurulacağını seçin (varsayılan `10` ≈ `25x` hız).
   - **Başlat** butonuna tıklayın.
7. İşlem tamamlandığında güncel ilerlemeyi görmek için sayfayı yenileyin (`F5`).

> Not: Ön test (`Ön Test`), son test (`Son Test`) ve değerlendirme formu gibi etkileşimli sınav/anket bölümleri hariç tutulur; yalnızca izlenebilir video/içerik bölümleri tamamlanır.
