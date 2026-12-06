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
      if (alt >= Math.min(a, b) && alt <= Math.max(a, b)) return { from: seq[i], to: seq[i + 1], t: (alt - a) / (b - a) };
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

  update();
  setInterval(update, 60000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) update(); });
})();
