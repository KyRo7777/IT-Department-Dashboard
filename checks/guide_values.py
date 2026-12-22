# Works out the 48 guide check values of the Tests page with pandas, independently of Power BI. Run from the repository root.
import pandas as pd, json, sys
D = "data/"
F = pd.read_csv(D + "Fact.csv")
for n, k in [("Scenario", "Scenario ID"), ("IT_Area", "IT Sub Area ID"), ("Business_Area", "Business Area ID"), ("Country_Region", "Country/Region ID"), ("Cost_Element", "Cost Element ID"), ("Department", "Department"), ("Date", "Date")]:
    F = F.merge(pd.read_csv(D + n + ".csv"), on=k, how="left")
def tot(df, s): return df.loc[df.Scenario == s, "Value"].sum()
def var(df): return tot(df, "Actual") - tot(df, "Plan")
def vpct(df): return var(df) / tot(df, "Plan") * 100
M = 1e6
sel = lambda c, v: F[F[c] == v]
A = tot(F, "Actual")
vps = F.pivot_table(index="VP", columns="Scenario", values="Value", aggfunc="sum", fill_value=0)
vps["Var"] = vps["Actual"] - vps["Plan"]
err = lambda s: (tot(F, s) - A) / A * 100
v = {
 "T01": A / M, "T02": tot(F, "Plan") / M, "T03": var(F) / M, "T04": vpct(F), "T05": F.Value.sum() / 1e9, "T06": int(F[["Scenario", "IT Area", "Business Area", "Sales Region", "Cost Element Group", "VP", "Month"]].isna().any(axis=1).sum()), "T07": (F[(F.Scenario == "Actual") & (F.Year == 2014) & (F.Date <= "2014-12-01")].Value.sum() - A) / M, "T08": (F[F.Scenario == "Actual"].groupby("IT Area").Value.sum().sum() - A) / M,
 "T09": tot(sel("IT Area", "Infrastructure"), "Actual") / M, "T10": tot(sel("IT Area", "Infrastructure"), "Plan") / M, "T11": var(sel("IT Area", "Infrastructure")) / M, "T12": vpct(sel("IT Area", "Infrastructure")),
 "T13": var(sel("IT Area", "Functional")) / M, "T14": vpct(sel("IT Area", "Functional")), "T15": var(sel("IT Area", "BU Support")) / M, "T16": var(sel("IT Area", "Governance")) / M, "T17": var(sel("IT Area", "Enablement")) / M,
 "T18": var(sel("Business Area", "Infrastructure")) / M, "T19": vpct(sel("Business Area", "Infrastructure")), "T20": vpct(sel("Business Area", "R&D")), "T21": vpct(sel("Business Area", "BU")), "T22": vpct(sel("Business Area", "Office & Administrative")),
 "T23": vpct(sel("Month", "Jan")), "T24": var(sel("Month", "Dec")) / M, "T25": vpct(sel("Month", "Dec")), "T26": vpct(sel("Month", "May")), "T27": vpct(sel("Month", "Sep")), "T28": vpct(sel("Month", "Nov")),
 "T29": var(sel("Sales Region", "USA")) / M, "T30": vpct(sel("Sales Region", "USA")), "T31": var(sel("Sales Region", "Europe")) / M, "T32": vpct(sel("Sales Region", "Europe")), "T33": vpct(sel("Sales Region", "Latin America")), "T34": vpct(sel("Sales Region", "Canada")),
 "T35": tot(sel("Sales Region", "Africa & Asia"), "Actual") / M, "T36": tot(sel("Sales Region", "Africa & Asia"), "Plan") / M,
 "T37": err("Plan"), "T38": err("LE1"), "T39": err("LE2"), "T40": err("LE3"), "T41": 1.0 if abs(tot(F, "LE3") - A) < abs(tot(F, "LE1") - A) else 0.0,
 "T42": float(F.VP.nunique()), "T43": float((vps.Var > 0).sum()), "T44": float(((vps.Actual != 0) & (vps.Plan != 0) & (vps.Var > 0)).sum()),
 "T45": vps.loc["Jim Wheeler", "Actual"] / M, "T46": vps.loc["Jim Wheeler", "Plan"] / M, "T47": tot(sel("Cost Element Group", "Administrative"), "Plan") / M, "T48": tot(sel("Cost Element Group", "Administrative"), "Actual") / M,
}
checks = json.load(open(sys.argv[1] if len(sys.argv) > 1 else "checks/guide_checks.json"))
out = []
for c in checks:
    f = float(v[c["id"]]); ok = abs(f - c["expected"]) <= c["tol"] + 1e-7
    out.append({**c, "pandas": round(f, 6), "result": "Match" if ok else "Differs"})
json.dump(out, open("checks/results/guide_values.json", "w"), indent=1)
lines = [f'{o["id"]} {o["area"]:13} {o["check"][:58]:58} guide {o["expected"]:>9} pandas {o["pandas"]:>12.4f} {o["result"]}' for o in out]
lines.append(f'{sum(o["result"] == "Match" for o in out)} of {len(out)} match')
open("checks/results/guide_values.txt", "w").write("\n".join(lines)); print(lines[-1])
