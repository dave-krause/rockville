"""Read the gym's public "Ropes" sheet and write routes.json. Usage: python3 -I fetch_routes.py OUT.json"""

import re, html, json, sys, datetime, zoneinfo, subprocess
from collections import Counter

URL = ("https://docs.google.com/spreadsheets/d/e/2PACX-1vRTQW28c_OjaRsiouCo3uUKhGQzjazGZuN8qSmnLYfEgcwCtyr6I8Vx0VFodgXLc_Ve0ImCGqtbNcuA"
       "/pubhtml/sheet?headers=false&gid=0")
COLORS = {"R","O","Y","G","BLU","P","FP","W","BL","GR"}
page = subprocess.run(["curl","-sSfL","-m","60",URL], check=True, capture_output=True, text=True).stdout
rows = [[html.unescape(re.sub("<[^>]+>","",c)).strip() for c in re.findall(r"<td[^>]*>(.*?)</td>", r, re.S)]
        for r in re.findall(r"<tr.*?</tr>", page, re.S)]
head = next(r for r in rows if sum(bool(re.fullmatch(r"[A-Z]\d+", c)) for c in r) > 10)
ropes = {i: c for i, c in enumerate(head) if re.fullmatch(r"[A-Z]\d+", c)}
grades, routes, unknown = [], [], []
for r in rows:
    if not r or not r[0].startswith("5."): continue
    assert len(r) == len(head), f"row {r[0]} does not line up with the rope row"
    grades.append(r[0])
    for i, rope in ropes.items():
        for code in re.split(r"[\s,/]+", r[i]):
            if code:
                routes.append([rope, r[0], code.upper()])
                if code.upper() not in COLORS: unknown.append((rope, r[0], code))
assert len(routes) > 50, "suspiciously few routes"
now = datetime.datetime.now(zoneinfo.ZoneInfo("America/New_York")).strftime("%Y-%m-%d")

# Compare with the routes from last time. "changes" lists every difference found, newest first,
# and "since" is the day tracking began. The dates are when we noticed, not when the gym made the change.
try:
    old = json.load(open(sys.argv[1]))[0]
except FileNotFoundError:
    old = {"checked": now, "routes": routes}
since, changes = old.get("since", old["checked"]), old.get("changes", [])
before, after = Counter(map(tuple, old["routes"])), Counter(map(tuple, routes))
added, removed = list((after - before).elements()), list((before - after).elements())
if added or removed:
    changes = [{"date": now, "added": added, "removed": removed}] + changes

json.dump([{"checked": now, "since": since, "changes": changes, "ropes": list(ropes.values()), "grades": grades, "routes": routes}], open(sys.argv[1], "w"), separators=(",", ":"))
print(len(routes), "routes,", len(ropes), "ropes; unknown colour codes:", unknown)
print(len(added), "added:", added, "|", len(removed), "removed:", removed)
