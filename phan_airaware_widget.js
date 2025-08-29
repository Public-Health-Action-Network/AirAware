/*
    PHAN AirAware Widget 
    Copyright (C) 2025 Public Health Action Network
    Author: Tarz L
    
    This program is free software: you can redistribute it and/or modify
    it under the terms of the GNU General Public License as published by
    the Free Software Foundation, either version 3 of the License, or
    (at your option) any later version.

    This program is distributed in the hope that it will be useful,
    but WITHOUT ANY WARRANTY; without even the implied warranty of
    MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
    GNU General Public License for more details.

    You should have received a copy of the GNU General Public License
    along with this program.  If not, see <https://www.gnu.org/licenses/>.

*/

(function () {
  // ---------- Session / cache ----------
  const SESSION_TTL = 1000 * 60 * 60 * 4; // 4 hours
  const SESSION_EXP_KEY = 'phanSessionExpiry';
  const SESSION_VER_KEY = 'phanSessionVersion';
  const SESSION_VER_VAL = 'v16';
  const WIDGET_COLLAPSED_KEY = 'phanWidgetCollapsed';

  function isSessionValid() {
    const ver = sessionStorage.getItem(SESSION_VER_KEY);
    const exp = Number(sessionStorage.getItem(SESSION_EXP_KEY) || 0);
    return ver === SESSION_VER_VAL && exp && Date.now() < exp;
  }
  function bumpSessionExpiry(ts = Date.now()) {
    sessionStorage.setItem(SESSION_EXP_KEY, String(ts + SESSION_TTL));
    sessionStorage.setItem(SESSION_VER_KEY, SESSION_VER_VAL);
  }
  (function clearIfExpired(){ if (!isSessionValid()) {
      const keep = new Set([SESSION_EXP_KEY, SESSION_VER_KEY, WIDGET_COLLAPSED_KEY]);
      try { for (const k of Object.keys(sessionStorage)) if (!keep.has(k)) sessionStorage.removeItem(k); } catch {}
      bumpSessionExpiry();
  }})();

  function cacheGet(key){
    if (!isSessionValid()) return null;
    try {
      const raw = sessionStorage.getItem(key);
      if (!raw) return null;
      const { ts, data } = JSON.parse(raw);
      if (!ts || Date.now() - ts > SESSION_TTL) return null;
      return data;
    } catch { return null; }
  }
  function cacheSet(key, data){
    try {
      const ts = Date.now();
      sessionStorage.setItem(key, JSON.stringify({ ts, data }));
      bumpSessionExpiry(ts);
    } catch {}
  }

  // ---------- All URLs ----------
  // Future versions will include fire, weather, alerts, and additional diseases as well as other countries.
  const ENDPOINTS = {
    ip: './phan_airaware_data.php?type=ip',
    aqiProxyBase: './phan_airaware_data.php?type=air&url=',
    covidState: 'https://www.cdc.gov/wcms/vizdata/NCEZID_DIDRI/sc2/nwsssc2statemap.json',
    covidSite:  'https://www.cdc.gov/wcms/vizdata/NCEZID_DIDRI/sc2/nwsssc2sitemap.json',
    fluState:   'https://www.cdc.gov/wcms/vizdata/NCEZID_DIDRI/FluA/nwssfluastatemap.json',
    fluSite:    'https://www.cdc.gov/wcms/vizdata/NCEZID_DIDRI/FluA/nwssfluasitemap.json',
    rsvState:   'https://www.cdc.gov/wcms/vizdata/NCEZID_DIDRI/rsv/nwssrsvstatemap.json',
    rsvSite:    'https://www.cdc.gov/wcms/vizdata/NCEZID_DIDRI/rsv/nwssrsvsitemap.json',
  };

  const CDC_URLS = {
    covid: 'https://www.cdc.gov/nwss/rv/COVID19-national-data.html',
    flu:   'https://www.cdc.gov/nwss/rv/InfluenzaA-national-data.html',
    rsv:   'https://www.cdc.gov/nwss/rv/RSV-national-data.html'
  };

  // ---------- Utils ----------
  //Miles haversine. Can swap for KM if need be.
  const toRad = d => (d * Math.PI) / 180;
  function haversineMiles(lat1, lon1, lat2, lon2) {
    const R = 3959;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat/2)**2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon/2)**2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }
  //Levels - the CDC website currently says 0-10, which it used to be, but the updated JSON only includes 0-5 for both state and site levels
  function wwClass(level) {
    if (level == null || level === '' || isNaN(Number(level))) return 'g-na';
    const v = Number(level);
    if (v <= 1) return 'g-green';
    if (v <= 2) return 'g-yellow';
    if (v <= 3) return 'g-orange';
    if (v <= 4) return 'g-red';
    return 'g-maroon';
  }
  function aqiClass(aqi) {
    if (aqi == null || aqi === '' || isNaN(Number(aqi))) return 'g-na';
    const v = Number(aqi);
    if (v <= 50) return 'g-green';
    if (v <= 100) return 'g-yellow';
    if (v <= 150) return 'g-orange';
    if (v <= 200) return 'g-red';
    if (v <= 300) return 'g-purple';
    return 'g-maroon';
  }
  function aqiText(aqi) {
    if (aqi == null || aqi === '' || isNaN(Number(aqi))) return '—';
    const v = Number(aqi);
    if (v <= 50) return 'Good';
    if (v <= 100) return 'Moderate';
    if (v <= 150) return 'Unhealthy for Sensitive Groups';
    if (v <= 200) return 'Unhealthy';
    if (v <= 300) return 'Very Unhealthy';
    return 'Hazardous';
  }
  function fmtMiles(m) { return (m == null || isNaN(m)) ? '' : ` • ~${Math.round(m * 10) / 10} mi`; }
  function createEl(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }

  // ---------- Normalizers ----------
  function normalizeStateRow(r){ return {
    state: r["State/Territory"] ?? r.state ?? null,
    abbr: r.State_Abbreviation ?? r.abbreviation ?? null,
    level: r.activity_level ?? r.value ?? null,
    desc: r.WVAL_Category ?? r.description ?? null,
    week: r.Time_Period ?? r.reporting_week ?? null
  };}
  function normalizeSiteRow(r){ return {
    id: r.Sewershed_ID ?? r.id ?? null,
    counties: r.Counties_Served ?? r.counties_served ?? null,
    level: r.activity_level ?? r.value ?? null,
    desc: r.WVAL_Category ?? r.description ?? null,
    week: r.Reporting_Week ?? r.reporting_week ?? null,
    lat: r.latitude ?? r.lat ?? null,
    lon: r.longitude ?? r.long ?? null,
    territory: r["State/Territory"] ?? r.state ?? null,
  };}

  // ---------- Fetchers ----------
  async function fetchIP(){
    const c = cacheGet('ipLoc'); if (c) return c;
    const r = await fetch(ENDPOINTS.ip); const d = await r.json(); cacheSet('ipLoc', d); return d;
  }
  async function fetchAQI(lat, lon){
    const key = `aqi:${lat},${lon}`; const c = cacheGet(key); if (c) return c;
    const url = `https://api.waqi.info/feed/geo:${lat};${lon}/?token=`;
    const r = await fetch(ENDPOINTS.aqiProxyBase + encodeURIComponent(url));
    const d = await r.json(); cacheSet(key, d); return d;
  }
  async function fetchJsonOnce(key, url){
    const c = cacheGet(key); if (c) return c;
    const r = await fetch(url); const d = await r.json(); cacheSet(key, d); return d;
  }

  // ---------- Composer ----------
  function nearestSite(lat, lon, rows){
    let best=null, dist=Infinity;
    for (const r of rows){ if (r.lat==null || r.lon==null) continue;
      const d = haversineMiles(lat, lon, r.lat, r.lon);
      if (d < dist){ dist=d; best={row:r, dist}; }
    }
    return best;
  }
  async function buildDisease(kind, stateUrl, siteUrl, userLat, userLon, stateAbbr){
    try{
      const sRaw = await fetchJsonOnce(`${kind}:state`, stateUrl);
      const tRaw = await fetchJsonOnce(`${kind}:site`, siteUrl);
      const stateList = Array.isArray(sRaw) ? sRaw.map(normalizeStateRow) : [];
      const siteList = Array.isArray(tRaw) ? tRaw.map(normalizeSiteRow) : [];
      const stateRow = (stateList.length && stateAbbr) ? (stateList.find(r => r.abbr === stateAbbr) || null) : null;
      let nearest=null,label='',miles=null;
      if (userLat!=null && userLon!=null && siteList.length){
        const best = nearestSite(userLat,userLon,siteList);
        if (best && best.row){ nearest=best.row; miles=best.dist; label = `${best.row.counties}, ${best.row.territory || stateAbbr || ''}${fmtMiles(miles)}`; }
      }
      return { stateList, siteList, stateRow, nearest, label, miles };
    }catch(e){ console.warn(`${kind} load skipped`, e); return { stateList:[], siteList:[] }; }
  }
  async function loadAllData(){
    let ip=null; try{ ip = await fetchIP(); } catch(e){ console.warn('IP lookup failed', e); }
    if (ip?.country?.iso_code !== 'US') { console.warn('Non-US country detected, skipping widget.'); return null; }

    const userLon = ip?.location?.longitude ?? null;
    const userLat = ip?.location?.latitude ?? null;
    const stateAbbr = ip?.subdivisions?.[0]?.iso_code ?? null;
    const cityName = ip?.city?.names?.en ?? null;

    let aqiBlock={}; if (userLat!=null && userLon!=null){
      try{ const aqi = await fetchAQI(userLat,userLon);
        aqiBlock = { value: aqi?.data?.aqi ?? null, source: aqi?.data?.attributions?.[0]?.url ?? null };
      }catch(e){ console.warn('AQI fetch failed', e); }
    }

    const [covid, flu, rsv] = await Promise.all([
      buildDisease('covid', ENDPOINTS.covidState, ENDPOINTS.covidSite, userLat, userLon, stateAbbr),
      buildDisease('flu',   ENDPOINTS.fluState,   ENDPOINTS.fluSite,  userLat, userLon, stateAbbr),
      buildDisease('rsv',   ENDPOINTS.rsvState,   ENDPOINTS.rsvSite,  userLat, userLon, stateAbbr),
    ]);

    const allSites = [...covid.siteList, ...flu.siteList, ...rsv.siteList];
    const uniqueSites=[]; const seen=new Set();
    for (const s of allSites){ if (!s||!s.id) continue; if (seen.has(s.id)) continue; seen.add(s.id); uniqueSites.push(s); }

    let shared=null; if (userLat!=null && userLon!=null && uniqueSites.length){
      const best = nearestSite(userLat,userLon,uniqueSites);
      if (best&&best.row){ shared={ site:best.row, miles:best.dist, label:`${best.row.counties}, ${best.row.territory || stateAbbr || ''}${fmtMiles(best.dist)}` }; }
    }

    return { user:{lat:userLat,lon:userLon,stateAbbr,city:cityName}, aqi: aqiBlock, covid, flu, rsv, uniqueSites, sharedSite: shared };
  }

  // ---------- Sections ----------
  // These are used as "rows" in the buildout of the widget
  function sectionAQI(aqiObj){
    const cls = aqiClass(aqiObj?.value);
    const rating = aqiText(aqiObj?.value);
    const src = aqiObj?.source ? `<div class="wwaq-date">Source: <a href="${aqiObj.source}" target="_blank" rel="noopener">${aqiObj.source}</a></div>` : '';
    return `
      <section class="wwaq-section ${cls}">
        <div class="wwaq-sec-title">Air Quality</div>
        <div class="wwaq-grid-inner">
          <div class="cell ${cls}">
            <div class="title">Index</div>
            <div class="val"><span class="wwaq-badge">${aqiObj?.value ?? '—'}</span><span>${rating}</span></div>
          </div>
          <div class="cell ${cls}">
            <div class="title">Rating</div>
            <div class="val"><span>${rating}</span></div>
          </div>
        </div>
        ${src}
      </section>
    `;
  }
  function sectionDisease(kind,label,url){
    if (!kind) return '';
    const headerClass = wwClass(kind.site?.level);
    const week = kind?.site?.week || kind?.state?.week || '';
    const link = url ? `<div class="wwaq-links"><a href="${url}" target="_blank" rel="noopener">CDC: More ${label} data</a></div>` : '';
    return `
      <section class="wwaq-section ${headerClass}">
        <div class="wwaq-sec-title">${label}</div>
        <div class="wwaq-grid-inner">
          <div class="cell ${wwClass(kind.state?.level)}">
            <div class="title">State</div>
            <div class="val"><span class="wwaq-badge">${kind.state?.level ?? '—'}</span><span>${kind.state?.desc ?? 'No Data'}</span></div>
          </div>
          <div class="cell ${wwClass(kind.site?.level)}">
            <div class="title">Site</div>
            <div class="val"><span class="wwaq-badge">${kind.site?.level ?? '—'}</span><span>${kind.site?.desc ?? 'No Data'}</span></div>
          </div>
        </div>
        ${week ? `<div class="wwaq-date">Reported: ${week}</div>` : ''}
        ${link}
      </section>
    `;
  }
  function sectionLogo(){
    return `
      <section class="wwaq-logo-only">
        <div class="wwaq-logo-wrap">
          <div class="wwaq-logo" role="img" aria-label="Logo"></div>
        </div>
        <div class="wwaq-github"><a href="https://github.com/Public-Health-Action-Network/AirAware" target="_blank" rel="noopener">AirAware Github</div>
      </section>
    `;
  }
  function sectionSpacer(){
    return `<section class="wwaq-section grid-spacer"><span style="font-size:12px;color:#9ca3af"> </span></section>`;
  }
  function sectionCLEAR(){
    return `
      <section class="wwaq-section wwaq-clear">
        <a href="https://clear.phan.global" target="_blank" rel="noopener"><div class="wwaq-clear-img" aria-hidden="true"></div></a>
        <div>
          <strong>Got COVID questions?</strong>
          <div><a href="https://clear.phan.global" target="_blank" rel="noopener">Our new beta chat tool has your back with citable data, email templates, and answers—no matter how basic or brain-bending. https://clear.phan.global</a></div>
        </div>
      </section>
    `;
  }

  // ---------- Render popup ----------
  function renderPopup(containerId, data, opts){
    const el = document.getElementById(containerId || 'phan-airaware-widget');
    if (!el) return;
    const options = Object.assign({ showClose:true }, opts || {});
    const locText = [data.city, data.stateAbbr].filter(Boolean).join(', ');
    const siteBanner = data.sharedSiteLabel
      ? `<div class="wwaq-banner"><strong>Using Wastewater Site</strong><small>— ${data.sharedSiteLabel}</small> (location based on your ip address)</div>`
      : `<div class="wwaq-banner"><strong>Using Wastewater Site</strong><small>— (not set)</small></div>`;

    const popup = createEl(`
      <div class="wwaq-popup" id="wwaq-popup">
        <div class="wwaq-head">
          <div class="wwaq-title">PHAN AirAware Widget</div>
          <div class="wwaq-loc">${locText || ''}</div>
          <button class="wwaq-btn" id="wwaq-collapse" aria-expanded="true" title="Collapse">▾</button>
          ${options.showClose ? '<button class="wwaq-btn" id="wwaq-close" title="Close">✕</button>' : ''}
        </div>
        <div class="wwaq-body">
          ${siteBanner}
          <div class="wwaq-grid">
            <div class="grid-aqi">${sectionAQI(data.aqi)}</div>
            <div class="grid-spacer">${sectionSpacer()}</div>
            <div class="grid-logo">${sectionLogo()}</div>
            <div class="grid-covid">${sectionDisease(data.covid, 'COVID-19', CDC_URLS.covid)}</div>
            <div class="grid-flu">${sectionDisease(data.flu, 'Flu A', CDC_URLS.flu)}</div>
            <div class="grid-rsv">${sectionDisease(data.rsv, 'RSV', CDC_URLS.rsv)}</div>
            <div class="grid-clear">${sectionCLEAR()}</div>
          </div>
        </div>
      </div>
    `);
    el.innerHTML = '';
    el.appendChild(popup);

    const root = popup;
    const btnCollapse = root.querySelector('#wwaq-collapse');
    const btnClose = root.querySelector('#wwaq-close');

    //Collapse logic to persist across the session so that it doesn't pop up expanded on each page if the user doesn't want it to.
    const wasCollapsed = sessionStorage.getItem(WIDGET_COLLAPSED_KEY) === 'true';
    if (wasCollapsed){ root.classList.add('wwaq-collapsed'); btnCollapse.textContent='▸'; btnCollapse.setAttribute('aria-expanded','false'); }

    //Optional close button. In the demo, it's not included. It's currently not persistent via session like the minimize button.
    if (btnClose) btnClose.addEventListener('click', ()=> root.remove());
    btnCollapse.addEventListener('click', ()=>{
      const collapsed = root.classList.toggle('wwaq-collapsed');
      sessionStorage.setItem(WIDGET_COLLAPSED_KEY, collapsed ? 'true' : 'false');
      btnCollapse.textContent = collapsed ? '▸' : '▾';
      btnCollapse.setAttribute('aria-expanded', String(!collapsed));
    });
  }

  // ---------- Public API ----------
  async function initPopup({ containerId='phan-airaware-widget', showClose=true }={}){
    const d = await (async function(){
      const all = await loadAllData();
      if (!all) return; // Don't render outside the US
      return {
        city: all.user.city,
        stateAbbr: all.user.stateAbbr,
        sharedSiteLabel: all.sharedSite?.label || '',
        covid: (all.covid.stateList.length && all.covid.siteList.length) ? { state: all.covid.stateRow || null, site: all.covid.nearest || null } : null,
        flu:   (all.flu.stateList.length   && all.flu.siteList.length)   ? { state: all.flu.stateRow   || null, site: all.flu.nearest   || null } : null,
        rsv:   (all.rsv.stateList.length   && all.rsv.siteList.length)   ? { state: all.rsv.stateRow   || null, site: all.rsv.nearest   || null } : null,
        aqi: all.aqi
      };
    })();
    renderPopup(containerId, d, { showClose });
  }

  // Auto-mount if container exists
  document.addEventListener('DOMContentLoaded', ()=>{
    if (document.getElementById('phan-airaware-widget')) {
      initPopup({ containerId:'phan-airaware-widget' });
    }
  });

  window.PhanAirAwareWidget = { initPopup };
})();