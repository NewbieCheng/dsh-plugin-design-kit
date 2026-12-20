/**
 * Minimal v3 panel skeleton — copy into plugins/<name>/src/client/ and adapt.
 *
 * Import path assumes `shared/workbench-ui/client/` was installed at the repo root
 * (node <skillDir>/scripts/install-shared-ui.mjs .).
 *
 * In your plugin entry, inject styles once inside ctx.effect:
 *
 *   import css from './styles.css'
 *   ctx.effect(() => {
 *     const releaseShared = acquireSharedStyle()
 *     const style = document.createElement('style')
 *     style.setAttribute('data-plugin', 'no996-workbench-<name>')
 *     style.textContent = css
 *     document.head.appendChild(style)
 *     return () => { style.remove(); releaseShared() }
 *   }, 'workbench-<name>: scoped styles')
 */
import { useMemo, useState } from 'react'
import {
  IconClockOutlineRegular,
  IconDatabaseOutlineRegular,
  IconInfoOutlineRegular,
  IconPlusOutlineRegular,
  IconRefreshOutlineRegular,
  IconSearchOutlineRegular,
  IconUserOutlineRegular,
} from '@deepseek-ai/dsh-client-ui-primitives'
import {
  Banner,
  Button,
  Chip,
  EmptyState,
  IconButton,
  InfoHelp,
  Input,
  NavRow,
  PageBody,
  PageHeader,
  PageShell,
  Pressable,
  SearchField,
  Select,
  SideSheet,
  SkeletonRows,
  StatsStrip,
  TextArea,
} from '../../../../shared/workbench-ui/client/ui'

type Tab = 'overview' | 'items' | 'settings'

const TABS = [
  { key: 'overview', label: '概览', data: { 'data-example-tab': 'overview' } },
  { key: 'items', label: '条目', data: { 'data-example-tab': 'items' } },
  { key: 'settings', label: '设置', data: { 'data-example-tab': 'settings' } },
] as const

type Item = { id: string; title: string; body: string; category: string; scope: string; revision: number }

const CATEGORY_LABELS: Record<string, string> = { all: '全部分类', profile: '个人档案', preference: '个人偏好', uncategorized: '未分类' }
const SCOPE_LABELS: Record<string, string> = { all: '全部范围', personal: '个人', workspace: '工作区', project: '项目' }

export function ExamplePanel({
  loading = false,
  items = [],
  onCreate,
  onSave,
  onRefresh,
}: {
  loading?: boolean
  items?: Item[]
  onCreate?: (draft: { title: string; body: string; category: string; scope: string }) => Promise<void>
  onSave?: (draft: { title: string; body: string; category: string; scope: string }) => Promise<void>
  onRefresh?: () => void
}) {
  const [tab, setTab] = useState<Tab>('overview')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [scope, setScope] = useState('all')
  const [selectedId, setSelectedId] = useState<string | null>(items[0]?.id ?? null)
  const [sheet, setSheet] = useState<null | { mode: 'create' | 'edit'; id?: string; title: string; body: string; category: string; scope: string }>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase()
    return items.filter((item) => {
      if (category !== 'all' && item.category !== category) return false
      if (scope !== 'all' && item.scope !== scope) return false
      if (!keyword) return true
      return `${item.title} ${item.body}`.toLowerCase().includes(keyword)
    })
  }, [items, query, category, scope])

  const selected = filtered.find((item) => item.id === selectedId) ?? filtered[0] ?? null
  const filtersActive = query !== '' || category !== 'all' || scope !== 'all'

  const openCreate = () => {
    setError(null)
    setSheet({ mode: 'create', title: '', body: '', category: 'preference', scope: 'workspace' })
  }

  const openEdit = (item: Item) => {
    setError(null)
    setSheet({ mode: 'edit', id: item.id, title: item.title, body: item.body, category: item.category, scope: item.scope })
  }

  const submit = async () => {
    if (!sheet) return
    if (!sheet.title.trim()) {
      setError('请填写标题')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const draft = { title: sheet.title.trim(), body: sheet.body, category: sheet.category, scope: sheet.scope }
      if (sheet.mode === 'create') await onCreate?.(draft)
      else await onSave?.(draft)
      setSheet(null)
      setNotice(sheet.mode === 'create' ? `已新建「${draft.title}」` : `已保存「${draft.title}」`)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '保存失败，请稍后重试')
    } finally {
      setSaving(false)
    }
  }

  return (
    <PageShell className="example-root" data-workbench-example-panel="">
      <PageHeader
        title="示例"
        titleId="example-title"
        tabs={TABS}
        activeTab={tab}
        onTabChange={(key) => { setTab(key as Tab); setNotice(null) }}
        tabsLabel="示例页面导航"
        actions={<>
          <IconButton label="刷新" icon={<IconRefreshOutlineRegular size={16} />} onClick={() => onRefresh?.()} />
          <Button variant="primary" icon={<IconPlusOutlineRegular size={16} />} data-example-action="new" onClick={openCreate}>新建条目</Button>
        </>}
      />

      <PageBody fill={tab === 'items'}>
        {notice ? <Banner tone="ok" role="status" data-example-notice="">{notice}</Banner> : null}

        {tab === 'overview' ? (
          loading ? (
            <SkeletonRows rows={5} widths={[92, 58]} />
          ) : items.length === 0 ? (
            <EmptyState
              icon={<IconDatabaseOutlineRegular size={22} />}
              title="还没有条目"
              hint="写下第一条内容，之后可以在这里搜索和整理。"
              action={<Button variant="primary" size="sm" data-example-action="new" onClick={openCreate}>新建第一条</Button>}
            />
          ) : (
            <>
              <StatsStrip items={[
                { key: 'all', value: items.length, label: '全部条目', hint: '当前生效内容', data: { 'data-example-stat': 'all' }, onClick: () => setTab('items') },
                { key: 'profile', value: items.filter((item) => item.category === 'profile').length, label: '个人档案', hint: '身份与长期定位', data: { 'data-example-stat': 'profile' }, onClick: () => { setCategory('profile'); setTab('items') } },
              ]} />
              <div className="example-navlist">
                <NavRow icon={<IconUserOutlineRegular size={18} />} title="个人档案" hint="身份、经历、长期定位" count={items.filter((item) => item.category === 'profile').length} data={{ 'data-example-entry': 'profile' }} onClick={() => { setCategory('profile'); setTab('items') }} />
                <NavRow icon={<IconClockOutlineRegular size={18} />} title="最近更新" hint="修改时间与历史版本" count={items.length} data={{ 'data-example-entry': 'recent' }} onClick={() => setTab('items')} />
              </div>
            </>
          )
        ) : null}

        {tab === 'items' ? (
          <div className="example-workspace">
            <div className="example-toolbar">
              <SearchField
                value={query}
                onChange={setQuery}
                placeholder="搜索标题、正文或标签…"
                ariaLabel="搜索条目"
                inputData={{ 'data-example-field': 'search' }}
                className="example-search"
              />
              <div className="wb-filters">
                <Select label="分类" ariaLabel="按分类筛选" value={category} onChange={setCategory} triggerData={{ 'data-example-field': 'category' }} options={Object.entries(CATEGORY_LABELS).map(([value, label]) => ({ value, label }))} />
                <Select label="范围" ariaLabel="按范围筛选" value={scope} onChange={setScope} triggerData={{ 'data-example-field': 'scope' }} options={Object.entries(SCOPE_LABELS).map(([value, label]) => ({ value, label }))} />
                <InfoHelp label="范围说明"><p>个人仅自己可见；工作区在所有会话中可用；项目仅在绑定项目时使用。</p></InfoHelp>
                {filtersActive ? <Pressable className="wb-link" onClick={() => { setQuery(''); setCategory('all'); setScope('all') }}>重置</Pressable> : null}
              </div>
            </div>

            <div className="example-split">
              <div className="example-list" data-example-list="">
                {filtered.length === 0 ? (
                  <EmptyState compact icon={<IconSearchOutlineRegular size={20} />} title="没有匹配的条目" hint="换个关键词，或重置筛选条件。" />
                ) : filtered.map((item) => (
                  <Pressable
                    key={item.id}
                    className={`example-row ${item.id === selected?.id ? 'is-active' : ''}`}
                    data-doc-id={item.id}
                    onClick={() => setSelectedId(item.id)}
                  >
                    <span className="example-row__top"><span className="example-row__title">{item.title}</span><span className="example-row__rev">V{item.revision}</span></span>
                    <span className="example-row__badges"><Chip tone="accent">{SCOPE_LABELS[item.scope] ?? item.scope}</Chip><Chip>{CATEGORY_LABELS[item.category] ?? item.category}</Chip></span>
                    <span className="example-row__snippet">{item.body}</span>
                  </Pressable>
                ))}
              </div>
              <div className="example-detail" data-example-detail="">
                {selected ? (
                  <>
                    <div className="example-detail__head">
                      <div>
                        <div className="example-detail__meta">条目详情 · {selected.id}</div>
                        <h2 className="example-detail__title">{selected.title}</h2>
                      </div>
                      <Button variant="outline" size="sm" onClick={() => openEdit(selected)}>编辑</Button>
                    </div>
                    <div className="example-detail__chips">
                      <Chip tone="accent">{SCOPE_LABELS[selected.scope] ?? selected.scope}</Chip>
                      <Chip>{CATEGORY_LABELS[selected.category] ?? selected.category}</Chip>
                      <Chip tone="ok">V{selected.revision}</Chip>
                    </div>
                    <p className="example-detail__body">{selected.body}</p>
                  </>
                ) : (
                  <EmptyState compact icon={<IconInfoOutlineRegular size={20} />} title="选择一条查看详情" />
                )}
              </div>
            </div>
          </div>
        ) : null}

        {tab === 'settings' ? (
          <div className="example-settings">
            <Banner tone="info">设置是页签时，页头不再重复放设置按钮。底部不出现版本号或数据根常驻说明。</Banner>
            <Input label="数据根" value="D:\\workbench\\data" readOnly aria-readonly="true" />
          </div>
        ) : null}
      </PageBody>

      <SideSheet
        open={sheet !== null}
        onClose={() => { if (!saving) setSheet(null) }}
        title={sheet?.mode === 'edit' ? '编辑条目' : '新建条目'}
        width={520}
        data={{ 'data-example-sheet': 'editor' }}
        footer={<>
          <Button variant="outline" disabled={saving} onClick={() => setSheet(null)}>取消</Button>
          <Button variant="primary" loading={saving} data-example-action="save" onClick={() => void submit()}>保存</Button>
        </>}
      >
        {error ? <Banner tone="error" role="alert">{error}</Banner> : null}
        <div className="wb-form">
          <Input label="标题 *" data-example-field="title" value={sheet?.title ?? ''} placeholder="一句话说明这条内容" onChange={(event) => setSheet((prev) => prev ? { ...prev, title: event.target.value } : prev)} />
          <TextArea label="正文" data-example-field="body" rows={6} value={sheet?.body ?? ''} placeholder="只写确认过的事实、偏好或经验。" onChange={(event) => setSheet((prev) => prev ? { ...prev, body: event.target.value } : prev)} />
          <Select variant="field" label="分类" ariaLabel="分类" value={sheet?.category ?? 'preference'} triggerData={{ 'data-example-field': 'sheet-category' }} options={[{ value: 'profile', label: '个人档案' }, { value: 'preference', label: '个人偏好' }, { value: 'uncategorized', label: '未分类' }]} onChange={(value) => setSheet((prev) => prev ? { ...prev, category: value } : prev)} />
          <Select variant="field" label="范围" ariaLabel="范围" value={sheet?.scope ?? 'workspace'} triggerData={{ 'data-example-field': 'sheet-scope' }} options={[{ value: 'personal', label: '个人' }, { value: 'workspace', label: '工作区' }, { value: 'project', label: '项目' }]} onChange={(value) => setSheet((prev) => prev ? { ...prev, scope: value } : prev)} />
        </div>
      </SideSheet>
    </PageShell>
  )
}
