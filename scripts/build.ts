// Draws the profile banner and tiles into assets/. Run: bun scripts/build.ts
// experience.png shows the Experience section of the portfolio. The other pictures come from ../portfolio,
// and the NASA land map from ../globe-landing. Needs ffmpeg.
import { $ } from 'bun'

const root = import.meta.dir + '/..', media = root + '/../portfolio/public'
const water = root + '/../globe-landing/public/textures/earth-water-high.webp'
const font = Buffer.from(await Bun.file(media + '/media/space-grotesk.woff2').arrayBuffer()).toString('base64')

const C = { back: '#0f1513', panel: '#1a2320', ink: '#e9eeeb', grey: '#a5b0aa', land: '#7fe0b0', sea: '#1d4f42', star: '#55645d' }
const face = `@font-face{font-family:SG;src:url(data:font/woff2;base64,${font}) format("woff2");font-weight:300 700}text{font-family:SG,system-ui,sans-serif}`
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
const save = async (name: string, svg: string) => { await Bun.write(`${root}/assets/${name}.svg`, svg); console.log(name, Math.round(svg.length / 1024) + ' KB') }

// ---- the pixel Earth: a still sea, a strip of land frames that steps sideways, and still shading on top
const D = 48, FRAMES = 144, SECONDS = 36, MW = 512, MH = 256, TILT = 0.3
const map = new Uint8Array(await $`ffmpeg -v error -i ${water} -vf scale=${MW}:${MH}:flags=area,format=gray -f rawvideo -`.quiet().arrayBuffer())
const cells = (test: (x: number, y: number) => boolean, dx = 0) => {
  let d = ''
  for (let y = 0; y < D; y++) for (let x = 0; x < D; x++) if (test(x, y)) {
    let n = 1; while (x + n < D && test(x + n, y)) n++
    d += `M${x + dx} ${y}h${n}v1h-${n}z`; x += n
  }
  return d
}
const at = (x: number, y: number) => {
  const X = (x + .5) / D * 2 - 1, Y = 1 - (y + .5) / D * 2, r = X * X + Y * Y
  return r > 1 ? null : { X, Y, Z: Math.sqrt(1 - r) }
}
const start = -50 // degrees of longitude facing us in the first frame, which is also the still version
const land = (f: number) => (x: number, y: number) => {
  const p = at(x, y); if (!p) return false
  const a = p.X * Math.cos(TILT) - p.Y * Math.sin(TILT), b = p.X * Math.sin(TILT) + p.Y * Math.cos(TILT)
  const c = b * Math.cos(.25) + p.Z * Math.sin(.25), z = p.Z * Math.cos(.25) - b * Math.sin(.25)
  const lon = Math.atan2(a, z) * 180 / Math.PI + start - f / FRAMES * 360, lat = Math.asin(c) * 180 / Math.PI
  const u = Math.floor(((lon + 180) / 360 % 1 + 1) % 1 * MW), v = Math.min(MH - 1, Math.floor((90 - lat) / 180 * MH))
  return map[v * MW + u] < 128
}
const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const level = (x: number, y: number) => {
  const p = at(x, y); if (!p) return 0
  const light = p.X * -.55 + p.Y * .5 + p.Z * .67
  return Math.max(0, Math.min(4, Math.floor((.72 - light) * 4 + bayer[y % 4 * 4 + x % 4] / 16)))
}
let strip = ''
for (let f = 0; f < FRAMES; f++) strip += cells(land(f), f * D)
const shade = [1, 2, 3, 4].map(n => `<path fill="${C.back}" fill-opacity="${[.22, .45, .66, .84][n - 1]}" d="${cells((x, y) => level(x, y) === n)}"/>`).join('')
const earth = (x: number, y: number, size: number, still: boolean) => `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 ${D} ${D}" shape-rendering="crispEdges"><path fill="${C.sea}" d="${cells((a, b) => !!at(a, b))}"/><path class="turn" fill="${C.land}" d="${still ? cells(land(0)) : strip}"/>${shade}</svg>`
const turn = `.turn{animation:t ${SECONDS}s steps(${FRAMES}) infinite}@keyframes t{to{transform:translateX(-${FRAMES * D}px)}}`

let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647
// textRight, textTop, textBottom: the box kept clear of stars
const stars = (w: number, h: number, n: number, [r, t, b]: number[]) => Array.from({ length: n }, () => [Math.floor(rnd() * w / 6) * 6, Math.floor(rnd() * h / 6) * 6])
  .filter(([x, y]) => x > r || y < t || y > b).map(([x, y]) => `<rect x="${x}" y="${y}" width="3" height="3"/>`).join('')
const tools = 'Drupal, WordPress, Webflow and JS frameworks'
const banner = (w: number, h: number, body: string, sky: string, still: boolean) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="Alan Yurisevic. ${tools}."><style>${face}${still ? '' : turn}</style><clipPath id="r"><rect width="${w}" height="${h}" rx="18"/></clipPath><g clip-path="url(#r)"><rect width="${w}" height="${h}" fill="${C.back}"/><g fill="${C.star}">${sky}</g>${body}</g></svg>`
const wideSky = stars(1200, 340, 60, [830, 90, 260]), smallSky = stars(700, 420, 44, [470, 60, 408])
// the README serves the -still pair to anyone who asks for reduced motion
for (const still of [false, true]) {
  const end = still ? '-still' : ''
  await save('banner' + end, banner(1200, 340, `${earth(846, 26, 288, still)}<text x="56" y="184" font-size="104" font-weight="500" letter-spacing="-5" fill="${C.ink}">Alan Yurisevic</text><text x="60" y="240" font-size="30" fill="${C.grey}">${tools}</text>`, wideSky, still))
  await save('banner-small' + end, banner(700, 420, `${earth(456, 54, 336, still)}<text font-size="90" font-weight="500" letter-spacing="-4.3" fill="${C.ink}"><tspan x="36" y="136">Alan</tspan><tspan x="36" y="224">Yurisevic</tspan></text><text font-size="32" fill="${C.ink}"><tspan x="39" y="296">Drupal, WordPress,</tspan><tspan x="39" y="336">Webflow and</tspan><tspan x="39" y="376">JS frameworks</tspan></text>`, smallSky, still))
}

// ---- tiles: a picture over a name, with a larger-type version for phones
const pic = async (file: string, crop: string, from = media) => 'data:image/webp;base64,' + Buffer.from(await $`ffmpeg -v error -i ${from}/${file} -vf ${`crop=${crop},scale=1200:600:flags=lanczos`} -c:v libwebp -quality 82 -f webp -`.quiet().arrayBuffer()).toString('base64')
const image = (href: string, x = 0, extra = '') => `<image href="${href}" x="${x}" width="600" height="300" ${extra}/>`
const tile = async (id: string, title: string, line: string, art: string) => {
  for (const small of [false, true]) {
    const h = small ? 396 : 404
    await save(id + (small ? '-small' : ''), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 614 ${h + 14}" role="img" aria-label="${title}: ${line}"><style>${face}</style><clipPath id="r"><rect width="600" height="${h}" rx="16"/></clipPath><g transform="translate(7 7)" clip-path="url(#r)"><rect width="600" height="${h}" fill="${C.panel}"/>${art}`
      + (small ? `<text x="26" y="366" font-size="54" font-weight="500" letter-spacing="-1.6" fill="${C.ink}">${esc(title)}</text>`
        : `<text x="24" y="346" font-size="32" font-weight="500" letter-spacing="-.8" fill="${C.ink}">${esc(title)}</text><text x="24" y="379" font-size="20.5" fill="${C.grey}">${esc(line)}</text>`) + `</g></svg>`)
  }
}
await tile('globe-journey', 'Globe Journey', 'A scroll-driven 3D Earth', image(await pic('media/globe-1.webp', '2304:1152:0:120')))
await tile('pixel-portfolio', 'Pixel Portfolio', 'Pixel art, drawn entirely in code', image(await pic('media/quest.webp', '2160:1080:680:180')))
await tile('group-vote', 'Group Vote', 'Vote together from any phone', image(await pic('media/vote.webp', '1656:828:324:170')))
await tile('portfolio', 'Portfolio', 'React, TypeScript, Vite and GSAP', image(await pic('experience.png', '1200:600:0:0', import.meta.dir)))
