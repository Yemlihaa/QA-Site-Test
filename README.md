# T-Soft Test Asistanı (OS2 + v5)

OS2 ve v5 mağazalarında üyelik, sepet, kupon/kampanya ve sipariş adımlarını otomatik test eder. v5 → OS2 geçişinde eski sitenin URL ve SEO anlık görüntüsünü alır, geçiş sonrası kaybolan URL'leri, yanlış yönlendirmeleri ve SEO farklarını raporlar.

## İndir ve kur (Windows)

**[Kurulum dosyasını indir](https://github.com/Yemlihaa/QA-Site-Test/releases/latest)**: açılan sayfada `TSoft-Test-Asistani-Kurulum-<sürüm>.exe` dosyasına tıklayın.

1. İndirilen dosyayı çalıştırın.
2. Dosya imzasız olduğu için Windows "bilinmeyen yayımcı" uyarısı gösterebilir: "Ek bilgi" → "Yine de çalıştır".
3. Kurulumu tamamlayın. Yönetici yetkisi gerekmez; masaüstüne kısayol eklenir.

Üç şekilde kullanılır, hepsi aynı test çekirdeğini çalıştırır:

| | Kim için | Nasıl |
|---|---|---|
| **Masaüstü uygulaması** | Herkes, geçiş ekibi | `TSoft-Test-Asistani-Kurulum-<sürüm>.exe` ile kurulur |
| **Chrome eklentisi** | Herkes | Yan panelden site adresini girip "Testi başlat" |
| **CLI** | Geliştirici, toplu test | `node cli/cli.js run https://magaza.com` |

## Neler test edilir

| Akış | Adımlar |
|---|---|
| Üye kayıt | Form alanları, boş gönderim, geçersiz e-posta, şifre uyuşmazlığı, yeni kayıt |
| Giriş yöntemleri | E-posta / telefon girişi, sosyal giriş butonları ve sağlayıcıya yönlendirme |
| Hesap düzenleme | Hesap sayfaları, profil güncelleme ve geri alma, şifre formu, test adresi ekleme/silme |
| Üye alışverişi | Giriş, sepet, kupon, sipariş adımları, ödeme seçenekleri |
| Misafir alışverişi | Sepet, kupon, misafir adres formu, sipariş adımları, ödeme seçenekleri |

Her adım masaüstü ve mobil görünümde çalışır; ekran görüntüsü, konsol ve ağ hataları, sepet tutarları rapora yazılır.

**Otomatik:** platform (OS2 veya v5) ve tema tanınır, uygun profil seçilir, test ürünleri (alt ürünsüz, alt ürünlü, kampanyalı) menüden taranarak bulunur, çerez bildirimi "Reddet" ile kapatılır.

## Güvenlik

Canlı sitede (varsayılan):
- test sipariş onayından önce durur, onay butonuna tıklama engellenir,
- sipariş / ödeme tamamlama istekleri tarayıcı seviyesinde kesilir,
- kayıt formu doldurulur ama gönderilmez (kayıt sayfasındaki tüm POST istekleri kesilir),
- şifre değiştirilmez; hesap akışında yapılan değişiklikler geri alınır.

## Masaüstü uygulaması

**Kurulum:** `TSoft-Test-Asistani-Kurulum-<sürüm>.exe` dosyasını çalıştırın. Dosya imzasız olduğu için Windows "Bilinmeyen yayımcı" uyarısı gösterebilir: "Ek bilgi" → "Yine de çalıştır". Kurulum masaüstü ve Başlat menüsü kısayolu oluşturur; yönetici yetkisi gerekmez.

**Mac kurulumu:** `TSoft-Test-Asistani-Mac-<sürüm>.dmg` hem Apple işlemcili hem Intel Mac'lerde çalışır. Dosyayı açıp uygulamayı Applications klasörüne sürükleyin. Dosya imzasız olduğu için ilk açılışta macOS engeller: uyarıyı kapatın, Sistem Ayarları → Gizlilik ve Güvenlik bölümünde "Yine de Aç" düğmesine basın. Bu işlem bir kez yapılır.

**Akış testi:** Site adresini girin, akışları ve ekranları seçin, "Testi başlat". Testler ayrı ve görünmez bir tarayıcı penceresinde çalışır; "Test penceresini de göster" ile izlenebilir. Test sürerken ilerleme ekranı yüzdeyi, o anki adımı, masaüstü mü mobil mi test edildiğini ve mağazanın son görüntüsünü gösterir. Mobil test 390 × 844 ekranda, dokunmatik ve telefon tarayıcı kimliğiyle çalışır. Rapor bitince açılır.

**v5 → OS2 geçişi:**
1. Geçişten önce "Anlık görüntü al": v5 sitesinin site haritasındaki (yoksa link taramasıyla bulunan) tüm URL'leri için durum kodu, title, description, H1, canonical ve robots kaydedilir. v5 kapandıktan sonra da karşılaştırma yapılabilsin diye bu adım geçişten önce yapılmalıdır.
2. Geçişten sonra görüntüyü seçip yeni OS2 adresiyle "Karşılaştır". Her eski URL yeni sitede denenir: aynı adreste mi, 301 ile mi yönleniyor, geçici (302) mi, 404 mü, ana sayfaya mı atılıyor. Title, description, H1, canonical ve noindex farkları listelenir.
3. Kaybolan URL'ler için yeni sitedeki adreslerden kelime benzerliğiyle bir "önerilen yeni adres" çıkarılır. Liste CSV olarak (Excel'de açılır) kaydedilebilir. Öneriler 301 tanımlamadan önce kontrol edilmelidir.

**Raporlar** sekmesinde tüm raporlar listelenir: Aç, PDF, CSV, Klasör. Veriler `%APPDATA%\T-Soft Test Asistani\veri` altında tutulur; test üyesi şifresi Windows şifrelemesiyle (DPAPI) saklanır. Mac'te veriler `~/Library/Application Support` altında, şifre Anahtar Zinciri ile korunur.

**Geliştirme:** `npm start` uygulamayı açar, `npm run test:desktop` uçtan uca testi çalıştırır, `npm run dist:win` kurulum dosyasını `dist/` içine üretir (Mac için, yalnızca Mac bilgisayarda: `npm run dist:mac`). Not: proje yolu çok uzunsa (260 karakteri aşıyorsa) NSIS paketlemesi başarısız olur; projeyi kısa bir yola kopyalayıp orada paketleyin.

## Chrome eklentisi

```
npm install
npm run build:ext
```

Chrome → `chrome://extensions` → Geliştirici modu → "Paketlenmemiş öğe yükle" → `extension` klasörü. Araç çubuğundaki simgeye tıklayınca yan panel açılır.

- Test ayrı bir pencerede çalışır; test edilen sitedeki oturum ve sepet sıfırlanır.
- Test üyesi, kupon kodu ve TC kimlik no (test) "Test verileri" bölümünden girilir.
- Raporlar eklentide saklanır; HTML olarak indirilebilir veya PDF olarak yazdırılabilir.
- Karşılaştırmada eski (v5) sitenin platformu ve profili otomatik seçilir.

**Chrome Web Store:** Eklenti mağazada "Mağaza Test Asistanı" adıyla, kişisel hesaptan yayınlanır (masaüstü uygulaması ve CLI "T-Soft Test Asistanı" adını korur). `npm run pack:ext` yükleme paketini `dist/` içine üretir; mağaza metni, izin gerekçeleri, gizlilik politikası, görseller ve yükleme adımları `store/` klasöründedir. Test üyesi şifresi ve TC kimlik numarası yalnızca tarayıcı oturumu boyunca saklanır.

## CLI

```
npm install
npx playwright install chromium
node cli/cli.js run https://magaza.com
node cli/cli.js run https://magaza.com --flows misafir,kayit --viewports mobile --headed
node cli/cli.js discover https://magaza.com
node cli/cli.js compare --config qa.config.json
```

Üye bilgisi ve kupon `.env` dosyasından okunur (`.env.example`). Rapor: `reports/<tarih>/report.html`. Bulgu varsa çıkış kodu 1 olur.

## Klasörler

- `core/` — ortak çekirdek: akışlar, güvenlik kuralları, OS2 ve v5 profilleri, ürün keşfi, geçiş anlık görüntüsü (`snapshot.js`), raporlar
- `desktop/` — Electron masaüstü uygulaması (sürücü, ana süreç, arayüz)
- `cli/` — Playwright sürücüsü ve komut satırı
- `extension/` — Chrome eklentisi (`chrome.debugger` sürücüsü, yan panel, rapor sayfası); `extension/core` derleme sırasında kopyalanır

## Profil

`core/profiles/os2.js` OS2 platformunun seçicilerini içerir; `null` olan alanların adımı "atlandı" olarak raporlanır. Doğrulandığı site: hd.tsoft.biz (lensiva). `core/profiles/v5.js` v5-mango standart temasından çıkarıldı; sepet ve misafir formu fd30-v5.1ticaret.com üzerinde doğrulandı. Misafir siparişi fd30-v5.1ticaret.com üzerinde onay butonuna kadar doğrulandı (test kimlik alanına 11111111111 yazılarak). OS2 misafir siparişi canlı bir OS2 mağazasında onay butonuna kadar doğrulandı (masaüstü ve mobil). v4 desteklenmez.
