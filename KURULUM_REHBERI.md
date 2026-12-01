# Google Drive Belge Sitesi Kurulum ve Yayınlama Rehberi

Bu web sitesi, Google Drive klasörünüzdeki **tüm alt klasörleri ve PDF, Word, Excel belgelerini** otomatik olarak okur. Drive'da yeni klasör açtığınızda veya belge ekleyip sildiğinizde siteniz kendiliğinden güncellenir.

---

## 1. Google Drive Klasörünüzü Hazırlayın

1. Google Drive'da paylaşmak istediğiniz ana klasöre sağ tıklayın ve **Paylaş** deyin.
2. **Genel erişim** kısmını **"Bağlantıya sahip olan herkes — Görüntüleyen"** yapın.
3. (İsteğe bağlı) Ziyaretçilerin indirmesini istemiyorsanız paylaşım penceresinin sağ üstündeki **Ayarlar (dişli çark)** simgesine tıklayıp **"Görüntüleyenler indirme, yazdırma ve kopyalama seçeneklerini görebilir"** işaretini kaldırın.
4. Klasörünüzün adres çubuğundaki son kısmı kopyalayın (örneğin `drive.google.com/drive/folders/1AbC...` adresindeki `1AbC...` bölümü klasör kimliğinizdir).

---

## 2. Otomatik Köprüyü (Google Apps Script) Bağlayın

1. [script.google.com](https://script.google.com) adresine girip **Yeni proje** oluşturun.
2. Açılan ekrandaki kodları silip bu klasördeki `google-apps-script/Code.gs` dosyasının içindeki kodu yapıştırın.
3. En üstteki `BURAYA_GOOGLE_DRIVE_KLASOR_ID_YAZIN` yerine 1. adımda kopyaladığınız klasör kimliğini yazın ve kaydedin.
4. Sağ üstten **Dağıt > Yeni dağıtım** seçin:
   - Tür: **Web uygulaması**
   - Şu kullanıcı olarak çalıştır: **Ben**
   - Erişimi olanlar: **Herkes**
5. **Dağıt** butonuna basın, izin onayını verin ve oluşan **Web uygulaması URL'sini** kopyalayın.
6. Bu projedeki `config.js` dosyasını açıp `APPS_SCRIPT_URL: ""` satırına bu bağlantıyı yapıştırın.

---

## 3. Sitenizi Ücretsiz Yayınlayın

En kolay iki ücretsiz seçenek:

- **Netlify Drop (En Hızlı):** [app.netlify.com/drop](https://app.netlify.com/drop) sayfasını açın ve `drive-belge-sitesi` klasörünü sayfaya sürükleyip bırakın. Anında ücretsiz web adresiniz hazır olur.
- **Cloudflare Pages (Sınırsız Trafik):** Cloudflare hesabınızda **Workers & Pages > Create > Pages > Upload assets** adımlarından bu klasörü yükleyip ücretsiz yayınlayabilirsiniz.
