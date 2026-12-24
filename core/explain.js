import { FIELD_NAMES } from './labels.js';

const FAILS = [
  [/^Öğe bulunamadı/, 'Sayfada beklenen buton veya alan görünmedi.', 'Bu adımı aynı ekran boyutunda elle deneyin. Buton görünüyorsa test tanımı güncellenmeli.'],
  [/üstünü başka bir öğe kapatıyor/, 'Butonun üstünü başka bir öğe kapattığı için tıklanamadı.', 'Açılır pencere, çerez bandı veya sabit menünün butonu kapatmadığını kontrol edin.'],
  [/görünür alanına getirilemedi/, 'Buton ekrana getirilemedi.', 'Butonun bu ekran boyutunda sayfanın dışında kalmadığını kontrol edin.'],
  [/^Sepet sayacı artmadı/, 'Ürün sepete eklenmedi.', 'Ürünün stokta olduğunu ve "Sepete ekle" butonunun çalıştığını kontrol edin.'],
  [/^Sepette \d+ ürün kaldı/, 'Sepet tamamen boşaltılamadı.', 'Sepetteki silme butonunu bu ekranda elle deneyin.'],
  [/^Kargo seçeneği/, 'Kargo seçeneği çıkmadı.', 'Mağazada bu adres için tanımlı bir kargo olduğunu kontrol edin.'],
  [/^Ödeme yöntemi listelenmedi/, 'Ödeme yöntemi çıkmadı.', 'Mağazada açık bir ödeme yöntemi olduğunu kontrol edin.'],
  [/^Sözleşme onay kutusu/, 'Sözleşme onay kutusu bulunamadı.', 'Ödeme sayfasında sözleşme onayının göründüğünü kontrol edin.'],
  [/^Adres/, 'Adres kaydedilemedi.', 'Adres formunu bu ekranda elle doldurup kaydedin.'],
  [/^Sayfa açılamadı/, 'Sayfa açılmadı.', 'Site adresini ve sitenin yayında olduğunu kontrol edin.'],
  [/^Sağlayıcıya yönlendirme/, 'Giriş sağlayıcısının sayfası açılmadı.', 'Bu giriş yönteminin mağaza ayarlarını kontrol edin.'],
  [/^(Seçenek bulunamadı|Seçim listesi açılmadı)/, 'Listeden seçim yapılamadı.', 'İl, ilçe ve mahalle listelerini bu ekranda elle deneyin.'],
  [/giriş sayfasında kalındı/, 'Üye girişi yapılamadı.', 'Test üyesinin e-posta ve şifresini kontrol edin.'],
];

export function explainFail(error) {
  const hit = FAILS.find(([re]) => re.test(error || ''));
  return hit ? { what: hit[1], todo: hit[2], raw: error } : { what: error || 'Adım tamamlanamadı.', todo: 'Bu adımı sitede elle deneyin.', raw: null };
}

export function explainSkip(error) {
  const e = error || '';
  const missing = e.match(/test verisi eksik \((.+)\)/);
  if (missing) return { what: `Adres formu için bilgi eksik: ${missing[1].split(', ').map((k) => FIELD_NAMES[k] || k).join(', ')}`, todo: 'Test verileri bölümünde bu bilgiyi girip testi yeniden çalıştırın.' };
  if (/^Test üyesi bilgisi/.test(e)) return { what: 'Test üyesi girilmemiş', todo: 'Test verileri bölümüne test üyesinin e-posta ve şifresini girin.' };
  if (/^Test kupon kodu/.test(e)) return { what: 'Test kupon kodu girilmemiş', todo: 'Kuponu denemek için geçerli bir test kuponu girin.' };
  if (/^Adres adımı geçilemedi/.test(e)) return { what: 'Adres adımı tamamlanmadığı için sonraki sipariş adımlarına geçilemedi', todo: 'Önce adres adımındaki eksik giderilmeli.' };
  if (/^(Profilde|Sitede|Bu sitede)/.test(e) && /tanımlı değil/.test(e)) return { what: 'Test aracı bu adımı bu platformda henüz desteklemiyor', todo: 'Gerekirse elle kontrol edin.' };
  if (/^Bu türde test ürünü yok/.test(e)) return { what: 'Uygun test ürünü bulunamadı', todo: 'Test verileri bölümünde bu tür bir ürünün adresini girin.' };
  return { what: e || 'Adım çalıştırılmadı', todo: '' };
}
