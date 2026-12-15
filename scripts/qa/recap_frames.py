"""Render recap frames at given seconds: python3 recap_frames.py "1,10.5,30" [portrait|landscape]. Needs a fresh dev server (AUTH_DEMO=1).
Run against `AUTH_DEMO=1 npm run dev -- -p 3100` (in-memory store; restart the server between runs)."""
import sys, base64, json
from playwright.sync_api import sync_playwright
import os
BASE = os.environ.get("BASE", "http://localhost:3100")
OUT = os.environ.get("OUT", "/tmp/globetrotted-qa")
os.makedirs(OUT, exist_ok=True)
TIMES = [float(x) for x in sys.argv[1].split(",")] if len(sys.argv) > 1 else []
FMT = sys.argv[2] if len(sys.argv) > 2 else "portrait"
def pick(page, text, choose):
    page.get_by_role("combobox").last.fill(text)
    page.get_by_role("option").filter(has_text=choose).first.click()
def add(page, city, choose, mode):
    pick(page, city, choose); page.get_by_role("button", name=mode, exact=True).click()
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    page = b.new_page(viewport={"width": 390, "height": 844})
    logs = []
    page.on("console", lambda m: logs.append(f"{m.type}: {m.text}"))
    page.on("pageerror", lambda e: logs.append("PAGEERROR " + str(e)))
    page.goto(BASE + "/")
    page.get_by_text("Try the local demo account").click()
    page.wait_for_url("**/onboarding")
    pick(page, "cheyen", "Cheyenne"); page.get_by_role("button", name="Start my year").click(); page.wait_for_url("**/y/*")
    trips = [
        ([("denver","Denver","Car"),("paris","Paris","Plane")], "same"),
        ([("denver","Denver","Car"),("tokyo","Tokyo","Plane"),("kyoto","Kyoto","Train")], "diff:osaka,Osaka,Train;home:Plane"),
        ([("seattle","Seattle","Plane"),("victoria, ca","Victoria","Boat")], "same"),
    ]
    for legs, ret in trips:
        page.goto(BASE + "/y/2026/trips/new")
        for c,ch,m in legs: add(page,c,ch,m)
        if ret == "same": page.get_by_role("button", name="Same way back").click()
        else:
            page.get_by_role("button", name="Different way").click()
            for part in ret.split(":",1)[1].split(";"):
                pass
            add(page, "osaka", "Osaka", "Train")
            page.get_by_role("button", name="Plane", exact=True).last.click()  # head straight home by plane
        page.get_by_role("button", name="Save trip").click(); page.wait_for_url("**/y/2026")
    page.goto(BASE + "/y/2026/recap")
    if FMT == "landscape": page.get_by_role("radio", name="Landscape · YouTube").click()
    page.wait_for_function("window.__recap && document.querySelector('[aria-label=\"Play preview\"]')", timeout=60000)
    dur = page.evaluate("window.__recap.duration")
    print("duration", dur)
    page.screenshot(path=OUT + "/recap-page.png", full_page=True)
    for t in TIMES:
        data = page.evaluate(f"(()=>{{window.__recap.renderFrame({t}); return window.__recap.canvas.toDataURL('image/jpeg',0.85)}})()")
        open(f"{OUT}/f_{FMT}_{t}.jpg","wb").write(base64.b64decode(data.split(",")[1]))
    print("\n".join(l for l in logs if "error" in l.lower() or "PAGEERROR" in l)[:3000])
    b.close()
