import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const patchPath = fileURLToPath(new URL('./win-symlink-patch.cjs', import.meta.url)).replace(/\\/g, '/')
const env = { ...process.env }

if (process.platform === 'win32') {
  const requireOption = `--require="${patchPath}"`
  env.NODE_OPTIONS = env.NODE_OPTIONS ? `${env.NODE_OPTIONS} ${requireOption}` : requireOption
}

let vcPath
try {
  vcPath = join(dirname(require.resolve('vercel/package.json')), 'dist/vc.js')
} catch {
  console.error('Falta la CLI de Vercel. Ejecutá `npm install` y volvé a intentar.')
  process.exit(1)
}

const child = spawn(process.execPath, [vcPath, 'dev', ...process.argv.slice(2)], {
  stdio: 'inherit',
  env,
})

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal)
    return
  }
  process.exit(code ?? 0)
})

child.on('error', (error) => {
  console.error('No se pudo iniciar Vercel dev:', error)
  process.exit(1)
})
