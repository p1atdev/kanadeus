import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { library } from '../local/store.js'
import { write } from '../local/worker/write.js'
import { pathOK, deliveryFiles } from '../kit/src/studio.js'
import { initial } from '../src/project.js'

export async function checkStorage(dir) {
  const save = library(dir, {}, 'kanadeus')
  const id = crypto.randomUUID()
  const { version } = await save('save', { id, job: initial(), title: 'Shape', version: 0 })
  const renamed = await save('rename', { id, version, title: 'Blue' })
  assert.equal(renamed.version, version + 1)
  await assert.rejects(save('rename', { id, version, title: 'Stale' }), { status: 409 })
  await assert.rejects(save('save', { id, version, job: initial() }), { status: 409 })
  assert.equal((await save('open', { id })).record.title, 'Blue')

  // A failed replacement must never remove the existing destination or
  // leave the temporary copy of the client's data next to it.
  const target = path.join(dir, 'blocked')
  await fs.mkdir(target)
  await assert.rejects(write(target, 'cannot replace a directory'))
  assert.ok((await fs.stat(target)).isDirectory())
  assert.ok(!(await fs.readdir(dir)).some((file) => file.startsWith('blocked.tmp-')))

  for (const bad of ['work/CON.txt', 'a./b', 'aux', 'a?.txt', 'x/../y', 'x /z']) {
    assert.equal(pathOK(bad), false, bad)
  }
  assert.deepEqual(deliveryFiles('artist', { evidence: ['take/colour.layers.json', 'notes.md'] }), [
    'take/colour.layers.json',
  ])
  assert.throws(() => deliveryFiles('rigger', { evidence: ['notes.md', 'pose.iki'] }), /first/)
  assert.throws(() => deliveryFiles('one-shot', null, ['pose.layers.json', 'NUL.iki']))
  console.log('PASS · stale edits rejected, failed writes cleaned up and portable evidence enforced')
}
