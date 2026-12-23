# Yükleme adımları

1. https://chrome.google.com/webstore/devconsole adresinde kendi Google hesabınızla geliştirici kaydı açın (tek seferlik 5 USD). Ticari amaçla yayınlamıyorsanız "tacir değil" (non-trader) seçin; posta adresi istenmez.
2. `gizlilik-politikasi.html` dosyasını herkese açık bir adreste yayınlayın. Geliştirici panelinde iletişim e-postası olarak politikadaki adresi girip doğrulayın.
3. "Yeni öğe" → `dist/Magaza-Test-Asistani-eklenti-<sürüm>.zip` dosyasını yükleyin.
4. Mağaza sayfası: `magaza-metni.md` ve `gorseller/`.
5. Gizlilik sekmesi: `izin-gerekceleri.md` ve gizlilik politikasının adresi.
6. Dağıtım: "Liste dışı" (yalnız bağlantısı olanlar kurar).
7. İncelemeye gönderin. `debugger` izni nedeniyle inceleme uzayabilir.

Yeni sürüm: `extension/manifest.json` içindeki sürümü artırın, `npm run pack:ext` çalıştırın, zip'i panelden yükleyin.
