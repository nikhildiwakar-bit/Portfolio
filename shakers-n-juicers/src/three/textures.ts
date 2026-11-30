import * as THREE from 'three'

export function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, repeat = false) {
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  draw(cv.getContext('2d')!, w, h)
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

/** Bumpy citrus-peel noise (used as bump map) */
export const peelBump = () =>
  canvasTexture(128, 128, (c, w, h) => {
    c.fillStyle = '#888'
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 900; i++) {
      const g = 90 + Math.random() * 120
      c.fillStyle = `rgb(${g},${g},${g})`
      c.beginPath()
      c.arc(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 0, 7)
      c.fill()
    }
  }, true)

export const strawberrySkin = () =>
  canvasTexture(256, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, '#ff5a6e')
    g.addColorStop(1, '#d4122f')
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 70; i++) {
      const x = Math.random() * w
      const y = Math.random() * h
      c.fillStyle = '#ffe28a'
      c.beginPath()
      c.ellipse(x, y, 2.2, 3.4, 0, 0, 7)
      c.fill()
    }
  }, true)

export const mangoSkin = () =>
  canvasTexture(128, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, h)
    g.addColorStop(0, '#ffd23d')
    g.addColorStop(0.55, '#ffa61c')
    g.addColorStop(1, '#ff5a2b')
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
  })

export const limeSlice = () =>
  canvasTexture(256, 256, (c, w) => {
    const cx = w / 2
    c.fillStyle = '#3d9a1a'
    c.beginPath(); c.arc(cx, cx, cx, 0, 7); c.fill()
    c.fillStyle = '#e9f7b8'
    c.beginPath(); c.arc(cx, cx, cx - 12, 0, 7); c.fill()
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      c.fillStyle = '#b8e04a'
      c.beginPath()
      c.moveTo(cx, cx)
      c.arc(cx, cx, cx - 20, a + 0.07, a + Math.PI / 4 - 0.07)
      c.closePath(); c.fill()
    }
  })

export const glowDot = () =>
  canvasTexture(64, 64, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2)
    g.addColorStop(0, 'rgba(255,255,255,1)')
    g.addColorStop(0.35, 'rgba(255,200,90,.55)')
    g.addColorStop(1, 'rgba(255,150,40,0)')
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
  })

export const orangeSlice = () =>
  canvasTexture(256, 256, (c, w) => {
    const cx = w / 2
    c.fillStyle = '#F07A1F'; c.beginPath(); c.arc(cx, cx, cx, 0, 7); c.fill()
    c.fillStyle = '#FFE9BE'; c.beginPath(); c.arc(cx, cx, cx - 10, 0, 7); c.fill()
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2
      c.fillStyle = i % 2 ? '#FFA62B' : '#FF9A1A'
      c.beginPath(); c.moveTo(cx, cx); c.arc(cx, cx, cx - 18, a + 0.06, a + (Math.PI * 2) / 9 - 0.06); c.closePath(); c.fill()
    }
    c.fillStyle = '#FFE9BE'; c.beginPath(); c.arc(cx, cx, 7, 0, 7); c.fill()
  })
