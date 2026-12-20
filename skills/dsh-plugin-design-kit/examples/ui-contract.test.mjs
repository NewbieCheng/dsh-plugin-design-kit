/**
 * Template: UI v3 design contract test for a plugin repo.
 *
 * Copy to tests/local/rework/<name>-ui-contract.test.mjs and edit PLUGINS.
 * Run: node --experimental-strip-types --test tests/local/rework/<name>-ui-contract.test.mjs
 *
 * Complements scripts/check-ui-contract.mjs with repo-specific hook assertions.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..', '..', '..')

// ---- configure your plugins here -------------------------------------------------
const PLUGINS = [
  {
    name: 'example',
    dir: join(root, 'plugins', 'workbench-example'),
    // data hooks that must survive in source/build (add your E2E-critical hooks)
    hooks: ['data-workbench-example-panel', 'data-example-tab', 'data-example-field', 'data-example-action'],
    // style files to scan for hardcoded colors
    css: ['src/client/styles.css'],
  },
]
// ---------------------------------------------------------------------------------

const stripTsComments = (text) => text
  .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
  .replace(/(^|[^:])\/\/[^\n]*/g, (m, p) => p + ' '.repeat(m.length - p.length))

async function readPlugin(plugin) {
  const clientDir = join(plugin.dir, 'src', 'client')
  const entries = await readdir(clientDir, { withFileTypes: true })
  const tsx = entries.filter((e) => e.isFile() && e.name.endsWith('.tsx')).map((e) => join(clientDir, e.name))
  const ts = entries.filter((e) => e.isFile() && (e.name.endsWith('.ts') || e.name.endsWith('.tsx'))).map((e) => join(clientDir, e.name))
  const sources = {}
  for (const file of [...tsx, ...ts]) sources[file] = await readFile(file, 'utf8')
  const css = {}
  for (const rel of plugin.css) css[rel] = await readFile(join(plugin.dir, rel), 'utf8')
  let built = ''
  try { built = await readFile(join(plugin.dir, 'lib', 'client.js'), 'utf8') } catch { /* optional in scaffold stage */ }
  return { tsx, ts, sources, css, built }
}

function decodeEscapes(text) {
  return text
    .replace(/\\u\{([0-9a-fA-F]+)\}/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
}

test('shared workbench-ui v3 layer is installed', async () => {
  const ui = await readFile(join(root, 'shared', 'workbench-ui', 'client', 'ui.tsx'), 'utf8')
  const css = await readFile(join(root, 'shared', 'workbench-ui', 'client', 'tokens.css'), 'utf8')
  assert.ok(ui.includes('export function PageShell') && ui.includes('export function PageHeader') && ui.includes('export function PageBody'))
  assert.ok(ui.includes('role="listbox"') && ui.includes('data-wb-option={option.value}'), 'v3 custom Select present')
  assert.ok(css.includes('--wb-topbar-h: 64px') && css.includes('--dsw-alias-brand-primary'), 'v3 shared tokens present')
  assert.equal(/<select[\s>]/.test(ui), false, 'shared layer has no native select')
})

for (const plugin of PLUGINS) {
  test(`${plugin.name}: shared shell, no native controls / raw colors / footer / iframe`, async () => {
    const data = await readPlugin(plugin)
    const tsxText = Object.entries(data.sources).filter(([file]) => file.endsWith('.tsx')).map(([, text]) => stripTsComments(text)).join('\n')
    const allTsText = Object.values(data.sources).map((text) => stripTsComments(text)).join('\n')
    const cssText = Object.values(data.css).join('\n')

    assert.equal(/<(select|option|input|textarea|button)(?=[\s>/])/.test(tsxText), false, 'no native form tags in client TSX')
    assert.equal(/createElement\(\s*['"](select|option|input|textarea|button)['"]/.test(tsxText), false, 'no createElement native controls')
    assert.equal(/<iframe|\biframe\b/.test(allTsText), false, 'no iframe in plugin client')
    assert.ok(/shared\/workbench-ui\/client\/ui/.test(allTsText), 'imports the shared UI layer')
    assert.ok(tsxText.includes('PageShell') && tsxText.includes('PageHeader') && tsxText.includes('PageBody'), 'uses shared page shell')
    assert.ok(allTsText.includes('acquireSharedStyle'), 'acquires the shared stylesheet once via acquireSharedStyle()')
    assert.equal(allTsText.includes('SHARED_CSS'), false, 'must not re-inject SHARED_CSS per plugin (cross-plugin CSS override risk)')
    assert.equal(/\b(nkb|nwm)-footer\b/.test(allTsText + cssText), false, 'no legacy footer markup/CSS')
    assert.equal(/\.(nkb-header|wb-header|nwm-page-head)\b/.test(cssText), false, 'no legacy custom header CSS')
    assert.equal(/\.(nkb-header|wb-header|nwm-page-head)\b/.test(tsxText), false, 'no legacy custom header classes')
    assert.equal(/#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?)\(/.test(`${allTsText}\n${cssText}`), false, 'no hardcoded colors in plugin TSX/CSS')

    // No direct imports of official controls replaced by shared ones.
    for (const file of data.ts) {
      const code = stripTsComments(data.sources[file] ?? '')
      for (const block of code.matchAll(/import\s*\{([\s\S]*?)\}\s*from\s*['"]@deepseek-ai\/dsh-client-ui-primitives['"]/g)) {
        const names = block[1].replace(/\bas\s+\w+/g, '').split(/[\s,]+/).filter(Boolean)
        for (const banned of ['Button', 'Input', 'Modal', 'SegmentedControl', 'SelectField']) {
          assert.equal(names.includes(banned), false, `${file} must not import official ${banned}`)
        }
      }
    }

    // Retained data hooks (source or built artifact).
    const built = decodeEscapes(data.built).replace(/"(data-[a-z0-9-]+)":\s*/g, '$1=')
    for (const hook of plugin.hooks) {
      assert.ok(allTsText.includes(hook) || built.includes(hook), `hook retained: ${hook}`)
    }
    if (data.built) {
      assert.ok(data.built.includes('wb-topbar'), 'built client ships the shared topbar')
      assert.ok(data.built.includes('--wb-radius') || data.built.includes('--wb-topbar-h'), 'built client includes shared CSS')
      assert.ok(data.built.includes('@deepseek-ai/dsh-client-ui-primitives'), 'official primitives remain external')
    }
  })
}
