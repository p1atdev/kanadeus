import path from 'node:path'
const file = path.resolve('dist', process.platform === 'win32' ? 'kanadeus.exe' : 'kanadeus')
const child = Bun.spawn([file, '--open'], { stdin: 'inherit', stdout: 'inherit', stderr: 'inherit' })
process.exitCode = await child.exited
