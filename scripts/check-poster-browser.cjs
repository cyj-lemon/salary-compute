// Optional browser regression: requires Playwright and installed Chrome/WebKit.
// PLAYWRIGHT_MODULE_PATH can point to an existing Playwright installation.
const { chromium, webkit } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const baseUrl = process.argv[2] || 'http://127.0.0.1:5173/'
const outputDir = process.env.POSTER_QA_DIR || fs.mkdtempSync(path.join(os.tmpdir(), 'salary-poster-browser-'))
fs.mkdirSync(outputDir, { recursive: true })

async function openPoster(page) {
  await page.getByRole('button', { name: '生成薪酬海报', exact: true }).click()
  await page.getByRole('dialog').waitFor()
}
async function waitForImage(page) {
  await page.waitForFunction(() => document.querySelector('.poster-preview img')?.naturalWidth === 1080)
}
async function checkLayout(page) {
  await page.waitForFunction(() => {
    const overlay = document.querySelector('.poster-overlay')
    return Math.abs(overlay.getBoundingClientRect().height - (window.visualViewport?.height || innerHeight)) < 1
  })
  const result = await page.evaluate(() => {
    const dialog = document.querySelector('.poster-dialog').getBoundingClientRect()
    const close = document.querySelector('.poster-close').getBoundingClientRect()
    const footer = document.querySelector('.poster-dialog-footer').getBoundingClientRect()
    const preview = document.querySelector('.poster-preview')
    const top = visualViewport?.offsetTop || 0
    const bottom = top + (visualViewport?.height || innerHeight)
    return {
      visible: [dialog, close, footer].every(r => r.top >= top - 1 && r.bottom <= bottom + 1),
      rects: { dialog: dialog.toJSON(), close: close.toJSON(), footer: footer.toJSON(), top, bottom },
      previewScrollable: preview.clientHeight > 0 && preview.scrollHeight > preview.clientHeight,
      noOverflow: document.documentElement.scrollWidth <= innerWidth + 1,
    }
  })
  assert.ok(result.visible, `Dialog, close and return controls must remain on screen: ${JSON.stringify(result.rects)}`)
  assert.ok(result.previewScrollable, 'The long poster must have its own scrolling region')
  assert.ok(result.noOverflow, 'No horizontal page overflow')
}
async function checkClosed(page, before) {
  await page.waitForFunction(() => !document.querySelector('.poster-overlay'))
  const after = await page.evaluate(() => ({ overflow: document.body.style.overflow, position: document.body.style.position, y: scrollY }))
  assert.equal(after.overflow, before.overflow)
  assert.equal(after.position, before.position)
  assert.ok(Math.abs(after.y - before.y) < 3, `Restore original scroll position: ${before.y} / ${after.y}`)
  await page.locator('#salary').fill('35000')
  await page.getByRole('button', { name: '开始计算', exact: true }).click()
  await openPoster(page)
  await waitForImage(page)
  const drawn = await page.evaluate(() => window.posterTexts)
  assert.ok(drawn.includes('¥35,000.00'), 'Reopening uses the newly calculated salary')
  await page.getByRole('button', { name: '返回计算器', exact: true }).click()
}

async function run() {
  const report = []
  for (const engine of (process.env.POSTER_QA_ENGINES || 'chrome,webkit').split(',')) {
    const browser = await (engine === 'chrome' ? chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', headless: true }) : webkit.launch({ headless: true }))
    try {
      for (const scenario of [
        { name: 'desktop', width: 1440, height: 900 },
        { name: 'phone', width: 390, height: 700 },
        { name: 'small-phone', width: 320, height: 568 },
        { name: 'landscape', width: 844, height: 390 },
        { name: 'wechat-legacy', width: 390, height: 700, legacy: true },
        { name: 'encoding-retry', width: 390, height: 700, fail: true },
        { name: 'encoding-timeout', width: 390, height: 700, stall: true },
        { name: 'close-while-loading', width: 390, height: 700, stall: true },
      ]) {
        const context = await browser.newContext({ viewport: { width: scenario.width, height: scenario.height }, isMobile: scenario.width < 900, hasTouch: scenario.width < 900, reducedMotion: 'reduce', acceptDownloads: true,
          ...(scenario.legacy ? { userAgent: 'Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 Chrome/90.0.4430.210 Mobile Safari/537.36 MicroMessenger/8.0' } : {}),
        })
        const page = await context.newPage()
        const errors = []
        page.on('pageerror', e => errors.push(e.message))
        await page.addInitScript(scenario => {
          window.posterTexts = []
          const fill = CanvasRenderingContext2D.prototype.fillText
          CanvasRenderingContext2D.prototype.fillText = function (value, ...args) { window.posterTexts.push(String(value)); return fill.call(this, value, ...args) }
          window.originalToBlob = HTMLCanvasElement.prototype.toBlob
          if (scenario.legacy) {
            HTMLDialogElement.prototype.showModal = undefined
            HTMLDialogElement.prototype.close = undefined
            CanvasRenderingContext2D.prototype.roundRect = undefined
            HTMLCanvasElement.prototype.toBlob = undefined
            window.File = undefined
            URL.createObjectURL = () => { throw new Error('Unavailable object URL') }
            Object.defineProperty(document.fonts, 'ready', { get: () => new Promise(() => {}) })
          }
          if (scenario.fail) HTMLCanvasElement.prototype.toBlob = callback => callback(null)
          if (scenario.stall) HTMLCanvasElement.prototype.toBlob = () => {}
        }, scenario)
        await page.goto(baseUrl, { waitUntil: 'networkidle' })
        if (scenario.legacy) await page.evaluate(() => {
          // Emulate a WebView dropping unsupported dynamic viewport units.
          function strip(rules) {
            for (const rule of rules) {
              if (rule.cssRules) strip(rule.cssRules)
              if (rule.style) for (const key of [...rule.style]) if (/dvh/.test(rule.style.getPropertyValue(key))) rule.style.removeProperty(key)
            }
          }
          for (const sheet of document.styleSheets) strip(sheet.cssRules)
        })
        await page.getByRole('button', { name: '生成薪酬海报', exact: true }).scrollIntoViewIfNeeded()
        const before = await page.evaluate(() => ({ overflow: document.body.style.overflow, position: document.body.style.position, y: scrollY }))
        await openPoster(page)
        if (scenario.name === 'close-while-loading') {
          await page.getByRole('button', { name: '关闭海报预览' }).click()
          await page.evaluate(() => { HTMLCanvasElement.prototype.toBlob = window.originalToBlob })
        } else {
          if (scenario.fail || scenario.stall) {
            await page.getByRole('alert').waitFor({ timeout: 15000 })
            assert.ok(await page.getByRole('button', { name: '返回计算器' }).isVisible())
            await page.evaluate(() => { HTMLCanvasElement.prototype.toBlob = window.originalToBlob })
            await page.getByRole('button', { name: '重新生成', exact: true }).click()
          }
          await waitForImage(page)
          await checkLayout(page)
          const monthly = await page.evaluate(() => window.posterTexts.filter(t => /^\d+ 月$/.test(t)).slice(-12))
          assert.deepEqual(monthly, Array.from({ length: 12 }, (_, i) => `${i + 1} 月`))
          assert.ok((await page.locator('.poster-preview img').getAttribute('src')).startsWith('data:image/png;base64,'))
          if (engine === 'chrome' && scenario.width < 900) {
            const bounds = await page.locator('.poster-preview').boundingBox()
            const session = await context.newCDPSession(page)
            const x = bounds.x + bounds.width / 2
            const start = bounds.y + bounds.height * 0.8
            await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: start }] })
            for (let step = 1; step <= 8; step++) {
              await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: start - bounds.height * 0.6 * step / 8 }] })
              await page.waitForTimeout(20)
            }
            await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
            await session.detach()
          } else if (engine === 'webkit' && scenario.width < 900) {
            // Playwright cannot send wheel/swipe gestures in mobile WebKit.
            // Exercise keyboard scrolling in the focusable preview instead.
            await page.locator('.poster-preview').focus()
            await page.keyboard.press('PageDown')
          } else {
            await page.locator('.poster-preview').hover()
            await page.mouse.wheel(0, 550)
          }
          await page.waitForFunction(() => document.querySelector('.poster-preview').scrollTop > 0)
          await checkLayout(page)
          if (scenario.legacy) {
            assert.equal(await page.getByRole('link', { name: '下载 PNG', exact: true }).count(), 0)
            assert.ok(await page.getByText('微信内请长按上方海报，选择“保存图片”。', { exact: true }).isVisible())
          } else {
            const downloadPromise = page.waitForEvent('download')
            await page.getByRole('link', { name: '下载 PNG', exact: true }).click()
            const download = await downloadPromise
            const filename = path.join(outputDir, `${engine}-${scenario.name}.png`)
            await download.saveAs(filename)
            const png = fs.readFileSync(filename)
            assert.equal(png.readUInt32BE(16), 1080)
            assert.ok(png.readUInt32BE(20) > 2500)
          }
          await page.screenshot({ path: path.join(outputDir, `${engine}-${scenario.name}-dialog.png`) })
          if (scenario.name === 'phone') {
            await page.setViewportSize({ width: 844, height: 390 })
            await checkLayout(page)
            await page.setViewportSize({ width: 390, height: 700 })
            await checkLayout(page)
          }
          if (scenario.name === 'desktop') {
            await page.getByRole('button', { name: '关闭海报预览' }).focus()
            await page.keyboard.press('Shift+Tab')
            assert.equal(await page.evaluate(() => document.activeElement.textContent), '返回计算器')
            await page.keyboard.press('Tab')
            assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), '关闭海报预览')
            await page.keyboard.press('Escape')
          } else if (scenario.name === 'small-phone') {
            await page.mouse.click(2, 2)
          } else {
            if (scenario.width < 900) await page.getByRole('button', { name: '关闭海报预览' }).tap()
            else await page.getByRole('button', { name: '关闭海报预览' }).click()
          }
        }
        await checkClosed(page, before)
        assert.deepEqual(errors, [])
        report.push({ engine, scenario: scenario.name, passed: true })
        console.log(JSON.stringify(report[report.length - 1]))
        await context.close()
      }
    } finally { await browser.close() }
  }
  fs.writeFileSync(path.join(outputDir, 'report.json'), JSON.stringify({ baseUrl, report }, null, 2))
  console.log(`Passed ${report.length} browser flows. Artifacts: ${outputDir}`)
}
run().catch(error => { console.error(error); process.exitCode = 1 })
