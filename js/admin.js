/* Auction Lane example — auctioneer admin panel. */
(function () {
  'use strict';
  var A = window.AL, esc = A.esc, money = A.money;
  var main = document.getElementById('main');
  var TABS = [['lots', 'Lots'], ['bidders', 'Bidders'], ['invoices', 'Invoices'], ['emails', 'Emails sent'], ['sales', 'Sales'], ['settings', 'Settings']];
  var tab = (location.hash || '#lots').slice(1);
  var editing = null;      // lot id being edited, or 'new'
  var bumping = null;      // lot id with the bump row open
  var photo = '';          // data URL of a freshly chosen photo
  var flash = '';

  function toLocal(ts) { var d = new Date(ts - new Date(ts).getTimezoneOffset() * 60000); return d.toISOString().slice(0, 16); }
  function busy() { var a = document.activeElement; return a && main.contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName); }

  function render(force) {
    if (!force && busy()) return; // never wipe a form someone is typing in
    var S = A.state;
    var unpaid = S.invoices.filter(function (i) { return !i.paid; }).length;
    main.innerHTML = '<section class="wrap admin"><div class="ahead"><div><h1>Admin panel</h1><p class="meta">In the live system this page sits behind your own login.</p></div>' +
      '<a class="btn ghost" href="index.html">View the public site</a></div>' +
      '<div class="tabs" role="tablist">' + TABS.map(function (t) {
        return '<a role="tab" href="#' + t[0] + '"' + (tab === t[0] ? ' aria-selected="true"' : '') + '>' + t[1] + (t[0] === 'invoices' && unpaid ? ' <i>' + unpaid + '</i>' : '') + '</a>';
      }).join('') + '</div>' +
      (flash ? '<p class="note ok" role="status">' + esc(flash) + '</p>' : '') +
      '<div id="pane">' + ({ lots: lotsTab, bidders: biddersTab, invoices: invoicesTab, emails: emailsTab, sales: salesTab, settings: settingsTab }[tab] || lotsTab)() + '</div></section>';
    flash = '';
    bind();
    A.tick();
  }
  window.addEventListener('hashchange', function () { tab = (location.hash || '#lots').slice(1); editing = bumping = null; render(true); });

  /* ---------- Lots ---------- */
  function lotForm(l) {
    var S = A.state, isNew = !l;
    var sale = l ? l.saleId : A.currentSale().id;
    var nextNo = A.saleLots(sale).reduce(function (m, x) { return Math.max(m, Number(x.no) || 0); }, 0) + 1;
    var lastEnd = A.saleLots(sale).reduce(function (m, x) { return Math.max(m, x.ends); }, A.sale(sale).closes - 120000);
    return '<form class="lotform" id="lotform"><h2>' + (isNew ? 'Add a lot' : 'Edit Lot ' + esc(l.no)) + '</h2>' +
      '<div class="fg">' +
      '<label class="s"><span>Lot number</span><input name="no" inputmode="numeric" required value="' + esc(l ? l.no : nextNo) + '"></label>' +
      '<label class="s"><span>Start price ($)</span><input name="start" inputmode="numeric" required value="' + esc(l ? l.start : '') + '"></label>' +
      '<label class="s"><span>Reserve ($) <em>optional</em></span><input name="reserve" inputmode="numeric" value="' + esc(l && l.reserve ? l.reserve : '') + '"></label>' +
      '<label class="w"><span>Title</span><input name="title" required value="' + esc(l ? l.title : '') + '" placeholder="e.g. Oak hall table with two drawers"></label>' +
      '<label class="w"><span>Photo</span><input name="photo" type="file" accept="image/*"><img id="prev" class="prev" alt="" src="' + esc(l ? l.img : '') + '"' + (l ? '' : ' hidden') + '></label>' +
      '<label class="w"><span>Description <em>optional</em></span><textarea name="desc" rows="3">' + esc(l ? l.desc : '') + '</textarea></label>' +
      '<label class="s"><span>Category <em>optional</em></span><input name="cat" value="' + esc(l ? l.cat : '') + '" list="cats"><datalist id="cats">' +
      S.lots.map(function (x) { return x.cat; }).filter(function (c, i, a) { return c && a.indexOf(c) === i; }).map(function (c) { return '<option value="' + esc(c) + '">'; }).join('') + '</datalist></label>' +
      '<label class="s"><span>Sale</span><select name="sale">' + S.sales.map(function (x) { return '<option value="' + x.id + '"' + (x.id === sale ? ' selected' : '') + '>' + esc(x.title) + '</option>'; }).join('') + '</select></label>' +
      '<label class="s"><span>Bidding closes</span><input name="ends" type="datetime-local" required value="' + toLocal(l ? l.ends : lastEnd + 120000) + '"></label>' +
      '</div><p class="note err" id="lotErr" role="alert" hidden></p>' +
      '<div class="two"><button class="btn" type="submit">' + (isNew ? 'Add lot' : 'Save changes') + '</button><button class="btn ghost" type="button" id="cancelLot">Cancel</button></div></form>';
  }
  function lotsTab() {
    var S = A.state;
    var out = (editing === 'new' ? lotForm(null) : '<div class="abar"><button class="btn" type="button" id="addLot">+ Add a lot</button><span class="hint">Lot number, start price and a photo. That is all a lot needs.</span></div>');
    S.sales.slice().sort(function (a, b) { return a.closes - b.closes; }).forEach(function (s) {
      var lots = A.saleLots(s.id);
      out += '<h2 class="sh">' + esc(s.title) + ' <span>' + lots.length + ' lots</span></h2>';
      if (!lots.length) { out += '<p class="desc">No lots in this sale yet.</p>'; return; }
      out += '<ul class="alots">' + lots.map(function (l) {
        if (editing === l.id) return '<li class="editing">' + lotForm(l) + '</li>';
        var open = l.status === 'open', t = A.top(l), met = A.reserveMet(l);
        var canBump = open && l.reserve && !met && A.minBid(l) <= l.reserve;
        return '<li><img src="' + esc(l.img) + '" alt="" width="96" height="72">' +
          '<div class="ai"><b>Lot ' + esc(l.no) + ' · ' + esc(l.title) + '</b>' +
          '<dl><div><dt>Start</dt><dd>' + money(l.start) + '</dd></div><div><dt>Reserve</dt><dd>' + (l.reserve ? money(l.reserve) : 'None') + '</dd></div>' +
          '<div><dt>' + (open ? 'Current' : 'Final') + '</dt><dd>' + (t ? money(t.amt) + ' <small>' + A.who(t.by) + '</small>' : 'No bids') + '</dd></div>' +
          '<div><dt>Bids</dt><dd>' + l.bids.length + '</dd></div>' +
          '<div><dt>' + (open ? 'Closes in' : 'Result') + '</dt><dd>' + (open ? '<span data-ends="' + l.ends + '"></span>' : l.status === 'sold' ? 'Sold to Paddle ' + l.winner : 'Passed in') + '</dd></div></dl>' +
          '<div class="chips">' + (open && l.reserve ? (met ? '<span class="chip ok">Reserve met</span>' : '<span class="chip warn">' + money(l.reserve - A.price(l)) + ' under reserve</span>') : '') +
          (!open ? '<span class="chip ' + (l.status === 'sold' ? 'dark">Sold ' + money(l.hammer) : '">Passed in') + '</span>' : '') + '</div>' +
          (bumping === l.id ? '<form class="bump" data-bump="' + l.id + '"><p>Place an auctioneer bid to lift the price towards the reserve. Bidders see it in the history as "Auctioneer bid".</p>' +
            '<div><button class="btn" type="button" data-toreserve="' + l.id + '">Bump to reserve (' + money(l.reserve) + ')</button>' +
            '<span class="or">or</span><label><span class="vh">Amount</span><input name="amt" inputmode="numeric" placeholder="' + A.minBid(l) + ' to ' + l.reserve + '"></label><button class="btn ghost" type="submit">Bump to this price</button></div>' +
            '<p class="note err" role="alert" hidden></p></form>' : '') +
          '</div><div class="aa">' +
          (canBump ? '<button class="btn sm" type="button" data-bumpopen="' + l.id + '">' + (bumping === l.id ? 'Cancel bump' : 'Bump price') + '</button>' : '') +
          (open ? '<button class="btn sm ghost" type="button" data-close="' + l.id + '">Close lot now</button>' : '') +
          '<button class="btn sm ghost" type="button" data-edit="' + l.id + '">Edit</button>' +
          '<a class="btn sm ghost" href="lot.html?lot=' + l.id + '">View</a>' +
          '<button class="btn sm ghost danger" type="button" data-del="' + l.id + '">Delete</button></div></li>';
      }).join('') + '</ul>';
    });
    return out;
  }
  function readPhoto(file, cb) {
    var r = new FileReader();
    r.onload = function () {
      var im = new Image();
      im.onload = function () {
        var W = 1000, H = 750, c = document.createElement('canvas'); c.width = W; c.height = H;
        var k = Math.max(W / im.width, H / im.height), w = im.width * k, h = im.height * k;
        c.getContext('2d').drawImage(im, (W - w) / 2, (H - h) / 2, w, h); // crop to the same 4:3 shape as every other lot
        cb(c.toDataURL('image/jpeg', 0.78));
      };
      im.onerror = function () { cb(''); };
      im.src = r.result;
    };
    r.readAsDataURL(file);
  }
  function saveLot(f) {
    var err = document.getElementById('lotErr');
    var no = f.no.value.trim(), start = Math.floor(Number(f.start.value)), reserve = Math.floor(Number(f.reserve.value)) || 0;
    var title = f.title.value.trim(), ends = new Date(f.ends.value).getTime(), saleId = f.sale.value;
    var l = editing === 'new' ? null : A.lot(editing), bad = '';
    if (!no) bad = 'Give the lot a number.';
    else if (A.saleLots(saleId).some(function (x) { return String(x.no) === no && (!l || x.id !== l.id); })) bad = 'Lot ' + no + ' already exists in this sale.';
    else if (!title) bad = 'Give the lot a title.';
    else if (!start || start < 1) bad = 'Enter a start price.';
    else if (reserve && reserve < start) bad = 'The reserve cannot be lower than the start price.';
    else if (!ends) bad = 'Choose when bidding closes.';
    else if (!l && !photo) bad = 'Add a photo of the lot.';
    if (bad) { err.textContent = bad; err.hidden = false; return; }
    var n = /^\d+$/.test(no) ? Number(no) : no;
    A.mutate(function (S) {
      var t = l ? A.lot(l.id) : { id: 'L' + Date.now(), bids: [], status: 'open', winner: null };
      t.no = n; t.title = title; t.start = start; t.reserve = reserve; t.desc = f.desc.value.trim(); t.cat = f.cat.value.trim();
      t.saleId = saleId; t.ends = ends; if (photo) t.img = photo;
      if (!l) S.lots.push(t);
    });
    flash = l ? 'Lot ' + no + ' saved.' : 'Lot ' + no + ' added. It is live on the lots page now.';
    editing = null; photo = '';
    render(true);
  }

  /* ---------- Other tabs ---------- */
  function biddersTab() {
    var S = A.state;
    return '<p class="desc">Everyone who has registered. Their details are saved once and reused for every sale, invoice and email.</p>' +
      '<div class="scroll"><table class="tbl"><thead><tr><th>Paddle</th><th>Name</th><th>Email</th><th>Mobile</th><th>Address</th><th>Registered for</th></tr></thead><tbody>' +
      S.bidders.slice().sort(function (a, b) { return b.paddle - a.paddle; }).map(function (b) {
        return '<tr><td><b>' + b.paddle + '</b></td><td>' + esc(b.name) + (b.sample ? ' <small>sample</small>' : S.me === b.paddle ? ' <small>you</small>' : '') + '</td><td>' + esc(b.email) + '</td><td>' + esc(b.phone) + '</td><td>' + esc(b.address) + ', ' + esc(b.suburb) + ' ' + esc(b.state) + ' ' + esc(b.postcode) + '</td><td>' +
          (b.sales.map(function (id) { var s = A.sale(id); return s ? esc(s.title) : ''; }).filter(Boolean).join(', ') || 'No sale yet') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }
  function invoicesTab() {
    var S = A.state;
    if (!S.invoices.length) return '<p class="desc">No invoices yet. As soon as a lot closes with a winner, the invoice is created here and emailed to the winner. To try it now, go to Lots and press "Close lot now" on a lot that has bids.</p>';
    return '<p class="desc">Created automatically when a lot closes. One invoice per winner per sale, with every lot they won.</p><div class="scroll"><table class="tbl"><thead><tr><th>Invoice</th><th>Bidder</th><th>Lots</th><th>Total</th><th>Status</th><th></th></tr></thead><tbody>' +
      S.invoices.slice().reverse().map(function (i) {
        var b = A.bidder(i.paddle), t = A.invoiceTotals(i);
        return '<tr><td><b>' + i.id + '</b><br><small>' + A.fmtDay(i.created) + '</small></td><td>' + esc(b.name) + '<br><small>Paddle ' + b.paddle + '</small></td><td>' + i.lines.map(function (x) { return 'Lot ' + esc(x.no); }).join(', ') + '</td><td><b>' + money(t.total) + '</b></td>' +
          '<td><span class="chip ' + (i.paid ? 'ok">Paid' : 'warn">Unpaid') + '</span></td><td class="acts"><a class="btn sm ghost" href="invoice.html?id=' + i.id + '">View</a>' +
          '<button class="btn sm' + (i.paid ? ' ghost' : '') + '" type="button" data-paid="' + i.id + '">' + (i.paid ? 'Mark unpaid' : 'Mark as paid') + '</button></td></tr>';
      }).join('') + '</tbody></table></div>';
  }
  function emailsTab() {
    var S = A.state;
    if (!S.emails.length) return '<p class="desc">No emails yet. Winners are emailed automatically the day their lot closes, with the invoice, payment details, terms and their saved details. Close a lot with bids to see one.</p>';
    return '<p class="desc">Sent automatically the same day a lot closes. Nothing for you to type or chase.</p><div class="scroll"><table class="tbl"><thead><tr><th>Sent</th><th>To</th><th>About</th><th></th></tr></thead><tbody>' +
      S.emails.slice().reverse().map(function (e) {
        var inv = S.invoices.filter(function (i) { return i.id === e.invoiceId; })[0], b = A.bidder(e.paddle);
        return '<tr><td>' + A.fmtDate(e.sent) + '</td><td>' + esc(b.name) + '<br><small>' + esc(b.email) + '</small></td><td>Won ' + inv.lines.map(function (x) { return 'Lot ' + esc(x.no); }).join(', ') + ' · ' + inv.id + '</td><td class="acts"><a class="btn sm ghost" href="email.html?id=' + e.id + '">Read the email</a></td></tr>';
      }).join('') + '</tbody></table></div>';
  }
  function salesTab() {
    var S = A.state;
    return '<p class="desc">Each sale has its own lots and its own list of registered bidders.</p><ul class="asales">' + S.sales.slice().sort(function (a, b) { return a.closes - b.closes; }).map(function (s) {
      var regs = S.bidders.filter(function (b) { return b.sales.indexOf(s.id) >= 0; }).length;
      return '<li><form data-sale="' + s.id + '"><label class="w"><span>Sale name</span><input name="title" value="' + esc(s.title) + '" required></label>' +
        '<label><span>Lots start closing</span><input name="closes" type="datetime-local" value="' + toLocal(s.closes) + '" required></label>' +
        '<button class="btn sm" type="submit">Save</button><p class="meta">' + A.saleLots(s.id).length + ' lots · ' + regs + ' registered bidders</p></form></li>';
    }).join('') + '</ul><form class="lotform" id="newSale"><h2>Add a sale</h2><div class="fg"><label class="w"><span>Sale name</span><input name="title" required placeholder="e.g. Autumn Estate Auction"></label>' +
      '<label class="s"><span>Lots start closing</span><input name="closes" type="datetime-local" required></label></div><button class="btn" type="submit">Add sale</button></form>';
  }
  function settingsTab() {
    var s = A.state.settings;
    return '<form class="lotform" id="settings"><h2>Your business</h2><div class="fg">' +
      '<label class="w"><span>Business name</span><input name="name" required value="' + esc(s.name) + '"></label>' +
      '<label class="s"><span>Email <em>optional</em></span><input name="email" type="email" value="' + esc(s.email) + '"></label>' +
      '<label class="s"><span>Phone <em>optional</em></span><input name="phone" value="' + esc(s.phone) + '"></label>' +
      '<label class="s"><span>Buyer\'s premium (%)</span><input name="premium" inputmode="decimal" value="' + esc(s.premium) + '"></label></div>' +
      '<h2>Shown on every invoice and winner\'s email</h2><div class="fg">' +
      '<label class="w"><span>Payment details</span><textarea name="payment" rows="6">' + esc(s.payment) + '</textarea></label>' +
      '<label class="w"><span>Collection details</span><textarea name="collection" rows="3">' + esc(s.collection) + '</textarea></label>' +
      '<label class="w"><span>Terms and conditions</span><textarea name="terms" rows="12">' + esc(s.terms) + '</textarea></label></div>' +
      '<h2>Other auction platforms you use</h2><p class="desc">These links show on the lots page, on every lot and in the footer. Add a new platform any time.</p>' +
      '<ul class="plats" id="plats">' + s.platforms.map(platRow).join('') + '</ul>' +
      '<button class="btn sm ghost" type="button" id="addPlat">+ Add a platform</button>' +
      '<div class="savebar"><button class="btn" type="submit">Save settings</button></div></form>';
  }
  function platRow(p) {
    return '<li><label><span>Name</span><input data-p="name" value="' + esc(p.name) + '" placeholder="e.g. Invaluable"></label><label class="w"><span>Link to your page there</span><input data-p="url" inputmode="url" autocapitalize="off" value="' + esc(p.url) + '" placeholder="https://"></label><button class="btn sm ghost danger" type="button" data-rmplat>Remove</button></li>';
  }

  /* ---------- wiring ---------- */
  function bind() {
    var el, $ = function (sel) { return Array.prototype.slice.call(main.querySelectorAll(sel)); };
    if ((el = document.getElementById('addLot'))) el.onclick = function () { editing = 'new'; photo = ''; bumping = null; render(true); document.getElementById('lotform').scrollIntoView({ block: 'start' }); };
    if ((el = document.getElementById('cancelLot'))) el.onclick = function () { editing = null; photo = ''; render(true); };
    if ((el = document.getElementById('lotform'))) {
      el.onsubmit = function (e) { e.preventDefault(); saveLot(this.elements); };
      el.elements.photo.onchange = function () {
        var f = this.files[0]; if (!f) return;
        readPhoto(f, function (url) { photo = url; var p = document.getElementById('prev'); p.src = url; p.hidden = !url; });
      };
    }
    $('[data-edit]').forEach(function (b) { b.onclick = function () { editing = b.getAttribute('data-edit'); photo = ''; bumping = null; render(true); }; });
    $('[data-del]').forEach(function (b) { b.onclick = function () {
      var l = A.lot(b.getAttribute('data-del'));
      if (confirm('Delete Lot ' + l.no + ' (' + l.title + ')? This cannot be undone.')) { A.mutate(function (S) { S.lots = S.lots.filter(function (x) { return x.id !== l.id; }); }); }
    }; });
    $('[data-close]').forEach(function (b) { b.onclick = function () {
      var l = A.lot(b.getAttribute('data-close')), t = A.top(l);
      var will = t && t.by !== 'house' && (!l.reserve || t.amt >= l.reserve) ? 'It will sell to Paddle ' + t.by + ' for ' + money(t.amt) + ', and they will be emailed their invoice.' : 'It will be passed in, because ' + (t ? 'the reserve has not been met.' : 'there are no bids.');
      if (confirm('Close Lot ' + l.no + ' now? ' + will)) { A.closeLot(l.id); flash = 'Lot ' + l.no + ' closed.'; render(true); }
    }; });
    $('[data-bumpopen]').forEach(function (b) { b.onclick = function () { var id = b.getAttribute('data-bumpopen'); bumping = bumping === id ? null : id; render(true); }; });
    $('[data-toreserve]').forEach(function (b) { b.onclick = function () {
      var l = A.lot(b.getAttribute('data-toreserve')), err = A.houseBid(l.id, l.reserve);
      if (err) alert(err); else { bumping = null; flash = 'Lot ' + l.no + ' is now at its reserve of ' + money(l.reserve) + '. The next bid wins it.'; render(true); }
    }; });
    $('[data-bump]').forEach(function (f) { f.onsubmit = function (e) {
      e.preventDefault();
      var l = A.lot(f.getAttribute('data-bump')), amt = f.elements.amt.value, err = A.houseBid(l.id, amt);
      if (err) { var p = f.querySelector('.err'); p.textContent = err; p.hidden = false; }
      else { bumping = null; flash = 'Lot ' + l.no + ' bumped to ' + money(Math.floor(Number(amt))) + '.'; render(true); }
    }; });
    $('[data-paid]').forEach(function (b) { b.onclick = function () {
      A.mutate(function (S) { var i = S.invoices.filter(function (x) { return x.id === b.getAttribute('data-paid'); })[0]; i.paid = !i.paid; });
    }; });
    $('[data-sale]').forEach(function (f) { f.onsubmit = function (e) {
      e.preventDefault();
      var t = new Date(f.elements.closes.value).getTime(); if (!t) return;
      A.mutate(function (S) { var s = A.sale(f.getAttribute('data-sale')); s.title = f.elements.title.value.trim() || s.title; s.closes = t; });
      flash = 'Sale saved.'; render(true);
    }; });
    if ((el = document.getElementById('newSale'))) el.onsubmit = function (e) {
      e.preventDefault();
      var t = new Date(this.elements.closes.value).getTime(), title = this.elements.title.value.trim(); if (!t || !title) return;
      A.mutate(function (S) { S.sales.push({ id: 'S' + Date.now(), title: title, closes: t }); });
      flash = 'Sale added. Bidders can register for it now.'; render(true);
    };
    if ((el = document.getElementById('settings'))) {
      var plats = document.getElementById('plats');
      document.getElementById('addPlat').onclick = function () { plats.insertAdjacentHTML('beforeend', platRow({ name: '', url: '' })); wirePlats(); };
      var wirePlats = function () { $('[data-rmplat]').forEach(function (b) { b.onclick = function () { b.parentNode.remove(); }; }); };
      wirePlats();
      el.onsubmit = function (e) {
        e.preventDefault();
        var f = this.elements;
        A.mutate(function (S) {
          var s = S.settings;
          s.name = f.name.value.trim() || s.name; s.email = f.email.value.trim(); s.phone = f.phone.value.trim();
          s.premium = Math.max(0, Number(f.premium.value) || 0);
          s.payment = f.payment.value.trim(); s.collection = f.collection.value.trim(); s.terms = f.terms.value.trim();
          s.platforms = Array.prototype.slice.call(plats.children).map(function (li) {
            var u = li.querySelector('[data-p=url]').value.trim();
            if (u && !/^https?:\/\//i.test(u)) u = 'https://' + u;
            return { name: li.querySelector('[data-p=name]').value.trim(), url: u };
          }).filter(function (p) { return p.name && p.url; });
        });
        flash = 'Settings saved.'; render(true); window.scrollTo(0, 0);
      };
    }
  }

  A.start('admin', function () { render(false); });
})();
