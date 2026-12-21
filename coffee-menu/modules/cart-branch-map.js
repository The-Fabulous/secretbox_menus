// Cart-only map. Branches come from the same public source as SecretBox.
const CartBranchMap = (() => {
  'use strict';
  const base = 'https://unpkg.com/leaflet@1.9.4/dist/';
  let library;

  function loadAsset(tag, url, integrity) {
    return new Promise((resolve, reject) => {
      const el = document.createElement(tag);
      const fail = () => { clearTimeout(timer); el.remove(); reject(Error('Map asset unavailable')); };
      const timer = setTimeout(fail, 9000);
      el.onload = () => { clearTimeout(timer); resolve(el); };
      el.onerror = fail;
      el.integrity = integrity;
      el.crossOrigin = 'anonymous';
      if (tag === 'script') el.src = url;
      else { el.rel = 'stylesheet'; el.href = url; }
      document.head.append(el);
    });
  }

  function leaflet() {
    if (!library) {
      library = Promise.allSettled([
        loadAsset('link', base + 'leaflet.css', 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY='),
        loadAsset('script', base + 'leaflet.js', 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo='),
      ]).then(results => {
        if (results.every(result => result.status === 'fulfilled') && window.L) return window.L;
        for (const result of results) if (result.status === 'fulfilled') result.value.remove();
        throw Error('Map unavailable');
      }).catch(error => { library = null; throw error; });
    }
    return library;
  }

  const canPlot = b => Number.isFinite(b.lat) && Number.isFinite(b.lon)
    && Math.abs(b.lat) <= 85 && Math.abs(b.lon) <= 180;
  function text(tag, value, className) {
    const el = document.createElement(tag);
    el.textContent = value;
    if (className) el.className = className;
    return el;
  }

  function mount(root, rows, selectedId, t) {
    const lang = root?.dataset.mapLang || document.documentElement.lang || 'en';
    let closed = false;
    let map;
    const status = root.querySelector('[data-branch-status]');
    function say(key) { status.hidden = false; status.textContent = t(key); }

    rows.then(async branches => {
      if (closed) return;
      if (!branches.length) { say('cart_branch_empty'); return; }
      const selected = branches.find(b => b.id === selectedId);
      const surface = document.createElement('div');
      surface.className = 'cart-map-surface';
      surface.hidden = true;
      surface.setAttribute('role', 'region');
      surface.setAttribute('aria-label', t('cart_branch_map'));
      root.append(surface);
      if (selected) {
        root.append(text('p', t('cart_branch_selected') + ': ' + selected.address + ' · ' + BranchHours.display(selected, lang), 'cart-map-current'));
      }
      const addresses = document.createElement('details');
      addresses.className = 'cart-map-addresses';
      addresses.append(text('summary', t('cart_branch_addresses')));
      const list = document.createElement('ul');
      for (const branch of branches) {
        const row = text('li', branch.address + ' · ' + BranchHours.display(branch, lang));
        if (branch.id === selectedId) row.setAttribute('aria-current', 'true');
        list.append(row);
      }
      addresses.append(list);
      root.append(addresses);
      const pins = branches.filter(canPlot);
      if (!pins.length) { say('cart_branch_unavailable'); addresses.open = true; return; }
      try {
        const L = await leaflet();
        if (closed) return;
        surface.hidden = false;
        status.hidden = true;
        map = L.map(surface, { scrollWheelZoom: false, maxZoom: 19, attributionControl: true });
        map.attributionControl.setPrefix(false);
        const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors · <a href="https://www.openstreetmap.org/fixthemap">Report map issue</a>',
        });
        let tilesLoaded = false;
        tiles.on('tileload', () => { tilesLoaded = true; status.hidden = true; });
        tiles.on('load', () => {
          if (!tilesLoaded) { say('cart_branch_unavailable'); addresses.open = true; }
        });
        tiles.addTo(map);
        for (const b of pins) {
          const current = b.id === selectedId;
          L.marker([b.lat, b.lon], {
            icon: L.divIcon({
              className: current ? 'cart-map-pin is-selected' : 'cart-map-pin',
              iconSize: current ? [25, 25] : [18, 18],
            }),
            title: b.address, alt: (current ? t('cart_branch_selected') + ': ' : '') + b.address,
            zIndexOffset: current ? 1000 : 0,
          }).addTo(map).bindPopup(text('span', b.address + ' · ' + BranchHours.display(b, lang)));
        }
        map.fitBounds(pins.map(b => [b.lat, b.lon]), { padding: [38, 32], maxZoom: 15, animate: false });
      } catch {
        if (!closed) {
          map?.remove(); map = null;
          surface.hidden = true;
          say('cart_branch_unavailable');
          addresses.open = true;
        }
      }
    }).catch(() => { if (!closed) say('cart_branch_error'); });

    return () => { closed = true; map?.remove(); };
  }

  return { mount };
})();
