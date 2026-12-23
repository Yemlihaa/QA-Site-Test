export const DOM_HELPER = function (req) {
  const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim().toLocaleLowerCase('tr');
  const isVis = (e) => !!e && (e.checkVisibility ? e.checkVisibility({ checkVisibilityCSS: true }) : !!e.offsetParent);
  const spec = (s) => (s == null ? null : typeof s === 'string' ? { css: s } : s);
  const find = (s0, root) => {
    const s = spec(s0);
    if (!s || !s.css) return [];
    let els = [...(root || document).querySelectorAll(s.css)];
    if (s.text) els = els.filter((e) => norm(e.innerText || e.textContent).includes(norm(s.text)));
    if (s.innermost) els = els.filter((e) => !els.some((o) => o !== e && e.contains(o)));
    if (s.visible) els = els.filter(isVis);
    if (s.index != null) els = els[s.index] ? [els[s.index]] : [];
    if (s.within) {
      const roots = find(s.within);
      els = els.filter((e) => roots.some((r) => r.contains(e)));
    }
    return els;
  };
  const first = (s) => find(s)[0] || null;
  const describe = (e) => e ? `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : ''}` : null;
  const { op, s, x } = req;
  switch (op) {
    case 'ready': return document.readyState;
    case 'url': return location.href;
    case 'count': return find(s).length;
    case 'visible': return isVis(first(s));
    case 'anyVisible': return find(s).some(isVis);
    case 'text': { const e = first(s); return e ? (e.innerText || e.textContent || '').trim() : null; }
    case 'texts': return find(s).map((e) => (e.innerText || e.textContent || '').trim());
    case 'value': { const e = first(s); return e ? e.value : null; }
    case 'info': {
      const e = first(s);
      return e ? { tag: e.tagName, type: e.type || null, readonly: !!e.readOnly, dropdown: e.hasAttribute('data-selector'), disabled: !!e.disabled, checked: !!e.checked, visible: isVis(e) } : null;
    }
    case 'point': {
      const els = find(s);
      const e = els.find(isVis) || els[0];
      if (!e) return { error: 'yok' };
      let r = e.getBoundingClientRect();
      if (r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth) {
        e.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
        r = e.getBoundingClientRect();
      }
      if (r.top + r.height / 2 > innerHeight || r.top + r.height / 2 < 0) {
        window.scrollBy({ top: r.top + r.height / 2 - innerHeight / 2, behavior: 'instant' });
        r = e.getBoundingClientRect();
      }
      const px = r.left + r.width / 2, py = r.top + r.height / 2;
      const top = document.elementFromPoint(px, py);
      const covered = top && !(e === top || e.contains(top) || top.contains(e)) ? describe(top.closest('[id]') || top) : null;
      const inView = py >= 0 && py <= innerHeight && px >= 0 && px <= innerWidth;
      return { x: px, y: py, w: r.width, h: r.height, covered, inView };
    }
    case 'blur': { const e = first(s); e?.blur(); document.body.click(); return true; }
    case 'focusClear': {
      const e = find(s).find(isVis) || first(s);
      if (!e) return false;
      e.focus();
      if ('value' in e) { e.value = ''; e.dispatchEvent(new Event('input', { bubbles: true })); }
      return true;
    }
    case 'change': {
      const e = document.activeElement;
      if (e) { e.dispatchEvent(new Event('change', { bubbles: true })); e.blur(); }
      return true;
    }
    case 'selectIndex': {
      const e = first(s);
      if (!e || e.tagName !== 'SELECT' || !e.options[x]) return false;
      e.selectedIndex = x;
      e.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    }
    case 'optionCount': {
      const e = first(s);
      return e && e.tagName === 'SELECT' ? e.options.length : 0;
    }
    case 'select': {
      const e = first(s);
      if (!e) return false;
      const o = [...e.options].find((o) => norm(o.text) === norm(x) || o.value === String(x));
      if (!o) return false;
      e.value = o.value;
      e.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    }
    case 'check': {
      const e = first(s);
      if (!e) return false;
      if (!!e.checked !== !!x) e.click();
      return !!e.checked === !!x;
    }
    case 'isConfirm': {
      const t = find(s).find(isVis) || first(s);
      if (!t) return false;
      return find(x).some((c) => c === t || c.contains(t) || t.contains(c));
    }
    case 'links': {
      const out = [];
      for (const a of find(s)) {
        const h = a.getAttribute('href');
        if (!h || h.startsWith('#') || h.startsWith('javascript')) continue;
        try { const u = new URL(h, location.href); if (u.host === location.host) out.push(u.pathname); } catch {}
      }
      return [...new Set(out)];
    }
    case 'productInfo': {
      const soldOut = x.variantStockData && find(x.variantStockData).length > 0 && find(x.variantInStock).length === 0;
      return {
        variants: find(x.variant).length,
        personalization: find(x.personalization).filter(isVis).length,
        oldPrice: find(x.oldPrice).filter(isVis).length,
        canAdd: !soldOut && find(x.addToCart).some(isVis),
      };
    }
    case 'detect': {
      const scripts = [...document.scripts].map((e) => e.src || '');
      const css = [...document.querySelectorAll('link[rel=stylesheet]')].map((e) => e.href || '');
      const all = scripts.concat(css);
      const os2 = scripts.some((u) => u.includes('/resources/templates/'));
      const v5 = !os2 && all.some((u) => u.includes('/srv/compressed/load/v5/') || u.includes('/theme/v5/js/'));
      const v4 = !os2 && !v5 && all.some((u) => u.includes('/js/tsoftapps/v4/'));
      const m = os2 ? all.map((u) => u.match(/\/resources\/templates\/([^/]+)\//)).find(Boolean) : all.map((u) => u.match(/\/theme\/(v[45]-[^/]+)\//)).find(Boolean);
      return { os2, v5, v4, theme: m ? m[1] : null };
    }
    default: throw new Error('Bilinmeyen işlem: ' + op);
  }
};
