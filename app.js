import { decrypt } from './crypto.js';

// ---------- Load trip ----------
const cfg = await fetch('config.json').then(r => r.json()).catch(() => ({}));
// No ?trip= means the mTrip landing page, which lists the trips in config.json
const TRIP = new URLSearchParams(location.search).get('trip');
const T = TRIP && await fetch(`trips/${encodeURIComponent(TRIP)}.json`).then(r => r.json());
const byId = T ? Object.fromEntries(T.places.map(p => [p.id, p])) : {};
if (T?.trip.theme) {
  document.documentElement.style.setProperty('--accent', T.trip.theme);
  document.querySelector('meta[name=theme-color]').content = T.trip.theme;
}

const view = document.getElementById('view');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get: k => { try { return localStorage.getItem(`trip:${TRIP}:${k}`); } catch { return null; } },
  set: (k, v) => { try { v == null ? localStorage.removeItem(`trip:${TRIP}:${k}`) : localStorage.setItem(`trip:${TRIP}:${k}`, v); } catch {} }
};

// ---------- Private (encrypted) data ----------
let priv = null;
async function unlock(pass) {
  const box = await fetch(`trips/${TRIP}.private.enc.json`).then(r => r.ok ? r.json() : null);
  if (!box) throw new Error('No private file for this trip.');
  priv = await decrypt(box, pass);   // throws on a wrong passphrase
  store.set('pass', pass);
}
const saved = TRIP && store.get('pass');
if (saved) { try { await unlock(saved); } catch { store.set('pass', null); } }

// ---------- Links ----------
const city = T?.trip.city || '';
const apple = p => p.address
  ? `https://maps.apple.com/?address=${encodeURIComponent(p.address)}`
  : `https://maps.apple.com/?q=${encodeURIComponent(p.name)}&ll=${p.lat},${p.lng}`;
const google = p => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.address || `${p.name}, ${city}`)}`;
const APPLE = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"/></svg>';
const GOOGLE = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
const mapIcons = p => p.lat == null ? '' : `<span class="maps">
  <a class="mapicon" href="${apple(p)}" target="_blank" rel="noopener" aria-label="${esc(p.name)} in Apple Maps">${APPLE}</a>
  <a class="mapicon" href="${google(p)}" target="_blank" rel="noopener" aria-label="${esc(p.name)} in Google Maps">${GOOGLE}</a></span>`;
const chev = '<svg class="chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 6 6 6-6 6"/></svg>';

// ---------- Views ----------
function home() {
  view.innerHTML = `<section class="home">
    <h1>${esc(T.trip.title)}</h1>
    ${priv ? `<div class="dates">${esc(priv.dates)}</div>
    <div class="rule"></div>` : unlockForm()}
  </section>`;
}

function unlockForm() {
  return `<div class="card"><p class="muted">Enter the passphrase from the group chat.</p>
    <form class="unlock" id="unlock"><input id="pass" type="password" autocomplete="current-password" placeholder="Passphrase" aria-label="Passphrase"><button>Unlock</button></form>
    <div class="err" id="err" hidden>That passphrase didn't work.</div></div>`;
}

function logistics() {
  let h = `<h1 class="page-title">Logistics</h1>`;
  const s = priv.stay;
  h += `<div class="card"><h3>Hotel: ${esc(s.name)}</h3><div class="addrrow"><p class="addr">${esc(s.address)}</p>${mapIcons(s)}</div></div>`;
  h += `<h2 class="group">Tickets & Reservations</h2>${priv.bookings?.length ? `<div class="list">${priv.bookings.map(b => {
    const ok = /^(booked|confirmed|done)/i.test(b.status);
    return `<div class="row"><div><div>${esc(b.title)}</div><div class="sub">${esc(b.when)}${b.ref ? ` · Ref ${esc(b.ref)}` : ''}</div></div><span class="pill${ok ? ' ok' : ''}">${esc(b.status)}</span></div>`;
  }).join('')}</div>` : ''}`;
  if (T.gettingAround?.length) {
    h += `<h2 class="group">Getting Around</h2><div class="list">${T.gettingAround.map(g =>
      `<div class="row"><div><div>${esc(g.title)}</div><div class="sub">${esc(g.text)}</div></div></div>`).join('')}</div>`;
  }
  h += `<p style="text-align:center"><button class="linkish" id="lock">Lock Trip Details on This Phone</button></p>`;
  view.innerHTML = h;
}

function days() {
  let i = Math.min(+store.get('day') || 0, T.days.length - 1);
  const d = T.days[i];
  const recs = (title, items, inline) => items?.length ? `<h2 class="group">${title}</h2><div class="list">${items.map(s => {
    const p = s.place && byId[s.place];
    const name = p ? (p.lat == null && p.url ? `<a class="name" href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.name)}</a>` : `<span class="name">${esc(p.name)}</span>`) : `<span class="name">${esc(s.text)}</span>`;
    const note = s.note ? (inline ? `<b class="meal">${esc(s.note)}</b><span class="pipe">|</span>` : '') : '';
    return `<div class="row"><div${inline ? ' class="mealrow"' : ''}>${note}${name}${s.note && !inline ? `<div class="sub">${esc(s.note)}</div>` : ''}</div>${p ? mapIcons(p) : ''}</div>`;
  }).join('')}</div>` : '';
  view.innerHTML = `<h1 class="page-title">Days</h1>
    <div class="daypick" role="group" aria-label="Pick a day">${T.days.map((x, j) => `<button data-day="${j}" aria-pressed="${j === i}" aria-label="${esc(x.label)}">${j + 1}</button>`).join('')}</div>
    <section class="day"><h2>${esc(d.title)}</h2>${d.note ? `<p class="note">${esc(d.note)}</p>` : ''}
    ${recs('Sights Recommendations', d.sights)}${recs('Food Recommendations', d.food, true)}</section>`;
  // pad every meal label to the widest one so the pipes line up
  const meals = [...view.querySelectorAll('.meal')];
  const w = Math.max(0, ...meals.map(m => m.offsetWidth));
  meals.forEach(m => m.style.width = `${w}px`);
}

function grouped(kind, groups, title) {
  view.innerHTML = `<h1 class="page-title">${title}</h1>` + groups.map(g => {
    const ps = T.places.filter(p => p.kind === kind && p.group === g.id);
    if (!ps.length) return '';
    return `<h2 class="group">${esc(g.label)}</h2><div class="list">${ps.map(p => `
      <details><summary><span class="name">${esc(p.name)}</span><span class="end">${mapIcons(p)}${chev}</span></summary>
      <div class="body"><p>${esc(p.why)}</p>${p.tip ? `<p class="tip">${esc(p.tip)}</p>` : ''}${p.url ? `<div class="links"><a class="btn" href="${esc(p.url)}" target="_blank" rel="noopener">Website</a></div>` : ''}</div></details>`).join('')}</div>`;
  }).join('');
}

// ---------- Map (Leaflet, loaded on first use, kept alive) ----------
let mapEl, map, layers = {}, filter = 'all';
const dark = matchMedia('(prefers-color-scheme: dark)').matches;
const COL = { sight: '#127a4a', food: '#d97706', stay: dark ? '#ffffff' : '#14201a' };
function loadLeaflet() {
  if (window.L) return Promise.resolve();
  const css = document.createElement('link');
  css.rel = 'stylesheet'; css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
  document.head.append(css);
  return new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'; s.onload = res; s.onerror = rej; document.head.append(s); });
}
async function showMap() {
  if (!mapEl) {
    mapEl = document.createElement('div');
    mapEl.className = 'mapwrap';
    mapEl.innerHTML = `<div id="leaflet"></div><div class="mapbar">
      <button data-f="all" aria-pressed="true">All</button><button data-f="sight" aria-pressed="false">Sights</button><button data-f="food" aria-pressed="false">Food</button>
      ${T.googleMapsList ? `<a href="${esc(T.googleMapsList)}" target="_blank" rel="noopener">Google list</a>` : ''}
      <button class="locate" id="locate">Near Me</button></div>`;
    document.body.append(mapEl);
    await loadLeaflet();
    map = L.map('leaflet', { zoomControl: false }).setView(T.trip.center, T.trip.zoom || 13);
    // OSM tiles need no key; their policy requires this attribution and light use only
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);
    for (const k of ['sight', 'food', 'stay']) layers[k] = L.layerGroup().addTo(map);
    const add = (p, k) => L.circleMarker([p.lat, p.lng], { radius: k === 'stay' ? 9 : 7, color: '#fff', weight: 2, fillColor: COL[k], fillOpacity: 1 })
      .bindPopup(`<b>${esc(p.name)}</b>${p.why ? esc(p.why) + '<br>' : ''}<a href="${apple(p)}" target="_blank" rel="noopener">Apple Maps</a><a href="${google(p)}" target="_blank" rel="noopener">Google Maps</a>`)
      .addTo(layers[k]);
    T.places.filter(p => p.lat != null).forEach(p => add(p, p.kind));
    if (priv?.stay) add({ ...priv.stay }, 'stay');
    let me;
    map.on('locationfound', e => { me?.remove(); me = L.circleMarker(e.latlng, { radius: 8, color: '#fff', weight: 3, fillColor: '#2563eb', fillOpacity: 1 }).addTo(map); });
    map.on('locationerror', () => alertish('Couldn\'t get your location. Check location permissions for your browser.'));
  }
  mapEl.hidden = false;
  map.invalidateSize();
}
function alertish(msg) { const b = mapEl.querySelector('#locate'); b.textContent = 'Location off'; b.title = msg; }
function setFilter(f) {
  filter = f;
  mapEl.querySelectorAll('[data-f]').forEach(b => b.setAttribute('aria-pressed', b.dataset.f === f));
  for (const k of ['sight', 'food']) (f === 'all' || f === k) ? map.addLayer(layers[k]) : map.removeLayer(layers[k]);
}

function picker() {
  document.body.classList.add('mtrip');
  document.querySelector('.tabs').hidden = true;
  view.innerHTML = `<section class="home landing"><h1>mTrip</h1><div class="world" id="world" aria-hidden="true"></div>
    <div class="list trips">${(cfg.trips || []).map(t =>
      `<a class="row" href="?trip=${encodeURIComponent(t.id)}"><span class="name">${esc(t.title)}</span>${chev}</a>`).join('')}</div></section>`;
  worldMap();
}

// World map of countries; trip countries are highlighted and open their trip
async function worldMap() {
  const [geo] = await Promise.all([fetch('world.json').then(r => r.json()), loadLeaflet()]);
  const tripOf = Object.fromEntries((cfg.trips || []).map(t => [t.country, t]));
  const go = t => { location.search = `?trip=${encodeURIComponent(t.id)}`; };
  const m = L.map('world', { zoomControl: false, attributionControl: false, zoomSnap: 0.25, scrollWheelZoom: false, maxBounds: [[-70, -200], [90, 200]] });
  m.fitBounds([[-56, -170], [80, 190]]);
  const pins = [];
  L.geoJSON(geo, {
    style: f => ({ className: tripOf[f.id] ? 'trip' : 'land' }),
    interactive: true,
    onEachFeature: (f, layer) => {
      const t = tripOf[f.id];
      if (!t) return layer.options.interactive = false;
      layer.on('click', () => go(t));
      // countries like Ireland are a few pixels wide at world zoom, so add a pin to tap
      pins.push(L.circleMarker(layer.getBounds().getCenter(), { radius: 8, className: 'pin' })
        .bindTooltip(esc(t.title), { permanent: true, direction: 'top', offset: [0, -8] })
        .on('click', () => go(t)));
    }
  }).addTo(m);
  pins.forEach(p => p.addTo(m));
}

// ---------- Router ----------
const routes = {
  home, logistics, days,
  sights: () => grouped('sight', T.sightGroups, 'Sights'),
  food: () => grouped('food', T.foodGroups, 'Food & Drink'),
  map: null
};
function route() {
  // shortcut: UI gate only; the public trip JSON is still fetchable by URL
  const r = priv && location.hash.slice(1) in routes ? location.hash.slice(1) : 'home';
  document.querySelector('.tabs').hidden = !priv;
  document.querySelectorAll('.tabs a').forEach(a => a.toggleAttribute('aria-current', a.dataset.tab === r));
  if (r === 'map') { view.hidden = true; showMap(); return; }
  if (mapEl) mapEl.hidden = true;
  view.hidden = false;
  routes[r]();
  scrollTo(0, 0);
}
addEventListener('hashchange', route);

document.addEventListener('click', e => {
  const t = e.target.closest('[data-go],[data-day],[data-f],#locate,#lock');
  if (!t) return;
  if (t.dataset.go) location.hash = t.dataset.go;
  else if (t.dataset.day) { store.set('day', t.dataset.day); days(); }
  else if (t.dataset.f) setFilter(t.dataset.f);
  else if (t.id === 'locate') map.locate({ setView: true, maxZoom: 16 });
  else if (t.id === 'lock') { store.set('pass', null); priv = null; location.reload(); }
});
document.addEventListener('submit', async e => {
  if (e.target.id !== 'unlock') return;
  e.preventDefault();
  const btn = e.target.querySelector('button');
  btn.textContent = 'Unlocking…'; btn.disabled = true;
  try { await unlock(document.getElementById('pass').value.trim()); location.reload(); }
  catch { document.getElementById('err').hidden = false; btn.textContent = 'Unlock'; btn.disabled = false; }
});

if (TRIP) { document.body.classList.add('trip'); document.querySelector('.tohome').hidden = false; }
TRIP ? route() : picker();
