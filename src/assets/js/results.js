/* Results page: league tables by season (women, men, clubs), and each competition's results */
(function () {
  var G = window.GKL, el = G.el, sex = 'female', level = '', D;
  var season = document.getElementById('season'), comp = document.getElementById('comp');
  G.data().then(function (d) {
    D = d;
    var seasons = Object.keys(d.table || {}).sort().reverse();
    if (!seasons.length) seasons = [String(new Date().getFullYear())];
    seasons.forEach(function (s) { season.appendChild(new Option(s + ' season', s)); });
    season.addEventListener('change', drawTable);
    var lt = document.getElementById('level-tabs');
    (d.levels || []).concat(['Clubs']).forEach(function (name, i) {
      var b = el('button', null, name); b.type = 'button'; b.setAttribute('aria-pressed', i === 0 ? 'true' : 'false'); lt.appendChild(b);
      if (i === 0) level = name;
      b.addEventListener('click', function () {
        level = name; lt.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); }); drawTable();
      });
    });
    document.querySelectorAll('#sex-tabs button').forEach(function (b) {
      b.addEventListener('click', function () {
        sex = b.getAttribute('data-sex');
        document.querySelectorAll('#sex-tabs button').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); }); drawTable();
      });
    });
    var done = d.competitions.filter(function (c) { return c.results; }).reverse();
    if (!done.length) comp.appendChild(new Option('No results yet', ''));
    done.forEach(function (c) { comp.appendChild(new Option(c.name + ', ' + G.date(c.date, { day: 'numeric', month: 'short', year: 'numeric' }), c.id)); });
    var want = G.param('c'); if (want) comp.value = want;
    comp.addEventListener('change', function () { history.replaceState(null, '', '?c=' + encodeURIComponent(comp.value) + '#comp-results'); drawResults(); });
    drawTable(); drawResults();
  }).catch(function () { G.failed(document.getElementById('table')); });

  function drawTable() {
    var box = document.getElementById('table'); box.innerHTML = '';
    var t = (D.table || {})[season.value], clubs = level === 'Clubs';
    document.getElementById('sex-tabs').hidden = clubs;
    var rows = !t ? [] : clubs ? t.clubs : ((t.levels || {})[level] || {})[sex];
    if (!rows || !rows.length) { box.appendChild(el('p', null, 'No results here yet. The tables fill up after each competition.')); return; }
    box.appendChild(G.leagueTable(rows, clubs));
    box.appendChild(el('p', 'small muted', clubs ? 'Every lifter’s points from every competition, added together for their club.'
      : 'IKMF points from every competition' + (D.best ? ' (each lifter’s best ' + D.best + ')' : '') + ', added together.'));
  }
  function bellKg(b) { var m = String(b).match(/(2 × )?(\d+)/); return m ? +m[2] * (m[1] ? 2 : 1) : 0; }
  function drawResults() {
    var box = document.getElementById('results'); box.innerHTML = '';
    var rows = D.results.filter(function (r) { return r.comp === comp.value; });
    if (!rows.length) { box.appendChild(el('p', 'muted', 'Results appear here after each competition.')); return; }
    var lifts = (D.lifts || []).map(function (l) { return l.name; });
    var cats = {};
    var lv = D.levels || [];
    rows.forEach(function (r) { var k = (r.level || '') + '|' + r.lift + '|' + r.sex; (cats[k] = cats[k] || []).push(r); });
    var keys = Object.keys(cats).sort(function (a, b) {
      var A = a.split('|'), B = b.split('|'); return lv.indexOf(A[0]) - lv.indexOf(B[0]) || lifts.indexOf(A[1]) - lifts.indexOf(B[1]) || A[2].localeCompare(B[2]);
    });
    var wrap = el('div', 'table-wrap'), t = el('table'), tb = el('tbody');
    var head = el('tr'); ['', 'Lifter', 'Club', 'Kettlebell', 'Reps', 'Points'].forEach(function (h, i) { var th = el('th', (i >= 3 ? 'num' : '') + (i === 2 ? ' hide-narrow' : ''), h); th.scope = 'col'; head.appendChild(th); });
    var thead = el('thead'); thead.appendChild(head); t.appendChild(thead);
    keys.forEach(function (k) {
      var p = k.split('|'), ch = el('tr', 'cat-head'), td = el('td', null, (p[0] ? p[0] + ': ' : '') + p[1] + ', ' + (p[2] === 'Female' ? 'women' : p[2] === 'Male' ? 'men' : p[2])); td.colSpan = 6; ch.appendChild(td); tb.appendChild(ch);
      cats[k].sort(function (a, b) { return (a.place || 99) - (b.place || 99) || bellKg(b.bell) - bellKg(a.bell) || a.name.localeCompare(b.name); }).forEach(function (r) {
        var tr = el('tr', r.place && r.place <= 3 ? 'top3' : null);
        tr.appendChild(el('td', 'pos', r.place || '–'));
        var who = el('td', null, r.name); who.appendChild(el('span', 'sub', r.club)); tr.appendChild(who);
        tr.appendChild(el('td', 'hide-narrow', r.club));
        tr.appendChild(el('td', 'num', r.bell)); tr.appendChild(el('td', 'num', r.reps === null ? 'DNS' : r.reps)); tr.appendChild(el('td', 'num', G.pts(r.points)));
        tb.appendChild(tr);
      });
    });
    t.appendChild(tb); wrap.appendChild(t); box.appendChild(wrap);
    box.appendChild(el('p', 'small muted', 'Points are reps × the IKMF coefficient for the kettlebell × the lift’s factor (see the guide for lifters). Places are by points within each level, whatever the kettlebell weight.'));
  }
})();
