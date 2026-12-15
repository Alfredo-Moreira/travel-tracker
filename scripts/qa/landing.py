"""Landing page QA: hero globe frames, the transport strip at three moments, and (after seeding trips) the stats ticker.
Run against `AUTH_DEMO=1 npx next dev -p 3100` (fresh server: in-memory store)."""
import os
from playwright.sync_api import sync_playwright
BASE=os.environ.get("BASE","http://localhost:3100"); OUT=os.environ.get("OUT","/tmp/globetrotted-qa"); os.makedirs(OUT, exist_ok=True)
def pick(page, text, choose):
    page.get_by_role("combobox").last.fill(text); page.get_by_role("option").filter(has_text=choose).first.click()
with sync_playwright() as p:
    b=p.chromium.launch(args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
    page=b.new_page(viewport={"width":390,"height":844}, device_scale_factor=2)
    errs=[]; page.on("pageerror", lambda e: errs.append(str(e)))
    page.goto(BASE+"/"); page.wait_for_timeout(9000); page.screenshot(path=f"{OUT}/landing-hero.png")
    sel='svg[aria-label^="A plane"]'; svg=page.locator(sel); svg.scroll_into_view_if_needed()
    for i,t in enumerate([1.0,3.0,5.5]):
        page.evaluate(f"(()=>{{const s=document.querySelector('{sel}'); s.pauseAnimations(); s.setCurrentTime({t});}})()")
        page.wait_for_timeout(200); svg.screenshot(path=f"{OUT}/parade-{i}.png")
    page.get_by_text("Try the local demo account").click(); page.wait_for_url("**/onboarding")
    pick(page,"cheyen","Cheyenne"); page.get_by_role("button",name="Start my year").click(); page.wait_for_url("**/y/*")
    page.goto(BASE+"/y/2026/trips/new")
    pick(page,"denver","Denver"); page.get_by_role("button",name="Car",exact=True).click()
    pick(page,"paris","Paris"); page.get_by_role("button",name="Plane",exact=True).click()
    page.get_by_role("button",name="Same way back").click(); page.get_by_role("button",name="Save trip").click(); page.wait_for_url("**/y/*")
    page.goto(BASE+"/profile"); page.get_by_role("button",name="Sign out").click(); page.wait_for_url(BASE+"/")
    tick=page.locator('section[aria-label="Globetrotted so far"]'); tick.scroll_into_view_if_needed()
    for i in range(4):
        page.wait_for_timeout(2900); tick.screenshot(path=f"{OUT}/ticker-{i}.png")
    print("errors:", errs)
    b.close()
