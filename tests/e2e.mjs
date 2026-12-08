// Full run in real Chrome: flash, walk, walk again, pick. Asserts every place's form is on screen
// when it is asked about (portrait phones too: Small Flame lesson, 11/9) and saves screenshots.
// Usage: node tests/e2e.mjs [outdir]   (needs puppeteer-core; PUPPETEER_CORE overrides its path)
// Agents: start it detached (nohup node tests/e2e.mjs DIR > DIR.log 2>&1 &). Run inside a foreground tool call, Chrome stalled
// mid-walk 2 of 2 times on 11/23 (turn >60 s); detached, the same code passed 2 of 2 with the turn at 37 s.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const pptr = require(process.env.PUPPETEER_CORE || `${process.env.HOME}/Developer/micrograd-3d/node_modules/puppeteer-core`)
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), out = process.argv[2] || path.join(root, '.tmp')
fs.mkdirSync(out, {recursive:true})
// A hung Chrome must fail the run, not stall the session that started it (two wakes died silently on 11/22).
setTimeout(() => { console.log('RESULT FAIL (timeout after 420 s)'); process.exit(2) }, 420000).unref()
const srv = http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end(fs.readFileSync(path.join(root, 'index.html'))) }).listen(0)
const url = `http://127.0.0.1:${srv.address().port}/`
const browser = await pptr.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless:'new', args:['--enable-gpu','--use-angle=metal']})
let fail = 0
for (const [tag, vp] of [['d', {width:1440, height:900}], ['m', {width:390, height:844, isMobile:true, hasTouch:true, deviceScaleFactor:2}]]) {
  const page = await browser.newPage(); await page.setViewport(vp)
  const errs = []; page.on('console', m => m.type() === 'error' && errs.push(m.text())); page.on('pageerror', e => errs.push(String(e)))
  await page.goto(url + (process.env.MP_QUERY || ''), {waitUntil:'networkidle0'})
  await page.click('#go'); await new Promise(r => setTimeout(r, 1200))
  await page.screenshot({path:`${out}/${tag}-1-flash.png`})
  await page.waitForFunction(() => __mp.phase === 'walk', {timeout:15000})
  await page.evaluate(() => { __mp.holding = true })
  await page.waitForFunction(() => __mp.next === 3 && __mp.pauseUntil > 0, {timeout:30000}).catch(async e => { console.log('state', await page.evaluate(() => JSON.stringify({p:__mp.phase, z:__mp.z, n:__mp.next, h:__mp.holding, pu:__mp.pauseUntil, now:performance.now()}))); throw e }); await page.evaluate(() => { __mp.holding = false })
  await new Promise(r => setTimeout(r, 450)); await page.screenshot({path:`${out}/${tag}-2-walk-place4.png`})
  // Standing at a place, its form is the subject: at least 180px across on desktop, 100px on a phone.
  const walkPx = await page.evaluate(() => { const {camera, places} = __mp3, W = innerWidth, H = innerHeight, box = new __mp3.Box3().setFromObject(places[3].form); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9
    for (const X of [box.min.x, box.max.x]) for (const Y of [box.min.y, box.max.y]) for (const Z of [box.min.z, box.max.z]) { const v = camera.position.clone().set(X, Y, Z).project(camera); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y) }
    return Math.max((x1 - x0)/2*W, (y1 - y0)/2*H) })
  if (walkPx < (vp.width < 600 ? 100 : 180)) { fail++; console.log(`FAIL ${tag} walk form only ${walkPx.toFixed(0)}px`) } else console.log(`${tag} walk form ${walkPx.toFixed(0)}px`)
  await page.evaluate(() => { __mp.holding = true })
  await page.waitForFunction(() => __mp.phase === 'turned', {timeout:60000})
  await page.click('#back'); await page.evaluate(() => { __mp.holding = true })
  for (let i = 0; i < 10; i++) {
    await page.waitForFunction(() => !document.getElementById('choices').hidden, {timeout:30000}); await new Promise(r => setTimeout(r, 500))
    const on = await page.evaluate(i => { const {camera, places} = __mp3, v = places[i].form.getWorldPosition(places[i].form.position.clone()).project(camera); return [v.x, v.y] }, i)
    if (Math.abs(on[0]) > .9 || Math.abs(on[1]) > .9) { fail++; console.log(`FAIL ${tag} place ${i+1} form off screen ndc=${on.map(n => n.toFixed(2))}`) }
    if (i === 6) await page.screenshot({path:`${out}/${tag}-3-recall-ask.png`})
    const want = await page.evaluate(i => i === 4 ? '__wrong__' : __mp.words[i], i)
    await page.evaluate(w => { const bs = [...document.querySelectorAll('#choices button')]; (bs.find(b => b.textContent === w) || bs.find(b => !__mp.words.includes(b.textContent)) || bs[0]).click() }, want)
    await page.evaluate(() => { __mp.holding = true })
  }
  await page.waitForFunction(() => __mp.phase === 'outro', {timeout:30000}).catch(async e => { console.log('state', await page.evaluate(() => JSON.stringify({p:__mp.phase, z:__mp.z, n:__mp.next, h:__mp.holding, picks:__mp.picks.length, ch:document.getElementById('choices').hidden, now:performance.now()}))); throw e }); await new Promise(r => setTimeout(r, 4600))
  await page.screenshot({path:`${out}/${tag}-4a-outro-lighting.png`})
  await page.waitForFunction(() => __mp.phase === 'done', {timeout:30000}); await new Promise(r => setTimeout(r, 700)); await page.screenshot({path:`${out}/${tag}-4-end.png`})
  // Ending: every label on screen, above the score block, no two overlapping; the missed place (5) stays dark.
  const end = await page.evaluate(() => { const {camera, places} = __mp3, W = innerWidth, H = innerHeight
    const boxes = places.map(p => { const v = p.label.position.clone().project(camera), sx = p.label.scale.x, sy = p.label.scale.y
      const c = [(v.x + 1)/2*W, (1 - v.y)/2*H], px = H/(2*Math.tan(camera.fov*Math.PI/360)*camera.position.distanceTo(p.label.position))
      return {x:c[0], y:c[1], w:sx*px, h:sy*px} })
    const scoreTop = document.getElementById('score').getBoundingClientRect().top
    // Each form's on-screen size: project its bounding box corners.
    const forms = places.map(p => { const box = new __mp3.Box3().setFromObject(p.form); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9
      for (const X of [box.min.x, box.max.x]) for (const Y of [box.min.y, box.max.y]) for (const Z of [box.min.z, box.max.z]) {
        const v = camera.position.clone().set(X, Y, Z).project(camera); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y) }
      return {w:(x1 - x0)/2*W, h:(y1 - y0)/2*H, cx:(x0 + x1 + 2)/4*W, cy:(2 - y0 - y1)/4*H, bottom:(1 - y0)/2*H} })
    return {boxes, forms, scoreTop, W, H, spots:places.map(p => p.spot.intensity)} })
  end.boxes.forEach((b, i) => { if (b.x < 0 || b.x > end.W || b.y < 0 || b.y + b.h/2 > end.scoreTop) { fail++; console.log(`FAIL ${tag} end label ${i+1} off screen or under score`, JSON.stringify(b), end.scoreTop) } })
  for (let i = 0; i < 10; i++) for (let j = i + 1; j < 10; j++) { const A = end.boxes[i], B = end.boxes[j]
    if (Math.abs(A.x - B.x) < (A.w + B.w)/2 && Math.abs(A.y - B.y) < (A.h + B.h)/2) { fail++; console.log(`FAIL ${tag} end labels ${i+1} and ${j+1} overlap`) } }
  const minPx = end.W < 600 ? 56 : 64
  end.forms.forEach((f, i) => { if (Math.max(f.w, f.h) < minPx || f.bottom > end.scoreTop - 40) { fail++; console.log(`FAIL ${tag} end form ${i+1} too small or too close to the score`, JSON.stringify(f), end.scoreTop) } })
  // No two forms may overlap on screen (forms are round bead clusters, so their boxes are tested as ellipses):
  // each one is a thing you walked past, not a pile.
  const SEP = .75 // calibrated on v1.4 desktop: >= .8 reads clean, .54 was a real overlap (pepper's chain into clock)
  for (let i = 0; i < 10; i++) for (let j = i + 1; j < 10; j++) { const A = end.forms[i], B = end.forms[j]
    const q = Math.hypot((A.cx - B.cx)/((A.w + B.w)/2), (A.cy - B.cy)/((A.h + B.h)/2)); if (q < SEP) { fail++; console.log(`FAIL ${tag} end forms ${i+1} and ${j+1} overlap`, q.toFixed(2)) } }
  const span = Math.max(...end.forms.map(f => f.bottom)) - Math.min(...end.forms.map(f => f.cy - f.h/2))
  console.log(`${tag} end forms ${Math.min(...end.forms.map(f => Math.max(f.w, f.h))).toFixed(0)}-${Math.max(...end.forms.map(f => Math.max(f.w, f.h))).toFixed(0)}px, frieze ${span.toFixed(0)}px of ${end.H}, labels ${Math.min(...end.boxes.map(b => b.h)).toFixed(0)}px`)
  if (!(end.spots[4] < 5 && end.spots.filter((s, i) => i !== 4).every(s => s > 40))) { fail++; console.log(`FAIL ${tag} end lights`, end.spots.map(s => s.toFixed(0))) }
  const score = await page.evaluate(() => __mp.score)
  // Walking a new palace must return to eye level.
  await page.click('#again'); await page.waitForFunction(() => __mp.phase === 'walk', {timeout:15000})
  const back = await page.evaluate(() => { const c = __mp3.camera; return {up:c.up.y, far:c.far, y:c.position.y, view:!!c.view?.enabled} })
  if (back.up !== 1 || back.far !== 80 || back.y > 2 || back.view) { fail++; console.log(`FAIL ${tag} reset after again`, JSON.stringify(back)) }
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
  console.log(`${tag}: score ${score}/10 (script misses 1 on purpose), console errors ${errs.length}, overflow ${overflow}`)
  if (score !== 9 || errs.length || overflow) { fail++; errs.forEach(e => console.log('  ' + e)) }
  await page.close()
}
await browser.close(); srv.close()
console.log(fail ? `RESULT FAIL (${fail})` : 'RESULT PASS'); process.exit(fail ? 1 : 0)
