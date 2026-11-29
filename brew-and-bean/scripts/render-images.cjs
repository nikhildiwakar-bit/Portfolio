// Renders the product photos from the 3D studio. Usage: npm run build && npx vite preview --port 4173 &  then  node scripts/render-images.cjs [name-filter]
const { chromium } = require('playwright')
const { execFileSync } = require('child_process')
const fs = require('fs')
const path = require('path')

const OUT = path.join(__dirname, '..', 'public', 'images')
const JOBS = [
  ['products/espresso', 'cup', 'tex=espresso'],
  ['products/cappuccino', 'cup', 'tex=cappuccino'],
  ['products/classic-latte', 'cup', 'tex=latte'],
  ['products/caramel-latte', 'cup', 'tex=caramel'],
  ['products/mocha', 'cup', 'tex=mocha'],
  ['products/signature', 'cup', 'tex=signature'],
  ['products/cold-brew', 'glass', ''],
  ['products/vanilla-iced', 'glass', 'milk=1'],
  ['beans-pile', 'beans', ''],
]

;(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const page = await b.newPage({ viewport: { width: 1000, height: 1250 } })
  const only = process.argv[2]
  for (const [name, kind, extra] of JOBS) {
    if (only && !name.includes(only)) continue
    await page.goto(`http://localhost:4173/?render=${kind}&${extra}`)
    await page.waitForFunction(() => window.__ready, null, { timeout: 30000 })
    await page.waitForTimeout(2600) // let steam rise and the environment map settle
    const png = path.join(OUT, name + '.png')
    await page.locator('#shot').screenshot({ path: png })
    execFileSync('python3', ['-c', `from PIL import Image; Image.open(${JSON.stringify(png)}).convert('RGB').resize((800,1000), Image.LANCZOS).save(${JSON.stringify(png.replace('.png', '.webp'))}, quality=84)`])
    fs.unlinkSync(png)
    console.log('rendered', name)
  }
  await b.close()
})()
