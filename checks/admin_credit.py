# Measures the never-booked Administrative plan credit and the variance without it. Run from the repository root.
import pandas as pd
D = "data/"
F = pd.read_csv(D + "Fact.csv").merge(pd.read_csv(D + "Scenario.csv"), on="Scenario ID").merge(pd.read_csv(D + "Cost_Element.csv"), on="Cost Element ID").merge(pd.read_csv(D + "IT_Area.csv"), on="IT Sub Area ID").merge(pd.read_csv(D + "Department.csv"), on="Department")
M = 1e6; o = []
def tv(df):
    a = df[df.Scenario == "Actual"].Value.sum(); p = df[df.Scenario == "Plan"].Value.sum(); return a, p, a - p, (a - p) / p * 100 if p else float("nan")
x = F[F["Cost Element Group"] != "Administrative"]; o.append("excl admin: actual %.3f plan %.3f var %.3f var%% %.3f" % tuple(v / M if i < 3 else v for i, v in enumerate(tv(x))))
o.append("admin plan by scenario (M): " + str((F[F["Cost Element Group"] == "Administrative"].groupby("Scenario").Value.sum() / M).round(3).to_dict()))
for a in ["Infrastructure", "Functional", "BU Support", "Governance", "Enablement"]:
    y = x[x["IT Area"] == a]; o.append(a + " excl admin: actual %.3f plan %.3f var %.3f var%% %.2f" % tuple(v / M if i < 3 else v for i, v in enumerate(tv(y))))
ad = F[F["Cost Element Group"] == "Administrative"]
o.append("admin plan by IT area: " + str((ad[ad.Scenario == "Plan"].groupby("IT Area").Value.sum() / M).round(2).to_dict()))
o.append("admin plan by VP: " + str((ad[ad.Scenario == "Plan"].groupby("VP").Value.sum() / M).round(2).sort_values().head(6).to_dict()))
o.append("admin plan by sub group: " + str((ad[ad.Scenario == "Plan"].groupby("Cost Element Sub Group").Value.sum() / M).round(2).to_dict()))
o.append("admin plan by cost element: " + str((ad[ad.Scenario == "Plan"].groupby("Cost element name").Value.sum() / M).round(2).to_dict()))
jw = F[F.VP == "Jim Wheeler"]; o.append("Jim Wheeler actual by cost group: " + str((jw[jw.Scenario == "Actual"].groupby("Cost Element Group").Value.sum() / M).round(2).to_dict()))
o.append("Jim Wheeler actual by IT area: " + str((jw[jw.Scenario == "Actual"].groupby("IT Area").Value.sum() / M).round(2).to_dict()))
mm = F.copy(); mm["m"] = mm.Date.str[5:7]
z = x.copy(); z["m"] = z.Date.str[5:7]; g = z.pivot_table(index="m", columns="Scenario", values="Value", aggfunc="sum"); o.append("monthly excl admin var (M): " + str(((g.Actual - g.Plan) / M).round(2).to_dict()))
g2 = mm[mm["Cost Element Group"] == "Administrative"].pivot_table(index="m", columns="Scenario", values="Value", aggfunc="sum", fill_value=0); o.append("monthly admin plan (M): " + str((g2.Plan / M).round(2).to_dict()))
open("checks/results/admin_credit.txt", "w").write("\n".join(o)); print("ok")
