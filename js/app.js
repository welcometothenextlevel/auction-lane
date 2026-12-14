/* Auction Lane example — shared data + helpers.
   Everything is stored in this browser (localStorage) so the example works
   with no server. The live system keeps the same data in a database. */
(function () {
  'use strict';
  var KEY = 'auctionlane.example.v1';
  var MIN = 60000, DAY = 864e5;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function money(n) {
    n = Number(n) || 0;
    return '$' + n.toLocaleString('en-AU', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
  }
  function fmtDate(ts) {
    return new Date(ts).toLocaleString('en-AU', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  }
  function fmtShort(ts) {
    return new Date(ts).toLocaleString('en-AU', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).replace(' at ', ', ');
  }
  function fmtDay(ts) {
    return new Date(ts).toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric' });
  }
  function countdown(ms) {
    if (ms <= 0) return 'Closed';
    var s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600),
      m = Math.floor(s % 3600 / 60), sec = s % 60;
    if (d > 0) return d + 'd ' + h + 'h';
    if (h > 0) return h + 'h ' + m + 'm';
    return m + 'm ' + (sec < 10 ? '0' : '') + sec + 's';
  }
  function qs(name) { return new URLSearchParams(location.search).get(name); }

  /* ---------- bidding rules ---------- */
  function inc(a) { return a < 100 ? 5 : a < 500 ? 10 : a < 1000 ? 25 : a < 5000 ? 50 : 100; }
  function top(lot) { return lot.bids.length ? lot.bids[lot.bids.length - 1] : null; }
  function price(lot) { var t = top(lot); return t ? t.amt : lot.start; }
  function minBid(lot) { var t = top(lot); return t ? t.amt + inc(t.amt) : lot.start; }
  function topReal(lot) {
    for (var i = lot.bids.length - 1; i >= 0; i--) if (lot.bids[i].by !== 'house') return lot.bids[i];
    return null;
  }
  function reserveMet(lot) {
    if (!lot.reserve) return true;
    var t = topReal(lot);
    return !!t && t.amt >= lot.reserve;
  }
  function realBidCount(lot) { return lot.bids.length; }

  /* ---------- example data ---------- */
  var TERMS = [
    'Sample terms and conditions. Replace this text with your own in Admin > Settings.',
    '1. Registration. You must register before bidding. By registering you confirm your details are correct and that you are 18 or over.',
    '2. Bids. Every bid is a binding offer to buy the lot at that price. Bids cannot be withdrawn once placed.',
    '3. Reserve. Some lots have a reserve price. The auctioneer may bid on behalf of the seller up to the reserve. These bids are shown in the bid history as "Auctioneer bid".',
    '4. Buyer\'s premium. A buyer\'s premium is added to the hammer price of each lot at the rate shown on the lot page and on your invoice.',
    '5. Payment. Winning bidders are emailed an invoice the same day. Payment is due in full within 3 days of the sale closing.',
    '6. Collection. Lots can be collected once payment has cleared. Uncollected lots may incur storage fees.',
    '7. Condition. Lots are sold as described and as seen in the photos. Ask us before bidding if you would like a condition report.'
  ].join('\n');

  function seed() {
    var now = Date.now();
    var close = new Date(now + 6 * DAY); close.setHours(19, 0, 0, 0);
    var next = new Date(now + 34 * DAY); next.setHours(19, 0, 0, 0);
    var mName = function (d) { return d.toLocaleDateString('en-AU', { month: 'long' }); };
    var L = [
      ['toys', 'Four tinplate toy cars', 'Toys', 20, 0, 3, 'Four tinplate cars in yellow, green, red and white. Friction motors, played-with condition.'],
      ['clock', 'Gilt metal mantel clock, Rococo style', 'Clocks', 80, 250, 6, 'Ornate gilt case with enamel dial and Roman numerals. Height about 38 cm. Movement not tested.'],
      ['camera', 'Rolleiflex twin-lens reflex camera', 'Cameras', 150, 260, 14, 'Medium format twin-lens camera. Shutter fires, lenses clear. No case.'],
      ['painting', 'Oil on board, river landscape, unsigned', 'Art', 60, 0, 0, 'Loose, painterly landscape with a tree line and open sky. Unframed, 40 x 50 cm.'],
      ['armchair', 'Carved salon armchair with damask upholstery', 'Furniture', 100, 220, 2, 'Dark timber frame with a carved crest rail. Upholstery clean, springs firm.'],
      ['silver', 'Four silver-plate coffee pots', 'Silver', 40, 0, 4, 'Mixed makers, all with hinged lids and scroll handles. Would polish up well.'],
      ['watch', 'Gents wristwatch on a brown leather strap', 'Watches', 50, 120, 6, 'White dial with baton markers, slim steel case. Running at time of listing.'],
      ['tools', 'Woodworking tools: planes, chisels and gauges', 'Tools', 30, 0, 8, 'Workshop lot of hand planes, a full run of chisels and marking tools. Sold as one lot.'],
      ['typewriter', 'Black portable typewriter', 'Collectables', 45, 0, 0, 'Glass-topped keys, carriage moves freely. Will need a new ribbon.'],
      ['pottery', 'Twelve pieces of studio pottery', 'Ceramics', 25, 0, 2, 'Vases and bottles in cream and oatmeal glazes, tallest 30 cm. No chips found.'],
      ['ring', 'Gold cluster ring set with pale stones', 'Jewellery', 200, 450, 15, 'Yellow gold cluster setting on a split shank. Ring size N. Not hallmarked.'],
      ['rug', 'Hand-knotted wool rug, red ground', 'Rugs', 120, 300, 2, 'Geometric medallion on a red field with patterned borders. 200 x 140 cm.'],
      ['drawers', 'Timber chest of four drawers', 'Furniture', 90, 0, 7, 'Solid timber with iron drop handles. Drawers run smoothly. 95 cm wide.'],
      ['coins', 'Tray of world coins', 'Coins', 20, 0, 5, 'About 150 coins from mixed countries and years. Not sorted or catalogued.']
    ];
    var sample = [101, 102, 103, 104, 105, 106];
    var lots = L.map(function (r, i) {
      var bids = [], a = r[3];
      for (var b = 0; b < r[5]; b++) {
        bids.push({ by: sample[(i * 2 + b * 5 + (b % 2 ? 3 : 0)) % 6], amt: a, t: now - (r[5] - b) * 47 * MIN - i * 9 * MIN });
        a += inc(a);
      }
      // keep two bidders alternating so the history reads like a real contest
      for (var k = 1; k < bids.length; k++) if (bids[k].by === bids[k - 1].by) bids[k].by = sample[(sample.indexOf(bids[k].by) + 1) % 6];
      return {
        id: 'L' + (i + 1), saleId: 'S1', no: i + 1, title: r[1], cat: r[2], desc: r[6],
        start: r[3], reserve: r[4], img: 'img/lots/' + r[0] + '.webp',
        ends: i === 0 ? now + 12 * MIN : close.getTime() + i * 2 * MIN,
        bids: bids, status: 'open', winner: null
      };
    });
    var people = [
      ['Margaret Doyle', 'Warragul', '3820'], ['Tom Nguyen', 'Pakenham', '3810'], ['Helen Papas', 'Berwick', '3806'],
      ['Craig Whitford', 'Traralgon', '3844'], ['Priya Raman', 'Dandenong', '3175'], ['Stuart McKay', 'Moe', '3825']
    ];
    return {
      v: 1, created: now, me: null,
      settings: {
        name: 'Auction Lane', email: '', phone: '',
        premium: 15,
        payment: 'Bank transfer\nAccount name: Auction Lane\nBSB: 000-000\nAccount: 0000 0000\nUse your invoice number as the reference.\n(Sample details. Replace with your own in Admin > Settings.)',
        collection: 'Collection is by appointment once payment has cleared. We will confirm a time by email.',
        terms: TERMS,
        platforms: [
          { name: 'Invaluable', url: 'https://www.invaluable.com/' },
          { name: 'HiBid', url: 'https://hibid.com/' }
        ]
      },
      sales: [
        { id: 'S1', title: mName(close) + ' Online Auction', closes: close.getTime() },
        { id: 'S2', title: mName(next) + ' Online Auction', closes: next.getTime() }
      ],
      lots: lots,
      bidders: people.map(function (p, i) {
        var f = p[0].split(' ')[0].toLowerCase();
        return { paddle: 101 + i, name: p[0], email: f + '@example.com', phone: '0400 000 00' + i, address: (12 + i * 7) + ' Sample Street', suburb: p[1], state: 'VIC', postcode: p[2], sales: ['S1'], sample: true, joined: now - (9 - i) * DAY };
      }),
      invoices: [], emails: [], seq: 1001
    };
  }

  /* ---------- store ---------- */
  var state = null, listeners = [];
  function load() {
    try { state = JSON.parse(localStorage.getItem(KEY)); } catch (e) { state = null; }
    if (!state || state.v !== 1) { state = seed(); persist(); }
    return state;
  }
  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); return true; }
    catch (e) { alert('This browser is out of storage space for the example. Try a smaller photo, or reset the example.'); return false; }
  }
  function emit() { listeners.forEach(function (f) { try { f(); } catch (e) { console.error(e); } }); }
  /* Re-read first so two open tabs never overwrite each other, then save. */
  function mutate(fn) {
    load();
    var out = fn(state);
    persist(); emit();
    return out;
  }
  function onChange(f) { listeners.push(f); }
  window.addEventListener('storage', function (e) { if (e.key === KEY) { load(); emit(); } });

  function lot(id) { return state.lots.filter(function (l) { return l.id === id; })[0]; }
  function sale(id) { return state.sales.filter(function (s) { return s.id === id; })[0]; }
  function bidder(p) { return state.bidders.filter(function (b) { return b.paddle === p; })[0]; }
  function me() { return state.me ? bidder(state.me) : null; }
  function saleLots(id) { return state.lots.filter(function (l) { return l.saleId === id; }).sort(function (a, b) { return a.no - b.no; }); }
  function currentSale() {
    var withOpen = state.sales.filter(function (s) { return saleLots(s.id).some(function (l) { return l.status === 'open'; }); });
    withOpen.sort(function (a, b) { return a.closes - b.closes; });
    if (withOpen.length) return withOpen[0];
    var withLots = state.sales.filter(function (s) { return saleLots(s.id).length; }).sort(function (a, b) { return b.closes - a.closes; });
    return withLots[0] || state.sales[0];
  }
  function who(by) { return by === 'house' ? 'Auctioneer bid' : 'Paddle ' + by; }

  /* ---------- actions ---------- */
  function register(d) {
    return mutate(function (s) {
      var existing = s.me ? bidder(s.me) : null;
      if (existing) { Object.keys(d).forEach(function (k) { existing[k] = d[k]; }); return existing; }
      var p = s.bidders.reduce(function (m, b) { return Math.max(m, b.paddle); }, 100) + 1;
      var b = { paddle: p, sales: [], joined: Date.now() };
      Object.keys(d).forEach(function (k) { b[k] = d[k]; });
      s.bidders.push(b); s.me = p;
      return b;
    });
  }
  function joinSale(saleId) {
    mutate(function (s) { var b = me(); if (b && b.sales.indexOf(saleId) < 0) b.sales.push(saleId); });
  }
  function placeBid(lotId, amt) {
    return mutate(function (s) {
      var l = lot(lotId), b = me();
      if (!b) return 'Please register before bidding.';
      if (!l || l.status !== 'open' || l.ends <= Date.now()) return 'Bidding on this lot has closed.';
      if (b.sales.indexOf(l.saleId) < 0) return 'Please register for this sale first.';
      amt = Math.floor(Number(amt));
      if (!amt || amt < minBid(l)) return 'The next bid must be ' + money(minBid(l)) + ' or more.';
      l.bids.push({ by: b.paddle, amt: amt, t: Date.now() });
      return '';
    });
  }
  function houseBid(lotId, amt) {
    return mutate(function (s) {
      var l = lot(lotId);
      if (!l || l.status !== 'open') return 'This lot is closed.';
      amt = Math.floor(Number(amt));
      if (!amt || amt < minBid(l)) return 'The price must be ' + money(minBid(l)) + ' or more.';
      if (l.reserve && amt > l.reserve) return 'An auctioneer bid cannot go above the reserve (' + money(l.reserve) + ').';
      l.bids.push({ by: 'house', amt: amt, t: Date.now() });
      return '';
    });
  }

  /* Closing a lot: decide sold / passed in, then raise the invoice and the winner's email. */
  function settle(s, l) {
    if (l.status !== 'open') return;
    var t = top(l);
    if (t && t.by !== 'house' && (!l.reserve || t.amt >= l.reserve)) {
      l.status = 'sold'; l.winner = t.by; l.hammer = t.amt; l.closedAt = Date.now();
      var inv = s.invoices.filter(function (i) { return i.paddle === t.by && i.saleId === l.saleId && !i.paid; })[0];
      if (!inv) {
        inv = { id: 'INV-' + (s.seq++), paddle: t.by, saleId: l.saleId, lines: [], paid: false, created: Date.now(), premium: Number(s.settings.premium) || 0 };
        s.invoices.push(inv);
      }
      if (!inv.lines.some(function (x) { return x.lotId === l.id; })) inv.lines.push({ lotId: l.id, no: l.no, title: l.title, hammer: t.amt });
      var em = s.emails.filter(function (e) { return e.invoiceId === inv.id; })[0];
      if (em) em.sent = Date.now();
      else s.emails.push({ id: 'E' + inv.id.slice(4), invoiceId: inv.id, paddle: t.by, sent: Date.now() });
    } else {
      l.status = 'passed'; l.closedAt = Date.now();
    }
  }
  function closeLot(lotId) { mutate(function (s) { var l = lot(lotId); if (l) { l.ends = Math.min(l.ends, Date.now()); settle(s, l); } }); }
  function tick() {
    var now = Date.now();
    if (state.lots.some(function (l) { return l.status === 'open' && l.ends <= now; })) {
      mutate(function (s) { s.lots.forEach(function (l) { if (l.status === 'open' && l.ends <= Date.now()) settle(s, l); }); });
    }
    document.querySelectorAll('[data-ends]').forEach(function (el) {
      var ms = Number(el.getAttribute('data-ends')) - now;
      el.textContent = countdown(ms);
      el.classList.toggle('soon', ms > 0 && ms < 30 * MIN);
    });
  }

  function invoiceTotals(inv) {
    var hammer = inv.lines.reduce(function (a, x) { return a + x.hammer; }, 0);
    var prem = Math.round(hammer * (inv.premium || 0)) / 100;
    return { hammer: hammer, premium: prem, total: hammer + prem };
  }
  function reset() { localStorage.removeItem(KEY); location.href = 'index.html'; }

  /* ---------- shared page chrome ---------- */
  var PADDLE = '<svg viewBox="0 0 32 40" aria-hidden="true"><rect x="2" y="2" width="28" height="22" rx="4" fill="currentColor"/><rect x="13" y="22" width="6" height="16" rx="3" fill="currentColor"/><path d="M9.5 18l4.2-11h4.6l4.2 11h-3.3l-.7-2.1h-5l-.7 2.1zm4.8-4.6h3.4L16 8.6z" fill="#fff"/></svg>';
  function chrome(page) {
    var s = state.settings, b = me();
    var nav = [['index.html', 'Lots', 'lots'], ['sales.html', 'Sales', 'sales'], ['terms.html', 'Terms', 'terms']];
    var h = document.getElementById('hdr');
    if (h) h.innerHTML =
      '<div class="demo"><div class="wrap"><span>Example built for ' + esc(s.name) + '. Lots, bidders and bids are samples.</span>' +
      '<button type="button" id="resetDemo">Reset example</button></div></div>' +
      '<div class="wrap bar"><a class="logo" href="index.html">' + PADDLE + '<span>' + esc(s.name) + '</span></a>' +
      '<nav aria-label="Main">' + nav.map(function (n) { return '<a href="' + n[0] + '"' + (page === n[2] ? ' aria-current="page"' : '') + '>' + n[1] + '</a>'; }).join('') + '</nav>' +
      (b ? '<a class="btn ghost acct" href="account.html"><b>Paddle ' + b.paddle + '</b><span>My account</span></a>'
        : '<a class="btn acct" href="register.html">Register to bid</a>') + '</div>';
    var f = document.getElementById('ftr');
    if (f) f.innerHTML = '<div class="wrap foot">' +
      '<div><a class="logo" href="index.html">' + PADDLE + '<span>' + esc(s.name) + '</span></a>' +
      (s.phone || s.email ? '<p>' + [s.phone ? esc(s.phone) : '', s.email ? '<a href="mailto:' + esc(s.email) + '">' + esc(s.email) + '</a>' : ''].filter(Boolean).join(' · ') + '</p>' : '') + '</div>' +
      (s.platforms.length ? '<div><h2>Also bid with us on</h2><ul>' + s.platforms.map(function (p) { return '<li><a href="' + esc(p.url) + '" target="_blank" rel="noopener">' + esc(p.name) + ' <span aria-hidden="true">↗</span></a></li>'; }).join('') + '</ul></div>' : '') +
      '<div><h2>Bidders</h2><ul><li><a href="index.html">Current lots</a></li><li><a href="sales.html">Register for a sale</a></li><li><a href="account.html">My bids and invoices</a></li><li><a href="terms.html">Terms and conditions</a></li></ul></div>' +
      '<div><h2>Auctioneer</h2><ul><li><a href="admin.html">Admin panel</a></li></ul></div></div>';
    var r = document.getElementById('resetDemo');
    if (r) r.onclick = function () { if (confirm('Reset the example? This clears your test bids, registration and any lots you added.')) reset(); };
  }
  function platformsLine() {
    var p = state.settings.platforms;
    if (!p.length) return '';
    return 'Also listed on ' + p.map(function (x) { return '<a href="' + esc(x.url) + '" target="_blank" rel="noopener">' + esc(x.name) + '</a>'; }).join(' and ');
  }

  load();
  window.AL = {
    get state() { return state; }, esc: esc, money: money, fmtDate: fmtDate, fmtShort: fmtShort, fmtDay: fmtDay, countdown: countdown, qs: qs,
    inc: inc, top: top, price: price, minBid: minBid, topReal: topReal, reserveMet: reserveMet,
    lot: lot, sale: sale, bidder: bidder, me: me, saleLots: saleLots, currentSale: currentSale, who: who,
    register: register, joinSale: joinSale, placeBid: placeBid, houseBid: houseBid, closeLot: closeLot,
    mutate: mutate, onChange: onChange, tick: tick, invoiceTotals: invoiceTotals, chrome: chrome, platformsLine: platformsLine,
    start: function (page, render) {
      var run = function () { chrome(page); render(); tick(); };
      onChange(run); run();
      setInterval(tick, 1000);
    }
  };
})();
