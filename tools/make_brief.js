// node tools/make_brief.js brief.html : writes the one-page CFO brief as HTML, which is then printed to PDF. All numbers are the checked results, in $ millions.
const fs = require('fs');
const out = process.argv[2];
const mon = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const act = [58.62, 65.63, 72.21, 66.36, 73.11, 73.46, 72.67, 68.61, 71.55, 69.56, 72.72, 93.91];
const pln = [80.62, 66.86, 70.38, 68.58, 64.86, 69.83, 69.29, 63.63, 64.30, 64.81, 63.20, 64.61];
const exA = [-28.03, -7.25, -4.2, -9.09, 1.38, -3.83, -4.07, -2.47, -0.21, -2.71, 2.06, 21.84];
const area = [['Infrastructure', 81.0799, 8.129], ['Enablement', -0.7901, -5.463], ['Governance', -1.8498, -3.595], ['BU Support', -6.507, -7.982], ['Functional', -24.4653, -27.666]];
const RED = '#C62828', GREEN = '#2E7D32', BLUE = '#1F4E79', GREY = '#9AA5B1', INK = '#1B1B1F', MUTE = '#5F6368';
const f1 = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1);
function monthly() {
  const W = 330, H = 150, l = 30, r = 6, t = 14, b = 20, max = 32, min = -30, y = v => t + (max - v) / (max - min) * (H - t - b), bw = (W - l - r) / 12;
  let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" xmlns="http://www.w3.org/2000/svg" font-family="Arial" font-size="7">`;
  for (const g of [-30, -15, 0, 15, 30]) s += `<line x1="${l}" x2="${W - r}" y1="${y(g)}" y2="${y(g)}" stroke="${g ? '#E6E9EE' : '#9AA5B1'}" stroke-width="${g ? 0.5 : 0.8}"/><text x="${l - 3}" y="${y(g) + 2.3}" text-anchor="end" fill="${MUTE}">${g > 0 ? '+' : ''}${g}</text>`;
  mon.forEach((m, i) => {
    const v = act[i] - pln[i], e = exA[i], x = l + i * bw;
    s += `<rect x="${x + bw * 0.12}" y="${Math.min(y(v), y(0))}" width="${bw * 0.38}" height="${Math.abs(y(v) - y(0))}" fill="${v > 0 ? RED : GREEN}"/>`;
    s += `<rect x="${x + bw * 0.52}" y="${Math.min(y(e), y(0))}" width="${bw * 0.38}" height="${Math.abs(y(e) - y(0))}" fill="${e > 0 ? RED : GREEN}" fill-opacity="0.38"/>`;
    s += `<text x="${x + bw / 2}" y="${H - 8}" text-anchor="middle" fill="${MUTE}">${m}</text>`;
    if (i === 11) s += `<text x="${x + bw * 0.31}" y="${y(v) - 2}" text-anchor="middle" fill="${RED}" font-weight="bold">+29.3</text>`;
  });
  return s + '</svg>';
}
function areas() {
  const W = 330, H = 118, l = 74, r = 30, t = 4, rh = 22, min = -30, max = 85, x = v => l + (v - min) / (max - min) * (W - l - r);
  let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" xmlns="http://www.w3.org/2000/svg" font-family="Arial" font-size="7.4">`;
  s += `<line x1="${x(0)}" x2="${x(0)}" y1="${t}" y2="${t + rh * 5}" stroke="#9AA5B1" stroke-width="0.8"/>`;
  area.forEach(([n, v, e], i) => {
    const yy = t + i * rh;
    s += `<text x="${l - 5}" y="${yy + 10}" text-anchor="end" fill="${INK}">${n}</text>`;
    s += `<rect x="${Math.min(x(v), x(0))}" y="${yy + 2}" width="${Math.abs(x(v) - x(0))}" height="8" fill="${v > 0 ? RED : GREEN}"/>`;
    s += `<rect x="${Math.min(x(e), x(0))}" y="${yy + 11}" width="${Math.abs(x(e) - x(0))}" height="8" fill="${e > 0 ? RED : GREEN}" fill-opacity="0.38"/>`;
    s += `<text x="${Math.max(x(v), x(0)) + 3}" y="${yy + 9}" fill="${MUTE}">${f1(v)}</text><text x="${Math.max(x(e), x(0)) + 3}" y="${yy + 18}" fill="${MUTE}">${f1(e)}</text>`;
  });
  return s + '</svg>';
}
const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<title>IT spend 2014: CFO brief</title>
<meta name="author" content="KyRo7777">
<style>
@page { size: A4 portrait; margin: 11mm 12mm; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body { font-family: Arial, Helvetica, sans-serif; color: ${INK}; font-size: 8.4pt; line-height: 1.32; }
.rec li { margin-bottom: 1.5mm; } .rec li b { display: inline; }
.fc { display: flex; gap: 3mm; }
.fc > div { flex: 1; border: 0.3mm solid #E3E7ED; border-radius: 2mm; padding: 1.4mm 2.6mm; }
.fc .v { font-size: 12pt; font-weight: bold; } .fc .l { color: ${MUTE}; font-size: 7.3pt; }
.page { height: 274mm; overflow: hidden; display: flex; flex-direction: column; }
@media screen { body { padding: 26px 30px; background: #fff; } .page { height: auto; } .foot { margin-top: 5mm; } }
h1 { font-size: 18pt; margin: 0; line-height: 1.15; }
.sub { color: ${MUTE}; margin: 1mm 0 4mm; font-size: 8.6pt; }
.kpis { display: flex; gap: 3mm; margin-bottom: 4mm; }
.kpi { flex: 1; background: #F4F6F9; border-radius: 2mm; padding: 2.6mm 3mm; }
.kpi .l { color: ${MUTE}; font-size: 7.6pt; }
.kpi .v { font-size: 15pt; font-weight: bold; color: ${BLUE}; margin-top: 0.6mm; }
.kpi .n { font-size: 7.4pt; color: ${MUTE}; }
.kpi.red .v { color: ${RED}; } .kpi.green .v { color: ${GREEN}; }
.kpi.green { background: #EAF4EC; }
h2 { font-size: 10.5pt; margin: 3.2mm 0 1.8mm; padding-bottom: 1mm; border-bottom: 0.45mm solid ${BLUE}; }
.cols { display: flex; gap: 6mm; }
.cols > div { flex: 1; min-width: 0; }
ol { margin: 0; padding: 0; list-style: none; counter-reset: n; }
ol li { counter-increment: n; position: relative; padding-left: 6.2mm; margin-bottom: 2.3mm; }
ol li::before { content: counter(n); position: absolute; left: 0; top: 0.2mm; width: 4.3mm; height: 4.3mm; border-radius: 50%; background: #E3ECF7; color: ${BLUE}; font-weight: bold; font-size: 7.4pt; text-align: center; line-height: 4.3mm; }
ol li b { display: block; margin-bottom: 0.3mm; }
.chart { border: 0.3mm solid #E3E7ED; border-radius: 2mm; padding: 2mm 2.4mm 1mm; margin-bottom: 3mm; }
.chart .t { font-weight: bold; font-size: 8.4pt; }
.chart .s { color: ${MUTE}; font-size: 7.2pt; margin-bottom: 1mm; }
.key { font-size: 7pt; color: ${MUTE}; margin-top: 0.6mm; }
.key i { display: inline-block; width: 2.6mm; height: 2.6mm; vertical-align: -0.3mm; margin: 0 1mm 0 2.4mm; }
.note { background: #FFF6E5; border-left: 1mm solid #E0A100; padding: 2.2mm 3mm; margin: 0 0 3mm; font-size: 8.4pt; }
table { border-collapse: collapse; width: 100%; font-size: 8pt; }
td, th { padding: 1mm 1.4mm; border-bottom: 0.25mm solid #E6E9EE; text-align: right; }
th { color: ${MUTE}; font-weight: normal; } td:first-child, th:first-child { text-align: left; }
.foot { margin-top: auto; color: ${MUTE}; font-size: 7.2pt; border-top: 0.3mm solid #E6E9EE; padding-top: 1.6mm; }
</style></head><body><div class="page">
<h1>IT spend 2014: what drove the gap to plan?</h1>
<div class="sub">CFO brief · fiscal year 2014 · US dollars · source: the IT_Spend_Dashboard Power BI model, every number checked against the raw files</div>
<div class="kpis">
 <div class="kpi"><div class="l">Actual spend</div><div class="v">$858.4 M</div><div class="n">35,993 actual lines</div></div>
 <div class="kpi"><div class="l">Plan</div><div class="v">$811.0 M</div><div class="n">includes a −$84.0 M credit</div></div>
 <div class="kpi red"><div class="l">Variance as reported</div><div class="v">+$47.5 M</div><div class="n">+5.9% over plan</div></div>
 <div class="kpi green"><div class="l">Variance without the unbooked credit</div><div class="v">−$36.6 M</div><div class="n">−4.1%, under plan</div></div>
</div>
<div class="note"><b>The headline overspend is mostly a planning credit that never arrived.</b> The plan counts on −$84.0 M of "Administrative Other" credits ($73.0 M of it in Infrastructure), but no actual was ever booked against that line. On a like-for-like basis IT finished $36.6 M <i>under</i> plan, and Infrastructure is +$8.1 M (+3.4%) rather than +$81.1 M (+48%).</div>
<div class="cols">
<div>
 <h2>Key findings</h2>
 <ol>
  <li><b>Infrastructure carries the whole reported overspend.</b> $249.9 M actual against $168.9 M planned (+$81.1 M). Every other IT area came in under plan: Functional −$24.5 M (−8.4%), BU Support −$6.5 M, Governance −$1.8 M, Enablement −$0.8 M.</li>
  <li><b>A year-end rush is real, credit or not.</b> December was +$29.3 M (+45%) over plan, and still +$21.8 M once the credit is left out. January ran 27% under plan.</li>
  <li><b>The USA and Europe overspent.</b> USA +$43.0 M (+6.3%), Europe +$7.1 M (+6.8%). Latin America and Canada were 13% under. Africa &amp; Asia spent $0.2 M with no plan at all.</li>
  <li><b>Re-forecasting worked.</b> Against the final actual, Plan was −5.5% and LE1 −5.7%, but LE2 was within 0.1% and LE3 +1.0%.</li>
  <li><b>Accountability needs cleaning up.</b> 33 of the 58 VPs with spending finished over plan (25 of the 49 that have a plan). 9 VPs spent money with no plan line. Jim Wheeler shows −$85.9 M actual against a $36.7 M plan, because of a −$125.1 M Shared Services credit booked in Infrastructure.</li>
 </ol>
</div>
<div>
 <div class="chart" style="margin-top:3.2mm"><div class="t">Monthly variance against plan ($M)</div><div class="s">Dark: as reported · light: without the Administrative credit</div>${monthly()}<div class="key"><i style="background:${RED}"></i>over plan<i style="background:${GREEN}"></i>under plan</div></div>
 <div class="chart"><div class="t">Variance by IT area ($M)</div><div class="s">Top bar: as reported · lower bar: without the Administrative credit</div>${areas()}</div>
</div>
</div>
<h2>Forecast accuracy</h2>
<div class="fc">
 <div><div class="l">Plan · $811.0 M</div><div class="v" style="color:${RED}">−5.5%</div><div class="l">off by $47.5 M</div></div>
 <div><div class="l">LE1 · $809.4 M</div><div class="v" style="color:${RED}">−5.7%</div><div class="l">off by $49.0 M</div></div>
 <div><div class="l">LE2 · $857.9 M</div><div class="v" style="color:${GREEN}">−0.1%</div><div class="l">off by $0.5 M</div></div>
 <div><div class="l">LE3 · $867.0 M</div><div class="v" style="color:${BLUE}">+1.0%</div><div class="l">off by $8.6 M</div></div>
 <div><div class="l">Actual</div><div class="v" style="color:${BLUE}">$858.4 M</div><div class="l">the outcome</div></div>
</div>
<h2>Recommendations</h2>
<ol class="rec">
 <li><b>Reconcile the two large credits with finance before this goes to the board:</b> the −$84.0 M Administrative Other plan line with no actual, and the −$125.1 M Shared Services actual credit under Jim Wheeler. Together they decide whether IT was over or under plan.</li>
 <li><b>Gate Q4 spending:</b> release the budget quarterly and require approval above a threshold in November and December.</li>
 <li><b>Make LE2 the official forecast checkpoint.</b> It landed within 0.1% of the outcome.</li>
 <li><b>Close the planning gaps:</b> every cost centre with actuals (the 9 VPs without a plan, Africa &amp; Asia) needs a plan line next year.</li>
 <li><b>Move under-spend before adding budget:</b> Functional and BU Support were $31.0 M under plan as reported.</li>
</ol>
<div class="foot">Data provided by obviEnce (www.obvience.com). obviEnce © · Microsoft IT Spend Analysis sample, 166,216 fact rows, Plan, LE1–LE3 and Actual for 2014 · Prepared by KyRo7777</div>
</div></body></html>`;
fs.writeFileSync(out, html); console.log('written', html.length);
