"""End-to-end MP4 export in headless Chromium; writes $OUT/export.mp4.
Run against `AUTH_DEMO=1 npm run dev -- -p 3100` (in-memory store; restart the server between runs)."""
import base64, time
from playwright.sync_api import sync_playwright
import os
BASE=os.environ.get("BASE","http://localhost:3100")
OUT=os.environ.get("OUT","/tmp/globetrotted-qa")
os.makedirs(OUT, exist_ok=True)
def pick(page, text, choose):
    page.get_by_role("combobox").last.fill(text); page.get_by_role("option").filter(has_text=choose).first.click()
with sync_playwright() as p:
    b=p.chromium.launch(args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
    page=b.new_page(viewport={"width":390,"height":844})
    logs=[]; page.on("console", lambda m: logs.append(f"{m.type}: {m.text}")); page.on("pageerror", lambda e: logs.append("PAGEERROR "+str(e)))
    page.goto(BASE+"/"); page.get_by_text("Try the local demo account").click()
    page.wait_for_url("**/onboarding"); pick(page,"cheyen","Cheyenne"); page.get_by_role("button",name="Start my year").click(); page.wait_for_url("**/y/*")
    page.goto(BASE+"/y/2026/trips/new")
    pick(page,"denver","Denver"); page.get_by_role("button",name="Car",exact=True).click()
    pick(page,"paris","Paris"); page.get_by_role("button",name="Plane",exact=True).click()
    page.get_by_role("button",name="Same way back").click(); page.get_by_role("button",name="Save trip").click(); page.wait_for_url("**/y/2026")
    page.goto(BASE+"/y/2026/recap")
    page.wait_for_selector('[aria-label="Play preview"]', timeout=60000)
    print("webcodecs:", page.evaluate("typeof VideoEncoder"), page.evaluate("VideoEncoder && VideoEncoder.isConfigSupported({codec:'avc1.640033',width:1080,height:1920,bitrate:14e6,framerate:30}).then(r=>r.supported)"))
    t0=time.time(); page.get_by_role("button",name="Create my video").click()
    page.wait_for_selector("video", timeout=900000)
    print("export seconds", round(time.time()-t0,1))
    src=page.get_attribute("video","src")
    data=page.evaluate("async (u)=>{const b=await (await fetch(u)).blob(); const r=new FileReader(); return await new Promise(res=>{r.onload=()=>res([b.type,r.result]); r.readAsDataURL(b)})}", src)
    print("type", data[0]); open(OUT + "/export."+("mp4" if "mp4" in data[0] else "webm"),"wb").write(base64.b64decode(data[1].split(",")[1]))
    page.screenshot(path=OUT + "/done.png", full_page=True)
    print("\n".join(l for l in logs if "rror" in l)[:2000])
    b.close()
