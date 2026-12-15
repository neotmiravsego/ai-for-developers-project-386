import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const packageDirectory = dirname(fileURLToPath(import.meta.url))
const runDirectory = mkdtempSync(join(tmpdir(), 'calendar-e2e-'))
const executable = process.platform === 'win32' ? 'npx.cmd' : 'npx'

try {
  const result = spawnSync(
    executable,
    ['playwright', 'test', ...process.argv.slice(2)],
    {
      cwd: packageDirectory,
      env: {
        ...process.env,
        E2E_DB_PATH: join(runDirectory, 'calendar.db'),
      },
      stdio: 'inherit',
    },
  )
  if (result.error) {
    throw result.error
  }
  process.exitCode = result.status ?? 1
} finally {
  rmSync(runDirectory, { recursive: true, force: true })
}
