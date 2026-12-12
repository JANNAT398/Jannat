import puppeteer from 'puppeteer-core'

const BASE = process.env.BASE || 'http://localhost:5199'
const CHROME = process.env.CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const WIDTHS = [320, 360, 375, 390, 414, 768, 1024, 1280, 1440, 1920]
const ROUTES = ['/', '/shop', '/category', '/cart', '/product/1', '/about', '/contact', '/login']

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
})
const page = await browser.newPage()
let failures = 0

for (const route of ROUTES) {
  for (const w of WIDTHS) {
    await page.setViewport({ width: w, height: 900, deviceScaleFactor: 1, isMobile: w < 768, hasTouch: w < 768 })
    try {
      await page.goto(BASE + route, { waitUntil: 'networkidle2', timeout: 45000 })
    } catch {
      await page.goto(BASE + route, { waitUntil: 'domcontentloaded', timeout: 45000 })
    }
    await new Promise((r) => setTimeout(r, 500))
    const res = await page.evaluate(() => {
      const vw = window.innerWidth
      const overflow = document.documentElement.scrollWidth - vw
      const clipped = (el) => {
        let p = el.parentElement
        while (p && p !== document.body) {
          const s = getComputedStyle(p)
          if (['hidden', 'clip', 'auto', 'scroll'].includes(s.overflowX)) return true
          p = p.parentElement
        }
        return false
      }
      const offenders = []
      for (const el of document.querySelectorAll('body *')) {
        const r = el.getBoundingClientRect()
        if (r.width === 0 || r.height === 0) continue
        const s = getComputedStyle(el)
        if (s.position === 'fixed' || s.visibility === 'hidden' || s.display === 'none') continue
        if (r.right > vw + 1.5 || r.left < -1.5) {
          if (clipped(el)) continue
          offenders.push({
            tag: el.tagName,
            cls: (el.getAttribute('class') || '').slice(0, 90),
            left: Math.round(r.left),
            right: Math.round(r.right),
            w: Math.round(r.width),
          })
        }
      }
      return { vw, overflow, count: offenders.length, offenders: offenders.slice(0, 5) }
    })
    const bad = res.overflow > 1
    if (bad || res.count) failures++
    const tag = bad ? 'H-SCROLL' : res.count ? 'ELEM-OUT' : 'ok'
    console.log(`${route} @${w}px -> scroll +${res.overflow}px, suspects=${res.count}  [${tag}]`)
    res.offenders.forEach((o) => console.log(`      <${o.tag}> l=${o.left} r=${o.right} w=${o.w} :: ${o.cls}`))
  }
}

console.log(failures === 0 ? '\nPASS: no horizontal overflow detected' : `\nISSUES: ${failures} viewport/route combos flagged`)
await browser.close()
process.exit(failures === 0 ? 0 : 1)
