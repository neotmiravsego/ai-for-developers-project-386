import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'

export function loadFixture(fixture: 'empty' | 'catalog'): void {
  const databasePath = process.env.E2E_DB_PATH
  if (!databasePath) {
    throw new Error('E2E_DB_PATH is required')
  }
  execFileSync(
    'go',
    ['run', './cmd/testfixture', '-db', databasePath, '-fixture', fixture],
    {
      cwd: resolve(import.meta.dirname, '../backend'),
      stdio: 'pipe',
    },
  )
}
