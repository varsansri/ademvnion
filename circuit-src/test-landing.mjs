// Landing page check: says free up front, every example link opens that example,
// the structured data parses, and the page fits a phone.
// Serve the repo root on 127.0.0.1:8766 first. Usage: node test-landing.mjs <shot dir> [site root]
import puppeteer from 'puppeteer-core'

const OUT = process.argv[2] || '.'
const ROOT = process.argv[3] || 'http://127.0.0.1:8766'
const results = []
const check = (name, ok, detail = '') => {
  results.push(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`)
  console.log(results[results.length - 1])
}
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true })
const errors = []
const page = await browser.newPage()
page.on('pageerror', (e) => errors.push(e.message))
page.on('response', (r) => { if (r.status() >= 400 && !/umami|hanubees/.test(r.url())) errors.push(`${r.status()} ${r.url()}`) })
await page.setViewport({ width: 1440, height: 900 })
await page.goto(`${ROOT}/arduino-simulator/`, { waitUntil: 'load' })

const info = await page.evaluate(() => ({
  title: document.title,
  h1: document.querySelector('h1').textContent,
  first: document.querySelector('.lede').textContent,
  robots: document.querySelector('meta[name=robots]')?.content ?? '',
  canonical: document.querySelector('link[rel=canonical]').href,
  ld: [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => { try { return JSON.parse(s.textContent)['@type'] } catch { return 'BROKEN' } }),
  faq: document.querySelectorAll('#questions details').length,
  examples: [...document.querySelectorAll('#examples a.card')].map((a) => [a.getAttribute('href'), a.querySelector('h3').textContent]),
  imgOk: [...document.images].every((i) => i.complete && i.naturalWidth > 0),
}))
check('Title and heading say free Arduino simulator', /free/i.test(info.title) && /arduino simulator/i.test(info.title) && /free/i.test(info.h1), info.title)
check('First line says no download, no sign-up, nothing to pay', /no download/i.test(info.first) && /no sign-up/i.test(info.first) && /nothing to pay/i.test(info.first))
check('Indexable with its own canonical', !/noindex/.test(info.robots) && info.canonical.endsWith('/arduino-simulator/'))
check('Structured data parses: app, breadcrumb, FAQ', ['SoftwareApplication', 'BreadcrumbList', 'FAQPage'].every((t) => info.ld.includes(t)), info.ld.join(', '))
check('Three questions visible on the page', info.faq === 3)
check('Images load', info.imgOk)
await page.screenshot({ path: `${OUT}/landing_wide.png`, fullPage: true })

// Every example link opens that example.
let opened = 0
const missed = []
for (const [href, title] of info.examples) {
  const p = await browser.newPage()
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto(new URL(href, `${ROOT}/arduino-simulator/`).href, { waitUntil: 'load' })
  const ok = await p.waitForFunction((t) => window.__circuit?.getState().title === t, { timeout: 8000 }, title).then(() => true, () => false)
  if (ok) opened++; else missed.push(title)
  await p.close()
}
check('All 8 example links open their example', opened === 8 && info.examples.length === 8, missed.join(', '))

await page.setViewport({ width: 390, height: 844 })
await page.reload({ waitUntil: 'load' })
const fits = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
check('Fits a phone, no sideways scroll', fits)
await page.screenshot({ path: `${OUT}/landing_phone.png`, fullPage: true })

// The homepage and Forge link here.
await page.setViewport({ width: 1440, height: 900 })
await page.goto(`${ROOT}/`, { waitUntil: 'load' })
const home = await page.$$eval('a[href="/arduino-simulator/"]', (a) => a.length)
await page.goto(`${ROOT}/app/`, { waitUntil: 'load' })
await page.waitForSelector('a[href="/arduino-simulator/"]', { timeout: 15000 }).catch(() => {})
const forge = await page.$$eval('a[href="/arduino-simulator/"]', (a) => a.length)
check('Homepage and Forge link to it', home >= 1 && forge >= 1, `home ${home}, forge ${forge}`)

check('No page errors or missing files', errors.length === 0, errors.slice(0, 3).join(' | '))
await browser.close()
process.exit(results.some((r) => r.startsWith('FAIL')) ? 1 : 0)
