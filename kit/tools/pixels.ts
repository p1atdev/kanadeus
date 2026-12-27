// Preserve unpremultiplied samples. This is the studio's RGB/RGBA cutout codec.
import z from 'node:zlib'
import { pngSize } from '../src/rig.js'
const header = Buffer.from('89504e470d0a1a0a', 'hex')
export function decode(b: Buffer, W: number, H: number) {
  const [w, h] = pngSize(new DataView(b.buffer, b.byteOffset, b.length), 1)
  if (w !== W || h !== H) throw Error('Every registered layer must match the source canvas.')
  if (b[24] !== 8 || ![6, 2].includes(b[25]) || b[26] || b[27] || b[28])
    throw Error('Supply 8-bit non-interlaced RGB or RGBA PNGs.')
  const blocks: Buffer[] = []
  let end = false
  for (let i = 8; i < b.length;) {
    const n = b.readUInt32BE(i),
      type = b.toString('ascii', i + 4, i + 8)
    if (i + n + 12 > b.length || z.crc32(b.subarray(i + 4, i + n + 8)) !== b.readUInt32BE(i + n + 8))
      throw Error('Corrupt PNG chunk.')
    if (type === 'IDAT') blocks.push(b.subarray(i + 8, i + 8 + n))
    if (['tRNS', 'acTL'].includes(type)) throw Error('Convert the source to a static RGBA PNG first.')
    i += 12 + n
    if (type === 'IEND') {
      end = true
      break
    }
  }
  if (!end || !blocks.length) throw Error('Incomplete PNG.')
  const N = W * H,
    c = b[25] === 6 ? 4 : 3,
    len = N * c + H
  const d = z.inflateSync(Buffer.concat(blocks), { maxOutputLength: len }),
    u = Buffer.alloc(N * 4, 255)
  if (d.length !== len) throw Error('Incomplete pixel data.')
  let p = 0
  for (let y = 0; y < H; y++) {
    const f = d[p++]
    for (let x = 0; x < W; x++)
      for (let k = 0; k < c; k++) {
        const i = (y * W + x) * 4 + k,
          a = x ? u[i - 4] : 0,
          t = y ? u[i - W * 4] : 0,
          g = x && y ? u[i - W * 4 - 4] : 0
        let v = d[p++]
        if (f === 1) v += a
        else if (f === 2) v += t
        else if (f === 3) v += (a + t) >> 1
        else if (f === 4) {
          let l = Math.abs(t - g),
            m = Math.abs(a - g),
            r = Math.abs(a + t - 2 * g)
          v += l <= m && l <= r ? a : m <= r ? t : g
        } else if (f) throw Error('filter')
        u[i] = v
      }
  }
  return new Uint32Array(u.buffer, u.byteOffset, N)
}
function chunk(type: string, data = Buffer.alloc(0)) {
  const b = Buffer.alloc(data.length + 12)
  b.writeUInt32BE(data.length)
  b.write(type, 4)
  data.copy(b, 8)
  b.writeUInt32BE(z.crc32(b.subarray(4, -4)), b.length - 4)
  return b
}

export function encode(W: number, H: number, d: Uint32Array) {
  const info = Buffer.alloc(13)
  info.writeUInt32BE(W)
  info.writeUInt32BE(H, 4)
  info[8] = 8
  info[9] = 6
  const rows = Buffer.alloc(W * H * 4 + H),
    b = Buffer.from(d.buffer, d.byteOffset, W * H * 4)
  for (let y = 0; y < H; y++) b.copy(rows, y * (4 * W + 1) + 1, y * 4 * W, (y + 1) * 4 * W)
  return Buffer.concat([
    header,
    chunk('IHDR', info),
    chunk('IDAT', z.deflateSync(rows, { level: 4 })),
    chunk('IEND'),
  ])
}
