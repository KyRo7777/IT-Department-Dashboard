# IT Department Spend Dashboard · Power BI

**Did IT stay within its 2014 plan, who is accountable, and how good were the forecasts?** A Power BI report on a star-schema model of 166,216 spending lines (Actual, Plan and three Latest Estimates), with 38 DAX measures, 6 report pages and a Tests page that checks every number in the project guide.

> **Status:** the report source (model and pages) and the CFO brief are complete and checked. The `.pbix` file and the dashboard screenshots follow once the report has been opened and refreshed in Power BI Desktop.

![CFO brief](images/cfo_brief.png)

## Key results

| | |
|---|---|
| **Actual spend** | **$858.4 M** against a plan of $811.0 M |
| **Variance as reported** | **+$47.5 M (+5.9%)**, all of it in Infrastructure (+$81.1 M, +48%) |
| **Variance like for like** | **−$36.6 M (−4.1%)** once the never-booked −$84.0 M "Administrative Other" plan credit is left out |
| **Year-end spike** | December +$29.3 M (+45%) over plan; still +$21.8 M without the credit |
| **Best forecast** | LE2, within 0.1% of the actual (Plan −5.5%, LE1 −5.7%, LE3 +1.0%) |
| **Accountability** | 33 of 58 VPs over plan; 9 VPs spent with no plan; one VP carries a −$125.1 M Shared Services credit |

**The headline finding.** The plan counts on −$84.0 M of Administrative credits ($73.0 M of them in Infrastructure) that never appear in the actuals. That single cost element turns a 4.1% under-spend into a 5.9% overspend, so it has to be reconciled with finance before the variance is reported.

## Deliverables

| File | What it is |
|---|---|
| [`IT_Spend_Dashboard.pbip`](IT_Spend_Dashboard.pbip) | The Power BI project: open it in Power BI Desktop |
| [`IT_Spend_Dashboard.SemanticModel/`](IT_Spend_Dashboard.SemanticModel/definition) | The model in TMDL: 9 tables, 7 relationships, 38 measures, Power Query steps |
| [`IT_Spend_Dashboard.Report/`](IT_Spend_Dashboard.Report/definition/pages) | The 6 report pages in PBIR (JSON, one file per visual) |
| [`IT_Spend_CFO_Brief.pdf`](IT_Spend_CFO_Brief.pdf) | One-page CFO brief |
| [`checks/`](checks) | Independent pandas re-calculation of every guide value, with the results |
| [`data/`](data) | The 8 CSV files and the untouched original workbook |
| [`GUIDE.md`](GUIDE.md) · [`DATA_PROFILE.md`](DATA_PROFILE.md) | The project guide and the column profile |

## How it works

```mermaid
flowchart LR
  A[8 CSV files<br/>166,216 fact rows] --> B[Power Query<br/>types, trims, renames]
  B --> C[Star schema<br/>Fact + 7 dimensions]
  C --> D[38 DAX measures<br/>Actual, Plan, LE1-3,<br/>variance, YTD, errors]
  D --> E[6 report pages<br/>+ Tests page]
  A --> F[pandas re-calculation] --> G[48 guide checks]
  E --> G
```

**Cleaning (Power Query).** Every ID column was exported as text such as `5.0`, so each is read as a number and then set to Whole Number before the relationships are built. Text columns are trimmed, `Cost element name` becomes `Cost Element`, and `ScenarioDescription` becomes `Scenario Description`. Negative values are kept: they are real credits and reversals.

**Model.** `Fact` sits in the middle, with one-to-many, single-direction relationships from `Date`, `Department`, `Cost Element`, `Country`, `Business Area`, `IT Area` and `Scenario`. All fact columns are hidden, so `Fact` shows only measures. `Month` sorts by `Period`, `Scenario` by its ID, and `Country/Region` is tagged as a country for the map.

**Measures.** Every amount filters one scenario, for example `Actual = CALCULATE(SUM(Fact[Value]), Scenario[Scenario] = "Actual")`. Adding all scenarios together gives $4.2 B, which is meaningless. The Date table holds month starts only (2011–2014), so year-to-date uses `TOTALYTD([Actual], 'Date'[Date], ALL('Date'))`; the `ALL('Date')` keeps the running total right when the rows are months.

**Report pages.**

1. **Executive overview:** KPI cards (Actual, Plan, Variance, Variance %, and the variance without the unbooked credit), a monthly Actual vs Plan line and a waterfall of the variance by IT area.
2. **Where the money goes:** a cost-group treemap, a map by country, Actual vs Plan by business area, and a decomposition tree (Variance → IT area → sub area → cost element).
3. **Accountability:** a VP › department matrix with red/green conditional formatting, plus the top 10 VPs over and under plan (Top N filters).
4. **Forecast accuracy:** Plan, LE1, LE2, LE3 and Actual by IT area, the error of each estimate, and a monthly comparison.
5. **IT area detail:** a drill-through page (right-click an IT area, then Drill through).
6. **Tests:** the guide's check values against live measures.

Pages 1 to 4 have slicers for sales region, IT area, business area and month, the charts have tooltips with the variance %, and every page carries the attribution line *"Data provided by obviEnce (www.obvience.com). obviEnce ©"*.

## Checks against the guide

The Tests page compares 48 numbers from the guide with live DAX measures. An independent pandas script ([`checks/guide_values.py`](checks/guide_values.py)) works out the same 48 values from the raw CSV files: **45 match the guide and 3 differ**, all explained below. Results: [`checks/results/guide_values.txt`](checks/results/guide_values.txt).

| Guide says | Correct value | Why |
|---|---|---|
| Variance +$47.4 M | **+$47.47 M**, which rounds to +$47.5 M | The guide cut the number off instead of rounding it |
| Variance +5.8% | **+5.85%**, which rounds to +5.9% | Same |
| "25 of the 58 VPs finished over plan" | **33 of 58** (or 25 of the 49 VPs that have both an actual and a plan) | The guide mixes two bases: 9 VPs have actuals but no plan at all |

The guide's other claims hold, but its story ("IT overspent; one area causes all of it") leaves out that the overspend comes from a planned credit that was never booked (see Key results). Other data checks: 0 orphan keys in all 7 relationships, 0 duplicate dimension keys, all 166,216 fact rows in 2014, December year-to-date equals the full year, and the IT area rows add up to the total.

## How to open it

1. Install a current Power BI Desktop (the report uses the PBIR format).
2. Copy the `data` folder somewhere, for example `C:\IT_Spend\data\`.
3. Open `IT_Spend_Dashboard.pbip`. Under **Transform data › Edit parameters**, set `DataFolder` to that folder, ending with a backslash.
4. Select **Refresh**. All pages fill in, and the Tests page reports how many guide values match.

To re-run the pandas checks: `pip install pandas` and then run `python checks/guide_values.py` from the repository root.

## Repository layout

```
IT_Spend_Dashboard.pbip            Power BI project file
IT_Spend_Dashboard.SemanticModel/  model (TMDL)
IT_Spend_Dashboard.Report/         report pages (PBIR)
IT_Spend_CFO_Brief.pdf             one-page brief
checks/                            pandas checks and their results
data/                              source CSV files and the original workbook
images/                            pictures used in this README
GUIDE.md, DATA_PROFILE.md          project guide and column profile
```

## Data and licence

Microsoft IT Spend Analysis sample. **Data provided by obviEnce (www.obvience.com). obviEnce ©.** The original workbook is kept unchanged as `data/IT_Spend_Analysis_Sample.xlsx`. See [LICENSE](LICENSE) for this repository's licence.
