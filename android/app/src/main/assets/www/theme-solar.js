// Solar Gradients sky for the Solar Glass theme: the same 16 frames and sun positions as macOS's "Solar Gradients"
// dynamic wallpaper, so the panel's sky follows the sun where you are, like the Mac's desktop does.
//
// The colours are 11 samples down each frame, converted from the wallpaper's Display P3 to sRGB. The sun altitude of each
// frame comes from the wallpaper's own metadata (its "isSolar" table). The morning frames run 0..8 (midnight, sunrise ..
// noon), the afternoon frames 8..15 then 0 again; the panel picks the two frames around the sun's current altitude and
// blends them, which is what macOS does.
//
// Only sets CSS custom properties on <html> (--sky, --glass-a, --glass-b, --date); theme-solar.css uses them under the default
// theme and falls back to a fixed late-morning sky when this script does not run.
(function () {
  'use strict';

  // Used until the weather location in Settings is something other than upstream's stock Tallinn.
  var HOME = { lat: 18.52, lon: 73.86 }; // Pune
  // Degrees added to the computed sun altitude. Measured against one Mac in Pune at 17:17 and 17:35: its sky ran about
  // ten minutes ahead of a textbook sun. Set to 0 for the textbook sun.
  var ALT_OFFSET = -2.5;
  var EASE_NOON = 1.45;
  var STOPS = 11; // samples per frame, evenly from top to bottom

  var FRAMES = [
    [-87.61, '040920040922040a26050b2a060d2e080f350811400b164d0f1c6114277e1f37a1'],
    [-17.11, '0e1531101735121939141c40161f471a24521e2a5e25336f2f418342559c6170a9'],
    [-11.11, '181d3d1a20411c22461f264e232a5527305f2e376b38417a47508a6267948f858d'],
    [-5.36, '25253e2827412b2b45302f4b3634523d3b5a48446356506c6f6273937567cf8d42'],
    [0.19, '3c2b31402e334531364c3639543b3d5e413f6d4941835640a56535d97415fe7502'],
    [6.04, '373a663b3d6b3f42714647774e4e7e59578568638d7f74919f8689d59e67ffad27'],
    [11.98, '3445993649a13a4ea93f54b1465bba5064c45c70ce7080d68f95d4c3b3b9fdca79'],
    [18.45, '3552c43956cb3c5ad34160dd4767e75070f15c7cfc6d8dff87a3ffb6c0eff8dcb5'],
    [88.42, '4277ff4378ff4479ff467afe487cfe4c7fff5283fe5b89ff6b94ff8aa6ffbabbdb'],
    [18.36, '3552c33955ca3c5ad24160dc4768e75070f15c7cfc6d8cff88a3ffb6c0eef8dcb4'],
    [12.14, '3341a03545a6394aae3e4eb64556c14e5fcb5b6ad56e79dd8c8fdbc3aec1fdc480'],
    [6.45, '3534723838773d3b7e4341854b478d564f96665b9d7c6aa49f7fa0d09179fea137'],
    [0.75, '3f283c442a3f492e424e3146583549633a4d71414d844849a6553ddb631bff6301'],
    [-5.45, '2521412824452b264a2f2a51352f593c3561463d6a5548756d587d926b73cc804b'],
    [-11.20, '171c3e191d421b20481e234f222757262d602d346e373d7c464c8d6062998e8192'],
    [-17.70, '0e15300f1634111838131b3e151e461923501d295c24326d2e3f8240539b5e6eaa']
  ];
  // altitude of the sun for each frame, and the order the frames are shown in (am: midnight .. noon, pm: noon .. midnight)
  var ALT = [-87.61, -17.11, -11.11, -5.36, 0.19, 6.04, 11.98, 18.45, 88.42, 18.36, 12.14, 6.45, 0.75, -5.45, -11.2, -17.7];
  var AM = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  var PM = [8, 9, 10, 11, 12, 13, 14, 15, 0];

  var colours = FRAMES.map(function (f) {
    var out = [];
    for (var i = 0; i < STOPS; i++) {
      var h = f[1].substr(i * 6, 6);
      out.push([parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)]);
    }
    return out;
  });

  function place() {
    try {
      var w = (JSON.parse(localStorage.getItem('cfg')) || {}).weather;
      if (w && isFinite(w.lat) && isFinite(w.lon) && !(+w.lat === 59.437 && +w.lon === 24.745)) return { lat: +w.lat, lon: +w.lon };
    } catch (e) {}
    return HOME;
  }

  // NOAA's low-precision solar position: altitude in degrees and whether the sun is before ('am') or after ('pm') solar noon
  function sun(now, lat, lon) {
    var tz = -now.getTimezoneOffset() / 60;
    var start = new Date(now.getFullYear(), 0, 0);
    var day = Math.floor((now - start) / 864e5);
    var hh = now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
    var g = 2 * Math.PI / 365 * (day - 1 + (hh - 12) / 24);
    var eqt = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    var dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
    var tst = hh * 60 + eqt + 4 * lon - 60 * tz; // true solar time, minutes
    tst = ((tst % 1440) + 1440) % 1440;
    var ha = (tst / 4 - 180) * Math.PI / 180, la = lat * Math.PI / 180;
    var alt = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(ha)) * 180 / Math.PI;
    return { alt: alt, side: tst < 720 ? AM : PM };
  }

  function sky(alt, seq) {
    // the pair of neighbouring frames whose altitudes surround alt; beyond either end the end frame is used
    for (var i = 0; i < seq.length - 1; i++) {
      var a = ALT[seq[i]], b = ALT[seq[i + 1]];
      if (alt >= Math.min(a, b) && alt <= Math.max(a, b)) {
        var t = (alt - a) / (b - a);
        // the Mac stays close to the bright-morning frame for most of the morning and reaches the noon frame late: ease the
        // approach to frame 8 (measured against the Mac at 10:27, sun about 38 degrees up, which still looked like frame 7)
        if (seq[i + 1] === 8) t = Math.pow(t, EASE_NOON);
        else if (seq[i] === 8) t = 1 - Math.pow(1 - t, EASE_NOON);
        return { from: seq[i], to: seq[i + 1], t: t };
      }
    }
    return alt < ALT[seq[0]] === (ALT[seq[0]] < ALT[seq[1]]) ? { from: seq[0], to: seq[0], t: 0 } : { from: seq[seq.length - 1], to: seq[seq.length - 1], t: 0 };
  }

  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function rgb(c, a) { return 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + a + ')'; }

  function update() {
    var p = place(), s = sun(new Date(), p.lat, p.lon), k = sky(s.alt + ALT_OFFSET, s.side);
    var stops = [], i;
    for (i = 0; i < STOPS; i++) stops.push(mix(colours[k.from][i], colours[k.to][i], k.t));
    var css = 'linear-gradient(180deg,' + stops.map(function (c, n) { return rgb(c, 1) + ' ' + Math.round(n * 100 / (STOPS - 1)) + '%'; }).join(',') + ')';
    var root = document.documentElement.style;
    root.setProperty('--sky', css);
    // the glass cards pick up the sky behind them: the middle of the sky, lightened
    var mid = mix(stops[5], stops[6], .5);
    root.setProperty('--glass-a', rgb(mix(mid, [255, 255, 255], .3), .34));
    root.setProperty('--glass-b', rgb(mix(mid, [255, 255, 255], .45), .14));
    // the date is a lighter, bluer shade of the sky just behind it, as on the Mac, so it reads at noon and at dusk
    root.setProperty('--date', rgb(mix(stops[1], [136, 148, 255], .75), 1));
  }

  // fill the clock card: the digits (sized for the widest time, "00:00" plus the seconds and am/pm column) span the card,
  // and the date is sized to the same width. Solved together against the room in the card, so nothing jumps at 10:00.
  function nat(el, set) { // natural width and height of an element at 100px, measured on a hidden copy
    var c = el.cloneNode(true);
    if (set) set(c);
    c.style.cssText = 'position:absolute;visibility:hidden;left:0;top:0;width:auto;white-space:nowrap;display:' + (el.classList.contains('clock') ? 'grid' : 'inline-block') + ';font-size:100px;margin:0;text-overflow:clip;overflow:visible;max-width:none';
    el.parentNode.appendChild(c);
    var r = [c.offsetWidth, c.offsetHeight];
    el.parentNode.removeChild(c);
    return r;
  }
  function fitClock() {
    if (document.documentElement.getAttribute('data-theme') !== 'default') return;
    var boxes = document.querySelectorAll('.w-clock');
    for (var i = 0; i < boxes.length; i++) {
      var box = boxes[i], clock = box.querySelector(':scope > .clock'), date = box.querySelector(':scope > .date');
      if (!clock || !box.clientWidth) continue;
      var cs = getComputedStyle(box);
      var availW = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      var availH = box.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      for (var c = box.firstElementChild; c; c = c.nextElementSibling) {
        if (c === clock || c === date || c.offsetParent === null) continue;
        var m = getComputedStyle(c);
        availH -= c.offsetHeight + parseFloat(m.marginTop) + parseFloat(m.marginBottom);
      }
      var cr = nat(clock, function (p) {
        var hh = p.querySelector('.hh'), mm = p.querySelector('.mm');
        if (hh) hh.textContent = '00'; if (mm) mm.textContent = '00';
      });
      // the date is sized to the digits (hh:mm) only, not the seconds / am-pm column
      var dg = nat(clock, function (p) {
        var hh = p.querySelector('.hh'), mm = p.querySelector('.mm');
        if (hh) hh.textContent = '00'; if (mm) mm.textContent = '00';
        p.querySelectorAll('.sec, .ap').forEach(function (e) { e.style.display = 'none'; });
      });
      var showDate = date && date.offsetParent !== null && date.textContent.trim();
      var dr = showDate ? nat(date) : null;
      var dm = showDate ? getComputedStyle(date) : null;
      if (showDate) availH -= parseFloat(dm.marginTop) + parseFloat(dm.marginBottom);
      if (!cr[0] || !cr[1] || availW <= 0 || availH <= 0) continue;
      // clock font c: width cr0*c/100 <= availW; height cr1*c/100 + date height (date font = clock width / dr0) <= availH
      var perPx = (cr[1] + (dr ? dr[1] / dr[0] * dg[0] : 0)) / 100;
      var px = Math.floor(Math.min(availW / (cr[0] / 100), availH / perPx) * .98);
      if (px < 20) continue;
      if (clock.dataset.fit !== String(px)) { clock.style.fontSize = px + 'px'; clock.dataset.fit = String(px); }
      if (dr) {
        var dpx = Math.max(10, Math.floor(dg[0] * px / 100 / dr[0] * 100 * 10) / 10);
        if (date.dataset.fit !== String(dpx)) { date.style.fontSize = dpx + 'px'; date.dataset.fit = String(dpx); }
      }
    }
  }
  // desktop-style text: 09:27 AM and MONDAY 07 DEC. The panel rewrites these every second, so fix them as they change.
  var lang = document.documentElement.lang || navigator.language || 'en';
  function dateText(d) {
    var parts = {};
    try {
      new Intl.DateTimeFormat(lang, { weekday: 'long', day: '2-digit', month: 'short' }).formatToParts(d).forEach(function (p) { parts[p.type] = p.value; });
    } catch (e) { return null; }
    return parts.weekday && parts.day && parts.month ? parts.weekday + ' ' + parts.day + ' ' + parts.month.replace(/\.$/, '') : null;
  }
  function tidy(el) {
    if (!el || !el.classList) return;
    if (el.classList.contains('hh') && el.closest('.w-clock') && el.textContent.length === 1) el.textContent = '0' + el.textContent;
    else if (el.classList.contains('date') && el.closest('.w-clock')) {
      var t = dateText(new Date());
      if (t && el.textContent !== t) el.textContent = t;
    }
  }
  new MutationObserver(function (list) {
    for (var i = 0; i < list.length; i++) {
      var n = list[i].target;
      tidy(n.nodeType === 3 ? n.parentNode : n);
    }
  }).observe(document.body || document.documentElement, { childList: true, characterData: true, subtree: true });
  function tidyAll() { document.querySelectorAll('.w-clock .hh, .w-clock .date').forEach(tidy); }
  tidyAll();

  // page dots: hidden until the page changes, then shown for a few seconds. Upstream's own page-bar modes are untouched
  // (a docked bar stays; "hidden" stays hidden).
  var peekTimer = 0, lastPage = -1;
  function currentPage() {
    var dots = document.querySelectorAll('#dots .dot');
    for (var i = 0; i < dots.length; i++) if (dots[i].classList.contains('on')) return i;
    return -1;
  }
  function peek() {
    document.body.classList.add('dots-peek');
    clearTimeout(peekTimer);
    peekTimer = setTimeout(function () { document.body.classList.remove('dots-peek'); }, 2500);
  }
  function watchDots() {
    var dots = document.getElementById('dots');
    if (!dots) { setTimeout(watchDots, 500); return; }
    lastPage = currentPage();
    new MutationObserver(function () {
      var now = currentPage();
      if (now !== -1 && lastPage !== -1 && now !== lastPage) peek();
      if (now !== -1) lastPage = now;
    }).observe(dots, { attributes: true, attributeFilter: ['class'], subtree: true });
    // a press on the dots (when they are showing) keeps them up
    dots.addEventListener('pointerdown', function () { if (document.body.classList.contains('dots-peek')) peek(); }, true);
  }
  watchDots();

  // A shortcut key whose emoji the panel has no line icon for is drawn from Lucide instead (the small set loads on first use).
  var EMOJI_EXTRA = {"📸":"camera","✉":"mail","📩":"mail","🔍":"search","🔎":"search","🔑":"key-round","🗝":"key-round","📌":"pin","📍":"map-pin","🗺":"map","✏":"pencil","✍":"pen-line","📋":"clipboard","📎":"paperclip","🔗":"link","🧲":"magnet","🔆":"sun","🔅":"sun-dim","🌈":"rainbow","🌟":"sparkles","✨":"sparkles","💤":"moon","🕹":"joystick","🎤":"mic","🎼":"music-4","🥁":"drum","🎸":"guitar","📚":"library","📖":"book-open","🔖":"bookmark","🏷":"tag","💰":"wallet","💳":"credit-card","🛒":"shopping-cart","🛍":"shopping-bag","🎁":"gift","🎉":"party-popper","🎈":"balloon","🧯":"fire-extinguisher","🔨":"hammer","⚓":"anchor","✈":"plane","🚲":"bike","🚌":"bus","🚆":"train-front","⏰":"alarm-clock","⏹":"square","⏺":"circle","⏏":"eject","🔁":"repeat","🔂":"repeat-1","🔃":"refresh-cw","🔄":"refresh-cw","⬇":"arrow-down","⬅":"arrow-left","➡":"arrow-right","↩":"undo-2","❤":"heart","💙":"heart","👍":"thumbs-up","👎":"thumbs-down","😴":"bed","🔭":"telescope","🔬":"microscope","💊":"pill","🩺":"stethoscope","🏥":"hospital","🧳":"briefcase","🏁":"flag","🚩":"flag","🔦":"flashlight","🕯":"flame","🪑":"armchair","🚽":"toilet","🧼":"soap-dispenser-droplet","🧴":"spray-can","🍔":"hamburger","🍕":"pizza","🍎":"apple","🍺":"beer","🍷":"wine","🥤":"cup-soda","🍿":"popcorn","🎂":"cake","🧊":"snowflake","♨":"waves","🌊":"waves","⛰":"mountain","🌲":"tree-pine","🌳":"tree-deciduous","🌸":"flower","🐶":"dog","🐱":"cat","🐟":"fish","🦋":"bug","🐝":"bug","🔐":"lock-keyhole","🔏":"lock-keyhole","👤":"user","👥":"users","🏢":"building-2","🏦":"landmark","🏫":"school","🛡":"shield","🔰":"shield-check","⚔":"swords","🔧":"wrench","⚖":"scale","💼":"briefcase","📤":"upload","📥":"download","⬆":"arrow-up","⏪":"rewind","⏫":"chevrons-up","⏬":"chevrons-down","🔼":"chevron-up","🔽":"chevron-down","◀":"chevron-left","▶":"play","⏯":"play","⏸":"pause","🔙":"arrow-left","🔛":"power","⏻":"power","⭕":"circle","🟢":"circle","🔵":"circle","🟡":"circle","🚫":"ban","⛔":"octagon-x","☑":"square-check","✔":"check","✖":"x","➖":"minus","❓":"circle-help","❗":"circle-alert","ℹ":"info","📲":"smartphone","☎":"phone","📠":"printer","🌐":"globe","🛰":"satellite","🚦":"traffic-cone","🧰":"toolbox","🪛":"screwdriver","🔩":"cog","🧱":"brick-wall","🪵":"trees","🏞":"image","🎥":"video","📼":"tv","🎞":"film","📀":"disc","💿":"disc","🔈":"volume","🔊":"volume-2","🐚":"square-terminal","📟":"terminal"};
  // an icon typed by name (the Mac's icon field holds 8 characters): a Lucide stand-in, or a brand mark from Simple Icons
  var NAME_ICON = {"music":"music"}, BRANDS = ["notion", "figma", "safari", "brave", "framer", "claude", "vscode", "affinity"];
  var iconsState = 0, iconQueue = [];
  function drawIcon(el) {
    var name = el.getAttribute('data-lu'), body = window.__solarIcons && window.__solarIcons[name], brand = window.__solarBrands && window.__solarBrands[name];
    el.classList.remove('lu-wait');
    if (brand) { // a path, or [path, viewBox] for a mark drawn on another grid
      var bd = Array.isArray(brand) ? brand[0] : brand, vb = Array.isArray(brand) ? brand[1] : '0 0 24 24';
      el.innerHTML = '<svg class="ico" viewBox="' + vb + '" fill="currentColor"' + (Array.isArray(brand) ? ' fill-rule="evenodd"' : '') + ' aria-hidden="true"><path d="' + bd + '"/></svg>';
      return;
    }
    if (!body) return; // not an icon after all: the text stays as typed
    el.innerHTML = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + '</svg>';
  }
  function loadIcons(then) {
    if (iconsState === 2) { then(); return; }
    iconQueue.push(then);
    if (iconsState === 1) return;
    iconsState = 1;
    var s = document.createElement('script');
    s.src = 'theme-solar-icons.js';
    s.onload = s.onerror = function () { iconsState = 2; iconQueue.splice(0).forEach(function (f) { f(); }); };
    document.head.appendChild(s);
  }
  var iconPending = false;
  function iconify() {
    iconPending = false;
    // calendar title without the year, for a card too narrow for the whole name (shown by theme-solar.css)
    document.querySelectorAll('.cal-month').forEach(function (el) {
      var t = el.textContent;
      if (el.getAttribute('data-full') !== t) {
        el.setAttribute('data-full', t);
        el.setAttribute('data-short', t.replace(/\d{4}\s*[\u5e74\ub144.\/-]?\s*/, '').trim() || t);
      }
    });
    // shortcut keys too small for a name under the icon: icons only (theme-solar.css). Judged by the key, not the widget.
    document.querySelectorAll('.w-shortcuts').forEach(function (w) {
      var k = w.querySelector('.key:not(.k-cover)');
      if (!k) return;
      var r = k.getBoundingClientRect();
      w.classList.toggle('keys-compact', r.height > 0 && (r.height < 72 || r.width < 84));
    });
    document.querySelectorAll('.w-shortcuts .k-icon:not([data-lu]), .w-button .k-icon:not([data-lu])').forEach(function (el) {
      var raw = el.children.length ? '' : el.textContent.replace(/\uFE0F/g, '').trim(), low = raw.toLowerCase();
      var t = EMOJI_EXTRA[raw] || NAME_ICON[low] || (BRANDS.indexOf(low) >= 0 ? low : ''); // an emoji with no line icon, or a typed name
      if (!t) return;
      el.setAttribute('data-lu', t);
      el.classList.add('lu-wait');
      loadIcons(function () { drawIcon(el); });
    });
  }
  new MutationObserver(function () {
    if (!iconPending) { iconPending = true; requestAnimationFrame(iconify); }
  }).observe(document.documentElement, { childList: true, subtree: true });
  iconify();

  fitClock();
  setInterval(fitClock, 1500);
  window.addEventListener('resize', fitClock);
  window.addEventListener('resize', function () { if (!iconPending) { iconPending = true; requestAnimationFrame(iconify); } });

  update();
  setInterval(update, 60000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) update(); });
})();
