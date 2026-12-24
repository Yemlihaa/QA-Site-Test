import { LEG_NAMES, stepName } from './labels.js';
import { has } from './util.js';

const PREP_WEIGHT = 6;
const LOGIN = ['form-acilis', 'hatali-sifre', 'basarili-giris'].map((n) => ['uye-giris', n]);
const CART = ['ekle-simple', 'ekle-variant', 'ekle-campaign', 'sepet-sayfasi', 'adet-artir', 'adet-azalt'].map((n) => ['sepet', n]);
const COUPON = ['kampanya-yansimasi', 'gecersiz-kupon', 'gecerli-kupon'].map((n) => ['kupon', n]);
const CHECKOUT = ['adres', 'kargo', 'odeme-secenekleri', 'sozlesme', 'onay-oncesi-dur'];

export function planSteps(leg, profile, hasMember) {
  const methods = profile?.s.loginMethods || {};
  const logout = ['uye-giris', 'cikis'];
  const list = {
    kayit: () => ['form-acilis', 'bos-gonderim', 'gecersiz-eposta', 'sifre-uyusmazligi', 'yeni-kayit'].map((n) => ['kayit', n]),
    'giris-yontemleri': () => ['liste', ...['google', 'facebook', 'apple'].filter((k) => has(methods[k])).map((k) => `yonlendirme-${k}`), ...(has(methods.telefon) ? ['telefon-formu'] : [])].map((n) => ['giris-yontemleri', n]),
    hesap: () => [...LOGIN, ...(hasMember ? [...['hesap-sayfalari', 'profil-guncelle', 'profil-geri-al', 'sifre-formu', 'adres-ekle', 'adres-sil'].map((n) => ['hesap', n]), logout] : [])],
    uye: () => [...LOGIN, ...(hasMember ? [...CART, ...COUPON, ...['baslat', ...CHECKOUT].map((n) => ['siparis-uye', n]), ['sepet', 'temizle'], logout] : [])],
    misafir: () => [...CART, ...COUPON, ...['baslat', 'misafir-form', ...CHECKOUT].map((n) => ['siparis-misafir', n]), ['sepet', 'temizle']],
  }[leg]?.() || [];
  return list.map(([flow, name]) => ({ key: `${flow}|${name}`, name: stepName(flow, name), status: 'wait' }));
}

export function createTracker({ sites, viewports, flows, hasMember }, emit = () => {}) {
  const legs = sites.flatMap((s) => viewports.flatMap((viewport) => flows.map((leg) => ({
    site: s.key, viewport, leg, name: LEG_NAMES[leg] || leg, status: 'wait', steps: planSteps(leg, s.profile, hasMember),
  }))));
  const prep = Object.fromEntries(sites.map((s) => [s.key, 0]));
  const st = { stage: 'prep', site: sites[0].key, viewport: null, message: 'Site açılıyor', step: null, stepIndex: 0, stepTotal: 0 };
  let peak = 0;
  let current = null;

  const percent = () => {
    let done = 0, total = 0;
    for (const v of Object.values(prep)) { done += v * PREP_WEIGHT; total += PREP_WEIGHT; }
    for (const l of legs) {
      const n = Math.max(l.steps.length, 1);
      total += n;
      done += ['ok', 'fail', 'skip'].includes(l.status) ? n : l.steps.filter((s) => !['wait', 'run'].includes(s.status)).length;
    }
    peak = st.stage === 'done' ? 100 : Math.max(peak, Math.min(99, Math.floor((done / total) * 100)));
    return peak;
  };
  const push = () => emit({
    ...st, percent: percent(), sites: sites.map(({ key, label, baseUrl }) => ({ key, label, baseUrl })), viewports,
    legs: legs.map((l) => ({ ...l, steps: l.steps.map((s) => ({ ...s })) })),
  });

  return {
    prepare(siteKey, message, ratio = 0) {
      Object.assign(st, { stage: 'prep', site: siteKey, viewport: null, message, step: null });
      prep[siteKey] = Math.max(prep[siteKey], ratio);
      push();
    },
    ready(site) {
      prep[site.key] = 1;
      for (const l of legs) if (l.site === site.key) l.steps = planSteps(l.leg, site.profile, hasMember);
      push();
    },
    legStart({ site, viewport, leg }) {
      current = legs.find((l) => l.site === site && l.viewport === viewport && l.leg === leg);
      current.status = 'run';
      Object.assign(st, { stage: 'test', site, viewport, leg, legName: current.name, message: null, step: null, stepIndex: 0, stepTotal: current.steps.length });
      push();
    },
    stepStart({ flow, name }) {
      if (!current) return;
      const key = `${flow}|${name}`;
      let i = current.steps.findIndex((s) => s.key === key && s.status === 'wait');
      if (i < 0) i = current.steps.push({ key, name: stepName(flow, name), status: 'wait' }) - 1;
      current.steps[i].status = 'run';
      Object.assign(st, { step: current.steps[i].name, stepIndex: i + 1, stepTotal: current.steps.length });
      push();
    },
    stepEnd(rec) {
      const s = current?.steps.find((x) => x.key === `${rec.flow}|${rec.name}` && x.status === 'run');
      if (s) s.status = rec.status;
      push();
    },
    legEnd() {
      if (!current) return;
      current.steps = current.steps.filter((s) => s.status !== 'wait');
      current.status = current.steps.some((s) => s.status === 'fail') ? 'fail' : current.steps.some((s) => s.status === 'ok') ? 'ok' : 'skip';
      current = null;
      push();
    },
    finish() { Object.assign(st, { stage: 'done', message: null, step: null }); push(); },
  };
}
