/* Join, host and lifter pages: fees and points from the league settings, and the join and host forms */
(function () {
  var G = window.GKL, el = G.el, $ = function (id) { return document.getElementById(id); };
  G.data().then(function (d) {
    document.querySelectorAll('[data-fee="annual"]').forEach(function (n) { n.textContent = d.annualFee; });
    document.querySelectorAll('[data-text]').forEach(function (n) { if (d[n.getAttribute('data-text')]) n.textContent = d[n.getAttribute('data-text')]; });
    var pt = $('points-text'), ct = $('coef-table');
    if (pt && d.coef) pt.textContent = 'Your score for each set is IKMF points: your reps multiplied by the coefficient for your kettlebell, and doubled for double jerk and double long cycle. So 100 reps with a 16kg kettlebell scores ' + G.pts(100 * d.coef[16]) + ' points, and 100 reps of double jerk with two 16kg kettlebells scores ' + G.pts(200 * d.coef[16]) + '.';
    if (ct && d.coef) {
      var t = el('table'), h = el('tr'), v = el('tr');
      h.appendChild(el('th', null, 'Kettlebell')); v.appendChild(el('th', null, 'Coefficient'));
      Object.keys(d.coef).map(Number).filter(function (k) { return k <= 32; }).sort(function (a, b) { return a - b; }).forEach(function (k) { h.appendChild(el('td', 'num', k + 'kg')); v.appendChild(el('td', 'num', d.coef[k].toFixed(2))); });
      t.appendChild(h); t.appendChild(v); ct.innerHTML = ''; ct.appendChild(t);
    }
    var s = $('season');
    if (s && $('join')) {
      var y = new Date().getFullYear(), m = new Date().getMonth();
      (m >= 9 ? [y, y + 1] : [y]).forEach(function (v) { s.appendChild(new Option(String(v), v)); });
      if (m >= 9) s.value = y + 1;
    }
  }).catch(function () {});

  function check(form) {
    return Array.prototype.filter.call(form.querySelectorAll('[required]'), function (f) { return !String(f.value).trim() || !f.checkValidity(); })[0];
  }
  function wire(formId, prefix, payload, done) {
    var form = $(formId); if (!form) return;
    var err = $(prefix + 'error'), btn = $(prefix + 'send'), label = btn.textContent;
    form.addEventListener('submit', function (ev) {
      ev.preventDefault(); err.hidden = true;
      var bad = check(form);
      if (bad) { err.hidden = false; err.textContent = 'Please check: ' + ((form.querySelector('label[for="' + bad.id + '"]') || {}).textContent || '').replace(/\s+/g, ' ').trim(); bad.focus(); return; }
      btn.disabled = true; btn.textContent = 'Sending…';
      G.send(payload()).then(function (out) {
        form.hidden = true; var box = $(prefix + 'done'); box.hidden = false; done(box, out); box.focus();
      }).catch(function (e) {
        btn.disabled = false; btn.textContent = label; err.hidden = false;
        err.textContent = e && e.message && !/fetch|JSON/i.test(e.message) ? e.message : 'That didn’t send. Please try again in a minute.';
      });
    });
  }
  wire('join', '', function () {
    return { action: 'member', website: $('website').value, name: $('name').value.trim(), club: $('club').value.trim(), email: $('email').value.trim(),
             season: +$('season').value, sex: $('sex').value, born: +$('born').value };
  }, function (box, out) {
    box.appendChild(el('h2', null, out.already ? 'You’re already a member' : 'Welcome to the league'));
    box.appendChild(el('p', null, out.already ? 'You’re already registered for this season. In case you still need to pay:' : 'Thanks for joining. Here’s how to pay; it’s in your email too.'));
    G.payments(box, out.pay);
    var a = el('a', 'btn', 'Find a competition'); a.href = 'competitions.html'; box.appendChild(a);
  });
  function bells() {
    return Array.prototype.map.call(document.querySelectorAll('[data-kg]'), function (i) { return +i.value > 0 ? i.getAttribute('data-kg') + 'x' + (+i.value) : ''; }).filter(String).join(', ');
  }
  var grid = $('h-bells');
  if (grid) [8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32].forEach(function (kg) {
    var f = el('div', 'field'), l = el('label', null, kg + 'kg'), i = el('input'); i.type = 'number'; i.min = 0; i.max = 40; i.inputMode = 'numeric';
    i.id = 'kg-' + kg; l.htmlFor = i.id; i.setAttribute('data-kg', kg); i.placeholder = '0'; f.appendChild(l); f.appendChild(i); grid.appendChild(f);
  });
  wire('host', 'h-', function () {
    var v = function (id) { return $(id).value.trim(); };
    return { action: 'host', website: v('h-website'), club: v('h-club'), contact: v('h-contact'), email: v('h-email'), phone: v('h-phone'), dates: v('h-dates'),
             venue: v('h-venue'), platforms: v('h-platforms'), judges: v('h-judges'), kettlebells: bells(), notes: v('h-notes'), fee: v('h-fee'),
             start: v('h-start'), end: v('h-end'), breakAt: v('h-break'), breakMinutes: v('h-break-min') };
  }, function (box) {
    box.appendChild(el('h2', null, 'Thank you'));
    box.appendChild(el('p', null, 'We’ve got your offer and emailed you a copy. We’ll be in touch soon to agree a date.'));
  });
})();
