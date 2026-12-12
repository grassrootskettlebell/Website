# Grassroots Kettlebell League website

A website for GitHub Pages, built by `build.py` (GitHub runs it for you): no costs. Competitions, entries, memberships,
results and the league table all come from one Google Sheet in the grassrootskettlebell@gmail.com
account, through the script in `tools/grassroots-league.gs`.

## Setting it up (once)

**1. The Google Sheet**
1. Signed in as grassrootskettlebell@gmail.com, create a Google Sheet called "Grassroots League".
2. Extensions › Apps Script. Delete what's there, paste in all of `tools/grassroots-league.gs`, save.
3. Choose `setup` at the top and click Run. Approve the permissions. Reload the sheet: you'll see the tabs and a **Grassroots** menu.
4. Fill in the **Settings** tab: the annual fee, the league bank details (they're only ever sent by email), points.
5. Deploy › New deployment › Web app. Execute as: Me. Who has access: Anyone. Deploy, and copy the URL (ends in `/exec`).

**2. The website**
1. Create a GitHub account for the league (or use yours) and a new public repository, e.g. `grassroots`.
2. Upload everything in this folder (Add file › Upload files), keeping the folders, including `.github`.
3. Settings › Pages › Source: **GitHub Actions**. The site builds and appears at `https://<account>.github.io/grassroots/` within a few minutes.
4. Edit `src/assets/js/config.js` and paste the web app URL into `scriptUrl`. Until then the site shows sample data.
5. Optional: a domain (about £10 a year) can be pointed at GitHub Pages later.

## Running a season

| When | What you do | Where |
|---|---|---|
| A club offers to host | They use the form on the hosts page, giving platforms, lifting hours, break and kettlebells. You get an email | |
| Date agreed | In **Host requests**, click their row, then Grassroots › **Add competition from host request**. Fill in the date, town, closing date and how lifters pay the host (bank details **or** a payment link) | Master sheet |
| Entries open | Set Status to `Open`. Lifters can only pick kettlebells the host has; entries close by themselves when the lifting slots are 90% full | Master sheet |
| Lifters enter | Automatic: rows in **Entries** and **Entry lifts**, and emails explaining both payments and judging | |
| Annual fees arrive | Tick **Paid** in **Members** | Master sheet |
| About a week before | Click the competition's row, then Grassroots › **Make flight list**. It works out flights, platforms, times, judges and kettlebells, and emails the host their own sheet | Master sheet |
| Late entries | Grassroots › **Add late entries to flight list**. Fits them into gaps or new flights at the end, without moving anyone | Master sheet |
| On the day | The host ticks check-in and payments and types reps; points appear automatically. They can't change anything else | Host's sheet |
| Afterwards | Grassroots › **Import results**. Check the **Results** tab, then set Status to `Results published`. The website updates within 5 minutes | Master sheet |

**How the flight list works.** Flights start every 10 minutes (5 lifting, 5 changeover; change the gap in Settings).
Each flight sticks to one lift where possible, with similar kettlebells, and never needs more kettlebells of a weight than
the host listed (a pair counts as two). Each lifter judges on their own platform two flights after they lift, so their lifts
are at least four flights apart (rest, judge, rest). The rotation wraps round: the lifters in the last two flights judge
flights 1 and 2, so everyone judges once per lift. Under-16s don't judge; the sheet says "Host judge" wherever a gap needs covering. The break goes at the host's chosen time, or halfway on a long day.

**Scoring.** Points = reps × the IKMF coefficient for one kettlebell of that weight × the lift's **Score factor** (Lifts tab).
Factors: one arm jerk 1 (multi-switch) or 1.5 (single switch), double jerk 3; snatch 1 (multi-switch) or 2 (single switch);
one arm long cycle 1.5 (multi-switch) or 2.5 (single switch), double long cycle 5. Change a factor in the Lifts tab,
then Grassroots › Recalculate points. Places at each
competition are by points within each lift, level and sex. The league tables (one per level, women and men) add up each lifter's points,
optionally just their best few competitions (Settings); the club table adds up every member's points.

- **Changing a lifter's lift or kettlebell:** edit their row in **Entry lifts**, then rebuild (before the day) or edit the host's sheet yourself (you own it).
- **Withdrawals:** tick **Withdrawn** in **Entry lifts**.
- **Changing the lifts on offer:** edit the **Lifts** tab (code, name, group, minutes, kettlebell weights, order, Active). One lift per Group per lifter. A competition can offer only some lifts: list their codes in its **Lifts offered** column.
- **Levels:** Beginner, Intermediate and Advanced (Settings › Levels). Lifters choose one level per competition. Anyone who says they've represented England can only choose Advanced; anyone who says they've won Beginner can't choose it. The **Level check** column in **Entries** (and an email to you) flags anyone entering Beginner whose Grassroots results show a Beginner win without a year's break. To move someone up, change **Level** in both **Entries** and **Entry lifts**.
- **Messages:** the contact form adds rows to the **Messages** tab and emails you. Anonymous messages keep no name or email. Tick **Done** when dealt with.
- **Bank details** are only ever sent by email to the address the lifter gives, never shown on the website or returned to the browser, so a bot filling in forms can't collect them.
- **Photos and news:** see `content/README.md`.

## Files

- `src/pages/*.html`: the words on each page. Edit them directly on GitHub.
- `src/partials/`: the header and footer shared by every page.
- `content/`: rotating photos and news (see `content/README.md`).
- `src/assets/js/config.js`: the web app URL, email and Facebook link.
- `src/assets/js/sample-data.json`: example data shown until the sheet is connected.
- `build.py` and `.github/workflows/deploy.yml`: build and publish the site.
- `tools/grassroots-league.gs`: the Google Apps Script. It isn't used by the website directly; it's kept here so there's a copy.
