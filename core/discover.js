import { has } from './util.js';

export async function detectPlatform(d) {
  await d.goto('/');
  return d.q('detect');
}

export async function discoverProducts(d, profile, { maxCategories = 6, maxProducts = 24, onProgress } = {}) {
  const ds = profile.discover || {};
  if (!has(ds.menu) || !has(ds.productLinks)) return { products: {}, candidates: [] };
  await d.goto('/');
  const cats = (await d.q('links', ds.menu)).slice(0, maxCategories);
  const links = [];
  for (const c of cats) {
    await d.goto(c);
    for (const l of await d.q('links', ds.productLinks)) if (!links.includes(l)) links.push(l);
    if (links.length >= maxProducts) break;
  }
  const candidates = [];
  for (const [i, l] of links.slice(0, maxProducts).entries()) {
    onProgress?.(`Ürün inceleniyor ${i + 1}/${Math.min(links.length, maxProducts)}`, i + 1, Math.min(links.length, maxProducts));
    await d.goto(l);
    const info = await d.q('productInfo', null, ds);
    candidates.push({ path: l, ...info });
  }
  const ok = candidates.filter((c) => c.canAdd && !c.personalization);
  const products = {
    simple: ok.find((c) => !c.variants && !c.oldPrice)?.path || null,
    variant: ok.find((c) => c.variants > 1)?.path || null,
    campaign: (ok.find((c) => c.oldPrice && !c.variants) || ok.find((c) => c.oldPrice))?.path || null,
  };
  return { products, candidates };
}
