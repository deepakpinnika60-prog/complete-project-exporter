import asyncio, sys
from pathlib import Path
from playwright.async_api import async_playwright, expect
from lovable_playwright_defaults import signed_in_context
S = Path(__file__).parent / "screenshots"; S.mkdir(exist_ok=True)
expect.set_options(timeout=20000)
BASE = 'http://localhost:8080'
async def inside(page, sel, what):
    box = await page.locator(sel).bounding_box()
    vp = page.viewport_size
    assert box, what + ' not shown'
    ok = box['x'] >= -1 and box['y'] >= -1 and box['x'] + box['width'] <= vp['width'] + 1 and box['y'] + box['height'] <= vp['height'] + 1
    print(what, 'box', {k: round(v) for k, v in box.items()}, 'inside' if ok else 'OUTSIDE')
    assert ok, what + ' is outside the screen'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(headless=True)
        for label, vp in [('phone', {'width': 390, 'height': 844}), ('desk', {'width': 1280, 'height': 1800})]:
            ctx = await signed_in_context(b, viewport=vp)
            page = await ctx.new_page(); errs = []
            page.on('pageerror', lambda e: errs.append(str(e)))
            try:
                await page.goto(BASE + '/max', wait_until='domcontentloaded')
                await expect(page.get_by_role('navigation', name='MAX navigation', exact=True).filter(visible=True)).to_be_visible()
                talk = page.get_by_role('button', name='Talk to MAX', exact=True)
                print(label, 'talk radius', await talk.evaluate('e=>getComputedStyle(e).borderRadius'), await talk.evaluate('e=>e.className'))
                await page.get_by_role('button', name='Notifications', exact=True).click()
                dlg = page.get_by_role('dialog')
                await expect(dlg.get_by_role('heading', name='Notifications', exact=True)).to_be_visible()
                await page.wait_for_timeout(500)
                await inside(page, '.mx-notes', label + ' notification list')
                await page.screenshot(path=str(S / f'{label}-notes.png'))
                await dlg.get_by_role('button', name='Notification settings', exact=True).click()
                await expect(page.get_by_role('switch', name='Allow notifications', exact=True)).to_be_visible()
                await expect(page.get_by_role('switch', name='Telegram alerts', exact=True)).to_be_visible()
                await page.wait_for_timeout(400)
                await page.screenshot(path=str(S / f'{label}-notify-settings.png'))
                await page.keyboard.press('Escape')
                await expect(page.get_by_role('dialog')).to_have_count(0)
                await page.get_by_role('button', name='More MAX options', exact=True).click()
                await page.get_by_role('menuitem', name='Settings', exact=True).click()
                up = page.get_by_role('dialog').get_by_role('button', name='Upgrade', exact=True)
                await expect(up).to_be_visible()
                await up.click()
                await expect(page.locator('.mx-up')).to_be_visible()
                await page.wait_for_timeout(600)
                await inside(page, '.mx-up', label + ' upgrade sheet')
                await page.screenshot(path=str(S / f'{label}-upgrade.png'))
                await page.keyboard.press('Escape')
                print(label, 'page errors', errs)
                assert not errs, errs
            except Exception:
                print('FAILED at', page.url); print((await page.locator('body').aria_snapshot())[:2500]); await page.screenshot(path=str(S / 'failure.png')); raise
            if label == 'phone':
                # Return page, web: an expired link says so and goes back to MAX by itself.
                pg = await ctx.new_page()
                await pg.goto(BASE + '/api/oauth/google/callback?state=bad', wait_until='domcontentloaded')
                await expect(pg.get_by_role('heading', name='Google not connected', exact=True)).to_be_visible()
                await expect(pg.get_by_role('link', name='Back to MAX', exact=True)).to_be_visible()
                await pg.screenshot(path=str(S / 'return-web.png'))
                await pg.wait_for_url('**/max', timeout=15000)
                await expect(pg.get_by_text('Google was not connected. Try again.', exact=True)).to_be_visible()
                print('return page (web): came back to MAX with the message')
                # Return page, phone app: the button and the automatic hand-over use the app link.
                pg2 = await ctx.new_page()
                state = '00000000-0000-4000-8000-000000000001.google_mail.9999999999.m.' + 'a' * 32
                await pg2.route('com.neuron.max://**', lambda r: r.abort())
                await pg2.goto(BASE + '/api/oauth/google/callback?state=' + state, wait_until='domcontentloaded')
                link = pg2.get_by_role('link', name='Open MAX', exact=True)
                await expect(link).to_be_visible()
                print('return page (app): link', await link.get_attribute('href'))
                assert (await link.get_attribute('href')) == 'com.neuron.max://auth?done=google&ok=0'
                await pg2.screenshot(path=str(S / 'return-app.png'))
            await ctx.close()
        await b.close()
asyncio.run(main())
