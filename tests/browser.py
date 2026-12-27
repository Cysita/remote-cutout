"""Optional end-to-end checks. Run from the repository root with Playwright and PyMuPDF."""
from pathlib import Path
import sys

import fitz
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
EVIDENCE = '--capture' in sys.argv
OUT = ROOT / 'tmp'
MM = 25.4 / 72
if EVIDENCE:
    OUT.mkdir(exist_ok=True)


def capture(page, name):
    if EVIDENCE:
        page.screenshot(path=OUT / (name + '.png'), animations='disabled')


def close_to(actual, expected, tol=.005):
    assert len(actual) == len(expected)
    assert all(abs(a-b) < tol for a, b in zip(actual, expected)), (actual, expected)


def download(page, name, paper, face, opening):
    with page.expect_download() as event:
        page.click('#download')
    file = event.value
    assert file.suggested_filename == 'remote-cutout-' + name + '.pdf'
    if EVIDENCE:
        file.save_as(OUT / file.suggested_filename)
    with fitz.open(file.path(), filetype='pdf') as pdf:
        assert len(pdf) == 1 and not pdf.is_repaired
        sheet = pdf[0]
        def size(box):
            return (box.width * MM, box.height * MM)
        close_to(size(sheet.rect), paper)
        strokes = sheet.get_drawings()
        frame, hole = [s['rect'] for s in strokes[:2]]
        close_to(size(frame), face)
        close_to(size(hole), opening)
        rulers = [size(s['rect']) for s in strokes if abs(s['width']*MM-.35) < .001]
        assert len(rulers) == 2
        close_to(rulers[0], (50, 0))
        close_to(rulers[1], (0, 50))
        # Text stencils only. A color photograph must never enter the PDF.
        images = sheet.get_image_info()
        assert images and all(i['bpc'] == 1 and i['colorspace'] == 0 for i in images)
        assert not sheet.get_links()
        print(name, 'mm', size(sheet.rect), 'cover', size(frame), 'first opening', size(hole), 'rulers', rulers)


def touch_stability(ctx, page):
    """Moving into and out of an invalid state must preserve the physical location."""
    client = ctx.new_cdp_session(page)

    def touch(kind, point=None):
        points = [] if point is None else [dict(zip(('x', 'y'), point))]
        client.send('Input.dispatchTouchEvent', {'type': 'touch' + kind, 'touchPoints': points})

    def at(box, x, y):
        return box['x'] + box['width']*x, box['y'] + box['height']*y

    def box(selector):
        return page.locator(selector).bounding_box()

    for width, height in [(366, 740), (320, 568)]:
        page.set_viewport_size({'width': width, 'height': height})
        # Let ResizeObserver resize the canvas for the new viewport before the first touch.
        page.evaluate('() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))')
        remote = box('#editor')
        mute = at(remote, 28/56, 151/180)
        touch('Start', mute)
        touch('Move', at(remote, 12/56, 96/180))
        page.wait_for_selector('#alert')
        assert '3 and 6' in page.inner_text('#alert')
        assert box('#editor') == remote and at(box('#alert'), 1, 1)[1] <= height
        touch('Move', mute)
        page.wait_for_selector('#alert', state='hidden')
        touch('End')
        assert box('#editor') == remote and page.input_value('#cy') == '151'
        with page.expect_download() as event:
            page.tap('#download')
        with fitz.open(event.value.path(), filetype='pdf') as pdf:
            outlines = [s['rect'] for s in pdf[0].get_drawings() if any(op[0]=='c' for op in s['items'])]
            frame, hole = outlines[0], outlines[-1]
            center = ((hole.x0+hole.x1)/2-frame.x0, (hole.y0+hole.y1)/2-frame.y0)
            close_to([v*MM for v in center], [28, 151])
        print(width, 'touch round trip and PDF mute center OK')

    page.set_viewport_size({'width': 390, 'height': 844})
    page.set_input_files('#file', ROOT / 'examples/practice.jpg')
    page.wait_for_selector('#estimate')
    frame, handle = box('#frame'), box('#frame button:first-of-type')
    start = at(handle, .5, .5)
    touch('Start', start)
    touch('Move', at(frame, .86, .50))
    page.wait_for_selector('#alignInvalid.current')
    assert page.is_disabled('#use') and box('#frame') == frame
    assert at(box('#alignMessage'), 1, 1)[1] <= 844
    touch('Move', start)
    page.wait_for_selector('#alignNew.current')
    touch('End')
    assert box('#frame') == frame and box('#frame button:first-of-type') == handle
    page.keyboard.press('Escape')
    client.detach()
    print(390, 'touch calibration round trip OK')


def exercise(browser, mobile):
    view = (390, 844) if mobile else (1376, 864)
    ctx = browser.new_context(viewport=dict(zip(('width', 'height'), view)),
                              device_scale_factor=2 if EVIDENCE else 1,
                              has_touch=mobile, is_mobile=mobile, offline=True)
    page = ctx.new_page()
    page.set_default_timeout(5000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type in ['error', 'warning'] else None)
    page.on('request', lambda r: errors.append(r.url) if r.url.startswith(('http:', 'https:')) else None)
    url = (ROOT / 'index.html').as_uri()
    page.goto(url)
    assert page.url == url and page.title().startswith('Remote Cutout')
    assert page.locator('#editor').is_visible() and page.inner_text('#count') == '6'
    assert page.input_value('#cw') == '11.9'
    click = page.tap if mobile else page.click

    def set_number(selector, value):
        page.fill(selector, str(value))
        page.press(selector, 'Enter')

    def key(x, y):
        r = page.locator('#editor').bounding_box()
        where = {'x': r['width'] * x / 56, 'y': r['height'] * y / 180}
        click('#editor', position=where)

    def upload(file):
        with page.expect_file_chooser() as event:
            click('#pick')
        event.value.set_files(file)

    capture(page, 'mobile' if mobile else 'editor')
    if not mobile:
        download(page, 'A4', (210, 297), (56, 180), (11.9, 11.9))
        page.fill('#w', '0')
        assert page.locator('#download').is_disabled()
        page.press('#w', 'Escape')
        assert page.input_value('#w') == '56' and page.locator('#download').is_enabled()
        r = page.locator('#editor').bounding_box()
        def move(x, y):
            page.mouse.move(r['x'] + x*r['width']/56, r['y'] + y*r['height']/180)
        move(17, 18)
        page.mouse.down()
        move(20, 21)
        page.mouse.up()
        close_to([float(page.input_value('#cw')), float(page.input_value('#ch'))], [14.9, 14.9], .11)
        click('#undo')
        key(28, 38)
        assert page.inner_text('#count') == '7'
        page.press('#editor', 'Shift+ArrowRight')
        assert page.input_value('#cx') == '28.1'
        page.press('#editor', 'Delete')
        assert page.inner_text('#count') == '6'
        click('#undo')
        assert page.inner_text('#count') == '7'
        click('#redo')
        assert page.inner_text('#count') == '6'
        set_number('#h', 260)
        click('#Letter')
        assert '10.6 mm' in page.inner_text('#alert')
        assert page.locator('#download').is_disabled()
        click('#sheet')
        assert page.is_visible('#unavailable') and not page.is_visible('#page')
        click('#A4')
        assert page.is_visible('#page')
        click('#edit')
        set_number('#h', 180)
        page.fill('#label', 'WWWWWWWWWWWWWWWWWWWW')
        assert 'no space' in page.inner_text('#alert')
        page.fill('#label', '')
        click('#copy')
        assert page.inner_text('#count') == '7'
        click('#remove')
        upload(dict(name='invalid.jpg', mimeType='image/jpeg', buffer=b'not a photo'))
        page.wait_for_selector('#note:not(:empty)')
        assert 'JPEG' in page.inner_text('#note')
        assert page.inner_text('#count') == '6'
    else:
        touch_stability(ctx, page)
        for w, h in [(320, 640), (844, 390), view]:
            page.set_viewport_size({'width': w, 'height': h})
            page.wait_for_function('document.documentElement.scrollWidth <= innerWidth')
        click('#more')
        assert page.inner_text('#fit') == '1.5×'
        click('#fit')
        key(11, 27)
        assert page.inner_text('#count') == '7'
        click('#undo')
        click('#locale')
        assert '纸罩' in page.title()

    upload(ROOT / 'examples/practice.jpg')
    page.wait_for_selector('#estimate')
    capture(page, 'alignment-mobile' if mobile else 'alignment')
    page.press('#frame button:first-of-type', 'ArrowRight')
    click('#rotate')
    page.keyboard.press('Escape')
    assert not page.is_visible('#calibrate') and page.inner_text('#count') == '6'
    upload(ROOT / 'examples/practice.jpg')
    page.wait_for_selector('#estimate')
    set_number('#aw', 56)
    set_number('#ah', 180)
    click('#use')
    assert page.inner_text('#count') == '0' and page.locator('#download').is_disabled()
    key(11, 12)
    click('#oval')
    set_number('#ch', 12)
    page.fill('#label', '开关' if mobile else 'Power')
    page.press('#label', 'Enter')
    click('#align')
    click('#use')
    assert page.input_value('#label') == ('开关' if mobile else 'Power')
    click('#Letter')
    click('#sheet')
    assert page.is_visible('#page')
    if mobile:
        download(page, 'Letter', (215.9, 279.4), (56, 180), (12, 12))
    assert not errors, errors
    print(view, 'offline UI, file input, alignment, editing and console OK')
    ctx.close()


if __name__ == '__main__':
    with sync_playwright() as p:
        chromium = p.chromium.launch()
        exercise(chromium, False)
        exercise(chromium, True)
        chromium.close()
