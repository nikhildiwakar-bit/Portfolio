import { CanvasTexture, SRGBColorSpace } from 'three'

const cache = new Map()

function make(key, size, draw) {
  if (cache.has(key)) return cache.get(key)
  const c = document.createElement('canvas')
  c.width = c.height = size
  draw(c.getContext('2d'), size)
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 4
  cache.set(key, t)
  return t
}

const PALETTE = {
  espresso: ['#8a4b1f', '#4a230d', '#1d0c05'],
  cappuccino: ['#d3a878', '#b07f4d', '#6e4524'],
  latte: ['#d2955c', '#b3763f', '#6e4524'],
  caramel: ['#dba058', '#bf7e34', '#7a4a1a'],
  mocha: ['#6a3a20', '#4a2514', '#24100a'],
  signature: ['#d99a4a', '#b3702d', '#5e3414'],
}

const heart = (g, s, fill) => {
  g.save()
  g.translate(s / 2, s / 2 + s * 0.04)
  g.scale(s / 200, s / 200)
  g.beginPath()
  g.moveTo(0, 62)
  g.bezierCurveTo(-95, -5, -52, -62, 0, -18)
  g.bezierCurveTo(52, -62, 95, -5, 0, 62)
  g.fillStyle = fill
  g.fill()
  g.restore()
}

const rosetta = (g, s, fill) => {
  g.save()
  g.translate(s / 2, s / 2)
  g.fillStyle = fill
  for (let i = 0; i < 6; i++) {
    const y = -s * 0.22 + i * s * 0.09
    const w = s * (0.3 - i * 0.032)
    g.beginPath()
    g.ellipse(0, y, w, s * 0.055, 0, 0, Math.PI * 2)
    g.fill()
  }
  g.strokeStyle = PALETTE.latte[2]
  g.lineWidth = s * 0.012
  g.beginPath()
  g.moveTo(0, -s * 0.3)
  g.lineTo(0, s * 0.3)
  g.stroke()
  g.restore()
}

const swirl = (g, s, stroke, turns = 3) => {
  g.save()
  g.translate(s / 2, s / 2)
  g.strokeStyle = stroke
  g.lineWidth = s * 0.022
  g.lineCap = 'round'
  g.beginPath()
  for (let a = 0; a < turns * Math.PI * 2; a += 0.05) {
    const r = (a / (turns * Math.PI * 2)) * s * 0.38
    g.lineTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  g.stroke()
  g.restore()
}

export function coffeeTexture(kind = 'latte') {
  const pal = PALETTE[kind] || PALETTE.latte
  return make(`crema-${kind}`, 512, (g, s) => {
    const grad = g.createRadialGradient(s / 2, s / 2, s * 0.03, s / 2, s / 2, s / 2)
    grad.addColorStop(0, pal[0])
    grad.addColorStop(0.65, pal[1])
    grad.addColorStop(1, pal[2])
    g.fillStyle = grad
    g.fillRect(0, 0, s, s)
    // fine speckle for a crema / micro-bubble texture
    for (let i = 0; i < 1400; i++) {
      const x = Math.random() * s
      const y = Math.random() * s
      g.fillStyle = Math.random() > 0.5 ? 'rgba(255,225,170,0.07)' : 'rgba(30,10,0,0.12)'
      g.beginPath()
      g.arc(x, y, Math.random() * 2.6 + 0.4, 0, Math.PI * 2)
      g.fill()
    }
    if (kind === 'cappuccino') {
      g.globalAlpha = 0.95
      heart(g, s, '#f6ead4')
      g.globalAlpha = 1
    } else if (kind === 'latte') {
      rosetta(g, s, '#f3e3c8')
    } else if (kind === 'caramel') {
      swirl(g, s, 'rgba(250,215,150,.85)', 4)
      heart(g, s * 0.5, 'rgba(255,240,215,.0)')
    } else if (kind === 'mocha') {
      swirl(g, s, 'rgba(245,225,195,.9)', 3)
    } else if (kind === 'signature') {
      g.strokeStyle = 'rgba(255,225,150,.55)'
      g.lineWidth = s * 0.012
      for (let r = 0.12; r < 0.48; r += 0.07) {
        g.beginPath()
        g.arc(s / 2, s / 2, s * r, 0, Math.PI * 2)
        g.stroke()
      }
      heart(g, s * 0.55, 'rgba(255,235,190,.8)')
    }
    // glossy highlight
    const hi = g.createRadialGradient(s * 0.35, s * 0.3, 0, s * 0.35, s * 0.3, s * 0.35)
    hi.addColorStop(0, 'rgba(255,240,210,.22)')
    hi.addColorStop(1, 'rgba(255,240,210,0)')
    g.fillStyle = hi
    g.fillRect(0, 0, s, s)
  })
}

export function softTexture() {
  return make('soft', 128, (g, s) => {
    const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
    grad.addColorStop(0, 'rgba(255,255,255,0.9)')
    grad.addColorStop(0.45, 'rgba(255,255,255,0.35)')
    grad.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = grad
    g.fillRect(0, 0, s, s)
  })
}

export function shadowTexture() {
  return make('shadow', 256, (g, s) => {
    const grad = g.createRadialGradient(s / 2, s / 2, s * 0.08, s / 2, s / 2, s / 2)
    grad.addColorStop(0, 'rgba(0,0,0,0.75)')
    grad.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = grad
    g.fillRect(0, 0, s, s)
  })
}
