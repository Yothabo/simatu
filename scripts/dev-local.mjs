import { spawn } from 'node:child_process'
import { join } from 'node:path'

const processes = []
let shuttingDown = false

function stopAll(exitCode = 0) {
  if (shuttingDown) return
  shuttingDown = true

  for (const child of processes) {
    if (child.exitCode === null && child.signalCode === null) {
      child.kill('SIGTERM')
    }
  }

  const forceStop = setTimeout(() => {
    for (const child of processes) {
      if (child.exitCode === null && child.signalCode === null) {
        child.kill('SIGKILL')
      }
    }
  }, 5000)
  forceStop.unref()

  process.exitCode = exitCode
}

function start(label, command, args) {
  console.log(`[dev:local] Starting ${label}: ${command} ${args.join(' ')}`)

  const child = spawn(command, args, {
    cwd: process.cwd(),
    env: process.env,
    stdio: 'inherit',
  })

  processes.push(child)

  child.once('error', (error) => {
    console.error(`[dev:local] ${label} failed to start:`, error)
    stopAll(1)
  })

  child.once('exit', (code, signal) => {
    if (shuttingDown) return

    if (signal) {
      console.error(`[dev:local] ${label} stopped by ${signal}`)
    } else if (code !== 0) {
      console.error(`[dev:local] ${label} exited with code ${code}`)
    } else {
      console.log(`[dev:local] ${label} stopped`)
    }

    stopAll(code ?? 1)
  })

  return child
}

process.once('SIGINT', () => stopAll(130))
process.once('SIGTERM', () => stopAll(143))

console.log('[dev:local] Frontend: http://127.0.0.1:5173')
console.log('[dev:local] Vercel API runtime: http://127.0.0.1:3000')
console.log('[dev:local] Press Ctrl+C to stop both processes.')

start('Vercel API runtime', 'npx', [
  '--yes',
  'vercel',
  'dev',
  '--listen',
  '3000',
])

start('Vite frontend', process.execPath, [
  join(process.cwd(), 'node_modules', 'vite', 'bin', 'vite.js'),
  '--host',
  '127.0.0.1',
  '--port',
  '5173',
  '--strictPort',
])
