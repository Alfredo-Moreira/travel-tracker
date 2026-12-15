"""Seed a year with every transport mode, then render one recap frame per vehicle look × mode (+ landing screenshots).
Run against `AUTH_DEMO=1 npx next dev -p 3100` (fresh server: in-memory store)."""
import base64, json, os
from playwright.sync_api import sync_playwright
BASE=os.environ.get("BASE","http://localhost:3100"); OUT=os.environ.get("OUT","/tmp/globetrotted-qa"); os.makedirs(OUT, exist_ok=True)
def pick(page, text, choose):
    page.get_by_role("combobox").last.fill(text); page.get_by_role("option").filter(has_text=choose).first.click()
def add(page, c, ch, m):
    pick(page, c, ch); page.get_by_role("button", name=m, exact=True).click()
with sync_playwright() as p:
    b=p.chromium.launch(args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
    page=b.new_page(viewport={"width":390,"height":844})
    errs=[]; page.on("pageerror", lambda e: errs.append(str(e)))
    page.goto(BASE+"/"); page.wait_for_timeout(9000)
    page.screenshot(path=f"{OUT}/landing-1.png", full_page=True)
    page.wait_for_timeout(5000); page.screenshot(path=f"{OUT}/landing-2.png")
    page.get_by_text("Try the local demo account").click(); page.wait_for_url("**/onboarding")
    pick(page,"cheyen","Cheyenne"); page.get_by_role("button",name="Start my year").click(); page.wait_for_url("**/y/*")
    trips=[[("denver","Denver","Car"),("paris","Paris","Plane"),("lyon","Lyon","Train")],[("seattle","Seattle","Plane"),("victoria, ca","Victoria","Boat")]]
    for legs in trips:
        page.goto(BASE+"/y/2026/trips/new")
        for x in legs: add(page,*x)
        page.get_by_role("button",name="Same way back").click(); page.get_by_role("button",name="Save trip").click(); page.wait_for_url("**/y/2026")
    page.goto(BASE+"/y/2026/recap")
    page.wait_for_selector('[aria-label="Play preview"]', timeout=90000)
    page.screenshot(path=f"{OUT}/studio.png", full_page=True)
    legs=page.evaluate("window.__recap.plan.legs.map(l=>({m:l.leg.mode,t0:l.t0,t1:l.t1}))")
    print(json.dumps(legs))
    want={"plane":0.45,"car":0.6,"train":0.55,"boat":0.6}
    seen=set()
    for style in ["realistic","minimal","classic"]:
        page.evaluate(f"window.__recap.setVehicleStyle('{style}')")
        for l in legs:
            if l["m"] in seen and style=="realistic": continue
            if (style, l["m"]) in seen: continue
            seen.add((style,l["m"]))
            t=l["t0"]+(l["t1"]-l["t0"])*want[l["m"]]
            data=page.evaluate(f"(()=>{{window.__recap.renderFrame({t}); return window.__recap.canvas.toDataURL('image/jpeg',0.85)}})()")
            open(f"{OUT}/v_{style}_{l['m']}.jpg","wb").write(base64.b64decode(data.split(",")[1]))
    # landing with totals
    page.goto(BASE+"/profile"); page.get_by_role("button",name="Sign out").click(); page.wait_for_url(BASE+"/")
    page.wait_for_timeout(1500)
    tick=page.locator('section[aria-label="Globetrotted so far"]')
    tick.scroll_into_view_if_needed(); page.wait_for_timeout(300)
    for i in range(4):
        tick.screenshot(path=f"{OUT}/ticker-{i}.png"); page.wait_for_timeout(2900)
    print("errors", errs)
    b.close()
