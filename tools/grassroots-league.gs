/**
 * Grassroots Kettlebell League: entries, memberships, flight lists, results and the league table.
 *
 * Everything lives in one Google Sheet (the "master sheet") in the grassrootskettlebell@gmail.com
 * account. Only the league organiser edits it. Host clubs never see it: each host gets its own
 * flight-list sheet, where it can fill in judges, payments and reps but can't change anything else.
 *
 * TABS IN THE MASTER SHEET
 *   Settings       League-wide settings: annual fee, bank details, points, emails. Edit the Value column.
 *   Competitions   One row per competition. Set Status to "Open" to take entries, and to
 *                  "Results published" to show its results and count them in the league table.
 *   Lifts          The lifts on offer. Add, rename or switch off lifts here; the website follows.
 *   Members        Annual league memberships. Tick "Paid" when the money arrives.
 *   Entries        One row per lifter per competition.
 *   Entry lifts    One row per lift entered (used to build flight lists).
 *   Results        Filled by "Import results". Don't edit by hand; fix the host's sheet and import again.
 *   Host requests  Clubs offering to host.
 *
 * THE GRASSROOTS MENU (appears in the master sheet)
 *   Add competition from host request   Click the request's row in Host requests first. Copies the host's
 *                                       details, platforms, times and kettlebells into Competitions.
 *   Make flight list             Click any cell in a competition's row in Competitions first. Works out flights,
 *                                platforms, start times and judges, and shares the sheet with the host email.
 *   Add late entries             Fits new entries into gaps, or new flights at the end, without moving anyone.
 *   Import results               Reads the reps from the host's sheet and works out IKMF points and places.
 *   Recalculate points           After a correction.
 *
 * SETTING UP (once)
 *  1. Signed in as grassrootskettlebell@gmail.com, create a new Google Sheet called "Grassroots League".
 *  2. Extensions > Apps Script. Delete what's there, paste this whole file, save.
 *  3. Choose "setup" at the top and click Run. Approve the permissions Google asks for.
 *     It makes the tabs, with example rows to edit. Reload the sheet to see the Grassroots menu.
 *  4. Fill in the Settings tab (fee, bank details) and your first competition.
 *  5. Deploy > New deployment > type "Web app". Execute as: Me. Who has access: Anyone. Deploy.
 *  6. Copy the Web app URL (ends in /exec) into assets/js/config.js on the website (scriptUrl).
 * After changing this script: Deploy > Manage deployments > pencil > Version: New version > Deploy.
 */

var TZ = 'Europe/London';

var TABS = {
  'Settings': ['Setting', 'Value', 'What it does'],
  'Competitions': ['ID', 'Name', 'Date', 'Venue', 'Town', 'Host club', 'Host contact', 'Host email',
    'Host fee', 'Host bank details', 'Host payment link', 'Payment reference', 'Entries close',
    'Platforms', 'Lifting starts', 'Lifting ends', 'Break at', 'Break minutes', 'Kettlebells', 'Max lifters',
    'Lifts offered', 'Status', 'Public notes', 'Flight list sheet'],
  'Lifts': ['Code', 'Lift', 'Group', 'Minutes', 'Kettlebells', 'Order', 'Active', 'Score factor'],
  'Members': ['Received', 'Season', 'Name', 'Email', 'Club', 'Year of birth', 'Sex', 'Fee', 'Reference', 'Paid', 'Notes'],
  'Entries': ['Received', 'Entry ID', 'Comp ID', 'Competition', 'Name', 'Email', 'Mobile', 'Club', 'Sex', 'Year of birth',
    'Age', 'Level', 'Lifts', 'League membership', 'Represented England', 'Won Beginner before', 'Level check', 'Emergency contact', 'Emergency phone',
    'Parent or guardian', 'Photos OK', 'Notes'],
  'Entry lifts': ['Ref', 'Entry ID', 'Comp ID', 'Name', 'Email', 'Club', 'Sex', 'Age', 'Lift code', 'Lift', 'Kettlebell', 'Withdrawn', 'Level'],
  'Results': ['Comp ID', 'Competition', 'Date', 'Ref', 'Name', 'Club', 'Sex', 'Lift', 'Kettlebell', 'Reps', 'Points per rep', 'Points', 'Category', 'Place', 'Imported', 'Level'],
  'Messages': ['Received', 'Topic', 'Competition', 'Anonymous', 'Name', 'Email', 'Message', 'Done'],
  'Host requests': ['Received', 'Club', 'Contact', 'Email', 'Phone', 'Dates', 'Venue and town', 'Platforms', 'Lifting starts', 'Lifting ends',
    'Break at', 'Break minutes', 'Kettlebells', 'Judges', 'Entry fee', 'Notes', 'Added as competition']
};

var DEFAULT_SETTINGS = [
  ['League name', 'Grassroots Kettlebell League', 'Used in emails and on the website.'],
  ['Organiser email', 'grassrootskettlebell@gmail.com', 'Gets a copy of host requests; lifters\' replies go here.'],
  ['Annual fee', '£10', 'League membership, paid once a season to the league account. <-- check'],
  ['Annual fee covers', 'Running the league: the website, entries and flight lists, the season\'s league table, and end-of-season medals and trophies.', 'Shown to lifters to explain the two payments.'],
  ['Host fee covers', 'The competition itself: the venue, kettlebells, judges and medals on the day. It goes straight to the host club.', 'Shown to lifters to explain the two payments.'],
  ['League account name', 'Winchester Kettlebell Club', 'Bank details for the annual fee. Sent by email only, never shown on the website.'],
  ['League sort code', '00-00-00', '<-- fill in'],
  ['League account number', '00000000', '<-- fill in'],
  ['Membership reference', 'Grassroots {season}', 'Bank reference for the annual fee. {season} becomes the year. Max 18 characters.'],
  ['Max lifts per lifter', '3', 'Per competition. Also one lift from each Group in the Lifts tab.'],
  ['Gap between flights (minutes)', '5', 'Time between the end of one flight and the start of the next.'],
  ['Rest flights between lifts', '3', 'Flights a lifter has between their own lifts. With 3, someone who lifts in flight 1 can lift again from flight 5 (they judge flight 3).'],
  ['Lifters judge', 'Yes', 'Yes: each lifter judges on their own platform two flights after their lift. No: hosts find all the judges.'],
  ['Minimum judge age', '16', 'Younger lifters aren\'t given judging; a host judge is needed instead.'],
  ['Automatic break after (flights)', '12', 'If the host hasn\'t set a break time, add one after this many flights. Blank for none.'],
  ['Automatic break (minutes)', '20', ''],
  ['Fill capacity to (%)', '90', 'Entries close when this share of the lifting slots is taken, leaving room for the flight list to work.'],
  ['Best competitions counted', '', 'League table: leave blank to add up every competition, or e.g. 3 to count each lifter\'s best 3.'],
  ['Email organiser each entry', 'No', 'Yes or No.'],
  ['Sender name', 'Grassroots Kettlebell League', 'The name entry emails come from.'],
  ['Levels', 'Beginner, Intermediate, Advanced', 'The levels lifters choose from, easiest first. Places and league tables are by level.'],
  ['Break before Beginner again (days)', '365', 'A Beginner winner can enter Beginner again after this long without a Grassroots result.']
];

var SINGLES = '2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40, 42, 44, 46, 48';
var DOUBLES = '2x2, 2x4, 2x6, 2x8, 2x10, 2x12, 2x14, 2x16, 2x18, 2x20, 2x22, 2x24, 2x26, 2x28, 2x30, 2x32, 2x34, 2x36, 2x38, 2x40, 2x42, 2x44, 2x46, 2x48';
// Score factor: points = reps x IKMF coefficient for one kettlebell of that weight x the lift's score factor.
// The league's own scale, set by the organiser. Change it in the Lifts tab, then Grassroots > Recalculate points.
var DEFAULT_LIFTS = [
  ['JM', 'One arm jerk, multi-switch', 'Jerk', 5, SINGLES, 1, 'Yes', 1],
  ['JS', 'One arm jerk, single switch', 'Jerk', 5, SINGLES, 2, 'Yes', 1.5],
  ['JD', 'Double jerk', 'Jerk', 5, DOUBLES, 3, 'Yes', 3],
  ['SM', 'Snatch, multi-switch', 'Snatch', 5, SINGLES, 4, 'Yes', 1],
  ['SS', 'Snatch, single switch', 'Snatch', 5, SINGLES, 5, 'Yes', 2],
  ['LM', 'One arm long cycle, multi-switch', 'Long cycle', 5, SINGLES, 6, 'Yes', 1.5],
  ['LS', 'One arm long cycle, single switch', 'Long cycle', 5, SINGLES, 7, 'Yes', 2.5],
  ['LD', 'Double long cycle', 'Long cycle', 5, DOUBLES, 8, 'Yes', 5]
];

// IKMF kettlebell coefficients: points = reps x coefficient. Two-kettlebell lifts score double (unlike IKMF).
// 8-40kg are the IKMF's figures; 2-6kg and 42-48kg carry on its pattern.
var COEF = { 2: 0.28, 4: 0.49, 6: 0.73, 8: 1.00, 10: 1.30, 12: 1.63, 14: 1.98, 16: 2.37, 18: 2.77, 20: 3.22, 22: 3.69, 24: 4.20, 26: 4.74, 28: 5.32, 30: 5.95, 32: 6.62, 34: 7.33, 36: 8.10, 38: 8.91, 40: 9.78,
             42: 10.70, 44: 11.67, 46: 12.69, 48: 13.76 };

// ---------------------------------------------------------------- setup and menu

function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ss.setSpreadsheetLocale('en_GB');            // day/month/year dates
  ss.setSpreadsheetTimeZone('Europe/London');
  Object.keys(TABS).forEach(function (name) {
    var sh = ss.getSheetByName(name) || ss.insertSheet(name);
    sh.getRange(1, 1, 1, TABS[name].length).setValues([TABS[name]]).setFontWeight('bold').setBackground('#e8f3e0');
    sh.setFrozenRows(1);
  });
  var set = ss.getSheetByName('Settings');
  if (set.getLastRow() < 2) {
    set.getRange(2, 1, DEFAULT_SETTINGS.length, 3).setValues(DEFAULT_SETTINGS);
    set.setColumnWidth(1, 210); set.setColumnWidth(2, 360); set.setColumnWidth(3, 420);
    set.getRange(2, 2, DEFAULT_SETTINGS.length, 2).setWrap(true);
  }
  var lifts = ss.getSheetByName('Lifts');
  if (lifts.getLastRow() < 2) lifts.getRange(2, 1, DEFAULT_LIFTS.length, 8).setValues(DEFAULT_LIFTS);
  var comps = ss.getSheetByName('Competitions');
  if (comps.getLastRow() < 2) {
    comps.getRange(2, 1, 1, 23).setValues([['WIN27', 'Winchester Grassroots', new Date(2027, 2, 13), 'Example venue, Example Road',
      'Winchester', 'Winchester Kettlebell Club', 'Simon', 'winchesterkettlebellclub@gmail.com', '£15',
      'Account: Winchester Kettlebell Club, sort code 00-00-00, account 00000000', '', 'Grassroots WIN', new Date(2027, 2, 6),
      4, '10:00', '15:00', '12:30', 30, '8x4, 12x6, 16x6, 20x4, 24x4, 28x2, 32x2', '', '', 'Planned', 'Beginners very welcome. Kettlebells provided.']]);
  }
  var col = TABS['Competitions'].indexOf('Status') + 1;
  Object.keys(NOTES).forEach(function (tab) {
    var sh = ss.getSheetByName(tab);
    Object.keys(NOTES[tab]).forEach(function (k) { var c = TABS[tab].indexOf(k); if (c >= 0) sh.getRange(1, c + 1).setNote(NOTES[tab][k]); });
  });
  ['Date', 'Entries close'].forEach(function (k) {
    var r = comps.getRange(2, TABS['Competitions'].indexOf(k) + 1, 200, 1);
    r.getValues().forEach(function (v, i) { var d = date_(v[0]); if (d && !(v[0] instanceof Date)) r.getCell(i + 1, 1).setValue(d); });   // turn typed text into real dates
    r.setNumberFormat('dd/mm/yyyy').setDataValidation(SpreadsheetApp.newDataValidation().requireDate().setAllowInvalid(false)
      .setHelpText('A date: day/month/year, e.g. 15/01/2027').build());
  });
  ['Lifting starts', 'Lifting ends', 'Break at'].forEach(function (k) { comps.getRange(2, TABS['Competitions'].indexOf(k) + 1, 200, 1).setNumberFormat('@'); });
  comps.getRange(2, col, 200, 1).setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList(['Planned', 'Open', 'Closed', 'Results published', 'Cancelled'], true).build());
  ['Members', 'Host requests', 'Entry lifts', 'Messages', 'Entries', 'Results'].forEach(function (t) { compact_(ss.getSheetByName(t), TABS[t].length); });
  ss.getSheetByName('Members').getRange(2, TABS['Members'].indexOf('Paid') + 1, 1000, 1).insertCheckboxes();
  ss.getSheetByName('Host requests').getRange(2, TABS['Host requests'].indexOf('Added as competition') + 1, 300, 1).insertCheckboxes();
  ss.getSheetByName('Entry lifts').getRange(2, TABS['Entry lifts'].indexOf('Withdrawn') + 1, 2000, 1).insertCheckboxes();
  ss.getSheetByName('Messages').getRange(2, TABS['Messages'].indexOf('Done') + 1, 1000, 1).insertCheckboxes();
  var results = ss.getSheetByName('Results');
  var p = results.getRange('A1:O1').protect().setDescription('Results are filled by Import results');
  p.setWarningOnly(true);
  ss.getSheets().forEach(function (s) { if (!TABS[s.getName()] && s.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(s); });
  PropertiesService.getScriptProperties().setProperty('sheetId', ss.getId());
  Logger.log('Ready. Fill in Settings, then Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).');
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Grassroots')
    .addItem('Add competition from host request', 'menuFromHostRequest')
    .addSeparator()
    .addItem('Make flight list', 'menuFlightList')
    .addItem('Add late entries to flight list', 'menuLateEntries')
    .addItem('Import results', 'menuImportResults')
    .addSeparator()
    .addItem('Recalculate points', 'menuRecalculate')
    .addToUi();
}

// ---------------------------------------------------------------- reading the sheet

function book_() {
  try { var a = SpreadsheetApp.getActiveSpreadsheet(); if (a) return a; } catch (e) {}
  return SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('sheetId'));
}
function rows_(name) {
  var sh = book_().getSheetByName(name), h = TABS[name];
  if (sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, h.length).getValues().map(function (r, i) {
    var o = { _row: i + 2 }; h.forEach(function (k, j) { o[k] = DATE_COLS[k] ? (date_(r[j]) || r[j]) : r[j]; }); return o;
  }).filter(function (o) { return String(o[h[0]]).trim() !== '' || String(o[h[1]]).trim() !== ''; });
}
// Dates typed as text (e.g. 15/01/27 in a sheet set to US dates) still work: day/month/year, or year-month-day
var DATE_COLS = { 'Date': 1, 'Entries close': 1 };
function date_(v) {
  if (v instanceof Date) return v;
  var t = String(v || '').trim(), m;
  if ((m = t.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2}|\d{4})(?:\s+(\d{1,2})[:.](\d{2}))?$/)))
    return new Date(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0));
  if ((m = t.match(/^(\d{4})-(\d{2})-(\d{2})/))) return new Date(+m[1], +m[2] - 1, +m[3]);
  return null;
}

// Tips that appear when you hover over a column heading (don't change the heading text itself: the script uses it)
var NOTES = {
  'Competitions': {
    'ID': 'A short code, e.g. WIN27. Used in web links and entry numbers, so don\'t change it once entries open.',
    'Date': 'Day/month/year, e.g. 15/01/2027.',
    'Host email': 'Gets the flight list sheet, and lifters\' replies to their confirmation emails.',
    'Host fee': 'As lifters should see it, e.g. £15.',
    'Host bank details': 'How to pay the host, e.g. Account: Example KC, sort code 00-00-00, account 00000000. Only ever sent by email. Leave blank if there\'s a payment link.',
    'Host payment link': 'Optional: the host\'s own payment page. Used instead of bank details.',
    'Payment reference': 'What lifters put on the host fee transfer. Max 18 characters.',
    'Entries close': 'Day/month/year, e.g. 08/01/2027. Entries close at the end of that day.',
    'Platforms': 'How many lifters can lift at once.',
    'Lifting starts': '24-hour time, e.g. 10:00.',
    'Lifting ends': '24-hour time, e.g. 15:00. Sets how many lifts can be entered.',
    'Break at': 'Optional, 24-hour time, e.g. 12:30.',
    'Break minutes': 'Length of the break, e.g. 30.',
    'Kettlebells': 'Weight x how many the host has, e.g. 8x4, 12x6, 16x6, 24x2. A pair counts as 2. Blank = no limit.',
    'Max lifters': 'Optional cap on the number of lifters.',
    'Lifts offered': 'Optional: lift codes from the Lifts tab, e.g. JM, SM, LM. Blank = all lifts.',
    'Status': 'Planned: listed, entries not open. Open: taking entries. Closed. Results published: shows results. Cancelled.',
    'Public notes': 'Shown on the website, e.g. Beginners very welcome.',
    'Flight list sheet': 'Filled in by Grassroots > Make flight list.'
  },
  'Lifts': {
    'Code': 'Short code, e.g. JM. Don\'t change it once entries are in.',
    'Group': 'Lifters choose one lift from each group.',
    'Kettlebells': 'Weights on offer, e.g. 8, 12, 16 or 2x12, 2x16.',
    'Active': 'Yes or No.',
    'Score factor': 'Points = reps x IKMF coefficient x this.'
  }
};

function append_(name, list) {
  if (!list.length) return;
  var sh = book_().getSheetByName(name), h = TABS[name];
  var data = list.map(function (o) { return h.map(function (k) { return o[k] === undefined ? '' : o[k]; }); });
  sh.getRange(lastRow_(sh) + 1, 1, data.length, h.length).setValues(data);
}
// The last row with something in its first two columns. (Google counts empty tick boxes as content,
// so getLastRow() would put new rows below hundreds of unticked boxes.)
function lastRow_(sh) {
  var n = sh.getLastRow(); if (n < 2) return 1;
  var v = sh.getRange(1, 1, n, 2).getValues();
  for (var i = n - 1; i >= 1; i--) if (String(v[i][0]).trim() !== '' || String(v[i][1]).trim() !== '') return i + 1;
  return 1;
}
// Move any rows that landed below the tick boxes back up under the others
function compact_(sh, width) {
  var n = sh.getLastRow(); if (n < 2) return 0;
  var rng = sh.getRange(2, 1, n - 1, width), vals = rng.getValues();
  var keep = vals.filter(function (r) { return String(r[0]).trim() !== '' || String(r[1]).trim() !== ''; });
  var lastKept = -1; vals.forEach(function (r, i) { if (String(r[0]).trim() !== '' || String(r[1]).trim() !== '') lastKept = i; });
  if (lastKept === keep.length - 1) return 0;   // already together
  rng.clearContent();
  if (keep.length) sh.getRange(2, 1, keep.length, width).setValues(keep);
  return keep.length;
}
function settings_() {
  var s = {};
  rows_('Settings').forEach(function (r) { s[String(r['Setting']).trim()] = String(r['Value']).trim(); });
  DEFAULT_SETTINGS.forEach(function (d) { if (!(d[0] in s)) s[d[0]] = d[1]; });
  return s;
}
function ymd_(d) { return d instanceof Date ? Utilities.formatDate(d, TZ, 'yyyy-MM-dd') : String(d || '').trim(); }
function hm_(t) { return t instanceof Date ? Utilities.formatDate(t, TZ, 'HH:mm') : String(t || '').trim(); }
function longDate_(d) { return d instanceof Date ? Utilities.formatDate(d, TZ, 'EEEE d MMMM yyyy') : String(d || ''); }
function closesAt_(c) {
  var d = c['Entries close'];
  if (!(d instanceof Date)) d = c['Date'] instanceof Date ? new Date(c['Date'].getTime() - 7 * 864e5) : null;
  if (!d) return null;
  d = new Date(d.getTime());
  if (d.getHours() === 0 && d.getMinutes() === 0) d.setHours(23, 59, 0, 0);
  return d;
}
function season_(c) { return c['Date'] instanceof Date ? c['Date'].getFullYear() : new Date().getFullYear(); }
function lifts_() {
  return rows_('Lifts').filter(function (l) { return /^y/i.test(String(l['Active'])) && l['Code']; })
    .sort(function (a, b) { return (+a['Order'] || 0) - (+b['Order'] || 0); })
    .map(function (l) {
      return { code: String(l['Code']).trim(), name: String(l['Lift']).trim(), group: String(l['Group'] || l['Lift']).trim(),
               minutes: +l['Minutes'] || 5, bells: String(l['Kettlebells']).split(/\s*,\s*/).filter(String).map(bell_),
               factor: factor_(l['Score factor'], l['Kettlebells']) };
    });
}
function bell_(b) { b = String(b).replace(/\s+/g, '').replace(/kg$/i, ''); return /^2x/i.test(b) ? '2x' + b.slice(2) + 'kg' : b + 'kg'; }
function bellNum_(b) { var m = String(b).match(/(\d+)/); return m ? +m[1] * (/^2x/.test(b) ? 2.01 : 1) : 0; }
function compLifts_(c, all) {
  var offered = String(c['Lifts offered'] || '').split(/\s*,\s*/).filter(String).map(function (x) { return x.toUpperCase(); });
  return all.filter(function (l) { return !offered.length || offered.indexOf(l.code.toUpperCase()) >= 0; });
}
// The host's kettlebells, e.g. "8x4, 12x6, 16x6" (weight x how many). Blank = no limit.
function inventory_(c) {
  var txt = String(c['Kettlebells'] || '').trim(); if (!txt) return null;
  var inv = {};
  txt.split(/[,;\n]+/).forEach(function (part) {
    var m = part.replace(/kg/gi, '').match(/(\d+)\s*(?:x|×|\*|:|=)\s*(\d+)/i);
    if (m) inv[+m[1]] = (inv[+m[1]] || 0) + (+m[2]);
  });
  return inv;
}
function bellNeed_(bell) { var m = String(bell).match(/^(2x)?(\d+)/); return m ? { kg: +m[2], n: m[1] ? 2 : 1 } : null; }
// Weights this competition can offer for a lift: the lift's list, limited to what the host has
function compBells_(c, lift) {
  var inv = inventory_(c); if (!inv) return lift.bells;
  return lift.bells.filter(function (b) { var need = bellNeed_(b); return need && (inv[need.kg] || 0) >= need.n; });
}
function mins_(t) {
  if (t instanceof Date) return t.getHours() * 60 + t.getMinutes();
  // 24-hour times (10:00, 14.30), and 12-hour ones too (10am, 2:30pm)
  var m = String(t || '').trim().toLowerCase().match(/^(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?$/);
  if (!m || (!m[2] && !m[3]) || +m[1] > (m[3] ? 12 : 23) || +(m[2] || 0) > 59) return null;
  var hr = +m[1] % (m[3] ? 12 : 24) + (m[3] === 'pm' ? 12 : 0);
  return hr * 60 + (+m[2] || 0);
}
function hhmm_(m) { return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2); }
// How many flights fit between the start and end times, allowing for the break
function capacity_(c, S) {
  var start = mins_(c['Lifting starts']), end = mins_(c['Lifting ends']), plat = +c['Platforms'] || 0;
  var gap = +S['Gap between flights (minutes)'] || 0, len = 5 + gap;
  if (start === null || end === null || !plat) return null;
  var brk = mins_(c['Break at']) !== null ? (+c['Break minutes'] || 0) : 0;
  var flights = Math.max(0, Math.floor((end - start - brk + gap) / len));
  if (!brk && +S['Automatic break after (flights)'] && flights > +S['Automatic break after (flights)'])
    flights = Math.max(0, Math.floor((end - start - (+S['Automatic break (minutes)'] || 0) + gap) / len));
  var fill = (+S['Fill capacity to (%)'] || 100) / 100;
  return { flights: flights, slots: flights * plat, usable: Math.floor(flights * plat * fill) };
}
function liftsEntered_(id) {
  return rows_('Entry lifts').filter(function (l) { return String(l['Comp ID']) === id && l['Withdrawn'] !== true; }).length;
}
function levels_(S) { return String(S['Levels'] || 'Beginner, Intermediate, Advanced').split(/\s*,\s*/).filter(String); }
function round2_(x) { return Math.round(x * 100) / 100; }
// A lift's score factor; if left blank, 2.5 for two-kettlebell lifts and 1 otherwise
function factor_(v, bells) { return +v > 0 ? +v : (/2x/i.test(String(bells)) ? 2.5 : 1); }
// Points per rep: the IKMF coefficient for one kettlebell of that weight, times the lift's score factor
function perRep_(bell, factor) {
  var need = bellNeed_(bell); if (!need) return 0;
  return round2_((COEF[need.kg] || need.kg / 8) * (factor || need.n));   // lighter than 8kg isn't in the IKMF table: scaled from 8kg = 1.00
}
function points_(reps, bell, factor) {
  var per = perRep_(bell, factor);
  return { coef: per, points: reps > 0 ? round2_(reps * per) : 0 };
}
function factorOf_() { var f = {}; lifts_().forEach(function (l) { f[l.name] = l.factor; f[l.code] = l.factor; }); return f; }

function clean_(v, max) {
  var s = String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max || 300);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}
function phone_(v) { return "'" + String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 40); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function key_(name, club) { return String(name).toLowerCase().replace(/\s+/g, ' ').trim(); }

// ---------------------------------------------------------------- the website reads this

function doGet() {
  var cache = CacheService.getScriptCache(), hit = cache.get('public');
  if (hit) return ContentService.createTextOutput(hit).setMimeType(ContentService.MimeType.JSON);
  var out = JSON.stringify(publicData_());
  try { cache.put('public', out, 300); } catch (e) {}
  return ContentService.createTextOutput(out).setMimeType(ContentService.MimeType.JSON);
}

function publicData_() {
  var S = settings_(), all = lifts_(), now = new Date();
  var entries = rows_('Entries'), results = rows_('Results');
  var comps = rows_('Competitions').filter(function (c) { return String(c['ID']).trim(); })
    .map(function (c) {
      var id = String(c['ID']).trim(), close = closesAt_(c);
      var count = entries.filter(function (e) { return String(e['Comp ID']) === id; }).length;
      var max = +c['Max lifters'] || 0, cap = capacity_(c, S), used = liftsEntered_(id);
      var liftPlaces = cap ? Math.max(0, cap.usable - used) : null;
      var full = (max && count >= max) || (cap && liftPlaces <= 0);
      var status = String(c['Status'] || 'Planned');
      var open = status === 'Open' && close && now <= close && !full;
      var bells = {};
      compLifts_(c, all).forEach(function (l) { bells[l.code] = compBells_(c, l); });
      return { id: id, name: String(c['Name']), date: ymd_(c['Date']), start: hm_(c['Lifting starts']), end: hm_(c['Lifting ends']),
               venue: String(c['Venue']), town: String(c['Town']), host: String(c['Host club']), hostFee: String(c['Host fee']), status: status,
               closes: close ? Utilities.formatDate(close, TZ, "yyyy-MM-dd'T'HH:mm") : '', open: !!open, full: !!full,
               places: liftPlaces, lifts: compLifts_(c, all).map(function (l) { return l.code; }), bells: bells,
               notes: String(c['Public notes'] || ''), results: status === 'Results published' };
    }).filter(function (c) { return c.status !== 'Cancelled' || c.date >= ymd_(now); })
    .sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  var published = {}; comps.forEach(function (c) { if (c.results) published[c.id] = 1; });
  var emailOf = {}; rows_('Entry lifts').forEach(function (l) { emailOf[l['Ref']] = String(l['Email']).toLowerCase().trim(); });
  var res = results.filter(function (r) { return published[String(r['Comp ID'])]; }).map(function (r) {
    return { comp: String(r['Comp ID']), who: emailOf[r['Ref']] || key_(r['Name']), name: String(r['Name']), club: String(r['Club']), sex: String(r['Sex']), lift: String(r['Lift']), level: String(r['Level'] || ''),
             bell: String(r['Kettlebell']), reps: r['Reps'] === '' ? null : +r['Reps'], place: r['Place'] === '' ? null : +r['Place'], points: +r['Points'] || 0 };
  });
  return { league: S['League name'], annualFee: S['Annual fee'], annualFeeCovers: S['Annual fee covers'], hostFeeCovers: S['Host fee covers'],
           maxLifts: +S['Max lifts per lifter'] || 3, coef: COEF, levels: levels_(S), judging: /^y/i.test(S['Lifters judge']),
           best: +S['Best competitions counted'] || null, lifts: all, competitions: comps, table: table_(res, S), updated: new Date().toISOString(),
           results: res.map(function (r) { var o = {}; Object.keys(r).forEach(function (k) { if (k !== 'who') o[k] = r[k]; }); return o; }) };   // no emails on the website
}

// Season league tables, worked out from published results
function table_(res, S) {
  var best = +S['Best competitions counted'] || 0, seasons = {};
  var compSeason = {}; rows_('Competitions').forEach(function (c) { compSeason[String(c['ID'])] = season_(c); });
  res.forEach(function (r) {
    var y = compSeason[r.comp] || '', k = (r.who || key_(r.name)) + '|' + (r.level || '');
    var t = seasons[y] = seasons[y] || {};
    var p = t[k] = t[k] || { name: r.name, club: r.club, sex: r.sex, level: r.level || '', comps: {}, sets: 0 };
    p.club = r.club || p.club;
    p.comps[r.comp] = (p.comps[r.comp] || 0) + r.points;
    if (r.reps > 0) p.sets++;
  });
  var out = {};
  Object.keys(seasons).forEach(function (y) {
    var list = Object.keys(seasons[y]).map(function (k) {
      var p = seasons[y][k], pts = Object.keys(p.comps).map(function (c) { return p.comps[c]; }).sort(function (a, b) { return b - a; });
      var counted = best ? pts.slice(0, best) : pts;
      return { name: p.name, club: p.club, sex: p.sex, level: p.level, comps: pts.length, sets: p.sets, points: round2_(counted.reduce(function (a, b) { return a + b; }, 0)) };
    }).sort(function (a, b) { return b.points - a.points || a.name.localeCompare(b.name); });
    function ranked(l) { var place = 0, last = null; l.forEach(function (p, i) { if (p.points !== last) { place = i + 1; last = p.points; } p.place = place; }); return l; }
    // Clubs: every lifter's points added together, from every competition
    var clubs = {};
    var counted = {};
    list.forEach(function (p) { var c = p.club || 'No club'; (clubs[c] = clubs[c] || { club: c, lifters: 0, points: 0 }); if (!counted[c + '|' + p.name]) { counted[c + '|' + p.name] = 1; clubs[c].lifters++; } });
    res.forEach(function (r) { if ((compSeason[r.comp] || '') == y && r.points) { var c = r.club || 'No club'; if (clubs[c]) clubs[c].points = round2_(clubs[c].points + r.points); } });
    // A table for each level, women and men separately (a lifter who changes level appears in each)
    var levels = {};
    levels_(S).concat(['']).forEach(function (lv) {
      var mine = list.filter(function (p) { return p.level === lv; });
      if (mine.length) levels[lv || 'No level'] = { female: ranked(mine.filter(function (p) { return p.sex === 'Female'; })), male: ranked(mine.filter(function (p) { return p.sex === 'Male'; })) };
    });
    out[y] = { levels: levels, clubs: Object.keys(clubs).map(function (c) { return clubs[c]; }).sort(function (a, b) { return b.points - a.points; }) };
  });
  return out;
}

// ---------------------------------------------------------------- the website sends these

function doPost(e) {
  var p;
  try { p = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'The form could not be read. Please try again.' }); }
  if (p.website) return json_({ ok: true });                                      // spam trap
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var out = p.action === 'member' ? member_(p) : p.action === 'host' ? hostRequest_(p) : p.action === 'contact' ? contact_(p) : entry_(p);
    CacheService.getScriptCache().remove('public');
    return json_(out);
  } catch (err) {
    return json_({ ok: false, error: 'Something went wrong (' + err.message + '). Please try again, or email ' + settings_()['Organiser email'] + '.' });
  } finally {
    lock.releaseLock();
  }
}

function needs_(p, keys) { return keys.filter(function (k) { return !String(p[k] == null ? '' : p[k]).trim(); }); }
function emailOk_(e) { return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(e || '')); }

function findMember_(email, season) {
  email = String(email).toLowerCase().trim();
  return rows_('Members').filter(function (m) { return String(m['Email']).toLowerCase().trim() === email && +m['Season'] === +season; })[0] || null;
}

function membershipPayment_(S, season) {
  return { to: S['League account name'] + ' (Grassroots League)', what: 'Grassroots League membership ' + season + ' (once a season)', amount: S['Annual fee'],
           why: S['Annual fee covers'], bank: { name: S['League account name'], sortCode: S['League sort code'], account: S['League account number'] },
           reference: String(S['Membership reference']).replace('{season}', season).slice(0, 18) };
}
function payText_(pay) {
  return pay.what + ': ' + pay.amount + '\n   Why: ' + pay.why + '\n' +
    (pay.bank ? '   Pay by bank transfer to ' + pay.bank.name + '\n   Sort code: ' + pay.bank.sortCode + '\n   Account number: ' + pay.bank.account + '\n   Reference: ' + pay.reference
              : pay.link ? '   Pay here: ' + pay.link : '   ' + pay.details + (pay.reference ? '\n   Reference: ' + pay.reference : ''));
}

// What the browser gets back: no bank details, which only go by email to the address given, so a bot can't harvest them
function public_(pay) {
  var o = { to: pay.to, what: pay.what, amount: pay.amount, why: pay.why, reference: pay.reference };
  if (pay.link) o.link = pay.link; else o.details = 'Bank details are in your confirmation email.';
  return o;
}

// Has this lifter won a Beginner category? Looks at published and imported results.
function beginnerWin_(email, name, beginner) {
  email = String(email).toLowerCase().trim();
  var refs = {}; rows_('Entry lifts').forEach(function (l) { if (String(l['Email']).toLowerCase().trim() === email || key_(l['Name']) === key_(name)) refs[l['Ref']] = 1; });
  var win = null, lastResult = null;
  rows_('Results').forEach(function (r) {
    if (!refs[r['Ref']]) return;
    var d = r['Date'] instanceof Date ? r['Date'] : null;
    if (d && (!lastResult || d > lastResult)) lastResult = d;
    if (String(r['Level']) === beginner && +r['Place'] === 1 && (!win || (d && d > win.date))) win = { comp: String(r['Competition']), date: d };
  });
  if (win) win.lastResult = lastResult || win.date;
  return win;
}

function member_(p) {
  var S = settings_(), season = +p.season || new Date().getFullYear();
  if (needs_(p, ['name', 'email', 'club', 'sex']).length) return { ok: false, error: 'Some details are missing. Please check the form.' };
  if (!emailOk_(p.email)) return { ok: false, error: 'Please check your email address.' };
  var have = findMember_(p.email, season);
  var pay = membershipPayment_(S, season);
  if (!have) append_('Members', [{ 'Received': new Date(), 'Season': season, 'Name': clean_(p.name), 'Email': clean_(p.email), 'Club': clean_(p.club),
    'Year of birth': +p.born || '', 'Sex': clean_(p.sex), 'Fee': S['Annual fee'], 'Reference': pay.reference, 'Paid': false, 'Notes': '' }]);
  MailApp.sendEmail(clean_(p.email), S['League name'] + ' membership ' + season,
    'Hi ' + clean_(p.name).split(' ')[0] + ',\n\n' + (have ? 'You\'re already registered for the ' + season + ' season. In case you still need to pay:\n\n' : 'Thanks for joining the ' + S['League name'] + ' for ' + season + '.\n\n') +
    payText_(pay) + '\n\nYou only pay this once a season. Each competition also has its own entry fee, paid to the host club when you enter.\n\n' + S['Sender name'],
    { name: S['Sender name'], replyTo: S['Organiser email'] });
  return { ok: true, already: !!have, pay: [public_(pay)] };
}

// The contact form. Anonymous messages keep no name or email, and can't be replied to.
function contact_(p) {
  var S = settings_(), anon = !!p.anonymous;
  var msg = clean_(p.message, 4000);
  if (msg.length < 5) return { ok: false, error: 'Please write your message.' };
  if (!anon && !emailOk_(p.email)) return { ok: false, error: 'Please give your email address so we can reply, or tick "Send anonymously".' };
  append_('Messages', [{ 'Received': new Date(), 'Topic': clean_(p.topic, 80), 'Competition': clean_(p.competition, 120), 'Anonymous': anon ? 'Yes' : 'No',
    'Name': anon ? '' : clean_(p.name), 'Email': anon ? '' : clean_(p.email), 'Message': msg, 'Done': false }]);
  var opts = anon ? {} : { replyTo: clean_(p.email) };
  MailApp.sendEmail(S['Organiser email'], (anon ? 'Anonymous ' : '') + (clean_(p.topic, 80) || 'Message') + (p.competition ? ': ' + clean_(p.competition, 120) : ''),
    (anon ? 'Sent anonymously: no name or email was kept.' : 'From ' + clean_(p.name) + ' <' + clean_(p.email) + '>. Reply to this email to answer.') +
    '\n\n' + msg + '\n\n' + book_().getUrl(), opts);
  if (!anon) MailApp.sendEmail(clean_(p.email), 'We got your message', 'Hi ' + (clean_(p.name).split(' ')[0] || 'there') +
    ',\n\nThanks for getting in touch. We\'ll reply as soon as we can.\n\nYour message:\n' + msg + '\n\n' + S['Sender name'], { name: S['Sender name'], replyTo: S['Organiser email'] });
  return { ok: true };
}

function hostRequest_(p) {
  var S = settings_();
  if (needs_(p, ['club', 'contact', 'email']).length) return { ok: false, error: 'Please give your club, your name and your email.' };
  if (!emailOk_(p.email)) return { ok: false, error: 'Please check your email address.' };
  append_('Host requests', [{ 'Received': new Date(), 'Club': clean_(p.club), 'Contact': clean_(p.contact), 'Email': clean_(p.email), 'Phone': phone_(p.phone),
    'Dates': clean_(p.dates), 'Venue and town': clean_(p.venue), 'Platforms': +p.platforms || '', 'Lifting starts': "'" + clean_(p.start, 5),
    'Lifting ends': "'" + clean_(p.end, 5), 'Break at': p.breakAt ? "'" + clean_(p.breakAt, 5) : '', 'Break minutes': +p.breakMinutes || '',
    'Kettlebells': clean_(p.kettlebells), 'Judges': clean_(p.judges), 'Entry fee': clean_(p.fee), 'Notes': clean_(p.notes, 1000), 'Added as competition': false }]);
  MailApp.sendEmail(S['Organiser email'], 'Host request: ' + clean_(p.club),
    clean_(p.contact) + ' (' + clean_(p.email) + ', ' + clean_(p.phone) + ') would like ' + clean_(p.club) + ' to host.\n\nDates: ' + clean_(p.dates) +
    '\nVenue: ' + clean_(p.venue) + '\nPlatforms: ' + clean_(p.platforms) + '\nLifting: ' + clean_(p.start) + ' to ' + clean_(p.end) +
    (p.breakAt ? ', break at ' + clean_(p.breakAt) + ' for ' + clean_(p.breakMinutes) + ' minutes' : '') + '\nKettlebells: ' + clean_(p.kettlebells) +
    '\nJudges: ' + clean_(p.judges) + '\nEntry fee: ' + clean_(p.fee) +
    '\n\nTo add it: in the Host requests tab, click this row, then Grassroots > Add competition from host request.' +
    '\n\n' + clean_(p.notes, 1000) + '\n\n' + book_().getUrl(), { replyTo: clean_(p.email) });
  MailApp.sendEmail(clean_(p.email), 'Hosting a ' + S['League name'] + ' competition',
    'Hi ' + clean_(p.contact).split(' ')[0] + ',\n\nThanks for offering to host. We\'ll be in touch soon to agree a date and get your competition on the website.\n\n' + S['Sender name'],
    { name: S['Sender name'], replyTo: S['Organiser email'] });
  return { ok: true };
}

function entry_(p) {
  var S = settings_(), now = new Date();
  var comp = rows_('Competitions').filter(function (c) { return String(c['ID']).trim() === String(p.comp || '').trim(); })[0];
  if (!comp) return { ok: false, error: 'That competition wasn\'t found. Please go back to the competitions page.' };
  var close = closesAt_(comp), id = String(comp['ID']).trim(), season = season_(comp);
  if (comp['Status'] !== 'Open' || (close && now > close)) return { ok: false, error: 'Sorry, entries for ' + comp['Name'] + ' are closed.' };
  if (needs_(p, ['name', 'email', 'mobile', 'club', 'sex', 'born', 'emergencyName', 'emergencyPhone']).length) return { ok: false, error: 'Some details are missing. Please check the form.' };
  if (!emailOk_(p.email)) return { ok: false, error: 'Please check your email address.' };
  var age = season - (+p.born);
  if (age < 18 && !String(p.guardian || '').trim()) return { ok: false, error: 'Lifters under 18 need a parent or guardian\'s consent.' };

  // Level: Advanced only for anyone who has represented England; no Beginner after a Beginner win (unless they've had a break)
  var levels = levels_(S), level = String(p.level || ''), check = [];
  if (levels.indexOf(level) < 0) return { ok: false, error: 'Please choose your level.' };
  if (p.england && level !== levels[levels.length - 1]) return { ok: false, error: 'Anyone who has represented England lifts at ' + levels[levels.length - 1] + ' level.' };
  if (p.wonBeginner === 'yes' && level === levels[0]) return { ok: false, error: 'Lifters who have won at ' + levels[0] + ' level move up to ' + (levels[1] || 'the next level') + '.' };
  if (level === levels[0]) {
    var win = beginnerWin_(p.email, p.name, levels[0]);
    if (win && (now - win.lastResult) / 864e5 < (+S['Break before Beginner again (days)'] || 365))
      check.push('Won ' + levels[0] + ' at ' + win.comp + ' (' + ymd_(win.date) + ') and last lifted ' + ymd_(win.lastResult));
  }
  if (p.wonBeginner === 'break') check.push('Says they won ' + levels[0] + ' before but have had over a year out');

  var entries = rows_('Entries').filter(function (e) { return String(e['Comp ID']) === id; });
  var max = +comp['Max lifters'] || 0;
  if (max && entries.length >= max) return { ok: false, error: 'Sorry, ' + comp['Name'] + ' is full.' };
  var cap = capacity_(comp, S), used = liftsEntered_(id);
  var dup = entries.filter(function (e) { return String(e['Email']).toLowerCase() === String(p.email).toLowerCase().trim() && key_(e['Name']) === key_(p.name); })[0];
  if (dup) return { ok: false, error: 'You\'re already entered (entry ' + dup['Entry ID'] + '). To change your lifts, reply to your confirmation email.' };

  var offered = compLifts_(comp, lifts_()), byCode = {}; offered.forEach(function (l) { byCode[l.code] = l; });
  var picks = (p.lifts || []).slice(0, 10), groups = {}, chosen = [];
  for (var i = 0; i < picks.length; i++) {
    var l = byCode[picks[i].code], bell = bell_(picks[i].bell || '');
    if (!l || compBells_(comp, l).indexOf(bell) < 0) return { ok: false, error: 'One of your lifts or kettlebells isn\'t available at this competition. Please check your lifts.' };
    if (groups[l.group]) return { ok: false, error: 'Please choose one ' + l.group.toLowerCase() + ' only.' };
    groups[l.group] = 1; chosen.push({ lift: l, bell: bell });
  }
  var maxLifts = +S['Max lifts per lifter'] || 3;
  if (!chosen.length || chosen.length > maxLifts) return { ok: false, error: 'Please choose between 1 and ' + maxLifts + ' lifts.' };
  if (cap && used + chosen.length > cap.usable) {
    var left = Math.max(0, cap.usable - used);
    return { ok: false, error: left ? 'Sorry, there\'s only room for ' + left + ' more ' + (left === 1 ? 'lift' : 'lifts') + ' at ' + comp['Name'] + '. Please choose fewer.' : 'Sorry, ' + comp['Name'] + ' is full.' };
  }

  // League membership for the season
  var member = findMember_(p.email, season), joining = p.membership === 'join' && !member, membership;
  if (member) membership = member['Paid'] === true ? 'Member (paid)' : 'Member (payment due)';
  else if (joining) membership = 'Joined with this entry';
  else membership = 'Says already a member: check';
  var pays = [];
  var hostPay = { to: String(comp['Host club']), what: 'Entry fee for ' + comp['Name'], amount: String(comp['Host fee']), why: S['Host fee covers'],
                  reference: String(comp['Payment reference'] || ('Grassroots ' + id)).slice(0, 18) };
  if (comp['Host payment link']) hostPay.link = String(comp['Host payment link']);
  else hostPay.details = String(comp['Host bank details'] || 'The host club will send payment details.');
  pays.push(hostPay);
  if (joining) {
    var mp = membershipPayment_(S, season); pays.push(mp);
    append_('Members', [{ 'Received': now, 'Season': season, 'Name': clean_(p.name), 'Email': clean_(p.email), 'Club': clean_(p.club),
      'Year of birth': +p.born || '', 'Sex': clean_(p.sex), 'Fee': S['Annual fee'], 'Reference': mp.reference, 'Paid': false, 'Notes': 'Joined with entry to ' + id }]);
  } else if (member && member['Paid'] !== true) {
    pays.push(membershipPayment_(S, season));
  }

  var n = entries.length + 1, entryId = id + '-' + ('00' + n).slice(-3);
  while (rows_('Entries').some(function (e) { return e['Entry ID'] === entryId; })) { n++; entryId = id + '-' + ('00' + n).slice(-3); }
  var liftText = chosen.map(function (c) { return c.lift.name + ', ' + c.bell.replace('2x', '2 × '); }).join('\n');
  append_('Entries', [{ 'Received': now, 'Entry ID': entryId, 'Comp ID': id, 'Competition': String(comp['Name']), 'Name': clean_(p.name), 'Email': clean_(p.email),
    'Mobile': phone_(p.mobile), 'Club': clean_(p.club), 'Sex': clean_(p.sex), 'Year of birth': +p.born, 'Age': age, 'Level': level, 'Lifts': liftText,
    'League membership': membership, 'Represented England': p.england ? 'Yes' : 'No',
    'Won Beginner before': p.wonBeginner === 'yes' ? 'Yes' : p.wonBeginner === 'break' ? 'Yes, then over a year out' : 'No',
    'Level check': check.join('; '), 'Emergency contact': clean_(p.emergencyName), 'Emergency phone': phone_(p.emergencyPhone),
    'Parent or guardian': clean_(p.guardian), 'Photos OK': p.photos ? 'Yes' : 'NO', 'Notes': clean_(p.notes, 1000) }]);
  append_('Entry lifts', chosen.map(function (c, j) {
    return { 'Ref': entryId + String.fromCharCode(65 + j), 'Entry ID': entryId, 'Comp ID': id, 'Name': clean_(p.name), 'Email': clean_(p.email),
             'Club': clean_(p.club), 'Sex': clean_(p.sex), 'Age': age, 'Lift code': c.lift.code, 'Lift': c.lift.name, 'Kettlebell': c.bell, 'Withdrawn': false, 'Level': level };
  }));

  var when = longDate_(comp['Date']) + (hm_(comp['Lifting starts']) ? ', lifting from ' + hm_(comp['Lifting starts']) : '');
  MailApp.sendEmail(clean_(p.email), 'Your entry: ' + comp['Name'] + ', ' + longDate_(comp['Date']),
    'Hi ' + clean_(p.name).split(' ')[0] + ',\n\nYou\'re entered for ' + comp['Name'] + '.\n\nWhen: ' + when + '\nWhere: ' + comp['Venue'] + ', ' + comp['Town'] +
    '\nHosted by: ' + comp['Host club'] + '\nYour entry number: ' + entryId + '\nYour level: ' + level + '\n\nYour lifts (5 minutes each unless shown):\n' +
    chosen.map(function (c) { return '   • ' + c.lift.name + ', ' + c.bell.replace('2x', '2 × ') + (c.lift.minutes !== 5 ? ' (' + c.lift.minutes + ' minutes)' : ''); }).join('\n') +
    '\n\nWHAT TO PAY' + (pays.length > 1 ? ' (two separate payments)' : '') + '\n\n' + pays.map(function (x, k) { return (k + 1) + '. ' + payText_(x); }).join('\n\n') +
    (membership.indexOf('check') >= 0 ? '\n\nYou said you\'re already a league member for ' + season + ', but we couldn\'t find you under this email address. We\'ll check and be in touch if needed.' : '') +
    (/^y/i.test(S['Lifters judge']) ? '\n\nJUDGING: everyone helps. You\'ll judge on your own platform two flights after each of your lifts. Don\'t worry if you haven\'t judged before: the head judge will brief everyone.' : '') +
    '\n\nThe host will send flight times nearer the day. To change or withdraw your entry, reply to this email.\n\n' + S['Sender name'],
    { name: S['Sender name'], replyTo: comp['Host email'] ? String(comp['Host email']) : S['Organiser email'] });
  if (check.length)
    MailApp.sendEmail(S['Organiser email'], 'Check level: ' + clean_(p.name) + ', ' + level + ' at ' + comp['Name'],
      clean_(p.name) + ' (' + clean_(p.club) + ') has entered ' + level + ' at ' + comp['Name'] + ' (entry ' + entryId + ').\n\n' + check.join('\n') +
      '\n\nIf they should move up, change Level in the Entries and Entry lifts tabs and let them know.\n\n' + book_().getUrl());
  if (/^y/i.test(S['Email organiser each entry']))
    MailApp.sendEmail(S['Organiser email'], 'Entry ' + entryId + ': ' + clean_(p.name) + ' (' + comp['Name'] + ')', liftText + '\nMembership: ' + membership + '\n\n' + book_().getUrl());

  return { ok: true, entryId: entryId, membership: membership, level: level, pay: pays.map(public_) };
}

// ---------------------------------------------------------------- host requests become competitions

function menuFromHostRequest() {
  var sh = SpreadsheetApp.getActiveSheet(), ui = SpreadsheetApp.getUi();
  if (sh.getName() !== 'Host requests' || sh.getActiveCell().getRow() < 2) { ui.alert('Click a cell in the request\'s row on the Host requests tab first.'); return; }
  var r = rows_('Host requests').filter(function (x) { return x._row === sh.getActiveCell().getRow(); })[0];
  if (!r) return;
  var id = String(r['Club']).replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() + String(new Date().getFullYear() + 1).slice(2);
  var c = {}; TABS['Competitions'].forEach(function (k) { c[k] = ''; });
  c['ID'] = id; c['Name'] = r['Club'] + ' Grassroots'; c['Venue'] = r['Venue and town']; c['Host club'] = r['Club']; c['Host contact'] = r['Contact'];
  c['Host email'] = r['Email']; c['Host fee'] = r['Entry fee']; c['Platforms'] = r['Platforms']; c['Lifting starts'] = r['Lifting starts'];
  c['Lifting ends'] = r['Lifting ends']; c['Break at'] = r['Break at']; c['Break minutes'] = r['Break minutes']; c['Kettlebells'] = r['Kettlebells'];
  c['Payment reference'] = 'Grassroots ' + id.slice(0, 3); c['Status'] = 'Planned';
  append_('Competitions', [c]);
  sh.getRange(r._row, TABS['Host requests'].indexOf('Added as competition') + 1).setValue(true);
  ui.alert('Added to Competitions as ' + id + ' (status Planned).\n\nFill in the date, town, closing date and how lifters pay the host, check the ID, then set Status to Open.');
}

// ---------------------------------------------------------------- flight lists

var FL_HEAD = ['Ref', 'Flight', 'Platform', 'Start time', 'Lifter', 'Club', 'Sex', 'Lift', 'Kettlebell', 'Judge', 'Checked in', 'Host fee paid', 'Reps', 'Points', 'Notes', 'Level'];
var FL_EDITABLE = ['Flight', 'Platform', 'Start time', 'Judge', 'Checked in', 'Host fee paid', 'Reps', 'Notes'];
var FL_TOP = 5;   // the table's header row; rows above hold the title and instructions
var FL_ROWS = 400;

function selectedComp_() {
  var sh = SpreadsheetApp.getActiveSheet(), ui = SpreadsheetApp.getUi();
  if (sh.getName() !== 'Competitions' || sh.getActiveCell().getRow() < 2) { ui.alert('Click a cell in the competition\'s row on the Competitions tab first.'); return null; }
  var r = sh.getActiveCell().getRow();
  return rows_('Competitions').filter(function (c) { return c._row === r; })[0] || null;
}

/* The flight-list algorithm.
   items: lifts to place, each { ref, who, name, club, sex, age, code, lift, order, bell, minutes }
   o:     { platforms, rest, gap, start, end, breakAt, breakMin, autoBreakAfter, autoBreakMin, inv, judging, judgeAge, fixed }
   Lifts are taken in order (lift, then sex, then kettlebell weight), so each flight tends to be one lift with similar
   kettlebells. A lifter's lifts are at least rest+1 flights apart, so they're free to judge two flights after each lift.
   Each flight uses no more kettlebells of a weight than the host has. Lifts already in a flight list (o.fixed) stay put. */
function schedule_(items, o) {
  var grid = {}, byWho = {}, warnings = [];
  function used(f, kg) { var n = 0, g = grid[f] || {}; Object.keys(g).forEach(function (p) { var b = bellNeed_(g[p].bell); if (b && b.kg === kg) n += b.n; }); return n; }
  function free(f) { for (var p = 1; p <= o.platforms; p++) if (!grid[f] || !grid[f][p]) return p; return 0; }
  function lead(f) { var g = grid[f] || {}; for (var p = 1; p <= o.platforms; p++) if (g[p]) return g[p].code; return ''; }
  function place(it, f, p) { (grid[f] = grid[f] || {})[p] = it; (byWho[it.who] = byWho[it.who] || []).push(f); it.flight = f; it.platform = p; }
  function fits(it, f) {
    var mine = byWho[it.who] || [];
    for (var i = 0; i < mine.length; i++) if (Math.abs(mine[i] - f) <= o.rest) return false;
    if (o.judging && o.rest < 2) {   // don't make anyone lift while they're due to judge
      var g = grid[f - 2] || {}; for (var p in g) if (g[p].who === it.who) return false;
    }
    var b = bellNeed_(it.bell);
    if (o.inv && b && (o.inv[b.kg] || 0) >= b.n && used(f, b.kg) + b.n > o.inv[b.kg]) return false;
    return true;
  }
  (o.fixed || []).forEach(function (x) { if (x.flight && x.platform) place(x, x.flight, x.platform); });
  var queue = items.slice().sort(function (a, b) {
    return a.order - b.order || (a.levelIdx || 0) - (b.levelIdx || 0) || String(a.sex).localeCompare(String(b.sex)) || bellNum_(a.bell) - bellNum_(b.bell) || String(a.name).localeCompare(String(b.name));
  });
  queue.forEach(function (it) {
    var b = bellNeed_(it.bell);
    if (o.inv && b && (o.inv[b.kg] || 0) < b.n) warnings.push(it.name + ': the host hasn\'t listed ' + (b.n === 2 ? 'a pair of ' : 'a ') + b.kg + 'kg');
  });
  var f = 1, guard = 0;
  while (queue.length && guard++ < 2000) {
    for (var pass = 0; pass < 2; pass++) {
      for (var i = 0; i < queue.length;) {
        var p = free(f); if (!p) break;
        var it = queue[i], ld = lead(f);
        if (pass === 0 && ld && it.code !== ld) { i++; continue; }
        if (fits(it, f)) { place(it, f, p); queue.splice(i, 1); } else i++;
      }
    }
    f++;
  }
  var last = 0; Object.keys(grid).forEach(function (k) { if (+k > last && Object.keys(grid[k]).length) last = +k; });

  // Start times, with a break
  var times = {}, t = o.start, breakBefore = null;
  var autoAt = !o.breakAt && o.autoBreakAfter && last > o.autoBreakAfter ? Math.ceil(last / 2) + 1 : null;
  for (var n = 1; n <= last; n++) {
    if (breakBefore === null && ((o.breakAt !== null && t >= o.breakAt) || n === autoAt)) { breakBefore = n; t += o.breakAt !== null ? o.breakMin : o.autoBreakMin; }
    times[n] = t;
    var len = 5, g = grid[n] || {};
    Object.keys(g).forEach(function (p) { len = Math.max(len, g[p].minutes || 5); });
    t += len + o.gap;
  }
  if (o.end !== null && t - o.gap > o.end) warnings.push('Lifting runs until about ' + hhmm_(t - o.gap) + ', after the planned finish of ' + hhmm_(o.end) + '.');

  // Judges: the lifter from two flights earlier on the same platform. The rotation wraps round, so the lifters in the
  // last two flights (who'd otherwise have no one to judge) judge flights 1 and 2. Everyone judges once per lift.
  // Any gaps left are filled by someone free at the time; "Host judge" only if nobody is.
  var judges = {}, judging = {}, extra = {}, slots = [];
  function canJudge(src, n) {
    return src && !(src.age !== '' && src.age < o.judgeAge) && (byWho[src.who] || []).indexOf(n) < 0 && !judging[n + '|' + src.who];
  }
  function assign(n, q, who) { judges[n + '|' + q] = who ? who.name : 'Host judge'; if (who) judging[n + '|' + who.who] = 1; }
  for (n = 1; n <= last; n++) for (var q = 1; q <= o.platforms; q++) if (grid[n] && grid[n][q]) slots.push([n, q]);
  slots.forEach(function (sl) {   // first pass: the rotation
    var n = sl[0], q = sl[1], from = n - 2 >= 1 ? n - 2 : last + n - 2, row = grid[from] || {}, pick = null;
    if (!o.judging || from === n) return;
    if (canJudge(row[q], n)) pick = row[q];
    else if (from > n) for (var q2 = 1; q2 <= o.platforms && !pick; q2++) if (canJudge(row[q2], n)) pick = row[q2];
    if (pick) assign(n, q, pick);
  });
  slots.forEach(function (sl) {   // second pass: fill the gaps
    var n = sl[0], q = sl[1], best = null;
    if (judges[n + '|' + q]) return;
    if (o.judging) for (var g = last; g >= 1; g--) for (var q3 = 1; q3 <= o.platforms; q3++) {
      var c = (grid[g] || {})[q3], mine = c ? (byWho[c.who] || []) : [];
      if (!canJudge(c, n) || mine.indexOf(n - 1) >= 0 || mine.indexOf(n + 1) >= 0) continue;
      if (!best || (extra[c.who] || 0) < (extra[best.who] || 0)) best = c;
    }
    if (best) extra[best.who] = (extra[best.who] || 0) + 1;
    assign(n, q, best);
  });
  return { grid: grid, last: last, times: times, breakBefore: breakBefore, breakMin: o.breakAt !== null ? o.breakMin : o.autoBreakMin, judges: judges, warnings: warnings };
}

function options_(c, S) {
  return { platforms: +c['Platforms'] || 4, rest: Math.max(1, +S['Rest flights between lifts'] || 3), gap: +S['Gap between flights (minutes)'] || 0,
           start: mins_(c['Lifting starts']) !== null ? mins_(c['Lifting starts']) : 600, end: mins_(c['Lifting ends']),
           breakAt: mins_(c['Break at']), breakMin: +c['Break minutes'] || 0,
           autoBreakAfter: +S['Automatic break after (flights)'] || 0, autoBreakMin: +S['Automatic break (minutes)'] || 0,
           inv: inventory_(c), judging: /^y/i.test(S['Lifters judge']), judgeAge: +S['Minimum judge age'] || 0 };
}

function liftItems_(id) {
  var order = {}, mins = {}, lv = levels_(settings_()), fac = factorOf_();
  lifts_().forEach(function (l, i) { order[l.code] = i; mins[l.code] = l.minutes; });
  return rows_('Entry lifts').filter(function (l) { return String(l['Comp ID']) === id && l['Withdrawn'] !== true; }).map(function (l) {
    return { ref: String(l['Ref']), who: String(l['Email']).toLowerCase().trim() + '|' + key_(l['Name']), name: String(l['Name']), club: String(l['Club']),
             sex: String(l['Sex']), age: l['Age'] === '' ? '' : +l['Age'], code: String(l['Lift code']), lift: String(l['Lift']),
             order: order[l['Lift code']] || 0, factor: fac[l['Lift code']], bell: String(l['Kettlebell']), minutes: mins[l['Lift code']] || 5, level: String(l['Level'] || ''), levelIdx: lv.indexOf(String(l['Level'])) };
  });
}

function menuFlightList() {
  var c = selectedComp_(); if (!c) return;
  var ui = SpreadsheetApp.getUi();
  if (c['Flight list sheet']) {
    var sh = SpreadsheetApp.openByUrl(String(c['Flight list sheet'])).getSheetByName('Flight list');
    if (sh.getLastRow() > FL_TOP && sh.getRange(FL_TOP + 1, FL_HEAD.indexOf('Reps') + 1, sh.getLastRow() - FL_TOP, 1).getValues().some(function (r) { return r[0] !== ''; })) {
      ui.alert('Reps have already been typed in, so the flight list can\'t be rebuilt. Use "Add late entries" instead.'); return;
    }
    if (ui.alert('Rebuild the flight list?', 'This replaces the host\'s flight list, including any changes they\'ve made. To keep their changes, use "Add late entries" instead.', ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  }
  ui.alert(flightList_(c));
}

function menuLateEntries() {
  var c = selectedComp_(); if (!c) return;
  if (!c['Flight list sheet']) { SpreadsheetApp.getUi().alert('There\'s no flight list yet. Use "Make flight list".'); return; }
  SpreadsheetApp.getUi().alert(lateEntries_(c));
}

function hostSheet_(c) {
  var created = false, ss;
  if (c['Flight list sheet']) ss = SpreadsheetApp.openByUrl(String(c['Flight list sheet']));
  else { ss = SpreadsheetApp.create(String(c['ID']).trim() + ' ' + c['Name'] + ': flight list and results'); ss.getSheets()[0].setName('Flight list'); created = true; }
  return { ss: ss, created: created };
}

function row_(it, plan, late) {
  var coef = perRep_(it.bell, it.factor);
  return [it.ref, it.flight, it.platform, hhmm_(plan.times[it.flight]), it.name, it.club, it.sex, it.lift, String(it.bell).replace('2x', '2 × '),
          plan.judges[it.flight + '|' + it.platform] || '', false, false, '', coef, late ? 'Late entry' : '', it.level || ''];
}

function flightList_(c) {
  var S = settings_(), id = String(c['ID']).trim();
  var items = liftItems_(id);
  if (!items.length) return 'No entries yet for ' + c['Name'] + '.';
  var plan = schedule_(items, options_(c, S));
  var h = hostSheet_(c), ss = h.ss, sheet = ss.getSheetByName('Flight list');
  sheet.clear();
  sheet.getRange(1, 1).setValue(c['Name'] + ', ' + longDate_(c['Date'])).setFontSize(14).setFontWeight('bold');
  sheet.getRange(2, 1).setValue('Hosts: you can change Flight, Platform, Start time and Judge, tick Checked in and Host fee paid, and type Reps (whole numbers) and Notes. Points work themselves out. Everything else is locked.');
  sheet.getRange(3, 1).setValue('Leave Reps blank for anyone who doesn\'t lift. "Host judge" means you need to find a judge for that set. When you\'ve finished, email ' + S['Organiser email'] + '.');
  sheet.getRange(FL_TOP, 1, 1, FL_HEAD.length).setValues([FL_HEAD]).setFontWeight('bold').setBackground('#e8f3e0');
  sheet.setFrozenRows(FL_TOP);
  var rows = [];
  items.sort(function (a, b) { return a.flight - b.flight || a.platform - b.platform; }).forEach(function (it) {
    if (plan.breakBefore && it.flight === plan.breakBefore && !rows.breakDone) {
      rows.push(['', '', '', hhmm_(plan.times[plan.breakBefore] - plan.breakMin), 'Break (' + plan.breakMin + ' minutes)', '', '', '', '', '', '', '', '', '', '', '']);
      rows.breakDone = true;
    }
    rows.push(row_(it, plan, false));
  });
  writeRows_(sheet, FL_TOP + 1, rows);
  runningOrder_(ss, c, plan.last + 10);
  contacts_(ss, id);
  protect_(ss);
  var hostMsg = '';
  if (h.created) {
    var file = DriveApp.getFileById(ss.getId());
    file.setShareableByEditors(false);
    if (c['Host email']) file.addEditor(String(c['Host email']).trim());
    book_().getSheetByName('Competitions').getRange(c._row, TABS['Competitions'].indexOf('Flight list sheet') + 1).setValue(ss.getUrl());
    if (c['Host email']) {
      MailApp.sendEmail(String(c['Host email']).trim(), 'Flight list for ' + c['Name'],
        'Hi,\n\nYour flight list is ready: ' + ss.getUrl() + '\n\n' + items.length + ' lifts in ' + plan.last + ' flights on ' + (+c['Platforms'] || 4) + ' platforms, from ' +
        hhmm_(plan.times[1]) + '. Each lifter judges on their own platform two flights after their lift; the lifters in the last two flights judge flights 1 and 2. Where that isn\'t possible the sheet says "Host judge".\n\n' +
        'The Running order tab is a printable version, one row per flight, with the kettlebells each flight needs. It updates if you move people in the Flight list.\n\n' +
        'On the day, tick Checked in and Host fee paid, and type each lifter\'s reps; points work themselves out. The Contacts tab has mobile numbers and emergency contacts: please keep it private and don\'t download or forward it.\n\n' +
        'Late entries are added at the bottom, highlighted. When the results are in, email ' + S['Organiser email'] + '.\n\n' + S['Sender name'],
        { name: S['Sender name'], replyTo: S['Organiser email'] });
      hostMsg = '\n\nShared with ' + c['Host email'] + '.';
    }
  }
  return 'Flight list ' + (h.created ? 'made' : 'rebuilt') + ': ' + items.length + ' lifts in ' + plan.last + ' flights, ' + hhmm_(plan.times[1]) + ' to about ' +
    hhmm_(plan.times[plan.last] + 5) + (plan.breakBefore ? ', with a ' + plan.breakMin + '-minute break before flight ' + plan.breakBefore : '') + '.' +
    countHostJudges_(plan) + (plan.warnings.length ? '\n\nPlease check:\n' + plan.warnings.join('\n') : '') + hostMsg + '\n\n' + ss.getUrl();
}

function countHostJudges_(plan) {
  var n = Object.keys(plan.judges).filter(function (k) { return plan.judges[k] === 'Host judge'; }).length;
  return n ? ' The host needs to find judges for ' + n + (n === 1 ? ' set' : ' sets') + ' (gaps in the rotation, or lifters too young to judge).' : ' Every set has a lifter judging it.';
}

function writeRows_(sheet, at, rows) {
  if (!rows.length) return;
  var n = rows.length, pc = FL_HEAD.indexOf('Points') + 1, rc = FL_HEAD.indexOf('Reps') + 1;
  var colL = function (i) { return String.fromCharCode(64 + i); };
  // Points column: a formula from the reps, so the host sees scores on the day
  var vals = rows.map(function (r, i) {
    var coef = r[pc - 1], out = r.slice();
    out[pc - 1] = r[0] ? '=IF(' + colL(rc) + (at + i) + '="","",ROUND(' + colL(rc) + (at + i) + '*' + coef + ',2))' : '';
    return out;
  });
  sheet.getRange(at, 1, n, FL_HEAD.length).setValues(vals);
  rows.forEach(function (r, i) {
    if (r[0]) sheet.getRange(at + i, FL_HEAD.indexOf('Checked in') + 1, 1, 2).insertCheckboxes();
    else sheet.getRange(at + i, 1, 1, FL_HEAD.length).setBackground('#dfeefa').setFontWeight('bold');
  });
  sheet.getRange(at, rc, n, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireNumberBetween(0, 400).setAllowInvalid(false)
    .setHelpText('Reps: a whole number, or leave blank if they didn\'t lift.').build());
}

// A printable running order, one row per flight, that follows the Flight list (formulas, so it stays up to date)
function runningOrder_(ss, c, flights) {
  var ro = ss.getSheetByName('Running order') || ss.insertSheet('Running order');
  ro.clear();
  var plat = +c['Platforms'] || 4, rng = function (col) { return "'Flight list'!$" + col + '$' + (FL_TOP + 1) + ':$' + col + '$' + (FL_TOP + FL_ROWS); };
  var head = ['Flight', 'Start'];
  for (var p = 1; p <= plat; p++) head.push('Platform ' + p);
  head.push('Kettlebells needed');
  ro.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#e8f3e0');
  var rows = [];
  for (var f = 1; f <= flights; f++) {
    var r = f + 1, row = [f, '=IFERROR(INDEX(FILTER(' + rng('D') + ',' + rng('B') + '=$A' + r + '),1),"")'];
    for (p = 1; p <= plat; p++) {
      var cond = rng('B') + '=$A' + r + ',' + rng('C') + '=' + p;
      row.push('=IFERROR(INDEX(FILTER(' + rng('E') + ',' + cond + '),1)&CHAR(10)&INDEX(FILTER(' + rng('H') + '&", "&' + rng('I') + ',' + cond + '),1)&CHAR(10)&"Judge: "&INDEX(FILTER(' + rng('J') + ',' + cond + '),1),"")');
    }
    row.push('=IFERROR(TEXTJOIN(", ",TRUE,FILTER(' + rng('I') + ',' + rng('B') + '=$A' + r + ')),"")');
    rows.push(row);
  }
  ro.getRange(2, 1, rows.length, head.length).setValues(rows).setWrap(true).setVerticalAlignment('top');
  ro.setFrozenRows(1);
}

function contacts_(ss, id) {
  var ct = ss.getSheetByName('Contacts') || ss.insertSheet('Contacts');
  var ents = rows_('Entries').filter(function (e) { return String(e['Comp ID']) === id; });
  ct.clear();
  ct.getRange(1, 1, 1, 7).setValues([['Entry', 'Lifter', 'Mobile', 'Emergency contact', 'Emergency phone', 'Parent or guardian', 'Photos OK']]).setFontWeight('bold');
  if (ents.length) ct.getRange(2, 1, ents.length, 7).setValues(ents.map(function (e) {
    return [e['Entry ID'], e['Name'], "'" + e['Mobile'], e['Emergency contact'], "'" + e['Emergency phone'], e['Parent or guardian'], e['Photos OK']]; }));
  ct.setFrozenRows(1);
}

// Lock everything except the host's columns in the Flight list
function protect_(ss) {
  var me = Session.getEffectiveUser().getEmail();
  ss.getSheets().forEach(function (sh) {
    sh.getProtections(SpreadsheetApp.ProtectionType.SHEET).forEach(function (pr) { pr.remove(); });
    var pr = sh.protect().setDescription('Locked by the league organiser');
    if (sh.getName() === 'Flight list')
      pr.setUnprotectedRanges(FL_EDITABLE.map(function (k) { return sh.getRange(FL_TOP + 1, FL_HEAD.indexOf(k) + 1, FL_ROWS, 1); }));
    pr.removeEditors(pr.getEditors().filter(function (u) { return u.getEmail() !== me; }));
    if (pr.canDomainEdit()) pr.setDomainEdit(false);
  });
}

// Late entries: fit them into gaps without moving anyone, or add flights at the end
function lateEntries_(c) {
  var S = settings_(), id = String(c['ID']).trim();
  var ss = SpreadsheetApp.openByUrl(String(c['Flight list sheet'])), sheet = ss.getSheetByName('Flight list');
  var last = sheet.getLastRow(), cur = last > FL_TOP ? sheet.getRange(FL_TOP + 1, 1, last - FL_TOP, FL_HEAD.length).getValues() : [];
  var all = liftItems_(id), byRef = {}; all.forEach(function (it) { byRef[it.ref] = it; });
  var fixed = [], seen = {}, times = {};
  cur.forEach(function (r) {
    if (!r[0]) return;
    seen[r[0]] = 1;
    var it = byRef[r[0]]; if (!it) return;
    it.flight = +r[1]; it.platform = +r[2]; fixed.push(it);
    if (r[3]) times[+r[1]] = mins_(r[3]);
  });
  var fresh = all.filter(function (it) { return !seen[it.ref]; });
  if (!fresh.length) return 'The flight list is already up to date.';
  var o = options_(c, S); o.fixed = fixed;
  var plan = schedule_(fresh, o);
  Object.keys(times).forEach(function (f) { if (times[f] !== null) plan.times[f] = times[f]; });   // keep the host's times
  var rows = fresh.map(function (it) { return row_(it, plan, true); });
  var at = Math.max(last, FL_TOP) + 1;
  writeRows_(sheet, at, rows);
  sheet.getRange(at, 1, rows.length, FL_HEAD.length).setBackground('#fff3b0');
  // A late lifter can take over a "Host judge" slot two flights after their lift
  var filled = 0;
  cur.forEach(function (r, i) {
    if (r[9] !== 'Host judge') return;
    var j = plan.judges[r[1] + '|' + r[2]];
    if (j && j !== 'Host judge' && fresh.some(function (it) { return it.name === j; })) { sheet.getRange(FL_TOP + 1 + i, FL_HEAD.indexOf('Judge') + 1).setValue(j); filled++; }
  });
  var maxF = 0; fixed.concat(fresh).forEach(function (it) { maxF = Math.max(maxF, it.flight); });
  runningOrder_(ss, c, maxF + 10);
  contacts_(ss, id);
  protect_(ss);
  return fresh.length + ' late ' + (fresh.length === 1 ? 'lift' : 'lifts') + ' added at the bottom, highlighted, in flights ' +
    fresh.map(function (it) { return it.flight; }).join(', ') + '.' + (filled ? ' They take over ' + filled + ' "Host judge" ' + (filled === 1 ? 'slot' : 'slots') + '.' : '') +
    (plan.warnings.length ? '\n\nPlease check:\n' + plan.warnings.join('\n') : '') + '\n\nNo one else has moved. The host may want to check start times for any new flights.';
}

// ---------------------------------------------------------------- results

function menuImportResults() {
  var c = selectedComp_(); if (!c) return;
  SpreadsheetApp.getUi().alert(importResults_(c));
}

function importResults_(c) {
  var id = String(c['ID']).trim(), url = String(c['Flight list sheet'] || '');
  if (!url) return 'There\'s no flight list for this competition yet.';
  var sh = SpreadsheetApp.openByUrl(url).getSheetByName('Flight list');
  var last = sh.getLastRow(); if (last <= FL_TOP) return 'The flight list is empty.';
  var data = sh.getRange(FL_TOP + 1, 1, last - FL_TOP, FL_HEAD.length).getValues();
  var lifts = {}; rows_('Entry lifts').forEach(function (l) { lifts[l['Ref']] = l; });
  var problems = [], res = [], now = new Date(), R = FL_HEAD.indexOf('Reps');
  data.forEach(function (r, i) {
    var ref = String(r[0]).trim(); if (!ref) return;
    var l = lifts[ref]; if (!l) { problems.push('Row ' + (FL_TOP + 1 + i) + ': unknown ref ' + ref); return; }
    var reps = r[R];
    if (reps !== '' && (isNaN(+reps) || +reps < 0 || Math.floor(+reps) !== +reps)) { problems.push('Row ' + (FL_TOP + 1 + i) + ' (' + l['Name'] + '): reps "' + reps + '" isn\'t a whole number'); return; }
    res.push({ 'Comp ID': id, 'Competition': String(c['Name']), 'Date': c['Date'], 'Ref': ref, 'Name': l['Name'], 'Club': l['Club'], 'Sex': l['Sex'],
               'Lift': l['Lift'], 'Kettlebell': String(l['Kettlebell']).replace('2x', '2 × '), 'Reps': reps === '' ? '' : +reps, 'Imported': now, _bell: String(l['Kettlebell']),
               'Level': String(l['Level'] || '') });
  });
  if (problems.length) return 'Nothing imported. Please fix these in the host\'s sheet, then import again:\n\n' + problems.join('\n');
  score_(res);
  var book = book_().getSheetByName('Results');
  var keep = rows_('Results').filter(function (r) { return String(r['Comp ID']) !== id; });
  var all = keep.concat(res), h = TABS['Results'];
  if (book.getLastRow() > 1) book.getRange(2, 1, book.getLastRow() - 1, h.length).clearContent();
  append_('Results', all.map(function (r) { var o = {}; h.forEach(function (k) { o[k] = r[k]; }); return o; }));
  CacheService.getScriptCache().remove('public');
  var lifted = res.filter(function (r) { return r['Reps'] !== ''; }).length;
  return 'Imported ' + lifted + ' results (' + (res.length - lifted) + ' with no reps) for ' + c['Name'] + '.\n\nCheck them on the Results tab, then set Status to "Results published" to show them on the website.';
}

// Points: reps x IKMF coefficient x the lift's score factor; places by points within each lift, sex and level
function score_(res) {
  var cats = {}, fac = factorOf_();
  res.forEach(function (r) {
    var pts = points_(r['Reps'] === '' ? 0 : +r['Reps'], r._bell || String(r['Kettlebell']).replace('2 × ', '2x'), fac[r['Lift']]);
    r['Points per rep'] = pts.coef; r['Points'] = pts.points;
    r['Category'] = r['Lift'] + ', ' + r['Sex'] + (r['Level'] ? ', ' + r['Level'] : '');
    (cats[r['Category']] = cats[r['Category']] || []).push(r);
  });
  Object.keys(cats).forEach(function (k) {
    var list = cats[k].filter(function (r) { return r['Points'] > 0; }).sort(function (a, b) { return b['Points'] - a['Points']; });
    var place = 0, lastPts = null;
    list.forEach(function (r, i) { if (r['Points'] !== lastPts) { place = i + 1; lastPts = r['Points']; } r['Place'] = place; });
    cats[k].forEach(function (r) { if (!(r['Points'] > 0)) r['Place'] = ''; });
  });
  return res;
}

function menuRecalculate() {
  var rs = rows_('Results'), byComp = {};
  rs.forEach(function (r) { (byComp[r['Comp ID']] = byComp[r['Comp ID']] || []).push(r); });
  Object.keys(byComp).forEach(function (k) { score_(byComp[k]); });
  var sh = book_().getSheetByName('Results'), h = TABS['Results'];
  rs.forEach(function (r) {
    sh.getRange(r._row, h.indexOf('Points per rep') + 1, 1, 4).setValues([[r['Points per rep'], r['Points'], r['Category'], r['Place']]]);
  });
  CacheService.getScriptCache().remove('public');
  SpreadsheetApp.getUi().alert('Points and places recalculated.');
}
