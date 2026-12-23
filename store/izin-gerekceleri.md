# Chrome Web Store: "Gizlilik uygulamaları" sekmesi

İnceleme ekibi İngilizce okuduğu için gerekçeler İngilizce yazıldı.

## Single purpose
Runs automated storefront tests (registration form, sign-in options, cart, coupon and checkout steps) on T-Soft based online stores that the user chooses, and produces a local test report.

## debugger
The extension drives a test window that it opens itself, only after the user presses "Start test". It uses the Chrome DevTools Protocol to navigate, click and type with real input events, emulate a mobile viewport, take screenshots for the report, record console and network errors, clear the tested site's session before each flow, and block order-confirmation requests so that no real order is placed. Content scripts cannot do trusted input, device emulation or request blocking. The debugger is attached only to that test window and detached when the run ends.

## tabs
Used to read the URL of the active tab when the user clicks "Use the site in the open tab", and to open the report page.

## storage
Saves the user's form settings and test reports on the device. The test account password and ID number are kept in session storage only and are discarded when the browser closes.

## unlimitedStorage
Reports include page screenshots and can exceed the default storage quota.

## sidePanel
The user interface is a side panel.

## Remote code
No. All executed code is packaged with the extension. Scripts sent to the test page through the DevTools Protocol are built from functions included in the package.

## Data usage (form işaretleri)
Panelde "topladığınız veriler" için işaretlenecekler:
- **Authentication information**: kullanıcının girdiği test üyesi e-postası ve şifresi yalnızca test edilen sitenin giriş formuna yazılır.
- **Website content**: rapora test edilen sayfaların ekran görüntüleri ve hata kayıtları eklenir.

Hiçbiri geliştiriciye gönderilmez. Üç taahhüt kutusunun üçü de işaretlenebilir (satış yok, amaç dışı kullanım yok, kredi değerlendirmesi yok).
