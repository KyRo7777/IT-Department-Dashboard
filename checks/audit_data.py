# Audits the data and re-calculates the numbers in the guide with pandas. Run from the repository root.
import pandas as pd, numpy as np, json, hashlib, os
D = "data/"
out = []
def p(*a): out.append(" ".join(str(x) for x in a))
for f in sorted(os.listdir("data")):
    p("file", f, os.path.getsize("data/" + f), hashlib.sha256(open("data/" + f, "rb").read()).hexdigest()[:16])
F = pd.read_csv(D + "Fact.csv")
dims = {n: pd.read_csv(D + n + ".csv") for n in ["Business_Area", "Cost_Element", "Country_Region", "Date", "Department", "IT_Area", "Scenario"]}
for n, d in dims.items(): p("dim", n, d.shape, list(d.columns))
p("fact", F.shape, list(F.columns)); p(F.head(3).to_string())
p("fact dtypes", dict(F.dtypes.astype(str)))
# non-integer IDs?
for c in ["Department", "Cost Element ID", "Country/Region ID", "Business Area ID", "IT Sub Area ID", "Scenario ID"]:
    p("non-integer", c, int((F[c] % 1 != 0).sum()), "nulls", int(F[c].isna().sum()))
keys = {"Department": ("Department", "Department"), "Cost_Element": ("Cost Element ID", "Cost Element ID"), "Country_Region": ("Country/Region ID", "Country/Region ID"), "Business_Area": ("Business Area ID", "Business Area ID"), "IT_Area": ("IT Sub Area ID", "IT Sub Area ID"), "Scenario": ("Scenario ID", "Scenario ID")}
for n, (fk, dk) in keys.items():
    d = dims[n]; p("orphans", n, int((~F[fk].isin(d[dk])).sum()), "dup keys", int(d[dk].duplicated().sum()), "blank attrs", int(d.isna().sum().sum()))
p("dates in fact", sorted(F["Date"].unique())); p("date dim years", sorted(dims["Date"]["Year"].unique())); p("orphan dates", int((~F["Date"].isin(dims["Date"]["Date"])).sum()))
p("dup fact rows", int(F.duplicated().sum()), "negative values", int((F["Value"] < 0).sum()), "zero values", int((F["Value"] == 0).sum()))
S = dims["Scenario"]; p(S.to_string())
F = F.merge(S, on="Scenario ID").merge(dims["IT_Area"], on="IT Sub Area ID").merge(dims["Business_Area"], on="Business Area ID").merge(dims["Country_Region"], on="Country/Region ID").merge(dims["Cost_Element"], on="Cost Element ID").merge(dims["Department"], on="Department").merge(dims["Date"], on="Date")
p("rows after joins", len(F))
M = 1e6
tot = F.groupby("Scenario")["Value"].sum(); p("totals by scenario (M)", (tot / M).round(3).to_dict()); p("sum of all values (B)", round(F["Value"].sum() / 1e9, 4))
p("rows by scenario", F["Scenario"].value_counts().to_dict())
A, PL = tot["Actual"], tot["Plan"]
p("Actual", round(A / M, 2), "Plan", round(PL / M, 2), "Var", round((A - PL) / M, 2), "Var%", round((A - PL) / PL * 100, 2))
def comp(col):
    t = F.pivot_table(index=col, columns="Scenario", values="Value", aggfunc="sum", fill_value=0)
    t["Var"] = t["Actual"] - t["Plan"]; t["Var%"] = np.where(t["Plan"] != 0, t["Var"] / t["Plan"] * 100, np.nan)
    return t
for col in ["IT Area", "Business Area", "Sales Region", "Cost Element Group", "Month"]:
    t = comp(col)
    if col == "Month": t = t.reindex(["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"])
    p("== by", col); p((t[["Actual", "Plan", "LE1", "LE2", "LE3", "Var"]] / M).round(2).assign(VarPct=t["Var%"].round(2)).to_string())
# Pareto of overspend by IT sub area
t = comp("IT Sub Area").sort_values("Var", ascending=False); pos = t[t["Var"] > 0]["Var"]
p("sub-areas over plan", len(pos), "total overspend (M)", round(pos.sum() / M, 2), "top3", list(pos.index[:3]), "top3 share of overspend %", round(pos.iloc[:3].sum() / pos.sum() * 100, 1), "top3 share of net variance %", round(pos.iloc[:3].sum() / (A - PL) * 100, 1))
p((t[["Actual", "Plan", "Var"]].head(8) / M).round(2).to_string())
# forecast accuracy
for s in ["Plan", "LE1", "LE2", "LE3"]: p("forecast", s, "error vs actual %", round((tot[s] - A) / A * 100, 2), "abs error (M)", round(abs(tot[s] - A) / M, 2))
# monthly abs error of LE1 vs LE3
m = comp("Period")
for s in ["Plan", "LE1", "LE2", "LE3"]: p("sum of monthly abs error", s, round((m[s] - m["Actual"]).abs().sum() / M, 2))
# VPs
v = comp("VP"); p("VPs total", len(v), "VPs with actual or plan", int(((v["Actual"] != 0) | (v["Plan"] != 0)).sum()), "VPs with any fact row", F["VP"].nunique(), "VPs in Department.csv", dims["Department"]["VP"].nunique())
p("VPs over plan (Var>0)", int((v["Var"] > 0).sum()), "VPs with Actual rows", F[F.Scenario == "Actual"]["VP"].nunique(), "VPs with Plan rows", F[F.Scenario == "Plan"]["VP"].nunique())
va = v[(v["Actual"] != 0) | (v["Plan"] != 0)]; p("of VPs with actual or plan: over", int((va["Var"] > 0).sum()), "of", len(va))
vb = v[(v["Actual"] != 0) & (v["Plan"] != 0)]; p("of VPs with both: over", int((vb["Var"] > 0).sum()), "of", len(vb))
p("VPs with actual but no plan", list(v[(v["Actual"] != 0) & (v["Plan"] == 0)].index)); p("VPs with plan but no actual", list(v[(v["Actual"] == 0) & (v["Plan"] != 0)].index))
p((v.sort_values("Var")[["Actual", "Plan", "Var"]].head(5) / M).round(2).to_string()); p((v.sort_values("Var")[["Actual", "Plan", "Var"]].tail(5) / M).round(2).to_string())
p("Jim Wheeler", (v.loc["Jim Wheeler", ["Actual", "Plan", "LE1", "LE2", "LE3"]] / M).round(2).to_dict() if "Jim Wheeler" in v.index else "missing")
# departments
dpt = comp("Department"); p("departments with rows", len(dpt), "over plan", int((dpt["Var"] > 0).sum()))
# Africa & Asia
r = comp("Sales Region"); p("Africa & Asia", (r.loc["Africa & Asia", ["Actual", "Plan"]] / M).round(3).to_dict())
# Administrative cost group
cg = comp("Cost Element Group"); p("cost groups", (cg[["Actual", "Plan"]] / M).round(2).to_dict())
# YTD December
p("YTD Dec equals full year", bool(abs(F[(F.Scenario == "Actual") & (F.Period <= 12)]["Value"].sum() - A) < 1))
# blanks per dimension attribute in the joined fact
p("blank attrs in joined fact", int(F[["IT Area", "IT Sub Area", "Business Area", "Sales Region", "Country/Region", "Cost Element Group", "Cost Element Sub Group", "VP"]].isna().sum().sum()))
# relationships: sum over IT Area equals total
p("sum over IT areas = total", bool(abs(comp("IT Area")["Actual"].sum() - A) < 1))
# countries
c = comp("Country/Region").sort_values("Var"); p((c[["Actual", "Plan", "Var"]] / M).round(2).assign(VarPct=c["Var%"].round(1)).to_string())
# cost element sub groups and top cost elements for infrastructure
inf = F[F["IT Area"] == "Infrastructure"]; t = inf.pivot_table(index="IT Sub Area", columns="Scenario", values="Value", aggfunc="sum", fill_value=0); t["Var"] = t["Actual"] - t["Plan"]
p("== Infrastructure sub areas"); p((t.sort_values("Var", ascending=False)[["Actual", "Plan", "Var"]] / M).round(2).to_string())
t = inf.pivot_table(index="Cost Element Group", columns="Scenario", values="Value", aggfunc="sum", fill_value=0); t["Var"] = t["Actual"] - t["Plan"]
p("== Infrastructure cost groups"); p((t.sort_values("Var", ascending=False)[["Actual", "Plan", "Var"]] / M).round(2).to_string())
open("checks/results/audit_data.txt", "w").write("\n".join(out)); print("written", len(out), "lines")
