import test from 'node:test'
import assert from 'node:assert/strict'
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { installSharedUi } from '../skills/dsh-plugin-design-kit/scripts/install-shared-ui.mjs'
import { checkPluginUi } from '../skills/dsh-plugin-design-kit/scripts/check-ui-contract.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const kitSkillDir = resolve(here, '..', 'skills', 'dsh-plugin-design-kit')
const assetsDir = join(kitSkillDir, 'assets', 'shared-workbench-ui')

const validTsx = `import { acquireSharedStyle, PageShell, PageHeader, PageBody, Button } from '../../../../shared/workbench-ui/client/ui'
import css from './styles.css'

export function apply(ctx) {
  ctx.effect(() => {
    const releaseShared = acquireSharedStyle()
    const style = document.createElement('style')
    style.setAttribute('data-plugin', 'no996-workbench-fixture')
    style.textContent = css
    document.head.appendChild(style)
    return () => { style.remove(); releaseShared() }
  }, 'fixture styles')
}

export function Panel() {
  return (
    <PageShell className="fx-root" data-workbench-fixture-panel="">
      <PageHeader title="示例" tabs={[{ key: 'home', label: '总览', data: { 'data-fx-tab': 'home' } }]} activeTab="home" />
      <PageBody>
        <Button variant="primary" data-fx-action="new">新建</Button>
      </PageBody>
    </PageShell>
  )
}
`
const validCss = `.fx-root { background: var(--wb-bg); color: var(--wb-fg); }\n`

async function makeFixture() {
  const root = await mkdtemp(join(tmpdir(), 'dsh-plugin-design-kit-'))
  await installSharedUi({ targetRoot: root })
  const clientDir = join(root, 'plugins', 'workbench-fixture', 'src', 'client')
  await mkdir(clientDir, { recursive: true })
  await writeFile(join(clientDir, 'index.tsx'), validTsx, 'utf8')
  await writeFile(join(clientDir, 'styles.css'), validCss, 'utf8')
  return { root, pluginDir: join(root, 'plugins', 'workbench-fixture') }
}

test('install-shared-ui copies assets, is idempotent, and refuses to overwrite modified files without --force', async () => {
  const root = await mkdtemp(join(tmpdir(), 'dsh-plugin-design-kit-install-'))
  try {
    const dry = await installSharedUi({ targetRoot: root, dryRun: true })
    assert.equal(dry.conflict, false)
    assert.equal(dry.actions.every((item) => item.action === 'would-copy'), true)
    await assert.rejects(() => readFile(join(root, 'shared', 'workbench-ui', 'client', 'ui.tsx'), 'utf8'), 'dry-run writes nothing')

    const first = await installSharedUi({ targetRoot: root })
    assert.equal(first.conflict, false)
    assert.equal(first.actions.every((item) => item.action === 'copy'), true)
    for (const file of ['tokens.css', 'ui.tsx', 'api.ts']) {
      const copied = await readFile(join(root, 'shared', 'workbench-ui', 'client', file), 'utf8')
      const source = await readFile(join(assetsDir, file), 'utf8')
      assert.equal(copied, source, `${file} copied verbatim`)
    }

    const second = await installSharedUi({ targetRoot: root })
    assert.equal(second.conflict, false)
    assert.equal(second.actions.every((item) => item.action === 'unchanged'), true)

    const target = join(root, 'shared', 'workbench-ui', 'client', 'tokens.css')
    await writeFile(target, '/* locally modified */\n', 'utf8')
    const refused = await installSharedUi({ targetRoot: root })
    assert.equal(refused.conflict, true)
    assert.deepEqual(refused.conflicts, ['tokens.css'])
    assert.equal(await readFile(target, 'utf8'), '/* locally modified */\n')

    const forcedDry = await installSharedUi({ targetRoot: root, force: true, dryRun: true })
    assert.equal(forcedDry.actions.find((item) => item.file === 'tokens.css').action, 'would-overwrite')
    assert.equal(await readFile(target, 'utf8'), '/* locally modified */\n')

    const forced = await installSharedUi({ targetRoot: root, force: true })
    assert.equal(forced.conflict, false)
    assert.equal(await readFile(target, 'utf8'), await readFile(join(assetsDir, 'tokens.css'), 'utf8'))
  } finally {
    await rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 })
  }
})

test('check-ui-contract accepts a clean v3 plugin fixture', async () => {
  const { root, pluginDir } = await makeFixture()
  try {
    const result = await checkPluginUi({ pluginDir })
    assert.deepEqual(result.errors, [])
    assert.equal(result.ok, true)
    assert.ok(result.files.includes('src/client/index.tsx'))
    assert.equal(result.warnings.length, 0)
  } finally {
    await rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 })
  }
})

test('check-ui-contract reports native controls, raw colors, footer, legacy header, iframe and official control imports', async () => {
  const { root, pluginDir } = await makeFixture()
  try {
    const clientDir = join(pluginDir, 'src', 'client')
    const original = await readFile(join(clientDir, 'index.tsx'), 'utf8')
const broken = `${original}
import { SHARED_CSS } from '../../../../shared/workbench-ui/client/ui'
import { Button as OfficialButton, Modal } from '@deepseek-ai/dsh-client-ui-primitives'
export function Bad() {
  const legacy = SHARED_CSS
  return (
    <div className="bad nkb-footer" style={{ color: '#00ff00' }}>
      <button type="button">raw button</button>
      <select><option>one</option></select>
      {createElement('button', { type: 'button' })}
      {createElement('iframe', { src: 'x' })}
      <OfficialButton />
      <Modal />
    </div>
  )
}
`
    await writeFile(join(clientDir, 'index.tsx'), broken, 'utf8')
    await writeFile(join(clientDir, 'styles.css'), `.bad { color: #ff0000; background: rgba(0, 0, 0, 0.5); }\n.nkb-header { height: 40px; }\n.nkb-footer { display: none; }\n`, 'utf8')
    const result = await checkPluginUi({ pluginDir })
    assert.equal(result.ok, false)
    const joined = result.errors.join('\n')
    assert.match(joined, /native form\/button tag is forbidden/)
    assert.match(joined, /native form\/button created via createElement is forbidden/)
    assert.match(joined, /directly imports official Button/)
    assert.match(joined, /directly imports official Modal/)
    assert.match(joined, /hardcoded hex color is forbidden in plugin TSX/)
    assert.match(joined, /legacy page footer/)
    assert.match(joined, /legacy custom header class is forbidden/)
    assert.match(joined, /iframe is forbidden/)
    assert.match(joined, /hardcoded hex color is forbidden in plugin CSS/)
    assert.match(joined, /hardcoded rgb\/hsl color is forbidden in plugin CSS/)
    assert.match(joined, /still reference SHARED_CSS/)
  } finally {
    await rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 })
  }
})

test('check-ui-contract fails when the shared layer is missing or outdated', async () => {
  const root = await mkdtemp(join(tmpdir(), 'dsh-plugin-design-kit-missing-'))
  try {
    await cp(assetsDir, join(root, 'shared', 'workbench-ui', 'client'), { recursive: true })
    const pluginDir = join(root, 'plugins', 'workbench-fixture')
    const clientDir = join(pluginDir, 'src', 'client')
    await mkdir(clientDir, { recursive: true })
    await writeFile(join(clientDir, 'index.tsx'), validTsx, 'utf8')
    const staleCss = (await readFile(join(root, 'shared', 'workbench-ui', 'client', 'tokens.css'), 'utf8')).replace('--wb-topbar-h: 64px', '--wb-topbar-h: 48px')
    await writeFile(join(root, 'shared', 'workbench-ui', 'client', 'tokens.css'), staleCss, 'utf8')
    const result = await checkPluginUi({ pluginDir })
    assert.equal(result.ok, false)
    assert.match(result.errors.join('\n'), /--wb-topbar-h: 64px/)

    await rm(join(root, 'shared'), { recursive: true, force: true })
    const missing = await checkPluginUi({ pluginDir })
    assert.equal(missing.ok, false)
    assert.match(missing.errors.join('\n'), /Shared UI layer missing/)
  } finally {
    await rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 })
  }
})
