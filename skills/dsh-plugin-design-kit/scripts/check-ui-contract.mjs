#!/usr/bin/env node
/**
 * Static UI design contract checker for DSH workbench plugins.
 *
 * Usage:
 *   node scripts/check-ui-contract.mjs --plugin plugins/workbench-memory [--plugin plugins/workbench-knowledge] [--json]
 *   node scripts/check-ui-contract.mjs --plugin plugins/<name> --shared-dir <repo>/shared/workbench-ui/client
 *
 * Rules (see references/plugin-design-spec.md):
 *  - no native select/option/input/textarea/button tags in client TSX
 *  - no direct imports of official Button/Input/Modal/SegmentedControl/SelectField
 *  - no hardcoded hex/rgb/hsl colors in plugin TSX/CSS
 *  - shared workbench UI layer is installed and used: acquireSharedStyle (single shared stylesheet) + PageShell/PageHeader/PageBody
 *  - no legacy header classes, no nkb-footer/nwm-footer, no iframe
 */
import { readdir, readFile, stat } from 'node:fs/promises'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const BANNED_NATIVE = /<(select|option|input|textarea|button)(?=[\s>/])/g
const BANNED_CREATE = /createElement\(\s*['"](select|option|input|textarea|button)['"]\s*[,)]/g
const BANNED_OFFICIAL = ['Button', 'Input', 'Modal', 'SegmentedControl', 'SelectField']
const BANNED_HEADER_CLASS = /\.(nkb-header|wb-header|nwm-page-head)\b/g
const BANNED_HEADER_JSX = /className=["'`][^"'`]*\b(nkb-header|wb-header|nwm-page-head)\b/g
const FOOTER = /\b(?:nkb|nwm)-footer\b/g
const IFRAME = /<iframe[\s>]|createElement\(\s*['"]iframe['"]\s*[,)]/gi
const HEX = /#[0-9a-fA-F]{3,8}\b/g
const RGB = /\b(?:rgba?|hsla?)\(/g

function lineOf(text, index) {
  let line = 1
  for (let i = 0; i < index && i < text.length; i += 1) if (text.charCodeAt(i) === 10) line += 1
  return line
}

function stripCommentsKeepLines(text, cssOnly) {
  let out = text.replace(/\/\*[\s\S]*?\*\//g, (match) => match.replace(/[^\n]/g, ' '))
  if (!cssOnly) {
    // Remove // comments unless preceded by a colon (keeps http:// inside strings intact).
    out = out.replace(/(^|[^:])\/\/[^\n]*/g, (match, prefix) => prefix + ' '.repeat(match.length - prefix.length))
  }
  return out
}

function pushMatches(errors, file, text, regex, rule) {
  regex.lastIndex = 0
  let match
  const seen = new Set()
  while ((match = regex.exec(text)) !== null) {
    const line = lineOf(text, match.index)
    const key = `${line}:${match[0]}`
    if (seen.has(key)) continue
    seen.add(key)
    errors.push(`${file}:${line}: ${rule} (found "${match[0].slice(0, 60)}")`)
    if (match.index === regex.lastIndex) regex.lastIndex += 1
  }
}

async function walk(dir) {
  const out = []
  const entries = await readdir(dir, { withFileTypes: true })
  for (const entry of entries) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue
    const full = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...await walk(full))
    else if (entry.isFile()) out.push(full)
  }
  return out
}

async function exists(path) {
  try { await stat(path); return true } catch { return false }
}

/**
 * @param {{ pluginDir: string, sharedDir?: string }} input
 * @returns {Promise<{ plugin: string, ok: boolean, errors: string[], warnings: string[], files: string[] }>}
 */
export async function checkPluginUi({ pluginDir, sharedDir }) {
  const plugin = resolve(pluginDir)
  const errors = []
  const warnings = []
  const files = []
  const display = (path) => relative(plugin, path).replaceAll('\\', '/')

  if (!(await exists(plugin))) {
    return { plugin, ok: false, errors: [`Plugin directory does not exist: ${plugin}`], warnings, files }
  }
  const clientDir = join(plugin, 'src', 'client')
  if (!(await exists(clientDir))) {
    return { plugin, ok: false, errors: [`Missing client source directory: ${display(clientDir)}`], warnings, files }
  }

  // ---- shared layer presence ----
  const shared = resolve(sharedDir ?? join(plugin, '..', '..', 'shared', 'workbench-ui', 'client'))
  const sharedUiPath = join(shared, 'ui.tsx')
  const sharedCssPath = join(shared, 'tokens.css')
  const sharedApiPath = join(shared, 'api.ts')
  for (const required of [sharedUiPath, sharedCssPath, sharedApiPath]) {
    if (!(await exists(required))) {
      errors.push(`Shared UI layer missing: ${required} (run scripts/install-shared-ui.mjs with the repo root, or pass --shared-dir)`)
    }
  }
  if (errors.length === 0) {
    const [sharedUi, sharedCss, sharedApi] = await Promise.all([
      readFile(sharedUiPath, 'utf8'),
      readFile(sharedCssPath, 'utf8'),
      readFile(sharedApiPath, 'utf8'),
    ])
    for (const exportName of ['PageShell', 'PageHeader', 'PageBody', 'Select', 'SideSheet', 'SHARED_CSS', 'acquireSharedStyle']) {
      if (!new RegExp(`export (function|const) ${exportName}\\b`).test(sharedUi)) {
        errors.push(`Shared ui.tsx is missing export ${exportName} (incompatible or partial shared layer: ${shared})`)
      }
    }
    if (!sharedUi.includes('data-workbench-ui-shared')) {
      errors.push('Shared ui.tsx is missing acquireSharedStyle() DOM singleton markers (data-workbench-ui-shared / data-refs)')
    }
    if (!sharedUi.includes('role="listbox"') || !sharedUi.includes('data-wb-option={option.value}')) {
      errors.push('Shared ui.tsx does not look like the v3 custom Select (role="listbox" / data-wb-option missing)')
    }
    if (!sharedCss.includes('--wb-topbar-h: 64px')) errors.push('Shared tokens.css is missing --wb-topbar-h: 64px (not the v3 shared layer)')
    if (!sharedApi.includes('createApiClient')) errors.push('Shared api.ts is missing createApiClient')
  }

  // ---- collect plugin files ----
  const allFiles = await walk(clientDir)
  const tsxFiles = allFiles.filter((path) => path.endsWith('.tsx'))
  const tsFiles = allFiles.filter((path) => path.endsWith('.ts') || path.endsWith('.tsx'))
  const cssFiles = allFiles.filter((path) => path.endsWith('.css'))
  files.push(...tsxFiles, ...cssFiles)

  if (tsxFiles.length === 0) errors.push('No .tsx files under src/client')

  let referencesSharedImport = false
  const combinedTsx = []
  const combinedCss = []

  for (const file of tsxFiles) {
    const rel = display(file)
    const raw = await readFile(file, 'utf8')
    const code = stripCommentsKeepLines(raw, false)
    combinedTsx.push(code)

    if (/shared\/workbench-ui\/client\/ui/.test(code)) referencesSharedImport = true
    pushMatches(errors, rel, code, BANNED_NATIVE, 'native form/button tag is forbidden in page TSX; use shared components or Pressable')
    pushMatches(errors, rel, code, BANNED_CREATE, 'native form/button created via createElement is forbidden in page TSX')
    pushMatches(errors, rel, code, FOOTER, 'legacy page footer hook/class is forbidden')
    pushMatches(errors, rel, code, IFRAME, 'iframe is forbidden')
    pushMatches(errors, rel, code, BANNED_HEADER_JSX, 'legacy custom header class is forbidden; use PageHeader')
    pushMatches(errors, rel, code, HEX, 'hardcoded hex color is forbidden in plugin TSX; use --wb-* / --dsw-alias-* tokens')
    pushMatches(errors, rel, code, RGB, 'hardcoded rgb/hsl color is forbidden in plugin TSX; use tokens')

    // official primitives import bans
    const blocks = [...code.matchAll(/import\s*\{([\s\S]*?)\}\s*from\s*['"]@deepseek-ai\/dsh-client-ui-primitives['"]/g)]
    for (const block of blocks) {
      const names = block[1].replace(/\bas\s+\w+/g, '').split(/[\s,]+/).filter(Boolean)
      for (const banned of BANNED_OFFICIAL) {
        if (names.includes(banned)) {
          errors.push(`${rel}: directly imports official ${banned}; use the shared workbench-ui component instead`)
        }
      }
    }
  }

  // Some plugins keep UI helpers in .ts files (no JSX tags, but colors / footer / iframe strings can still slip in).
  for (const file of tsFiles.filter((path) => path.endsWith('.ts'))) {
    const rel = display(file)
    const code = stripCommentsKeepLines(await readFile(file, 'utf8'), false)
    pushMatches(errors, rel, code, FOOTER, 'legacy page footer hook/class is forbidden')
    pushMatches(errors, rel, code, IFRAME, 'iframe is forbidden')
    pushMatches(errors, rel, code, HEX, 'hardcoded hex color is forbidden in plugin TS')
    pushMatches(errors, rel, code, RGB, 'hardcoded rgb/hsl color is forbidden in plugin TS')
  }

  for (const file of cssFiles) {
    const rel = display(file)
    const code = stripCommentsKeepLines(await readFile(file, 'utf8'), true)
    combinedCss.push(code)
    pushMatches(errors, rel, code, FOOTER, 'legacy page footer class is forbidden')
    pushMatches(errors, rel, code, BANNED_HEADER_CLASS, 'legacy custom header class is forbidden; use PageHeader')
    pushMatches(errors, rel, code, HEX, 'hardcoded hex color is forbidden in plugin CSS; use --wb-* / --dsw-alias-* tokens')
    pushMatches(errors, rel, code, RGB, 'hardcoded rgb/hsl color is forbidden in plugin CSS; use tokens')
  }

  // ---- shared layer usage ----
  const allTsx = combinedTsx.join('\n')
  const allTs = (await Promise.all(tsFiles.map(async (file) => stripCommentsKeepLines(await readFile(file, 'utf8'), false)))).join('\n')
  if (!referencesSharedImport) {
    errors.push('Client sources do not import shared/workbench-ui/client/ui')
  }
  for (const component of ['PageShell', 'PageHeader', 'PageBody']) {
    if (!new RegExp(`\\b${component}\\b`).test(allTsx)) errors.push(`Client TSX never uses shared ${component}`)
  }
  if (!/\bacquireSharedStyle\b/.test(allTs)) {
    errors.push('Client sources never call acquireSharedStyle(); shared styles must be acquired once before appending plugin CSS')
  }
  if (/\bSHARED_CSS\b/.test(allTs)) {
    errors.push('Client sources still reference SHARED_CSS; use acquireSharedStyle() so each plugin does not re-inject the shared stylesheet (later plugins would override earlier plugins\' CSS)')
  }
  if (/\bSelectField\b/.test(allTs)) {
    errors.push('Legacy SelectField is removed in UI v3; use the shared Select combobox')
  }
  // Old page tab / frame classes are a warning only (they may legitimately appear in comments/unused CSS).
  if (/\.nwm-frame\b|\.nkb-frame\b/.test(combinedCss.join('\n'))) {
    warnings.push('Legacy narrow frame CSS (.nwm-frame / .nkb-frame) still present; remove it if unused')
  }

  return { plugin, ok: errors.length === 0, errors, warnings, files: files.map(display) }
}

export function usage() {
  return `Check a DSH workbench plugin UI against the design contract.

Usage:
  node scripts/check-ui-contract.mjs --plugin <pluginDir> [--plugin <pluginDir> ...] [options]

Options:
  --plugin <dir>       Plugin directory (e.g. plugins/workbench-memory). Repeatable.
  --shared-dir <dir>   Override shared/workbench-ui/client location (default: <plugin>/../../shared/workbench-ui/client)
  --json               Print machine-readable JSON
  --help, -h           Show this help
`
}

async function main() {
  const args = process.argv.slice(2)
  const plugins = []
  let sharedDir
  let json = false
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i]
    if (arg === '--plugin' || arg === '-p') { plugins.push(args[i + 1]); i += 1 }
    else if (arg === '--shared-dir') { sharedDir = args[i + 1]; i += 1 }
    else if (arg === '--json') json = true
    else if (arg === '--help' || arg === '-h') { console.log(usage()); return }
    else if (arg.startsWith('-')) { console.error(`Unknown option: ${arg}\n\n${usage()}`); process.exitCode = 2; return }
    else plugins.push(arg)
  }
  if (plugins.length === 0 || plugins.some((item) => !item)) {
    console.error(usage())
    process.exitCode = 2
    return
  }
  const results = []
  for (const plugin of plugins) {
    results.push(await checkPluginUi({ pluginDir: plugin, sharedDir }))
  }
  if (json) {
    console.log(JSON.stringify({ ok: results.every((item) => item.ok), results }, null, 2))
  } else {
    for (const result of results) {
      console.log(`\n${result.ok ? 'PASS' : 'FAIL'} ${result.plugin}`)
      for (const file of result.files) console.log(`  file ${file}`)
      for (const warning of result.warnings) console.log(`  warn ${warning}`)
      for (const error of result.errors) console.log(`  error ${error}`)
    }
    const passed = results.filter((item) => item.ok).length
    console.log(`\n${passed}/${results.length} plugin(s) passed the UI design contract`)
  }
  if (!results.every((item) => item.ok)) process.exitCode = 1
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main()
}
