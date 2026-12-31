import asyncio, sys
from pathlib import Path
from playwright.async_api import async_playwright, expect
from lovable_playwright_defaults import signed_in_context
S = Path(__file__).parent / "screenshots"; S.mkdir(exist_ok=True)
expect.set_options(timeout=20000)
TABS = ['Main chat','Feed','Ideas','Goals','Library']
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(headless=True)
        for label, vp, scheme in [('phone', {'width':390,'height':844}, 'light'), ('phone-dark', {'width':390,'height':844}, 'dark'), ('desk', {'width':1280,'height':1800}, 'light')]:
            ctx = await signed_in_context(b, viewport=vp, color_scheme=scheme)
            page = await ctx.new_page(); errs = []
            page.on('pageerror', lambda e: errs.append(str(e)))
            try:
                await page.goto('http://localhost:8080/max', wait_until='domcontentloaded')
                nav = page.get_by_role('navigation', name='MAX navigation', exact=True).filter(visible=True)
                await expect(nav).to_be_visible()
                for t in TABS:
                    await nav.get_by_role('link', name=t, exact=True).click()
                    await expect(nav.get_by_role('link', name=t, exact=True)).to_have_attribute('aria-current', 'page')
                    await page.wait_for_timeout(1200)
                    await page.screenshot(path=str(S / f'{label}-{t.replace(" ","_")}.png'))
                    ov = await page.evaluate('document.documentElement.scrollWidth - innerWidth')
                    print(label, t, 'overflow', ov)
                print(label, 'errors', errs)
            except Exception:
                print('FAILED', page.url); print((await page.locator('body').aria_snapshot())[:3000]); await page.screenshot(path=str(S/'failure.png')); raise
            finally:
                await ctx.close()
        await b.close()
asyncio.run(main())
