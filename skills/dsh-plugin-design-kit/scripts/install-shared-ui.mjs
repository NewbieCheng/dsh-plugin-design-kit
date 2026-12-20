#!/usr/bin/env node
/**
 * Install the shared workbench UI layer (`tokens.css`, `ui.tsx`, `api.ts`)
 * into a target repository at `shared/workbench-ui/client/`.
 *
 * Usage:
 *   node scripts/install-shared-ui.mjs [targetRepoRoot] [--force] [--dry-run]
 *
 * - Refuses to overwrite a locally modified shared layer unless `--force`.
 * - Idempotent: identical files are reported as unchanged.
 * - No dependencies; Node 18+.
 */
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const FILES = ['tokens.css', 'ui.tsx', 'api.ts']

export function parseArgs(argv) {
  const options = { targetRoot: null, force: false, dryRun: false, help: false }
  for (const arg of argv) {
    if (arg === '--force' || arg === '-f') options.force = true
    else if (arg === '--dry-run') options.dryRun = true
    else if (arg === '--help' || arg === '-h') options.help = true
    else if (arg.startsWith('-')) throw new Error(`Unknown option: ${arg}`)
    else if (options.targetRoot === null) options.targetRoot = arg
    else throw new Error(`Unexpected extra argument: ${arg}`)
  }
  return options
}

export function usage() {
  return `Install the shared workbench UI layer into a plugin repository.

Usage:
  node scripts/install-shared-ui.mjs [targetRepoRoot] [--force] [--dry-run]

Arguments:
  targetRepoRoot   Repository root that should contain shared/workbench-ui/client (default: cwd)

Options:
  --force, -f      Overwrite existing shared/workbench-ui/client files that differ
  --dry-run        Print the plan without writing files
  --help, -h       Show this help

Files installed:
  tokens.css  — No996 workbench semantic tokens and shared CSS classes
  ui.tsx      — PageShell/PageHeader/PageBody, buttons, forms, custom Select, dialogs, SideSheet, ...
  api.ts      — createApiClient, ApiError, describeWorkbenchError, ...
`
}

async function exists(path) {
  try { await stat(path); return true } catch { return false }
}

/**
 * @param {{ targetRoot: string, force?: boolean, dryRun?: boolean, sourceDir?: string }} input
 */
export async function installSharedUi({ targetRoot, force = false, dryRun = false, sourceDir }) {
  const scriptDir = dirname(fileURLToPath(import.meta.url))
  const from = resolve(sourceDir ?? join(scriptDir, '..', 'assets', 'shared-workbench-ui'))
  const root = resolve(targetRoot ?? process.cwd())
  const to = join(root, 'shared', 'workbench-ui', 'client')

  if (!(await exists(root))) throw new Error(`Target repository root does not exist: ${root}`)
  const rootStat = await stat(root)
  if (!rootStat.isDirectory()) throw new Error(`Target repository root is not a directory: ${root}`)

  for (const file of FILES) {
    if (!(await exists(join(from, file)))) throw new Error(`Kit asset is missing: ${join(from, file)}`)
  }

  const actions = []
  const conflicts = []
  for (const file of FILES) {
    const src = join(from, file)
    const dst = join(to, file)
    const next = await readFile(src, 'utf8')
    if (await exists(dst)) {
      const current = await readFile(dst, 'utf8')
      if (current === next) {
        actions.push({ file, action: 'unchanged' })
      } else if (!force) {
        actions.push({ file, action: 'conflict' })
        conflicts.push(file)
      } else {
        actions.push({ file, action: dryRun ? 'would-overwrite' : 'overwrite' })
        if (!dryRun) await writeFile(dst, next, 'utf8')
      }
    } else {
      actions.push({ file, action: dryRun ? 'would-copy' : 'copy' })
      if (!dryRun) {
        await mkdir(to, { recursive: true })
        await writeFile(dst, next, 'utf8')
      }
    }
  }

  return { from, to, actions, conflicts, conflict: conflicts.length > 0, dryRun }
}

function formatReport(result) {
  const lines = []
  lines.push(`Shared workbench UI: ${result.from}`)
  lines.push(`Target: ${result.to}`)
  for (const item of result.actions) lines.push(`  ${item.action.padEnd(14)} ${item.file}`)
  if (result.conflicts.length > 0) {
    lines.push('')
    lines.push(`Refusing to overwrite modified shared file(s): ${result.conflicts.join(', ')}.`)
    lines.push('Review the diff, or rerun with --force if you intend to replace them with the kit version.')
  } else if (result.dryRun) {
    lines.push('')
    lines.push('Dry run only — no files were written.')
  } else if (result.actions.some((item) => item.action === 'copy' || item.action === 'overwrite')) {
    lines.push('')
    lines.push('Next steps:')
    lines.push("  import { acquireSharedStyle, PageShell, PageHeader, PageBody } from '../../../../shared/workbench-ui/client/ui'")
    lines.push("  import css from './styles.css' // load as text in your build")
    lines.push('  // inside ctx.effect: const releaseShared = acquireSharedStyle(); style.textContent = css; append style; cleanup: style.remove(); releaseShared()')
  }
  return lines.join('\n')
}

async function main() {
  let options
  try {
    options = parseArgs(process.argv.slice(2))
  } catch (error) {
    console.error(String(error.message ?? error))
    console.error('')
    console.error(usage())
    process.exitCode = 2
    return
  }
  if (options.help) {
    console.log(usage())
    return
  }
  try {
    const result = await installSharedUi({ targetRoot: options.targetRoot ?? process.cwd(), force: options.force, dryRun: options.dryRun })
    console.log(formatReport(result))
    if (result.conflict) process.exitCode = 1
  } catch (error) {
    console.error(`install-shared-ui: ${error.message ?? error}`)
    process.exitCode = 1
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main()
}
