// Starts the read-only API (when it is not already listening) and the Vite dev server together.
import { spawn } from 'node:child_process'
import net from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const backend = path.resolve(here, '../../backend/src/SkyCinemas.Api')
const apiPort = 5192
const children = []

function listening(port) {
  return new Promise((resolve) => {
    const socket = net.connect({ port, host: '127.0.0.1' })
    socket.once('connect', () => (socket.destroy(), resolve(true)))
    socket.once('error', () => resolve(false))
  })
}

function run(name, command, args, options) {
  const child = spawn(command, args, { stdio: 'inherit', shell: process.platform === 'win32' && command === 'npx', ...options })
  child.on('exit', (code) => {
    console.log(`[${name}] exited (${code})`)
    if (name === 'web') shutdown(code ?? 0)
  })
  children.push(child)
}

function shutdown(code = 0) {
  for (const child of children) child.kill()
  process.exit(code)
}
process.on('SIGINT', () => shutdown())
process.on('SIGTERM', () => shutdown())

if (await listening(apiPort)) {
  console.log(`[api] already running on port ${apiPort}`)
} else {
  console.log('[api] starting (read-only movie endpoints)…')
  run('api', 'dotnet', ['run', '--project', backend, '--launch-profile', 'http'])
}
run('web', 'npx', ['vite'], { cwd: path.resolve(here, '..') })
