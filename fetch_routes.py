"""Read the gym's public "Ropes" sheet and write routes.json. Usage: python3 -I fetch_routes.py OUT.json"""

import re, html, json, sys, datetime, zoneinfo, subprocess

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
json.dump([{"checked": now, "ropes": list(ropes.values()), "grades": grades, "routes": routes}], open(sys.argv[1], "w"), separators=(",", ":"))
print(len(routes), "routes,", len(ropes), "ropes; unknown colour codes:", unknown)
