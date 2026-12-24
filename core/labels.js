export const LEG_NAMES = {
  kayit: 'Üye kayıt',
  'giris-yontemleri': 'Giriş yöntemleri',
  hesap: 'Hesap düzenleme',
  uye: 'Üye alışverişi',
  misafir: 'Misafir alışverişi',
};

export const VIEWPORT_NAMES = { desktop: 'Masaüstü', mobile: 'Mobil' };
export const STATUS_NAMES = { ok: 'Geçti', fail: 'Hata', stopped: 'Güvenlik için durdu', skipped: 'Atlandı' };

const STEPS = {
  'uye-giris|form-acilis': 'Giriş sayfasını açma',
  'uye-giris|hatali-sifre': 'Yanlış şifreyle deneme',
  'uye-giris|basarili-giris': 'Üye girişi yapma',
  'uye-giris|cikis': 'Çıkış yapma',
  'kayit|form-acilis': 'Kayıt formunu açma',
  'kayit|bos-gonderim': 'Boş form gönderme',
  'kayit|gecersiz-eposta': 'Geçersiz e-posta deneme',
  'kayit|sifre-uyusmazligi': 'Uyuşmayan şifre deneme',
  'kayit|yeni-kayit': 'Yeni üye formunu doldurma',
  'giris-yontemleri|liste': 'Giriş yöntemlerini bulma',
  'giris-yontemleri|yonlendirme-google': 'Google ile giriş',
  'giris-yontemleri|yonlendirme-facebook': 'Facebook ile giriş',
  'giris-yontemleri|yonlendirme-apple': 'Apple ile giriş',
  'giris-yontemleri|telefon-formu': 'Telefonla giriş formu',
  'hesap|hesap-sayfalari': 'Hesap sayfalarını açma',
  'hesap|profil-guncelle': 'Profili güncelleme',
  'hesap|profil-geri-al': 'Profili eski hâline getirme',
  'hesap|sifre-formu': 'Şifre formunu kontrol etme',
  'hesap|adres-ekle': 'Adres ekleme',
  'hesap|adres-sil': 'Adres silme',
  'sepet|ekle-simple': 'Seçeneksiz ürünü sepete ekleme',
  'sepet|ekle-variant': 'Seçenekli ürünü sepete ekleme',
  'sepet|ekle-campaign': 'Kampanyalı ürünü sepete ekleme',
  'sepet|sepet-sayfasi': 'Sepet sayfasını açma',
  'sepet|adet-artir': 'Ürün adedini artırma',
  'sepet|adet-azalt': 'Ürün adedini azaltma',
  'sepet|temizle': 'Sepeti boşaltma',
  'kupon|kampanya-yansimasi': 'Kampanya indirimini okuma',
  'kupon|gecersiz-kupon': 'Geçersiz kupon deneme',
  'kupon|gecerli-kupon': 'Geçerli kupon deneme',
  'siparis|baslat': 'Siparişe geçme',
  'siparis|misafir-form': 'Misafir bilgilerini doldurma',
  'siparis|adres': 'Adresi kaydetme',
  'siparis|kargo': 'Kargo seçme',
  'siparis|odeme-secenekleri': 'Ödeme yöntemlerini kontrol etme',
  'siparis|sozlesme': 'Sözleşmeyi onaylama',
  'siparis|onay-oncesi-dur': 'Sipariş onayından önce durma',
};

export const stepName = (flow, name) => STEPS[`${flow.startsWith('siparis') ? 'siparis' : flow}|${name}`] || name;

export const DATA_NAMES = {
  url: 'Açılan adres', redirectedTo: 'Yönlenen adres', message: 'Site mesajı', fields: 'Formdaki alanlar', errors: 'Uyarı verilen alan',
  stayedOnForm: 'Formda kaldı', methods: 'Yöntemler', missing: 'Bulunmayan yöntemler', provider: 'Yönlenen sağlayıcı',
  phoneInputVisible: 'Telefon alanı göründü', product: 'Ürün', cartCountBefore: 'Önceki sepet sayısı', cartCountAfter: 'Sonraki sepet sayısı',
  items: 'Sepetteki ürün', cartSubtotal: 'Ara toplam', cartDiscount: 'Sepet indirimi', cartTotal: 'Sepet toplamı', orderTotal: 'Sipariş toplamı', discount: 'İndirim',
  remaining: 'Sepette kalan', filled: 'Doldurulan alanlar', skipped: 'Test verisi olmayan alanlar', absent: 'Formda olmayan alanlar',
  shippingOptions: 'Kargo seçeneği', methodCount: 'Ödeme yöntemi sayısı', hasInstallments: 'Taksit seçeneği var', agreements: 'Onaylanan sözleşme',
  note: 'Not', pages: 'Açılan sayfalar', saved: 'Kaydedildi', restored: 'Eski hâline döndü', emptySubmitErrors: 'Boş gönderimde uyarı',
  before: 'Önce', after: 'Sonra', confirmVisible: 'Onay butonu göründü',
};
export const MONEY_KEYS = ['cartSubtotal', 'cartDiscount', 'cartTotal', 'orderTotal', 'discount'];

export const FIELD_NAMES = {
  name: 'ad', surname: 'soyad', fullname: 'ad soyad', email: 'e-posta', phone: 'telefon', password: 'şifre', passwordRepeat: 'şifre tekrarı',
  privacy: 'gizlilik onayı', kvkk: 'KVKK onayı', identity: 'TC kimlik no', city: 'il', town: 'ilçe', district: 'mahalle', address: 'adres',
  eposta: 'e-posta', telefon: 'telefon', google: 'Google', facebook: 'Facebook', apple: 'Apple',
};
