/* Auction Lane example — bidder-facing pages. */
(function () {
  'use strict';
  var A = window.AL, esc = A.esc, money = A.money;
  var page = document.body.getAttribute('data-page');
  var main = document.getElementById('main');

  function tag(no) { return '<span class="tag">Lot ' + esc(no) + '</span>'; }
  function myStatus(l) {
    var b = A.me(); if (!b) return '';
    var mine = l.bids.some(function (x) { return x.by === b.paddle; });
    if (l.status === 'sold' && l.winner === b.paddle) return '<span class="chip win">You won</span>';
    if (!mine) return '';
    if (l.status !== 'open') return '<span class="chip">Not won</span>';
    var t = A.top(l);
    return t.by === b.paddle ? '<span class="chip win">You\'re winning</span>' : '<span class="chip out">Outbid</span>';
  }
  function reserveChip(l) {
    if (!l.reserve || l.status !== 'open') return '';
    return A.reserveMet(l) ? '<span class="chip ok">Reserve met</span>' : '<span class="chip warn">Reserve not met</span>';
  }
  function closedChip(l) {
    if (l.status === 'sold') return '<span class="chip dark">Sold ' + money(l.hammer) + '</span>';
    if (l.status === 'passed') return '<span class="chip">Passed in</span>';
    return '';
  }
  function card(l) {
    var open = l.status === 'open';
    return '<li class="card"><a href="lot.html?lot=' + l.id + '">' +
      '<div class="ph"><img src="' + esc(l.img) + '" alt="" loading="lazy" width="400" height="300">' + tag(l.no) + '</div>' +
      '<div class="cb"><h3>' + esc(l.title) + '</h3>' +
      '<div class="row"><div><small>' + (open ? (l.bids.length ? 'Current bid' : 'Starting bid') : (l.status === 'sold' ? 'Sold for' : 'Bidding closed')) + '</small>' +
      '<strong>' + money(open ? A.price(l) : (l.hammer || A.price(l))) + '</strong></div>' +
      '<div class="r"><small>' + (open ? 'Closes in' : fmtClosed(l)) + '</small>' +
      (open ? '<strong class="time" data-ends="' + l.ends + '"></strong>' : '<strong class="time">Closed</strong>') + '</div></div>' +
      '<div class="chips"><span class="n">' + l.bids.length + (l.bids.length === 1 ? ' bid' : ' bids') + '</span>' + reserveChip(l) + closedChip(l) + myStatus(l) + '</div>' +
      '</div></a></li>';
  }
  function fmtClosed(l) { return l.status === 'sold' ? 'Paddle ' + l.winner : 'Reserve not met'; }

  /* ---------- Lots (home) ---------- */
  var ui = { q: '', cat: '', sort: 'no' };
  function lotsPage() {
    var s = A.currentSale(), lots = A.saleLots(s.id), b = A.me();
    var open = lots.filter(function (l) { return l.status === 'open'; }).length;
    var cats = lots.map(function (l) { return l.cat; }).filter(function (c, i, a) { return c && a.indexOf(c) === i; }).sort();
    var first = lots.reduce(function (m, l) { return l.status === 'open' ? Math.min(m, l.ends) : m; }, Infinity);
    var reg = b && b.sales.indexOf(s.id) >= 0;
    var keep = document.activeElement && document.activeElement.id === 'q';
    main.innerHTML =
      '<section class="salehead"><div class="wrap">' +
      '<div><h1>' + esc(s.title) + '</h1>' +
      '<p class="meta">' + lots.length + ' lots' + (open ? ' · ' + open + ' open for bidding' : ' · sale closed') + ' · Lots close from ' + A.fmtDate(s.closes) + '</p>' +
      (A.platformsLine() ? '<p class="meta alt">' + A.platformsLine() + '</p>' : '') + '</div>' +
      '<div class="cta">' + (reg ? '<p class="regd"><b>You\'re registered for this sale</b>Paddle ' + b.paddle + ' · ' + esc(b.name) + '</p>'
        : b ? '<a class="btn" href="sales.html">Register for this sale</a>'
          : '<a class="btn" href="register.html">Register to bid</a><p class="hint">Free. Takes about a minute.</p>') + '</div>' +
      '</div></section>' +
      '<section class="wrap"><form class="tools" onsubmit="return false">' +
      '<label class="grow"><span>Search lots</span><input id="q" type="search" placeholder="Lot number or keyword" value="' + esc(ui.q) + '"></label>' +
      '<label><span>Category</span><select id="cat"><option value="">All categories</option>' + cats.map(function (c) { return '<option' + (ui.cat === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select></label>' +
      '<label><span>Sort by</span><select id="sort">' + [['no', 'Lot number'], ['soon', 'Closing soonest'], ['low', 'Price: low to high'], ['high', 'Price: high to low'], ['bids', 'Most bids']].map(function (o) { return '<option value="' + o[0] + '"' + (ui.sort === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
      '</form><ul class="grid" id="grid"></ul></section>' +
      '<section class="wrap how"><h2>How bidding works</h2><ol>' +
      '<li><b>Register once</b>Enter your details one time. They are saved, so every later sale is one click.</li>' +
      '<li><b>Bid on any lot</b>Tap the bid button on a lot. The price and the bid history update for everyone as bids come in.</li>' +
      '<li><b>Win and get your email</b>When a lot closes, the winner is emailed the same day with the invoice, payment details and terms.</li>' +
      '</ol></section>';
    function draw() {
      var q = ui.q.trim().toLowerCase();
      var list = lots.filter(function (l) {
        return (!ui.cat || l.cat === ui.cat) && (!q || (l.title + ' ' + l.desc + ' ' + l.cat + ' lot ' + l.no).toLowerCase().indexOf(q) >= 0 || String(l.no) === q);
      });
      var by = { no: function (a, b) { return a.no - b.no; }, soon: function (a, b) { return (a.status !== 'open') - (b.status !== 'open') || a.ends - b.ends; }, low: function (a, b) { return A.price(a) - A.price(b); }, high: function (a, b) { return A.price(b) - A.price(a); }, bids: function (a, b) { return b.bids.length - a.bids.length; } };
      list.sort(by[ui.sort]);
      document.getElementById('grid').innerHTML = list.length ? list.map(card).join('') : '<li class="empty">No lots match that search.</li>';
      A.tick();
    }
    draw();
    var qEl = document.getElementById('q');
    qEl.oninput = function () { ui.q = qEl.value; draw(); };
    document.getElementById('cat').onchange = function () { ui.cat = this.value; draw(); };
    document.getElementById('sort').onchange = function () { ui.sort = this.value; draw(); };
    if (keep) { qEl.focus(); qEl.setSelectionRange(qEl.value.length, qEl.value.length); }
    void first;
  }

  /* ---------- Single lot ---------- */
  var pending = 0, msg = '', okMsg = '';
  function lotPage() {
    var l = A.lot(A.qs('lot'));
    if (!l) { main.innerHTML = '<section class="wrap narrow"><h1>Lot not found</h1><p><a href="index.html">Back to all lots</a></p></section>'; return; }
    document.title = 'Lot ' + l.no + ': ' + l.title + ' | ' + A.state.settings.name;
    var s = A.sale(l.saleId), b = A.me(), open = l.status === 'open', min = A.minBid(l);
    var reg = b && b.sales.indexOf(l.saleId) >= 0;
    var lots = A.saleLots(l.saleId), i = lots.indexOf(l), prev = lots[i - 1], next = lots[i + 1];
    var amtEl = document.getElementById('amt'), typed = amtEl ? amtEl.value : '', focused = amtEl && document.activeElement === amtEl;
    var prem = Number(A.state.settings.premium) || 0;
    var panel;
    if (!open) {
      panel = '<div class="closed">' + (l.status === 'sold'
        ? '<b>Sold for ' + money(l.hammer) + '</b><span>Winning bidder: Paddle ' + l.winner + '</span>' +
        (b && l.winner === b.paddle ? '<a class="btn" href="account.html#wins">See your invoice and email</a>' : '')
        : '<b>Passed in</b><span>Bidding closed without the reserve being met.</span>') + '</div>';
    } else if (!b) {
      panel = '<a class="btn big" href="register.html?next=' + encodeURIComponent('lot.html?lot=' + l.id) + '">Register to bid</a><p class="hint">Free. Your details are saved for every future sale.</p>';
    } else if (!reg) {
      panel = '<div class="join"><p><b>Register for ' + esc(s.title) + '</b>We already have your details, ' + esc(b.name.split(' ')[0]) + '. One click and you can bid.</p><button class="btn big" id="join" type="button">Register for this sale</button></div>';
    } else if (pending) {
      panel = '<div class="confirm"><p>Bid <b>' + money(pending) + '</b> on Lot ' + l.no + '?' + (prem ? '<span>Plus ' + prem + '% buyer\'s premium if you win.</span>' : '') + '</p>' +
        '<div class="two"><button class="btn big" id="yes" type="button">Confirm bid</button><button class="btn ghost big" id="no" type="button">Cancel</button></div></div>';
    } else {
      panel = '<button class="btn big" id="quick" type="button">Bid ' + money(min) + '</button>' +
        '<form class="own" id="own"><label for="amt">Or enter your own bid</label><div><span>$</span><input id="amt" inputmode="numeric" pattern="[0-9]*" placeholder="' + min + ' or more" autocomplete="off"><button class="btn ghost" type="submit">Place bid</button></div></form>';
    }
    main.innerHTML =
      '<section class="wrap lotnav"><a href="index.html">← All lots</a><span>' +
      (prev ? '<a href="lot.html?lot=' + prev.id + '">← Lot ' + prev.no + '</a>' : '') +
      (next ? '<a href="lot.html?lot=' + next.id + '">Lot ' + next.no + ' →</a>' : '') + '</span></section>' +
      '<section class="wrap lot"><div class="pic"><img src="' + esc(l.img) + '" alt="' + esc(l.title) + '" width="1000" height="750"></div>' +
      '<div class="info">' + tag(l.no) + '<h1>' + esc(l.title) + '</h1>' +
      '<p class="meta">' + esc(s.title) + (l.cat ? ' · ' + esc(l.cat) : '') + '</p>' +
      '<div class="bidbox"><div class="row"><div><small>' + (open ? (l.bids.length ? 'Current bid' : 'Starting bid') : 'Final bid') + '</small><strong class="now">' + money(A.price(l)) + '</strong></div>' +
      '<div class="r"><small>' + (open ? 'Closes in' : 'Closed') + '</small>' + (open ? '<strong class="time" data-ends="' + l.ends + '"></strong><small>' + A.fmtDate(l.ends) + '</small>' : '<strong class="time">' + A.fmtDate(l.closedAt || l.ends) + '</strong>') + '</div></div>' +
      '<div class="chips"><span class="n">' + l.bids.length + (l.bids.length === 1 ? ' bid' : ' bids') + '</span>' + reserveChip(l) + myStatus(l) + '</div>' +
      (okMsg ? '<p class="note ok" role="status">' + esc(okMsg) + '</p>' : '') + (msg ? '<p class="note err" role="alert">' + esc(msg) + '</p>' : '') +
      panel + '</div>' +
      '<h2>Description</h2><p class="desc">' + esc(l.desc || 'No description yet.') + '</p>' +
      '<dl class="facts"><div><dt>Lot number</dt><dd>' + esc(l.no) + '</dd></div><div><dt>Starting price</dt><dd>' + money(l.start) + '</dd></div>' +
      '<div><dt>Reserve</dt><dd>' + (l.reserve ? (A.reserveMet(l) ? 'Met' : 'Not yet met') : 'No reserve') + '</dd></div>' +
      (prem ? '<div><dt>Buyer\'s premium</dt><dd>' + prem + '%</dd></div>' : '') + '</dl>' +
      '<h2>Bid history</h2>' + (l.bids.length ? '<table class="hist"><thead><tr><th>Bidder</th><th>Bid</th><th>Time</th></tr></thead><tbody>' +
        l.bids.slice().reverse().map(function (x) {
          return '<tr' + (b && x.by === b.paddle ? ' class="me"' : '') + '><td>' + A.who(x.by) + (b && x.by === b.paddle ? ' (you)' : '') + '</td><td>' + money(x.amt) + '</td><td>' + A.fmtShort(x.t) + '</td></tr>';
        }).join('') + '</tbody></table>' : '<p class="desc">No bids yet. Be the first.</p>') +
      (A.platformsLine() ? '<p class="alt">' + A.platformsLine() + '.</p>' : '') +
      '</div></section>';
    var el;
    if ((el = document.getElementById('join'))) el.onclick = function () { A.joinSale(l.saleId); };
    if ((el = document.getElementById('quick'))) el.onclick = function () { msg = okMsg = ''; pending = A.minBid(l); lotPage(); A.tick(); };
    if ((el = document.getElementById('own'))) {
      var a = document.getElementById('amt');
      if (typed) a.value = typed;
      if (focused) a.focus();
      el.onsubmit = function (e) {
        e.preventDefault(); okMsg = '';
        var v = Math.floor(Number(a.value.replace(/[^0-9.]/g, '')));
        if (!v || v < A.minBid(l)) { msg = 'The next bid must be ' + money(A.minBid(l)) + ' or more.'; }
        else { msg = ''; pending = v; }
        lotPage(); A.tick();
      };
    }
    if ((el = document.getElementById('yes'))) el.onclick = function () {
      var amt = pending; pending = 0;
      var err = A.placeBid(l.id, amt);
      if (err) { msg = err; okMsg = ''; } else { msg = ''; okMsg = 'Your bid of ' + money(amt) + ' is in. You are the highest bidder.'; }
      lotPage(); A.tick();
    };
    if ((el = document.getElementById('no'))) el.onclick = function () { pending = 0; lotPage(); A.tick(); };
  }

  /* ---------- Register / details form ---------- */
  var FIELDS = [['name', 'Full name', 'text', 'name'], ['email', 'Email', 'email', 'email'], ['phone', 'Mobile', 'tel', 'tel'],
    ['address', 'Street address', 'text', 'street-address'], ['suburb', 'Suburb', 'text', 'address-level2'], ['state', 'State', 'text', 'address-level1'], ['postcode', 'Postcode', 'text', 'postal-code']];
  function form(b, label) {
    return '<form class="reg" id="reg" novalidate>' + FIELDS.map(function (f) {
      return '<label class="f-' + f[0] + '"><span>' + f[1] + '</span><input name="' + f[0] + '" type="' + f[2] + '" autocomplete="' + f[3] + '" required value="' + esc(b ? b[f[0]] : (f[0] === 'state' ? 'VIC' : '')) + '"' + (f[0] === 'postcode' ? ' inputmode="numeric" maxlength="4"' : '') + '></label>';
    }).join('') +
      (b ? '' : '<label class="check"><input type="checkbox" name="agree" required><span>I am 18 or over and I accept the <a href="terms.html" target="_blank">terms and conditions</a>.</span></label>') +
      '<p class="note err" id="regErr" role="alert" hidden></p><button class="btn big" type="submit">' + label + '</button></form>';
  }
  function bindForm(done) {
    var f = document.getElementById('reg');
    f.onsubmit = function (e) {
      e.preventDefault();
      var d = {}, bad = '';
      FIELDS.forEach(function (x) { d[x[0]] = f.elements[x[0]].value.trim(); if (!d[x[0]] && !bad) bad = 'Please fill in: ' + x[1].toLowerCase() + '.'; });
      if (!bad && !/^\S+@\S+\.\S+$/.test(d.email)) bad = 'Please check your email address.';
      if (!bad && f.elements.agree && !f.elements.agree.checked) bad = 'Please tick the box to accept the terms and conditions.';
      var err = document.getElementById('regErr');
      if (bad) { err.textContent = bad; err.hidden = false; return; }
      done(d);
    };
  }
  var going = false;
  function registerPage() {
    var b = A.me();
    if (going) return;
    if (b) { location.replace('account.html'); return; }
    if (document.getElementById('reg')) return; // don't wipe a half-filled form when another tab changes something
    var s = A.currentSale();
    main.innerHTML = '<section class="wrap narrow"><h1>Register to bid</h1>' +
      '<p class="lead">Fill this in once. You get a paddle number straight away and you are registered for ' + esc(s.title) + '. Your details are saved, so later sales, invoices and emails are filled in for you.</p>' +
      form(null, 'Register and get my paddle number') + '</section>';
    bindForm(function (d) {
      going = true;
      var nb = A.register(d);
      A.joinSale(s.id);
      location.href = A.qs('next') || ('account.html?welcome=' + nb.paddle);
    });
  }

  /* ---------- Sales ---------- */
  function salesPage() {
    var b = A.me();
    var sales = A.state.sales.slice().sort(function (a, c) { return a.closes - c.closes; });
    main.innerHTML = '<section class="wrap narrow"><h1>Sales</h1>' +
      '<p class="lead">' + (b ? 'Your details are on file, so registering for a sale is one click.' : 'Register once and your details are saved for every sale.') + '</p>' +
      '<ul class="sales">' + sales.map(function (s) {
        var lots = A.saleLots(s.id), open = lots.some(function (l) { return l.status === 'open'; }), done = lots.length && !open;
        var reg = b && b.sales.indexOf(s.id) >= 0;
        return '<li><div><h2>' + esc(s.title) + '</h2><p class="meta">' + (done ? 'Closed ' : 'Lots close from ') + A.fmtDate(s.closes) + ' · ' +
          (lots.length ? lots.length + ' lots' : 'Catalogue coming soon') + '</p>' +
          (lots.length && s.id === A.currentSale().id ? '<a href="index.html">View the lots</a>' : '') + '</div>' +
          '<div class="act">' + (done ? '<span class="chip">Closed</span>'
            : reg ? '<span class="chip win">Registered · Paddle ' + b.paddle + '</span>'
              : b ? '<button class="btn" type="button" data-join="' + s.id + '">Register for this sale</button>'
                : '<a class="btn" href="register.html">Register to bid</a>') + '</div></li>';
      }).join('') + '</ul>' +
      (b ? '<div class="onfile"><h2>Details we will use</h2><p>' + esc(b.name) + ' · Paddle ' + b.paddle + '<br>' + esc(b.email) + ' · ' + esc(b.phone) + '<br>' + esc(b.address) + ', ' + esc(b.suburb) + ' ' + esc(b.state) + ' ' + esc(b.postcode) + '</p><a href="account.html#details">Change my details</a></div>' : '') +
      '</section>';
    main.querySelectorAll('[data-join]').forEach(function (x) { x.onclick = function () { A.joinSale(x.getAttribute('data-join')); }; });
  }

  /* ---------- Account ---------- */
  var saved = false;
  function accountPage() {
    var b = A.me();
    if (!b) { location.replace('register.html'); return; }
    var act = document.activeElement;
    if (act && act.form && act.form.id === 'reg') return;
    var mine = A.state.lots.filter(function (l) { return l.bids.some(function (x) { return x.by === b.paddle; }); });
    var live = mine.filter(function (l) { return l.status === 'open'; });
    var invs = A.state.invoices.filter(function (i) { return i.paddle === b.paddle; });
    main.innerHTML = '<section class="wrap narrow">' +
      (A.qs('welcome') ? '<p class="note ok big" role="status"><b>You\'re registered. Your paddle number is ' + b.paddle + '.</b> You can bid on any lot now. <a href="index.html">Go to the lots</a></p>' : '') +
      '<h1>My account</h1><p class="lead">' + esc(b.name) + ' · Paddle ' + b.paddle + '</p>' +
      '<h2 id="bids">Lots I\'m bidding on</h2>' + (live.length ? '<ul class="mini">' + live.map(function (l) {
        return '<li><a href="lot.html?lot=' + l.id + '"><img src="' + esc(l.img) + '" alt="" width="80" height="60"><span><b>Lot ' + l.no + ' · ' + esc(l.title) + '</b>' + money(A.price(l)) + ' · closes in <i data-ends="' + l.ends + '"></i></span>' + myStatus(l) + '</a></li>';
      }).join('') + '</ul>' : '<p class="desc">No live bids yet. <a href="index.html">Browse the lots</a></p>') +
      '<h2 id="wins">Lots I\'ve won</h2>' + (invs.length ? invs.map(function (inv) {
        var t = A.invoiceTotals(inv), em = A.state.emails.filter(function (e) { return e.invoiceId === inv.id; })[0];
        return '<div class="wincard"><div><b>Invoice ' + inv.id + '</b><span>' + inv.lines.map(function (x) { return 'Lot ' + x.no + ' · ' + esc(x.title); }).join('<br>') + '</span></div>' +
          '<div class="amt"><strong>' + money(t.total) + '</strong><span class="chip ' + (inv.paid ? 'ok">Paid' : 'warn">Payment due') + '</span></div>' +
          '<div class="links"><a class="btn" href="invoice.html?id=' + inv.id + '">View invoice</a>' + (em ? '<a class="btn ghost" href="email.html?id=' + em.id + '">View the email we sent</a>' : '') + '</div></div>';
      }).join('') : '<p class="desc">Nothing won yet. When you win a lot, your invoice and winner\'s email appear here the same day.</p>') +
      '<h2 id="details">My details</h2>' + (saved ? '<p class="note ok" role="status">Details saved.</p>' : '') + form(b, 'Save my details') + '</section>';
    saved = false;
    bindForm(function (d) { saved = true; A.register(d); });
  }

  /* ---------- Terms ---------- */
  function termsPage() {
    var s = A.state.settings;
    main.innerHTML = '<section class="wrap narrow"><h1>Terms and conditions</h1>' +
      s.terms.split(/\n+/).map(function (p) { return '<p class="desc">' + esc(p) + '</p>'; }).join('') + '</section>';
  }

  /* ---------- Invoice + email ---------- */
  function invoiceBody(inv, compact) {
    var t = A.invoiceTotals(inv);
    return '<table class="lines"><thead><tr><th>Lot</th><th>Description</th><th>Hammer price</th></tr></thead><tbody>' +
      inv.lines.map(function (x) { return '<tr><td>' + esc(x.no) + '</td><td>' + esc(x.title) + '</td><td>' + money(x.hammer) + '</td></tr>'; }).join('') + '</tbody>' +
      '<tfoot>' + (inv.premium ? '<tr><td colspan="2">Hammer total</td><td>' + money(t.hammer) + '</td></tr><tr><td colspan="2">Buyer\'s premium (' + inv.premium + '%)</td><td>' + money(t.premium) + '</td></tr>' : '') +
      '<tr class="total"><td colspan="2">' + (inv.paid ? 'Total paid' : 'Total due') + '</td><td>' + money(t.total) + '</td></tr></tfoot></table>' + (compact ? '' : '');
  }
  function addr(b) { return esc(b.name) + '<br>' + esc(b.address) + '<br>' + esc(b.suburb) + ' ' + esc(b.state) + ' ' + esc(b.postcode) + '<br>' + esc(b.email) + '<br>' + esc(b.phone); }
  function lines(t) { return esc(t).replace(/\n/g, '<br>'); }
  function invoicePage() {
    var inv = A.state.invoices.filter(function (i) { return i.id === A.qs('id'); })[0];
    if (!inv) { main.innerHTML = '<section class="wrap narrow"><h1>Invoice not found</h1></section>'; return; }
    var s = A.state.settings, b = A.bidder(inv.paddle), sl = A.sale(inv.saleId);
    document.title = 'Invoice ' + inv.id + ' | ' + s.name;
    main.innerHTML = '<section class="wrap narrow"><div class="noprint docbar"><a href="' + (document.referrer.indexOf('admin') > 0 ? 'admin.html#invoices' : 'account.html#wins') + '">← Back</a><button class="btn ghost" type="button" onclick="print()">Print or save as PDF</button></div>' +
      '<article class="doc"><header><div><b class="biz">' + esc(s.name) + '</b>' + (s.phone || s.email ? '<span>' + esc([s.phone, s.email].filter(Boolean).join(' · ')) + '</span>' : '') + '</div>' +
      '<div class="r"><h1>Invoice</h1><span>' + inv.id + '<br>' + A.fmtDay(inv.created) + '</span>' + (inv.paid ? '<span class="chip ok">Paid</span>' : '<span class="chip warn">Payment due</span>') + '</div></header>' +
      '<div class="cols"><div><h2>Bill to</h2><p>' + addr(b) + '</p></div><div><h2>Sale</h2><p>' + esc(sl ? sl.title : '') + '<br>Paddle ' + b.paddle + '</p></div></div>' +
      invoiceBody(inv) +
      '<div class="cols"><div><h2>How to pay</h2><p>' + lines(s.payment) + '</p></div><div><h2>Collection</h2><p>' + lines(s.collection) + '</p></div></div>' +
      '</article></section>';
  }
  function emailPage() {
    var em = A.state.emails.filter(function (e) { return e.id === A.qs('id'); })[0];
    var inv = em && A.state.invoices.filter(function (i) { return i.id === em.invoiceId; })[0];
    if (!inv) { main.innerHTML = '<section class="wrap narrow"><h1>Email not found</h1></section>'; return; }
    var s = A.state.settings, b = A.bidder(inv.paddle), n = inv.lines.length, first = b.name.split(' ')[0];
    var subject = 'You won ' + (n === 1 ? 'Lot ' + inv.lines[0].no : n + ' lots') + ' at ' + s.name + ' · Invoice ' + inv.id;
    main.innerHTML = '<section class="wrap narrow"><div class="docbar"><a href="' + (document.referrer.indexOf('admin') > 0 ? 'admin.html#emails' : 'account.html#wins') + '">← Back</a><span class="hint">This is the email the winner receives automatically.</span></div>' +
      '<article class="mail"><dl><div><dt>From</dt><dd>' + esc(s.name) + (s.email ? ' &lt;' + esc(s.email) + '&gt;' : '') + '</dd></div><div><dt>To</dt><dd>' + esc(b.name) + ' &lt;' + esc(b.email) + '&gt;</dd></div>' +
      '<div><dt>Sent</dt><dd>' + A.fmtDate(em.sent) + '</dd></div><div><dt>Subject</dt><dd><b>' + esc(subject) + '</b></dd></div></dl>' +
      '<div class="body"><p>Hi ' + esc(first) + ',</p><p>Congratulations, you were the winning bidder on ' + (n === 1 ? 'this lot' : 'these lots') + '.</p>' +
      invoiceBody(inv, true) +
      '<p><a class="btn" href="invoice.html?id=' + inv.id + '">View your invoice ' + inv.id + '</a></p>' +
      '<h2>Payment details</h2><p>' + lines(s.payment) + '</p>' +
      '<h2>Collection</h2><p>' + lines(s.collection) + '</p>' +
      '<h2>Your details</h2><p>Paddle ' + b.paddle + '<br>' + addr(b) + '</p><p class="hint">These come from your registration. If anything is wrong, update it under My account.</p>' +
      '<h2>Terms and conditions</h2>' + s.terms.split(/\n+/).map(function (p) { return '<p class="small">' + esc(p) + '</p>'; }).join('') +
      '<p>Thank you for bidding with us.<br>' + esc(s.name) + '</p></div></article></section>';
  }

  var pages = { lots: lotsPage, lot: lotPage, register: registerPage, sales: salesPage, account: accountPage, terms: termsPage, invoice: invoicePage, email: emailPage };
  if (pages[page]) A.start(page, pages[page]);
})();
