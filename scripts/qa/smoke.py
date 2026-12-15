"""Smoke test: demo sign-in → set home → add Cheyenne→Denver→Paris trip → year page. Screenshots to $OUT.
Run against `AUTH_DEMO=1 npm run dev -- -p 3100` (in-memory store; restart the server between runs)."""
import sys
from playwright.sync_api import sync_playwright
import os
BASE = os.environ.get("BASE", "http://localhost:3100")
OUT = os.environ.get("OUT", "/tmp/globetrotted-qa")
os.makedirs(OUT, exist_ok=True)
def pick(page, text, choose):
    page.get_by_role("combobox").last.fill(text)
    page.get_by_role("option").filter(has_text=choose).first.click()
with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(BASE + "/"); page.screenshot(path=OUT + "/1-landing.png")
    page.get_by_text("Try the local demo account").click()
    page.wait_for_url("**/onboarding"); 
    pick(page, "cheyen", "Cheyenne")
    page.screenshot(path=OUT + "/2-onboarding.png")
    page.get_by_role("button", name="Start my year").click()
    page.wait_for_url("**/y/*"); page.screenshot(path=OUT + "/3-year-empty.png")
    page.get_by_role("link", name="Add a trip").click()
    page.wait_for_url("**/trips/new")
    pick(page, "denver", "Denver")
    page.get_by_role("button", name="Car").click()
    pick(page, "paris", "Paris")
    page.screenshot(path=OUT + "/4-builder-mode.png")
    page.get_by_role("button", name="Plane").click()
    page.get_by_role("button", name="Same way back").click()
    page.screenshot(path=OUT + "/5-builder-done.png", full_page=True)
    page.get_by_role("button", name="Save trip").click()
    page.wait_for_url("**/y/2026"); page.wait_for_timeout(500)
    page.screenshot(path=OUT + "/6-year.png", full_page=True)
    print("errors:", errors)
    b.close()
