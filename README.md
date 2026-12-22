# IT Department Spend Dashboard · Power BI

**Did IT stay within its 2014 plan, who is accountable, and how good were the forecasts?** A Power BI report on a star-schema model of 166,216 spending lines (Actual, Plan and three Latest Estimates), with 41 DAX measures, 5 report pages and a Tests page that checks every number in the project guide.

![Executive overview](images/1_executive_overview.png)

## Key results

| Question | Answer |
|---|---|
| **Actual spend** | **$858.4 M** against a plan of $811.0 M |
| **Variance as reported** | **+$47.5 M (+5.9%)**, all of it in Infrastructure (+$81.1 M, +48%) |
| **Variance like for like** | **−$36.6 M (−4.1%)** once the never-booked −$84.0 M "Administrative Other" plan credit is left out |
| **Year-end spike** | December +$29.3 M (+45%) over plan; still +$21.8 M without the credit |
| **Best forecast** | LE2, within 0.1% of the actual (Plan −5.5%, LE1 −5.7%, LE3 +1.0%) |
| **Accountability** | 33 of 58 VPs over plan; 9 VPs spent with no plan; one VP carries a −$125.1 M Shared Services credit |

**The headline finding.** The plan counts on −$84.0 M of Administrative credits ($73.0 M of them in Infrastructure) that never appear in the actuals. That single cost element turns a 4.1% under-spend into a 5.9% overspend, so it has to be reconciled with finance before the variance is reported. The decomposition tree on page 2 opens on that path: Variance → Infrastructure (+$81.1 M) → Administrative (+$73.0 M), of which $48.7 M sits in Core Infrastructure.

## Dashboard

| **2 · Where the money goes**: cost groups, top countries, business areas and a decomposition tree | **CFO brief**: the one-page summary ([PDF](IT_Spend_CFO_Brief.pdf)) |
|---|---|
| [![Where the money goes](images/2_where_the_money_goes.png)](images/2_where_the_money_goes.png) | [![CFO brief](images/cfo_brief.png)](IT_Spend_CFO_Brief.pdf) |
| **3 · Accountability**: VP › department matrix with red/green formatting and Top 5 lists | **4 · Forecast accuracy**: Plan and LE1–LE3 against the actual |
| [![Accountability](images/3_accountability.png)](images/3_accountability.png) | [![Forecast accuracy](images/4_forecast_accuracy.png)](images/4_forecast_accuracy.png) |
| **5 · IT area detail**: drill-through page for one IT area | **6 · Tests**: the guide's 48 check values against live measures |
| [![IT area detail](images/5_it_area_detail.png)](images/5_it_area_detail.png) | [![Tests](images/6_tests.png)](images/6_tests.png) |

Click a picture to see it at full size. The pictures are exported from `IT_Spend_Dashboard.pbix` with Power BI Desktop's Export to PDF, so they show each page as it opens:

- **IT area detail** is shown as it looks after a drill-through from Infrastructure: $249.9 M actual, $168.9 M plan, +$81.1 M.
- **Tests** shows all 48 checks; the same results are in [`checks/results/guide_values.txt`](checks/results/guide_values.txt).

## Deliverables

| File | What it is |
|---|---|
| [`IT_Spend_Dashboard.pbix`](IT_Spend_Dashboard.pbix) | The report with its data: open it in Power BI Desktop |
| [`IT_Spend_Dashboard.pbip`](IT_Spend_Dashboard.pbip) | The same report as a Power BI project (text files you can diff) |
| [`IT_Spend_Dashboard.SemanticModel/`](IT_Spend_Dashboard.SemanticModel/definition) | The model in TMDL: 9 tables, 7 relationships, 41 measures, Power Query steps |
| [`IT_Spend_Dashboard.Report/`](IT_Spend_Dashboard.Report/definition/pages) | The 6 report pages in PBIR (JSON, one file per visual) |
| [`IT_Spend_CFO_Brief.pdf`](IT_Spend_CFO_Brief.pdf) | One-page CFO brief |
| [`checks/`](checks) | Independent pandas re-calculation of every guide value, with the results |
| [`data/`](data) | The 8 CSV files and the untouched original workbook |
| [`GUIDE.md`](GUIDE.md) · [`DATA_PROFILE.md`](DATA_PROFILE.md) | The project guide and the column profile |

## How it works

```mermaid
flowchart TB
  A["8 CSV files · 166,216 fact rows"]
  A --> B["Power Query: types, trims, renames"]
  B --> C["Star schema: Fact + 7 dimensions"]
  C --> D["41 DAX measures: Actual, Plan, LE1–LE3, variance, YTD, errors"]
  D --> E["5 report pages + Tests page"]
  A --> F["pandas re-calculation"]
  E --> G["48 guide checks: Power BI and pandas agree on all 48"]
  F --> G
```

**Cleaning (Power Query).** Every ID column was exported as text such as `5.0`, so each is read as a number and then set to Whole Number before the relationships are built. Text columns are trimmed, `Cost element name` becomes `Cost Element`, and `ScenarioDescription` becomes `Scenario Description`. Negative values are kept: they are real credits and reversals.

**Model.** `Fact` sits in the middle, with one-to-many, single-direction relationships from `Date`, `Department`, `Cost Element`, `Country`, `Business Area`, `IT Area` and `Scenario`. All fact columns are hidden, so `Fact` shows only measures, sorted into display folders. `Month` sorts by `Period` and `Scenario` by its ID.

**Measures.** Every amount filters one scenario, for example `Actual = CALCULATE(SUM(Fact[Value]), Scenario[Scenario] = "Actual")`. Adding all scenarios together gives $4.2 B, which is meaningless. The Date table holds month starts only (2011–2014), so year-to-date uses `TOTALYTD([Actual], 'Date'[Date], ALL('Date'))`; the `ALL('Date')` keeps the running total right when the rows are months. Cards and charts show millions through display units; tables use `($M)` measures so they read the same in every regional setting.

**Report pages.**

1. **Executive overview:** KPI cards (Actual, Plan, Variance, Variance %, and the variance without the unbooked credit), a monthly Actual vs Plan line and a waterfall of the variance by IT area.
2. **Where the money goes:** a cost-group treemap, the top 5 countries, Actual vs Plan by business area, and a decomposition tree (Variance → IT area → cost group → sub area → cost element), opened on Infrastructure → Administrative. The top-countries bar chart stands in for the map the guide asks for (see below).
3. **Accountability:** a VP › department matrix with red/green conditional formatting, plus the top 5 VPs over and under plan (Top N filters).
4. **Forecast accuracy:** Plan, LE1, LE2, LE3 and Actual by IT area, the error of each estimate, and a monthly comparison.
5. **IT area detail:** a drill-through page (right-click an IT area on another page, then Drill through › IT area detail). It opens on Infrastructure, and a card at the top names the area shown.
6. **Tests:** the guide's check values against live measures.

Pages 1 to 4 have slicers for sales region, IT area, business area and month, the charts have tooltips with the variance %, and every page carries the attribution line *"Data provided by obviEnce (www.obvience.com). obviEnce ©"*.

**Differences from the guide's page plan.**

| The guide asks for | This report | Why |
|---|---|---|
| A map of spend by country (page 2) | A bar chart of the top 5 countries, Actual against Plan | Map visuals are turned off in the security settings of the Power BI Desktop used to build the report. The bar chart also reads better here: the USA alone is 83% of actual spend, so a map would show one big bubble. |
| An "Overspend story" bookmark | Not made | The same story is told on the pages themselves: the waterfall on page 1, then Variance → Infrastructure → Administrative in the decomposition tree on page 2. A bookmark can be added in Power BI Desktop under **View › Bookmarks**. |

## Checks against the guide

The Tests page compares 48 numbers from the guide with live DAX measures. An independent pandas script ([`checks/guide_values.py`](checks/guide_values.py)) works out the same 48 values from the raw CSV files. **Power BI and pandas agree on all 48 values to six decimals; 45 match the guide and 3 differ**, all explained below. Results: [`checks/results/guide_values.txt`](checks/results/guide_values.txt).

| Guide says | Correct value | Why |
|---|---|---|
| Variance +$47.4 M | **+$47.47 M**, which rounds to +$47.5 M | The guide cut the number off instead of rounding it |
| Variance +5.8% | **+5.85%**, which rounds to +5.9% | Same |
| "25 of the 58 VPs finished over plan" | **33 of 58** (or 25 of the 49 VPs that have both an actual and a plan) | The guide mixes two bases: 9 VPs have actuals but no plan at all |

The guide's other claims hold, but its story ("IT overspent; one area causes all of it") leaves out that the overspend comes from a planned credit that was never booked (see Key results). Other data checks: 0 orphan keys in all 7 relationships, 0 duplicate dimension keys, all 166,216 fact rows in 2014, December year-to-date equals the full year, and the IT area rows add up to the total. Pareto: the top 3 IT sub areas (Core Infrastructure, Networking, Productivity) carry 82.9% of the gross overspend.

## How to open it

**The `.pbix`:** open `IT_Spend_Dashboard.pbix` in a current Power BI Desktop. The data is inside, so every page works straight away.

**The project (`.pbip`), to refresh from the CSV files:**

1. Copy the `data` folder to `C:\IT_Spend\data\` (or anywhere else).
2. Open `IT_Spend_Dashboard.pbip`. If you used another folder, set `DataFolder` under **Transform data › Edit parameters**, ending with a backslash.
3. Select **Refresh**. All pages fill in, and the Tests page reports how many guide values match.

To re-run the pandas checks: `pip install pandas` and then run `python checks/guide_values.py` from the repository root.

## Repository layout

```
IT_Spend_Dashboard.pbix            the report with its data
IT_Spend_Dashboard.pbip            the same report as a Power BI project
IT_Spend_Dashboard.SemanticModel/  model (TMDL)
IT_Spend_Dashboard.Report/         report pages (PBIR)
IT_Spend_CFO_Brief.pdf             one-page brief
checks/                            pandas checks and their results
data/                              source CSV files and the original workbook
images/                            report pages exported from the .pbix, and the brief
GUIDE.md, DATA_PROFILE.md          project guide and column profile
```

## Data and licence

Microsoft IT Spend Analysis sample. **Data provided by obviEnce (www.obvience.com). obviEnce ©.** The original workbook is kept unchanged as `data/IT_Spend_Analysis_Sample.xlsx`. See [LICENSE](LICENSE) for this repository's licence.
