// Writes the Power BI Project (PBIP) for the IT spend dashboard: the semantic model as TMDL and the report as PBIR.
// node tools/make_report.js <out folder> <base theme json>   (the theme is one of Power BI Desktop's BaseThemes files)
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const OUT = process.argv[2], THEME = process.argv[3], NAME = 'IT_Spend_Dashboard';
const SM = path.join(OUT, NAME + '.SemanticModel'), RP = path.join(OUT, NAME + '.Report');
const w = (p, s) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, typeof s === 'string' ? s : JSON.stringify(s, null, 2) + '\n'); };
const guid = s => { const h = crypto.createHash('md5').update(s).digest('hex'); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`; };
const q = n => /^[A-Za-z_][A-Za-z0-9_]*$/.test(n) ? n : `'${n.replace(/'/g, "''")}'`;
const SCH = 'https://developer.microsoft.com/json-schemas/fabric/';

// ---------------- semantic model ----------------
const T = '\t';
function column(t, c) {
  const o = [`${T}column ${q(c.n)}`, `${T}${T}dataType: ${c.t}`];
  if (c.hide) o.push(`${T}${T}isHidden`);
  if (c.key) o.push(`${T}${T}isKey`);
  if (c.f) o.push(`${T}${T}formatString: ${c.f}`);
  if (c.cat) o.push(`${T}${T}dataCategory: ${c.cat}`);
  o.push(`${T}${T}lineageTag: ${guid(t + '.' + c.n)}`, `${T}${T}summarizeBy: ${c.sum || 'none'}`, `${T}${T}sourceColumn: ${c.src || c.n}`);
  if (c.sort) o.push(`${T}${T}sortByColumn: ${q(c.sort)}`);
  o.push('', `${T}${T}annotation SummarizationSetBy = Automatic`);
  return o.join('\n');
}
function measure(t, m) {
  const lines = m.e.trim().split('\n');
  const o = lines.length === 1 ? [`${T}measure ${q(m.n)} = ${lines[0]}`] : [`${T}measure ${q(m.n)} =`, ...lines.map(l => `${T}${T}${T}${l}`)];
  if (m.f) o.push(`${T}${T}formatString: ${m.f}`);
  if (m.d) o.push(`${T}${T}displayFolder: ${m.d}`);
  o.push(`${T}${T}lineageTag: ${guid(t + '.m.' + m.n)}`);
  if (m.desc) o.splice(0, 0, `${T}/// ${m.desc}`);
  return o.join('\n');
}
function mQuery(file, steps) {
  const s = [`Source = Csv.Document(File.Contents(DataFolder & "${file}"), [Delimiter = ",", Encoding = 65001, QuoteStyle = QuoteStyle.Csv])`, `Headers = Table.PromoteHeaders(Source, [PromoteAllScalars = true])`, ...steps];
  return ['let', ...s.map((x, i) => `    ${x}${i < s.length - 1 ? ',' : ''}`), 'in', `    ${s[s.length - 1].split(' = ')[0]}`];
}
function table(name, o) {
  const out = [`table ${q(name)}`];
  if (o.hidden) out.push(`${T}isHidden`);
  out.push(`${T}lineageTag: ${guid('t.' + name)}`, '');
  for (const m of o.measures || []) out.push(measure(name, m), '');
  for (const c of o.cols) out.push(column(name, c), '');
  if (o.m) out.push(`${T}partition ${q(name)} = m`, `${T}${T}mode: import`, `${T}${T}source =`, ...o.m.map(l => `${T}${T}${T}${T}${l}`), '');
  if (o.calc) out.push(`${T}partition ${q(name)} = calculated`, `${T}${T}mode: import`, `${T}${T}source =`, ...o.calc.trim().split('\n').map(l => `${T}${T}${T}${T}${l}`), '');
  out.push(`${T}annotation PBI_ResultType = Table`, '');
  return out.join('\n');
}
const num = cs => `Numbers = Table.TransformColumnTypes(Headers, {${cs.map(c => `{"${c}", type number}`).join(', ')}}, "en-US")`;
const whole = (from, cs) => `Whole = Table.TransformColumnTypes(${from}, {${cs.map(c => `{"${c}", Int64.Type}`).join(', ')}})`;
const txt = (from, cs) => `Text = Table.TransformColumns(${from}, {${cs.map(c => `{"${c}", Text.Trim, type text}`).join(', ')}})`;
const ID = (n, src) => ({ n, t: 'int64', hide: true, src });

const M = 'Fact';
const sc = s => `CALCULATE(SUM(Fact[Value]), Scenario[Scenario] = "${s}")`;
const MONEY = '\\$#,0.0,,"M";-\\$#,0.0,,"M";\\$0.0"M"', SIGNED = '+\\$#,0.0,,"M";-\\$#,0.0,,"M";\\$0.0"M"', PCT = '+0.0%;-0.0%;0.0%';
const measures = [
  { n: 'Actual', e: sc('Actual'), f: MONEY, d: '1 Spend', desc: 'Actual spend: only the Actual scenario.' },
  { n: 'Plan', e: sc('Plan'), f: MONEY, d: '1 Spend' },
  { n: 'LE1', e: sc('LE1'), f: MONEY, d: '3 Forecasts', desc: 'Latest Estimate 1.' },
  { n: 'LE2', e: sc('LE2'), f: MONEY, d: '3 Forecasts' },
  { n: 'LE3', e: sc('LE3'), f: MONEY, d: '3 Forecasts' },
  { n: 'Variance', e: '[Actual] - [Plan]', f: SIGNED, d: '1 Spend', desc: 'Actual minus Plan. Positive means over plan.' },
  { n: 'Variance %', e: 'DIVIDE([Variance], [Plan])', f: PCT, d: '1 Spend' },
  { n: 'Actual YTD', e: "TOTALYTD([Actual], 'Date'[Date], ALL('Date'))", f: MONEY, d: '2 Year to date', desc: 'ALL(Date) lets the year-to-date run work when rows are months of the Date table.' },
  { n: 'Plan YTD', e: "TOTALYTD([Plan], 'Date'[Date], ALL('Date'))", f: MONEY, d: '2 Year to date' },
  { n: 'Variance YTD', e: '[Actual YTD] - [Plan YTD]', f: SIGNED, d: '2 Year to date' },
  { n: 'Plan Error %', e: 'DIVIDE([Plan] - [Actual], [Actual])', f: PCT, d: '3 Forecasts', desc: 'How far the estimate was from the final actual.' },
  { n: 'LE1 Error %', e: 'DIVIDE([LE1] - [Actual], [Actual])', f: PCT, d: '3 Forecasts' },
  { n: 'LE2 Error %', e: 'DIVIDE([LE2] - [Actual], [Actual])', f: PCT, d: '3 Forecasts' },
  { n: 'LE3 Error %', e: 'DIVIDE([LE3] - [Actual], [Actual])', f: PCT, d: '3 Forecasts' },
  { n: 'LE1 Abs Error', e: 'ABS([LE1] - [Actual])', f: MONEY, d: '3 Forecasts' },
  { n: 'LE3 Abs Error', e: 'ABS([LE3] - [Actual])', f: MONEY, d: '3 Forecasts' },
  { n: 'Over Plan Flag', e: 'IF([Variance] > 0, "Over", "Under")', d: '4 Accountability' },
  { n: 'Variance Color', e: 'IF([Variance] > 0, "#C62828", "#2E7D32")', d: '5 Formatting', desc: 'Red when over plan, green when under. Used by conditional formatting.' },
  { n: 'VPs Over Plan', e: 'COUNTROWS(FILTER(VALUES(Department[VP]), [Variance] > 0))', f: '0', d: '4 Accountability' },
  { n: 'VPs With Plan Over Plan', e: 'COUNTROWS(FILTER(VALUES(Department[VP]), [Actual] <> 0 && [Plan] <> 0 && [Variance] > 0))', f: '0', d: '4 Accountability' },
  { n: 'VPs With Spend', e: 'COUNTROWS(FILTER(VALUES(Department[VP]), NOT ISBLANK(CALCULATE(COUNTROWS(Fact)))))', f: '0', d: '4 Accountability' },
  { n: 'VPs Without Plan', e: 'COUNTROWS(FILTER(VALUES(Department[VP]), [Actual] <> 0 && ([Plan] = 0 || ISBLANK([Plan])))) + 0', f: '0', d: '4 Accountability' },
  { n: 'Top 3 Sub Area Share of Overspend', e: `VAR t = ADDCOLUMNS(VALUES('IT Area'[IT Sub Area]), "@v", [Variance])
VAR over = FILTER(t, [@v] > 0)
RETURN DIVIDE(SUMX(TOPN(3, over, [@v], DESC), [@v]), SUMX(over, [@v]))`, f: '0.0%', d: '4 Accountability', desc: 'Pareto: share of the gross overspend that comes from the 3 IT sub areas with the largest overspend.' },
  { n: 'All Scenarios Sum (wrong)', e: 'SUM(Fact[Value])', f: '\\$#,0.00,,,"B"', d: '6 Checks', desc: 'Adds every scenario together. Shown only to prove that the real measures filter Scenario.' },
  { n: 'Orphan Fact Rows', e: `COUNTROWS(FILTER(Fact,
    ISBLANK(RELATED(Department[VP])) || ISBLANK(RELATED('Cost Element'[Cost Element Group])) || ISBLANK(RELATED(Country[Sales Region]))
    || ISBLANK(RELATED('Business Area'[Business Area])) || ISBLANK(RELATED('IT Area'[IT Area])) || ISBLANK(RELATED(Scenario[Scenario])) || ISBLANK(RELATED('Date'[Month])))) + 0`, f: '0', d: '6 Checks' },
  { n: 'Plan Administrative Credit', e: `CALCULATE([Plan], 'Cost Element'[Cost Element Group] = "Administrative")`, f: SIGNED, d: '7 Planned credit', desc: 'The Administrative cost group is planned as a credit (negative) but never booked as an actual.' },
  { n: 'Plan excl. Administrative', e: `CALCULATE([Plan], 'Cost Element'[Cost Element Group] <> "Administrative")`, f: MONEY, d: '7 Planned credit' },
  { n: 'Actual excl. Administrative', e: `CALCULATE([Actual], 'Cost Element'[Cost Element Group] <> "Administrative")`, f: MONEY, d: '7 Planned credit' },
  { n: 'Variance excl. Administrative', e: '[Actual excl. Administrative] - [Plan excl. Administrative]', f: SIGNED, d: '7 Planned credit', desc: 'The variance once the never-booked Administrative credit is left out of both sides.' },
  { n: 'Variance % excl. Administrative', e: 'DIVIDE([Variance excl. Administrative], [Plan excl. Administrative])', f: PCT, d: '7 Planned credit' },
  { n: 'Variance excl. Admin Color', e: 'IF([Variance excl. Administrative] > 0, "#C62828", "#2E7D32")', d: '5 Formatting' },
];

// Guide check values: [id, area, check, guide text, expected, tolerance, DAX for the found value, note]
const ita = (a, x) => `CALCULATE(${x}, 'IT Area'[IT Area] = "${a}")`, ba = (a, x) => `CALCULATE(${x}, 'Business Area'[Business Area] = "${a}")`, mo = (a, x) => `CALCULATE(${x}, 'Date'[Month] = "${a}")`, rg = (a, x) => `CALCULATE(${x}, Country[Sales Region] = "${a}")`, vp = (a, x) => `CALCULATE(${x}, Department[VP] = "${a}")`, cg = (a, x) => `CALCULATE(${x}, 'Cost Element'[Cost Element Group] = "${a}")`;
const V = '[Variance] / 1000000', VP_ = '[Variance %] * 100';
const CHECKS = [
  ['Totals', 'Actual ($M)', '$858.4 M', 858.4, 0.05, '[Actual] / 1000000', ''],
  ['Totals', 'Plan ($M)', '$811.0 M', 811.0, 0.05, '[Plan] / 1000000', ''],
  ['Totals', 'Variance ($M)', '+$47.4 M', 47.4, 0.05, V, 'The exact variance is +47.47 M, which rounds to +47.5 M. The guide cut it off at 47.4.'],
  ['Totals', 'Variance (% of plan)', '+5.8%', 5.8, 0.05, VP_, 'The exact variance is +5.85% of plan, which rounds to +5.9%. The guide cut it off at 5.8%.'],
  ['Model', 'Sum of Value with every scenario mixed ($B)', 'about 4.2 B (a wrong number)', 4.2, 0.05, '[All Scenarios Sum (wrong)] / 1000000000', 'Proves why every measure must filter Scenario.'],
  ['Model', 'Fact rows with no matching dimension row', '0 orphans', 0, 0, '[Orphan Fact Rows] + 0', ''],
  ['Model', 'Actual YTD in December minus full-year Actual ($M)', 'Equal', 0, 0.000001, "(CALCULATE([Actual YTD], 'Date'[Date] = DATE(2014, 12, 1)) - [Actual]) / 1000000", ''],
  ['Model', 'Sum of Actual over IT areas minus the total ($M)', 'Equal', 0, 0.000001, "(SUMX(VALUES('IT Area'[IT Area]), [Actual]) - [Actual]) / 1000000", ''],
  ['IT Area', 'Infrastructure actual ($M)', '$249.9 M', 249.9, 0.05, ita('Infrastructure', '[Actual]') + ' / 1000000', ''],
  ['IT Area', 'Infrastructure plan ($M)', '$168.9 M', 168.9, 0.05, ita('Infrastructure', '[Plan]') + ' / 1000000', ''],
  ['IT Area', 'Infrastructure variance ($M)', '+$81.1 M', 81.1, 0.05, ita('Infrastructure', '[Variance]') + ' / 1000000', ''],
  ['IT Area', 'Infrastructure variance (%)', '+48%', 48, 0.5, ita('Infrastructure', '[Variance %]') + ' * 100', ''],
  ['IT Area', 'Functional variance ($M)', '-$24.5 M', -24.5, 0.05, ita('Functional', '[Variance]') + ' / 1000000', ''],
  ['IT Area', 'Functional variance (%)', '-8.4%', -8.4, 0.05, ita('Functional', '[Variance %]') + ' * 100', ''],
  ['IT Area', 'BU Support variance ($M)', '-$6.5 M', -6.5, 0.05, ita('BU Support', '[Variance]') + ' / 1000000', ''],
  ['IT Area', 'Governance variance ($M)', '-$1.8 M', -1.8, 0.05, ita('Governance', '[Variance]') + ' / 1000000', ''],
  ['IT Area', 'Enablement variance ($M)', '-$0.8 M', -0.8, 0.05, ita('Enablement', '[Variance]') + ' / 1000000', ''],
  ['Business Area', 'Infrastructure variance ($M)', '+$78.5 M', 78.5, 0.05, ba('Infrastructure', '[Variance]') + ' / 1000000', ''],
  ['Business Area', 'Infrastructure variance (%)', '+44%', 44, 0.5, ba('Infrastructure', '[Variance %]') + ' * 100', ''],
  ['Business Area', 'R&D variance (%)', '-8.5%', -8.5, 0.05, ba('R&D', '[Variance %]') + ' * 100', ''],
  ['Business Area', 'BU variance (%)', '-7.0%', -7.0, 0.05, ba('BU', '[Variance %]') + ' * 100', ''],
  ['Business Area', 'Office & Administrative variance (%)', '-4.9%', -4.9, 0.05, ba('Office & Administrative', '[Variance %]') + ' * 100', ''],
  ['Month', 'January variance (%)', '-27%', -27, 0.5, mo('Jan', '[Variance %]') + ' * 100', ''],
  ['Month', 'December variance ($M)', '+$29.3 M', 29.3, 0.05, mo('Dec', '[Variance]') + ' / 1000000', ''],
  ['Month', 'December variance (%)', '+45%', 45, 0.5, mo('Dec', '[Variance %]') + ' * 100', ''],
  ['Month', 'May variance (%)', '+12.7%', 12.7, 0.05, mo('May', '[Variance %]') + ' * 100', ''],
  ['Month', 'September variance (%)', '+11.3%', 11.3, 0.05, mo('Sep', '[Variance %]') + ' * 100', ''],
  ['Month', 'November variance (%)', '+15.1%', 15.1, 0.05, mo('Nov', '[Variance %]') + ' * 100', ''],
  ['Region', 'USA variance ($M)', '+$43 M', 43, 0.5, rg('USA', '[Variance]') + ' / 1000000', ''],
  ['Region', 'USA variance (%)', '+6.3%', 6.3, 0.05, rg('USA', '[Variance %]') + ' * 100', ''],
  ['Region', 'Europe variance ($M)', '+$7.1 M', 7.1, 0.05, rg('Europe', '[Variance]') + ' / 1000000', ''],
  ['Region', 'Europe variance (%)', '+6.8%', 6.8, 0.05, rg('Europe', '[Variance %]') + ' * 100', ''],
  ['Region', 'Latin America variance (%)', '-13%', -13, 0.5, rg('Latin America', '[Variance %]') + ' * 100', ''],
  ['Region', 'Canada variance (%)', '-13%', -13, 0.5, rg('Canada', '[Variance %]') + ' * 100', ''],
  ['Region', 'Africa & Asia actual ($M)', '$0.2 M', 0.2, 0.05, rg('Africa & Asia', '[Actual]') + ' / 1000000', ''],
  ['Region', 'Africa & Asia plan ($M)', 'no plan', 0, 0, rg('Africa & Asia', '[Plan]') + ' / 1000000 + 0', ''],
  ['Forecast', 'Plan error against actual (%)', '-5.5%', -5.5, 0.05, '[Plan Error %] * 100', ''],
  ['Forecast', 'LE1 error against actual (%)', '-5.7%', -5.7, 0.05, '[LE1 Error %] * 100', ''],
  ['Forecast', 'LE2 error against actual (%)', 'within 0.1%', 0, 0.1, '[LE2 Error %] * 100', ''],
  ['Forecast', 'LE3 error against actual (%)', 'within 1.0%', 1.0, 0.05, '[LE3 Error %] * 100', ''],
  ['Forecast', 'LE3 absolute error is smaller than LE1 (1 = yes)', 'the later estimate is closer', 1, 0, 'IF([LE3 Abs Error] < [LE1 Abs Error], 1, 0)', ''],
  ['VPs', 'VPs with spending lines', '58 VPs', 58, 0, '[VPs With Spend] + 0', ''],
  ['VPs', 'VPs over plan (all VPs)', '25 of the 58', 25, 0, '[VPs Over Plan] + 0', '33 of the 58 VPs are over plan. The guide\'s 25 counts only the 49 VPs that have both an actual and a plan (next line); the other 8 over-plan VPs have actuals but no plan at all.'],
  ['VPs', 'VPs over plan, counting only VPs with both an actual and a plan', '25', 25, 0, '[VPs With Plan Over Plan] + 0', 'This is the base the guide\'s 25 really uses: 25 of 49 VPs, not 25 of 58.'],
  ['VPs', 'Jim Wheeler actual ($M)', '-$85.9 M', -85.9, 0.05, vp('Jim Wheeler', '[Actual]') + ' / 1000000', ''],
  ['VPs', 'Jim Wheeler plan ($M)', '$36.7 M', 36.7, 0.05, vp('Jim Wheeler', '[Plan]') + ' / 1000000', ''],
  ['Cost group', 'Administrative plan ($M)', '-$84 M', -84, 0.5, cg('Administrative', '[Plan]') + ' / 1000000', ''],
  ['Cost group', 'Administrative actual ($M)', 'no actuals', 0, 0, cg('Administrative', '[Actual]') + ' / 1000000 + 0', ''],
];
const dq = s => '"' + s.replace(/"/g, '""') + '"';
const testsCalc = 'DATATABLE(\n    "Check ID", STRING, "Order", INTEGER, "Area", STRING, "Check", STRING, "Guide says", STRING, "Expected", DOUBLE, "Tolerance", DOUBLE, "Note", STRING,\n    {\n' +
  CHECKS.map((c, i) => `        {"T${String(i + 1).padStart(2, '0')}", ${i + 1}, ${dq(c[0])}, ${dq(c[1])}, ${dq(c[2])}, ${c[3]}, ${c[4]}, ${dq(c[6])}}`).join(',\n') + '\n    }\n)';
const found = 'VAR c = SELECTEDVALUE(Tests[Check ID])\nRETURN\n    CALCULATE(\n        SWITCH(c,\n' + CHECKS.map((c, i) => `            "T${String(i + 1).padStart(2, '0')}", ${c[5]},`).join('\n') + '\n            BLANK()),\n        REMOVEFILTERS())';
const testMeasures = [
  { n: 'Found', e: found, f: '#,0.000', desc: 'The value this model gives for each guide check, worked out with live measures.' },
  { n: 'Difference', e: 'IF(ISBLANK([Found]), BLANK(), [Found] - SELECTEDVALUE(Tests[Expected]))', f: '+#,0.000;-#,0.000;0.000' },
  { n: 'Result', e: 'VAR f = [Found]\nVAR d = ABS(f - SELECTEDVALUE(Tests[Expected]))\nRETURN IF(ISBLANK(f), BLANK(), IF(d <= SELECTEDVALUE(Tests[Tolerance]) + 0.0000001, "Match", "Differs (see note)"))' },
  { n: 'Result Color', e: 'IF([Result] = "Match", "#2E7D32", "#C62828")' },
  { n: 'Checks Matching', e: 'COUNTROWS(FILTER(VALUES(Tests[Check ID]), [Result] = "Match"))', f: '0' },
  { n: 'Checks Total', e: 'COUNTROWS(Tests)', f: '0' },
  { n: 'Checks Summary', e: '[Checks Matching] & " of " & [Checks Total] & " guide values match. The others are explained in the Note column."' },
];

const tables = {
  Fact: { measures, cols: [{ n: 'Date', t: 'dateTime', hide: true, f: 'mmm yyyy' }, { n: 'Value', t: 'double', hide: true, f: '#,0', sum: 'sum' }, ID('Department'), ID('Cost Element ID'), ID('Country/Region ID'), ID('Business Area ID'), ID('IT Sub Area ID'), ID('Scenario ID')],
    m: mQuery('Fact.csv', [num(['Value', 'Department', 'Cost Element ID', 'Country/Region ID', 'Business Area ID', 'IT Sub Area ID', 'Scenario ID']), whole('Numbers', ['Department', 'Cost Element ID', 'Country/Region ID', 'Business Area ID', 'IT Sub Area ID', 'Scenario ID']), 'Dates = Table.TransformColumnTypes(Whole, {{"Date", type date}}, "en-US")']) },
  Date: { cols: [{ n: 'Date', t: 'dateTime', f: 'mmm yyyy' }, { n: 'Year', t: 'int64', f: '0' }, { n: 'Period', t: 'int64', f: '0', hide: true }, { n: 'Month', t: 'string', sort: 'Period' }],
    m: mQuery('Date.csv', [num(['Year', 'Period']), whole('Numbers', ['Year', 'Period']), 'Dates = Table.TransformColumnTypes(Whole, {{"Date", type date}, {"Month", type text}}, "en-US")']) },
  Department: { cols: [{ n: 'VP', t: 'string' }, { n: 'Department', t: 'int64', f: '0' }],
    m: mQuery('Department.csv', [num(['Department']), whole('Numbers', ['Department']), txt('Whole', ['VP'])]) },
  'Cost Element': { cols: [{ n: 'Cost Element', t: 'string' }, { n: 'Cost Element Group', t: 'string' }, { n: 'Cost Element Sub Group', t: 'string' }, ID('Cost Element ID')],
    m: mQuery('Cost_Element.csv', [num(['Cost Element ID']), whole('Numbers', ['Cost Element ID']), txt('Whole', ['Cost element name', 'Cost Element Group', 'Cost Element Sub Group']), 'Renamed = Table.RenameColumns(Text, {{"Cost element name", "Cost Element"}})']) },
  Country: { cols: [{ n: 'Sales Region', t: 'string' }, { n: 'Country/Region', t: 'string', cat: 'Country' }, ID('Country/Region ID')],
    m: mQuery('Country_Region.csv', [num(['Country/Region ID']), whole('Numbers', ['Country/Region ID']), txt('Whole', ['Sales Region', 'Country/Region'])]) },
  'Business Area': { cols: [{ n: 'Business Area', t: 'string' }, ID('Business Area ID')],
    m: mQuery('Business_Area.csv', [num(['Business Area ID']), whole('Numbers', ['Business Area ID']), txt('Whole', ['Business Area'])]) },
  'IT Area': { cols: [{ n: 'IT Area', t: 'string' }, { n: 'IT Sub Area', t: 'string' }, ID('IT Sub Area ID')],
    m: mQuery('IT_Area.csv', [num(['IT Sub Area ID']), whole('Numbers', ['IT Sub Area ID']), txt('Whole', ['IT Area', 'IT Sub Area'])]) },
  Scenario: { cols: [{ n: 'Scenario', t: 'string', sort: 'Scenario ID' }, ID('Scenario ID'), { n: 'Scenario Description', t: 'string' }],
    m: mQuery('Scenario.csv', [num(['Scenario ID']), whole('Numbers', ['Scenario ID']), txt('Whole', ['Scenario', 'ScenarioDescription']), 'Renamed = Table.RenameColumns(Text, {{"ScenarioDescription", "Scenario Description"}})']) },
  Tests: { measures: testMeasures, cols: [{ n: 'Check ID', t: 'string', src: '[Check ID]' }, { n: 'Order', t: 'int64', f: '0', src: '[Order]' }, { n: 'Area', t: 'string', src: '[Area]' }, { n: 'Check', t: 'string', src: '[Check]', sort: 'Order' }, { n: 'Guide says', t: 'string', src: '[Guide says]' }, { n: 'Expected', t: 'double', f: '#,0.000', src: '[Expected]' }, { n: 'Tolerance', t: 'double', f: '0.000', src: '[Tolerance]' }, { n: 'Note', t: 'string', src: '[Note]' }], calc: testsCalc },
};
// Test mode: made-up rows in place of the CSV files, to try the DAX on a local engine. Never used for the real report.
if (process.env.SAMPLE) {
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)];
  const dates = []; for (let y = 2011; y <= 2014; y++) for (let m = 1; m <= 12; m++) dates.push([`${y}-${String(m).padStart(2, '0')}-01`, y, m, 'Jan,Feb,Mar,Apr,May,Jun,Jul,Aug,Sep,Oct,Nov,Dec'.split(',')[m - 1]]);
  const dept = [['Jim Wheeler', 1], ['Sample VP A', 2], ['Sample VP B', 3], ['Sample VP C', 4], ['Sample VP D', 5], ['Unused VP', 6]];
  const ce = [['Element 1', 'Labor', 'Salaries', 1], ['Element 2', 'Administrative', 'Credits', 2], ['Element 3', 'Hardware & Software', 'Servers', 3], ['Element 4', 'Other', 'Other', 4]];
  const ct = [['USA', 'USA', 1], ['Europe', 'Germany', 2], ['Latin America', 'Brazil', 3], ['Canada', 'Canada', 4], ['Africa & Asia', 'India', 5]];
  const bas = [['Infrastructure', 1], ['R&D', 2], ['BU', 3], ['Office & Administrative', 4]];
  const its = [['Infrastructure', 'Core Infrastructure', 1], ['Infrastructure', 'Networking', 2], ['Functional', 'Finance apps', 3], ['BU Support', 'Field support', 4], ['Governance', 'Audit', 5], ['Enablement', 'Training', 6]];
  const scn = [['Actual', 1, 'Actual'], ['LE1', 2, 'Latest Estimate 1'], ['LE2', 3, 'Latest Estimate 2'], ['LE3', 4, 'Latest Estimate 3'], ['Plan', 5, 'Plan']];
  const fact = []; for (const d of dates.filter(d => d[1] === 2014)) for (const sc of scn) for (let k = 0; k < 6; k++) fact.push([d[0], Math.round((rnd() - 0.2) * 5e6), pick(dept.slice(0, 5))[1], pick(ce)[3], pick(ct)[2], pick(bas)[1], pick(its)[2], sc[1]]);
  const types = { string: 'STRING', int64: 'INTEGER', double: 'DOUBLE', dateTime: 'DATETIME' }, lit = v => typeof v === 'string' ? dq(v) : String(v);
  const rows = { Fact: fact, Date: dates, Department: dept, 'Cost Element': ce, Country: ct, 'Business Area': bas, 'IT Area': its, Scenario: scn };
  for (const [n, r] of Object.entries(rows)) { const o = tables[n]; o.calc = 'DATATABLE(\n    ' + o.cols.map(c => `${dq(c.n)}, ${types[c.t]}`).join(', ') + ',\n    {\n' + r.map(x => '        {' + x.map(lit).join(', ') + '}').join(',\n') + '\n    }\n)'; delete o.m; o.cols.forEach(c => c.src = '[' + c.n + ']'); }
}
w(path.join(OUT, NAME + '.pbip'), { $schema: SCH + 'pbip/pbipProperties/1.0.0/schema.json', version: '1.0', artifacts: [{ report: { path: NAME + '.Report' } }], settings: { enableAutoRecovery: true } });
w(path.join(SM, 'definition.pbism'), { $schema: SCH + 'item/semanticModel/definitionProperties/1.0.0/schema.json', version: '4.2', settings: {} });
w(path.join(SM, 'definition', 'database.tmdl'), 'database\n\tcompatibilityLevel: 1600\n\n');
w(path.join(SM, 'definition', 'model.tmdl'), ['model Model', '\tculture: en-US', '\tdefaultPowerBIDataSourceVersion: powerBI_V3', '\tsourceQueryCulture: en-US', '\tdataAccessOptions', '\t\tlegacyRedirects', '\t\treturnErrorValuesAsNull', '',
  `annotation PBI_QueryOrder = ${JSON.stringify(['DataFolder', ...Object.keys(tables).filter(t => t !== 'Tests')])}`, '', 'annotation __PBI_TimeIntelligenceEnabled = 0', '', ...Object.keys(tables).map(t => `ref table ${q(t)}`), '', 'ref cultureInfo en-US', ''].join('\n'));
w(path.join(SM, 'definition', 'cultures', 'en-US.tmdl'), 'cultureInfo en-US\n\n');
w(path.join(SM, 'definition', 'expressions.tmdl'), ['/// Folder that holds the 8 CSV files. It must end with a backslash.', `expression DataFolder = "C:\\IT_Spend\\data\\" meta [IsParameterQuery = true, Type = "Text", IsParameterQueryRequired = true]`, `\tlineageTag: ${guid('DataFolder')}`, '', '\tannotation PBI_ResultType = Text', '', ''].join('\n'));
for (const [n, o] of Object.entries(tables)) w(path.join(SM, 'definition', 'tables', n + '.tmdl'), table(n, o));
const rel = [['Date', 'Date', 'Date'], ['Department', 'Department', 'Department'], ['Cost Element ID', 'Cost Element', 'Cost Element ID'], ['Country/Region ID', 'Country', 'Country/Region ID'], ['Business Area ID', 'Business Area', 'Business Area ID'], ['IT Sub Area ID', 'IT Area', 'IT Sub Area ID'], ['Scenario ID', 'Scenario', 'Scenario ID']];
w(path.join(SM, 'definition', 'relationships.tmdl'), rel.map(([f, t, c]) => `relationship ${guid('rel.' + t)}\n\tfromColumn: Fact.${q(f)}\n\ttoColumn: ${q(t)}.${q(c)}\n`).join('\n'));

// ---------------- report ----------------
const L = v => ({ expr: { Literal: { Value: v } } }), S = s => L(`'${s}'`), N = n => L(`${n}D`), B = b => L(b ? 'true' : 'false'), C = c => ({ solid: { color: S(c) } });
const col = (e, p) => ({ Column: { Expression: { SourceRef: { Entity: e } }, Property: p } }), mea = p => ({ Measure: { Expression: { SourceRef: { Entity: M } }, Property: p } }), tmea = p => ({ Measure: { Expression: { SourceRef: { Entity: 'Tests' } }, Property: p } });
const fld = f => { const k = f.Column ? f.Column : f.Measure; return { field: f, queryRef: `${k.Expression.SourceRef.Entity}.${k.Property}`, nativeQueryRef: k.Property }; };
const ref = f => { const k = f.Column ? f.Column : f.Measure; return `${k.Expression.SourceRef.Entity}.${k.Property}`; };
const INK = '#1B1B1F', MUTE = '#5F6368', ACT = '#1F4E79', PLAN = '#9AA5B1', OVER = '#C62828', UNDER = '#2E7D32', LE = ['#9DC3E6', '#5B9BD5', '#2F6FB0'], BG = '#F4F6F9';
const title = (t, sub) => ({ title: [{ properties: { show: B(true), text: S(t), fontSize: N(12), bold: B(true), fontColor: C(INK) } }], ...(sub ? { subTitle: [{ properties: { show: B(true), text: S(sub), fontSize: N(9), fontColor: C(MUTE) } }] } : {}),
  background: [{ properties: { show: B(true), color: C('#FFFFFF'), transparency: N(0) } }], border: [{ properties: { show: B(true), color: C('#E3E7ED'), radius: N(6) } }], padding: [{ properties: { top: N(8), bottom: N(6), left: N(10), right: N(10) } }] });
const noTitle = { title: [{ properties: { show: B(false) } }], background: [{ properties: { show: B(false) } }], border: [{ properties: { show: B(false) } }], visualHeader: [{ properties: { show: B(false) } }] };
const colorFor = (ref, c) => ({ properties: { fill: C(c) }, selector: { metadata: ref } });
function visual(name, [x, y, wd, ht], v, extra = {}) {
  return { $schema: SCH + 'item/report/definition/visualContainer/2.4.0/schema.json', name, position: { x, y, z: extra.z || 0, height: ht, width: wd, tabOrder: extra.tab || 0 }, visual: { $schema: undefined, ...v }, ...(extra.filterConfig ? { filterConfig: extra.filterConfig } : {}) };
}
const clean = o => JSON.parse(JSON.stringify(o));
const qs = roles => ({ queryState: Object.fromEntries(Object.entries(roles).map(([r, fs]) => [r, { projections: fs.map(fld) }])) });
const sortBy = (f, dir) => ({ sort: [{ field: f, direction: dir }], isDefaultSort: false });
const textbox = (name, pos, runs, z = 0) => visual(name, pos, { visualType: 'textbox', objects: { general: [{ properties: { paragraphs: runs.map(p => ({ textRuns: p.map(r => ({ value: r[0], textStyle: { fontSize: (r[1] || 10) + 'pt', ...(r[2] ? { fontWeight: 'bold' } : {}), color: r[3] || INK } })) })) } }] }, visualContainerObjects: noTitle }, { z });
const card = (name, pos, m, label, colorMeasure) => visual(name, pos, { visualType: 'card', query: qs({ Values: [mea(m)] }), objects: { labels: [{ properties: { fontSize: N(26), ...(colorMeasure ? { color: { solid: { color: { expr: mea(colorMeasure) } } } } : { color: C(ACT) }) } }], categoryLabels: [{ properties: { show: B(true), fontSize: N(10), color: C(MUTE) } }] }, visualContainerObjects: title(label) });
const slicer = (name, pos, f, label) => visual(name, pos, { visualType: 'slicer', query: qs({ Values: [f] }), objects: { data: [{ properties: { mode: S('Dropdown') } }], header: [{ properties: { show: B(true), text: S(label), fontColor: C(MUTE), textSize: N(9) } }], items: [{ properties: { textSize: N(10) } }] }, visualContainerObjects: { background: [{ properties: { show: B(true), color: C('#FFFFFF'), transparency: N(0) } }], border: [{ properties: { show: B(true), color: C('#E3E7ED'), radius: N(6) } }] } });
const ATTR = 'Data provided by obviEnce (www.obvience.com). obviEnce ©';
const header = (p, t, sub) => [textbox(p + 'Title', [24, 8, 900, 52], [[[t, 18, true]], [[sub, 10, false, MUTE]]], 1), textbox(p + 'Footer', [24, 688, 1232, 26], [[[ATTR + '   ·   Fiscal year 2014, US dollars. Positive variance = spent more than planned.', 8, false, MUTE]]], 1)];
const slicers = p => [slicer(p + 'SlRegion', [24, 64, 299, 56], col('Country', 'Sales Region'), 'Sales region'), slicer(p + 'SlArea', [335, 64, 299, 56], col('IT Area', 'IT Area'), 'IT area'), slicer(p + 'SlBA', [646, 64, 299, 56], col('Business Area', 'Business Area'), 'Business area'), slicer(p + 'SlMonth', [957, 64, 299, 56], col('Date', 'Month'), 'Month')];
const dataLabels = (on, unit) => ({ labels: [{ properties: { show: B(on), ...(unit ? { labelDisplayUnits: N(unit), labelPrecision: L('1L') } : {}), fontSize: N(9), color: C(MUTE) } }] });
const tips = { Tooltips: [mea('Variance'), mea('Variance %')] };
const P = {};
// Page 1: executive overview
P.overview = { displayName: 'Executive overview', visuals: [...header('p1', 'IT spend 2014: did IT stay within plan?', 'Executive overview · Actual against Plan for the year'), ...slicers('p1'),
  card('p1Actual', [24, 128, 240, 96], 'Actual', 'Actual spend'), card('p1Plan', [272, 128, 240, 96], 'Plan', 'Plan'), card('p1Var', [520, 128, 240, 96], 'Variance', 'Variance (Actual − Plan)', 'Variance Color'), card('p1VarPct', [768, 128, 240, 96], 'Variance %', 'Variance % of plan', 'Variance Color'), card('p1VarAdm', [1016, 128, 240, 96], 'Variance excl. Administrative', 'Variance without the unbooked credit', 'Variance excl. Admin Color'),
  visual('p1Line', [24, 236, 740, 444], { visualType: 'lineChart', query: { ...qs({ Category: [col('Date', 'Month')], Y: [mea('Actual'), mea('Plan')], ...tips }), sortDefinition: sortBy(col('Date', 'Month'), 'Ascending') }, objects: { dataPoint: [colorFor('Fact.Actual', ACT), colorFor('Fact.Plan', PLAN)], lineStyles: [{ properties: { strokeWidth: N(3) } }], legend: [{ properties: { show: B(true), position: S('Top') } }], ...dataLabels(false), valueAxis: [{ properties: { labelDisplayUnits: N(1000000) } }] }, visualContainerObjects: title('Monthly actual against plan', 'December jumps 45% over plan: year-end spending') }),
  visual('p1Waterfall', [776, 236, 480, 444], { visualType: 'waterfallChart', query: { ...qs({ Category: [col('IT Area', 'IT Area')], Y: [mea('Variance')], Tooltips: [mea('Actual'), mea('Plan'), mea('Variance %')] }), sortDefinition: sortBy(mea('Variance'), 'Descending') }, objects: { sentimentColors: [{ properties: { increaseFill: C(OVER), decreaseFill: C(UNDER), totalFill: C(ACT) } }], ...dataLabels(true, 1000000) }, visualContainerObjects: title('Variance by IT area', 'Infrastructure alone is +$81 M; every other area is under plan') })] };
// Page 2: where the money goes
P.money = { displayName: 'Where the money goes', visuals: [...header('p2', 'Where the money goes', 'Cost groups, countries and business areas · click any bar or box to filter the page'), ...slicers('p2'),
  visual('p2Treemap', [24, 128, 610, 272], { visualType: 'treemap', query: qs({ Group: [col('Cost Element', 'Cost Element Group')], Details: [col('Cost Element', 'Cost Element Sub Group')], Values: [mea('Actual')], ...tips }), objects: { ...dataLabels(true), categoryLabels: [{ properties: { show: B(true), fontSize: N(9) } }] }, visualContainerObjects: title('Actual spend by cost element group and sub group', 'Labor is over half of all spend') }),
  visual('p2Map', [646, 128, 610, 272], { visualType: 'map', query: qs({ Category: [col('Country', 'Country/Region')], Size: [mea('Actual')], ...tips }), objects: { dataPoint: [{ properties: { defaultColor: C(ACT) } }] }, visualContainerObjects: title('Actual spend by country', 'The USA is 84% of the total') }),
  visual('p2BA', [24, 412, 610, 268], { visualType: 'clusteredBarChart', query: { ...qs({ Category: [col('Business Area', 'Business Area')], Y: [mea('Actual'), mea('Plan')], ...tips }), sortDefinition: sortBy(mea('Actual'), 'Descending') }, objects: { dataPoint: [colorFor('Fact.Actual', ACT), colorFor('Fact.Plan', PLAN)], legend: [{ properties: { show: B(true), position: S('Top') } }], ...dataLabels(true, 1000000) }, visualContainerObjects: title('Actual and plan by business area', 'Infrastructure +44%; R&D, BU and Office & Admin under plan') }),
  visual('p2Decomp', [646, 412, 610, 268], { visualType: 'decompositionTreeVisual', query: qs({ Analyze: [mea('Variance')], ExplainBy: [col('IT Area', 'IT Area'), col('IT Area', 'IT Sub Area'), col('Cost Element', 'Cost Element Group'), col('Cost Element', 'Cost Element')] }), visualContainerObjects: title('Decomposition of the variance', 'Click + to break the variance down by IT area, sub area and cost element') })] };
// Page 3: accountability
const topN = (n, dir) => ({ filters: [{ name: 'topVP' + dir, field: col('Department', 'VP'), type: 'TopN', filter: { Version: 2, From: [{ Name: 'subquery', Expression: { Subquery: { Query: { Version: 2, From: [{ Name: 'd', Entity: 'Department', Type: 0 }, { Name: 'f', Entity: M, Type: 0 }], Select: [{ Column: { Expression: { SourceRef: { Source: 'd' } }, Property: 'VP' }, Name: 'field' }], OrderBy: [{ Direction: dir, Expression: { Measure: { Expression: { SourceRef: { Source: 'f' } }, Property: 'Variance' } } }], Top: n } } }, Type: 2 }, { Name: 'd', Entity: 'Department', Type: 0 }], Where: [{ Condition: { In: { Expressions: [{ Column: { Expression: { SourceRef: { Source: 'd' } }, Property: 'VP' } }], Table: { SourceRef: { Source: 'subquery' } } } } }] } }] });
const condFont = refs => refs.map(r => ({ properties: { fontColor: { solid: { color: { expr: mea('Variance Color') } } } }, selector: { data: [{ dataViewWildcard: { matchingOption: 1 } }], metadata: r } }));
P.vps = { displayName: 'Accountability', visuals: [...header('p3', 'Accountability: which VPs are over or under budget?', 'VP › department · red = over plan, green = under plan'), ...slicers('p3'),
  visual('p3Matrix', [24, 128, 800, 552], { visualType: 'pivotTable', query: { ...qs({ Rows: [col('Department', 'VP'), col('Department', 'Department')], Values: [mea('Actual'), mea('Plan'), mea('Variance'), mea('Variance %')] }), sortDefinition: sortBy(mea('Variance'), 'Descending') }, objects: { values: condFont(['Fact.Variance', 'Fact.Variance %']), columnHeaders: [{ properties: { fontSize: N(10), bold: B(true) } }], rowHeaders: [{ properties: { fontSize: N(10) } }] }, visualContainerObjects: title('Actual, plan and variance by VP and department', 'Sorted by variance · expand a VP to see the departments') }),
  card('p3Over', [836, 128, 204, 90], 'VPs Over Plan', 'VPs over plan'), card('p3NoPlan', [1052, 128, 204, 90], 'VPs Without Plan', 'VPs with spend but no plan'),
  visual('p3Top', [836, 230, 420, 222], { visualType: 'clusteredBarChart', query: { ...qs({ Category: [col('Department', 'VP')], Y: [mea('Variance')], Tooltips: [mea('Actual'), mea('Plan'), mea('Variance %')] }), sortDefinition: sortBy(mea('Variance'), 'Descending') }, objects: { dataPoint: [{ properties: { fill: C(OVER) } }], ...dataLabels(true, 1000000) }, visualContainerObjects: title('Top 10 VPs over plan') }, { filterConfig: topN(10, 2) }),
  visual('p3Bottom', [836, 464, 420, 216], { visualType: 'clusteredBarChart', query: { ...qs({ Category: [col('Department', 'VP')], Y: [mea('Variance')], Tooltips: [mea('Actual'), mea('Plan'), mea('Variance %')] }), sortDefinition: sortBy(mea('Variance'), 'Ascending') }, objects: { dataPoint: [{ properties: { fill: C(UNDER) } }], ...dataLabels(true, 1000000) }, visualContainerObjects: title('Top 10 VPs under plan', 'Jim Wheeler: −$85.9 M actual against a $36.7 M plan') }, { filterConfig: topN(10, 1) })] };
// Page 4: forecast accuracy
P.forecast = { displayName: 'Forecast accuracy', visuals: [...header('p4', 'Forecast accuracy: did LE1 → LE3 get closer to the actual?', 'Plan and the three Latest Estimates against the final actual'), ...slicers('p4'),
  visual('p4Cols', [24, 128, 740, 300], { visualType: 'clusteredColumnChart', query: qs({ Category: [col('IT Area', 'IT Area')], Y: [mea('Plan'), mea('LE1'), mea('LE2'), mea('LE3'), mea('Actual')] }), objects: { dataPoint: [colorFor('Fact.Plan', PLAN), colorFor('Fact.LE1', LE[0]), colorFor('Fact.LE2', LE[1]), colorFor('Fact.LE3', LE[2]), colorFor('Fact.Actual', ACT)], legend: [{ properties: { show: B(true), position: S('Top') } }] }, visualContainerObjects: title('Plan, LE1, LE2, LE3 and Actual by IT area', 'LE2 and LE3 caught the Infrastructure overspend that Plan and LE1 missed') }),
  visual('p4Err', [776, 128, 480, 300], { visualType: 'clusteredColumnChart', query: qs({ Y: [mea('Plan Error %'), mea('LE1 Error %'), mea('LE2 Error %'), mea('LE3 Error %')] }), objects: { dataPoint: [colorFor('Fact.Plan Error %', PLAN), colorFor('Fact.LE1 Error %', LE[0]), colorFor('Fact.LE2 Error %', LE[1]), colorFor('Fact.LE3 Error %', LE[2])], legend: [{ properties: { show: B(true), position: S('Top') } }], ...dataLabels(true) }, visualContainerObjects: title('Error of each estimate against the actual', 'Plan −5.5%, LE1 −5.7%, LE2 −0.1%, LE3 +1.0%') }),
  visual('p4Line', [24, 440, 1232, 240], { visualType: 'lineChart', query: { ...qs({ Category: [col('Date', 'Month')], Y: [mea('Actual'), mea('Plan'), mea('LE1'), mea('LE2'), mea('LE3')] }), sortDefinition: sortBy(col('Date', 'Month'), 'Ascending') }, objects: { dataPoint: [colorFor('Fact.Actual', ACT), colorFor('Fact.Plan', PLAN), colorFor('Fact.LE1', LE[0]), colorFor('Fact.LE2', LE[1]), colorFor('Fact.LE3', LE[2])], legend: [{ properties: { show: B(true), position: S('Top') } }], valueAxis: [{ properties: { labelDisplayUnits: N(1000000) } }] }, visualContainerObjects: title('Monthly estimates against the actual') })] };
// Page 5: IT area drill-through
P.detail = { displayName: 'IT area detail', drill: true, visuals: [...header('p5', 'IT area detail', 'Drill-through page: right-click an IT area on another page and choose Drill through › IT area detail'),
  card('p5Actual', [24, 72, 299, 96], 'Actual', 'Actual spend'), card('p5Plan', [335, 72, 299, 96], 'Plan', 'Plan'), card('p5Var', [646, 72, 299, 96], 'Variance', 'Variance', 'Variance Color'), card('p5VarPct', [957, 72, 299, 96], 'Variance %', 'Variance % of plan', 'Variance Color'),
  visual('p5Sub', [24, 180, 610, 500], { visualType: 'clusteredBarChart', query: { ...qs({ Category: [col('IT Area', 'IT Sub Area')], Y: [mea('Variance')], Tooltips: [mea('Actual'), mea('Plan'), mea('Variance %')] }), sortDefinition: sortBy(mea('Variance'), 'Descending') }, objects: { dataPoint: [{ properties: { fill: C(ACT) } }], ...dataLabels(true, 1000000) }, visualContainerObjects: title('Variance by IT sub area') }),
  visual('p5Table', [646, 180, 610, 500], { visualType: 'tableEx', query: { ...qs({ Values: [col('Cost Element', 'Cost Element Group'), mea('Actual'), mea('Plan'), mea('Variance'), mea('Variance %')] }), sortDefinition: sortBy(mea('Variance'), 'Descending') }, objects: { values: condFont(['Fact.Variance', 'Fact.Variance %']), columnHeaders: [{ properties: { bold: B(true) } }] }, visualContainerObjects: title('By cost element group', 'A planned credit that never arrived shows up as overspend') })] };
// Page 6: tests
P.tests = { displayName: 'Tests', visuals: [...header('p6', 'Tests: the guide\'s check values against this model', 'Every Found value is a live DAX measure; Result compares it with the guide'),
  card('p6Sum', [24, 72, 1232, 64], 'Checks Summary', 'Summary'),
  visual('p6Table', [24, 148, 1232, 532], { visualType: 'tableEx', query: { queryState: { Values: { projections: [fld(col('Tests', 'Check ID')), fld(col('Tests', 'Area')), fld(col('Tests', 'Check')), fld(col('Tests', 'Guide says')), fld(col('Tests', 'Expected')), fld(tmea('Found')), fld(tmea('Difference')), fld(tmea('Result')), fld(col('Tests', 'Note'))] } }, sortDefinition: sortBy(col('Tests', 'Check ID'), 'Ascending') },
    objects: { values: [{ properties: { fontColor: { solid: { color: { expr: tmea('Result Color') } } } }, selector: { data: [{ dataViewWildcard: { matchingOption: 1 } }], metadata: 'Tests.Result' } }, { properties: { fontSize: N(9) } }], columnHeaders: [{ properties: { bold: B(true), fontSize: N(9) } }], columnWidth: [{ properties: { value: N(330) }, selector: { metadata: 'Tests.Note' } }, { properties: { value: N(250) }, selector: { metadata: 'Tests.Check' } }] }, visualContainerObjects: title('Guide check values') })] };
P.tests.visuals[2].visual.objects.labels[0].properties.fontSize = N(13);

const order = Object.keys(P);
w(path.join(RP, 'definition.pbir'), { $schema: SCH + 'item/report/definitionProperties/2.0.0/schema.json', version: '4.0', datasetReference: { byPath: { path: '../' + NAME + '.SemanticModel' } } });
w(path.join(RP, 'definition', 'version.json'), { $schema: SCH + 'item/report/definition/versionMetadata/1.0.0/schema.json', version: '2.0.0' });
const themeName = path.basename(THEME, '.json');
fs.mkdirSync(path.join(RP, 'StaticResources', 'SharedResources', 'BaseThemes'), { recursive: true });
fs.copyFileSync(THEME, path.join(RP, 'StaticResources', 'SharedResources', 'BaseThemes', themeName + '.json'));
w(path.join(RP, 'definition', 'report.json'), { $schema: SCH + 'item/report/definition/report/3.0.0/schema.json', themeCollection: { baseTheme: { name: themeName, reportVersionAtImport: { visual: '2.4.0', report: '3.0.0', page: '2.0.0' }, type: 'SharedResources' } }, objects: { outspacePane: [{ properties: { expanded: B(false) } }] }, resourcePackages: [{ name: 'SharedResources', type: 'SharedResources', items: [{ name: themeName, path: 'BaseThemes/' + themeName + '.json', type: 'BaseTheme' }] }], settings: { useStylableVisualContainerHeader: true, defaultDrillFilterOtherVisuals: true, allowChangeFilterTypes: true, useEnhancedTooltips: true, useDefaultAggregateDisplayName: true } });
w(path.join(RP, 'definition', 'pages', 'pages.json'), { $schema: SCH + 'item/report/definition/pagesMetadata/1.0.0/schema.json', pageOrder: order, activePageName: order[0] });
for (const [id, p] of Object.entries(P)) {
  const pg = { $schema: SCH + 'item/report/definition/page/2.0.0/schema.json', name: id, displayName: p.displayName, displayOption: 'FitToPage', height: 720, width: 1280, objects: { background: [{ properties: { color: C(BG), transparency: N(0) } }], outspace: [{ properties: { color: C(BG) } }] } };
  if (p.drill) { pg.pageBinding = { name: 'drillITArea', type: 'Drillthrough', referenceScope: 'Default', parameters: [{ name: 'paramITArea', boundFilter: 'fltITArea', fieldExpr: col('IT Area', 'IT Area') }] }; pg.filterConfig = { filters: [{ name: 'fltITArea', field: col('IT Area', 'IT Area'), type: 'Categorical', howCreated: 'Drillthrough' }] }; }
  w(path.join(RP, 'definition', 'pages', id, 'page.json'), pg);
  p.visuals.forEach((v, i) => { v.position.tabOrder = i; if (!v.position.z) v.position.z = i; w(path.join(RP, 'definition', 'pages', id, 'visuals', v.name, 'visual.json'), clean(v)); });
}
w(path.join(OUT, '.gitignore'), '**/.pbi/localSettings.json\n**/.pbi/cache.abf\n');
console.log('pages', order.length, 'visuals', Object.values(P).reduce((a, p) => a + p.visuals.length, 0), 'checks', CHECKS.length, 'measures', measures.length + testMeasures.length);
fs.writeFileSync(path.join(OUT, 'checks.json'), JSON.stringify(CHECKS.map((c, i) => ({ id: 'T' + String(i + 1).padStart(2, '0'), area: c[0], check: c[1], guide: c[2], expected: c[3], tol: c[4] }))));
