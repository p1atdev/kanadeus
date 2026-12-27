import fs from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'

// Write beside the destination. On Windows, a short-lived file lock can
// prevent replacement. Never remove the last good file to make room.
export async function write(file: string, content: string | Uint8Array) {
  const temp = file + '.tmp-' + crypto.randomUUID()
  const handle = await fs.open(temp, 'wx')
  try {
    try {
      await handle.writeFile(content)
      await handle.sync()
    } finally {
      await handle.close()
    }
    for (let attempt = 0; ; attempt++) {
      try {
        return await fs.rename(temp, file)
      } catch (error) {
        if (attempt === 4 || !['EPERM', 'EACCES', 'EBUSY'].includes(error.code)) throw error
        await delay(20 * (attempt + 1))
      }
    }
  } catch (error) {
    await fs.unlink(temp).catch(() => {})
    throw error
  }
}
