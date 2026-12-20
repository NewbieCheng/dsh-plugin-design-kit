# 页面配方（可直接改写的 TSX 片段）

以下片段假设已导入共享层并通过 `acquireSharedStyle()` 单例注入共享样式（见 `component-api.md`）；插件自有 CSS 追加在共享样式之后。尖括号里的 `nwm` / `nkb` 前缀按插件替换；测试钩子按需保留或新增。

## 1. 主面板骨架与页签

```tsx
type Tab = 'overview' | 'memories' | 'settings'
const TABS = [
  { key: 'overview', label: '概览', data: { 'data-nwm-tab': 'overview' } },
  { key: 'memories', label: '条目', data: { 'data-nwm-tab': 'memories' } },
  { key: 'settings', label: '设置', data: { 'data-nwm-tab': 'settings', 'data-nwm-open-settings': '' } },
] as const

function Panel() {
  const [tab, setTab] = useState<Tab>('overview')
  return (
    <PageShell className="nwm-root" data-workbench-memory-panel="">
      <PageHeader
        title="记忆"
        titleId="nwm-title"
        tabs={TABS}
        activeTab={tab}
        onTabChange={(key) => setTab(key as Tab)}
        tabsLabel="记忆页面导航"
        actions={<>
          <IconButton label="刷新" icon={<IconRefreshOutlineRegular size={16} />} onClick={refresh} />
          <Button variant="primary" icon={<IconPlusOutlineRegular size={16} />} data-nwm-action="new-memory" onClick={startCreate}>新建记忆</Button>
        </>}
      />
      <PageBody data-nwm-panel={tab} fill={tab === 'memories'}>
        {tab === 'overview' && <Overview />}
        {tab === 'memories' && <Memories onBack={...} />}
        {tab === 'settings' && <SettingsTab />}
      </PageBody>
    </PageShell>
  )
}
```

要点：

- 根节点 `PageShell` 上挂 `data-workbench-<name>-panel`；页面标题固定，不随页签改变。
- 页签切换状态由插件管理；`PageBody` 用 `data-nwm-panel={tab}` 便于测试。
- 加载/错误/未配置分支也要包裹在同一个 `PageShell + PageHeader` 内（见第 5 节）。

## 2. 概览（真实数字 + 分类行 + 安静空状态）

```tsx
function Overview({ model, onOpenEntries, onOpenCategory, onOpenUpdates }: OverviewProps) {
  if (model.entries === 0 && model.pending === 0) {
    return (
      <EmptyState
        data-nwm-overview-empty=""
        icon={<IconDatabaseOutlineRegular size={22} />}
        title="还没有记忆"
        hint="写下第一条偏好、档案或经验，之后会被自动检索并注入上下文。"
        action={<Button variant="primary" size="sm" data-nwm-action="new-memory" onClick={startCreate}>新建第一条记忆</Button>}
      />
    )
  }
  return (
    <>
      <StatsStrip items={[
        { key: 'entries', value: model.entries ?? '—', label: '记忆条目', hint: '生效中的正式记忆', onClick: onOpenEntries, data: { 'data-nwm-stat': 'entries' } },
        { key: 'pending', value: model.pending ?? '—', label: '待确认', hint: '接受后才写入正式库', onClick: onOpenProposals, data: { 'data-nwm-stat': 'pending' } },
        { key: 'cases', value: model.caseStat.available ? model.caseStat.count : '—', label: '优秀案例', hint: '明确标记为案例', onClick: onOpenCases, data: { 'data-nwm-stat': 'cases' } },
      ]} />
      <div className="nwm-navlist" data-nwm-overview="">
        <NavRow icon={<IconUserOutlineRegular size={18} />} title="个人档案" hint="身份、经历、人设与长期定位" count={model.categoryCounts.profile} data={{ 'data-nwm-category': 'profile' }} onClick={() => onOpenCategory('profile')} />
        <NavRow icon={<IconClockOutlineRegular size={18} />} title="记忆更新记录" hint="修改时间、历史版本与学习来源" count={model.updates.items.length} data={{ 'data-nwm-entry': 'updates' }} onClick={onOpenUpdates} />
      </div>
    </>
  )
}
```

- 数字不可用（`null`）显示 `'—'`，不要变 0；不要用示例数字。
- 空库只给一个 `EmptyState`；不要同时渲染空统计和空状态两个卡片。
- 分类行/统计项点击进入条目页并带筛选；更新记录行进入条目页的更新时间视图。

## 3. 主从列表（筛选 + 列表 + 详情 + 窄屏返回）

```tsx
function Memories({ narrow, onBack }: { narrow: boolean; onBack: () => void }) {
  const [category, setCategory] = useState('all')
  const [scope, setScope] = useState('all')
  const [status, setStatus] = useState('active')
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const filtersActive = category !== 'all' || scope !== 'all' || status !== 'active' || query !== ''

  return (
    <div className="nwm-workspace">
      <div className="nwm-toolbar">
        <SearchField
          value={query}
          onChange={setQuery}
          placeholder="搜索标题、正文、标签或历史版本…"
          ariaLabel="搜索记忆"
          inputData={{ 'data-nwm-field': 'search' }}
        />
        <div className="wb-filters">
          <Select label="分类" ariaLabel="按分类筛选" value={category} onChange={setCategory}
            triggerData={{ 'data-nwm-field': 'category' }}
            options={[
              { value: 'all', label: '全部分类' },
              { value: 'preference', label: '个人偏好' },
              { value: 'uncategorized', label: '未分类' },
            ]} />
          <Select label="范围" ariaLabel="按作用域筛选" value={scope} onChange={setScope}
            triggerData={{ 'data-nwm-field': 'scope' }}
            options={[{ value: 'all', label: '全部范围' }, { value: 'personal', label: '个人' }, { value: 'workspace', label: '工作区' }, { value: 'project', label: '项目' }]} />
          <Select label="状态" ariaLabel="按状态筛选" value={status} onChange={setStatus}
            triggerData={{ 'data-nwm-field': 'status' }}
            options={[{ value: 'active', label: '生效中' }, { value: 'archived', label: '已归档' }, { value: 'all', label: '全部' }]} />
          <InfoHelp label="作用域说明">…</InfoHelp>
          {filtersActive ? <Pressable className="wb-link" onClick={clearFilters}>重置</Pressable> : null}
        </div>
      </div>

      <div className={`nwm-split ${narrow && selectedId ? 'is-detail' : ''}`}>
        <div className="nwm-list">
          {rows.map((doc) => (
            <Pressable key={doc.id} className={`nwm-row ${doc.id === selectedId ? 'is-active' : ''}`}
              data-doc-id={doc.id} onClick={() => setSelectedId(doc.id)}>
              <span className="nwm-row__top"><span className="nwm-row__title">{doc.title}</span><span className="nwm-row__rev">V{doc.revision}</span></span>
              <span className="nwm-row__badges"><Chip tone="accent">{scopeLabel(doc.scope)}</Chip><Chip>{categoryLabel(doc)}</Chip></span>
              <span className="nwm-row__snippet">{doc.body}</span>
              <span className="nwm-row__foot">{formatTime(doc.updatedAt)}</span>
            </Pressable>
          ))}
        </div>
        <div className="nwm-detail">
          {narrow ? <IconButton label="返回列表" data-nwm-secondary-back="" icon={<IconChevronLeftOutlineRegular size={18} />} onClick={() => setSelectedId(null)} /> : null}
          {selected ? <Detail doc={selected} onEdit={...} /> : <EmptyState compact title="选择一条记忆查看详情" />}
        </div>
      </div>
    </div>
  )
}
```

配套 CSS（只使用令牌，不写死颜色）：

```css
.nwm-workspace { display: flex; flex-direction: column; min-height: 0; height: 100%; gap: 10px; }
.nwm-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; flex: none; }
.nwm-split { flex: 1; min-height: 0; display: grid; grid-template-columns: minmax(260px, 340px) minmax(0, 1fr); gap: 0; }
.nwm-list { min-width: 0; min-height: 0; overflow: auto; border-right: 1px solid var(--wb-border); }
.nwm-row { display: flex; flex-direction: column; gap: 8px; width: 100%; padding: 18px 18px 17px 20px; border-bottom: 1px solid var(--wb-border); transition: background .14s ease; }
.nwm-row:hover { background: var(--wb-hover); }
.nwm-row.is-active { background: var(--wb-active); box-shadow: inset 3px 0 0 var(--wb-accent); }
.nwm-detail { min-width: 0; min-height: 0; overflow: auto; padding: 18px 20px 28px; }
@media (max-width: 960px) {
  .nwm-split { grid-template-columns: minmax(0, 1fr); }
  .nwm-split.is-detail .nwm-list { display: none; }
  .nwm-split:not(.is-detail) .nwm-detail { display: none; }
}
```

- 宽屏自动选中第一条；窄屏进入详情后隐藏列表并显示返回按钮（`data-nwm-secondary-back`）。
- 行背景/选中条用 `--wb-hover` / `--wb-active` / `--wb-accent`，不要写橙色。
- 列表与详情都是细线分隔，不要卡片嵌套卡片。

## 4. 新建/编辑抽屉

```tsx
function EditorSheet({ open, onClose, editor, saving, error, onSave }: EditorSheetProps) {
  return (
    <SideSheet
      open={open}
      onClose={onClose}
      title={editor.mode === 'create' ? '新建记忆' : '编辑记忆'}
      width={520}
      data={{ 'data-nwm-sheet': 'editor' }}
      footer={<>
        <Button variant="outline" onClick={onClose} disabled={saving}>取消</Button>
        <Button variant="primary" data-nwm-action="save-document" loading={saving} onClick={onSave}>保存记忆</Button>
      </>}
    >
      {error ? <Banner tone="error" role="alert" data-nwm-editor-error="">{error}</Banner> : null}
      <div className="wb-form">
        <Select variant="field" label="分类" ariaLabel="分类" value={editor.category}
          triggerData={{ 'data-nwm-field': 'category' }}
          options={templates.map((t) => ({ value: t.key, label: t.name }))}
          onChange={(value) => setEditor({ ...editor, category: value })} />
        <Input label="标题 *" data-nwm-field="title" value={editor.title} placeholder="一句话说明这条记忆"
          onChange={(e) => setEditor({ ...editor, title: e.target.value })} />
        <TextArea label="正文" data-nwm-field="body" rows={7} value={editor.body}
          onChange={(e) => setEditor({ ...editor, body: e.target.value })} />
        <div className="wb-form-row">
          <Select variant="field" label="作用域" ariaLabel="作用域" value={editor.scope}
            triggerData={{ 'data-nwm-field': 'scope' }}
            options={[{ value: 'personal', label: '个人' }, { value: 'workspace', label: '工作区' }, { value: 'project', label: '项目' }]}
            onChange={(value) => setEditor({ ...editor, scope: value })} />
          <Select variant="field" label="隐私级别" ariaLabel="隐私级别" value={editor.privacy}
            triggerData={{ 'data-nwm-field': 'privacy' }}
            options={[{ value: 'private', label: '私密（不参与召回）' }, { value: 'internal', label: '工作台内部' }, { value: 'public', label: '可引用外发' }]}
            onChange={(value) => setEditor({ ...editor, privacy: value })} />
        </div>
        <Input label="标签（逗号分隔）" data-nwm-field="tags" value={editor.tags} onChange={...} />
      </div>
    </SideSheet>
  )
}
```

- 保存成功后关闭抽屉 + 在页面顶部显示 `Banner tone="ok" role="status"`（例如「已新建记忆「标题」V1」）；失败时保留抽屉与输入并显示 inline error/banner。
- `Select` 菜单在抽屉之上（z-index 1300）；Esc 先关菜单再关抽屉。
- 必填项用 `label="标题 *"` 并在提交前校验，错误用 `Input error` 或 `Banner`。

## 5. 加载 / 错误 / 未配置引导

```tsx
function LoadingView() {
  return (
    <PageShell className="nwm-root">
      <PageHeader title="记忆" titleId="nwm-loading-title" actions={null} />
      <PageBody>
        <div className="nwm-skeleton-stats">{[0, 1, 2].map((i) => <Skeleton key={i} height={64} radius={10} />)}</div>
        <SkeletonRows rows={5} widths={[92, 52]} />
      </PageBody>
    </PageShell>
  )
}

function UnconfiguredView({ onSetup }: { onSetup: () => void }) {
  return (
    <PageShell className="nwm-root" data-workbench-memory-panel="" data-nwm-overview-unconfigured="">
      <PageHeader title="记忆" titleId="nwm-title" />
      <PageBody>
        <div className="nwm-guide">
          <EmptyState
            icon={<IconDatabaseOutlineRegular size={22} />}
            title="先设置记忆位置"
            hint="记忆会保存在你指定的数据根中；设置后会自动读取已有 MyBrain 数据。"
            action={<Button variant="primary" data-nwm-action="setup-root" onClick={onSetup}>设置记忆位置</Button>}
          />
        </div>
      </PageBody>
    </PageShell>
  )
}
```

- 错误视图同样是 `PageShell + PageHeader + PageBody`，用 `EmptyState` / `Banner` 显示可读错误 + 重试按钮。
- 设置/初始化引导：`PageBody` 内一个聚焦面板（`.nwm-guide { width: min(720px, 100%); margin: 8px auto 0; }` 也可左对齐；不要占满整屏无限拉伸的表单行）。
- 引导面板内的说明/列表用细线行，不用 `<details>` 大折叠块；确认按钮放底部右对齐。

## 6. 设置页（数据根）

```tsx
function SettingsTab({ meta, onSave }: SettingsProps) {
  return (
    <div className="nwm-settings">
      <section className="wb-setting-row">
        <div className="wb-setting-row__main">
          <div className="wb-setting-row__title">当前数据根</div>
          <div className="wb-setting-row__hint">记忆与知识库共用同一数据根；修改前会校验目录结构。</div>
        </div>
      </section>
      <Input label="当前位置" value={meta.dataRoot ?? ''} readOnly aria-readonly="true" />
      <Banner tone="info">切换数据根后，记忆、知识库与历史回执将随新目录生效；原目录文件不会被删除。</Banner>
      <div className="wb-form-row">
        <Input label="新的数据根目录" data-nwm-field="data-root" value={draft} placeholder="选择新的数据根目录…" onChange={(e) => setDraft(e.target.value)} />
        <Button variant="primary" data-nwm-action="save-config" loading={saving} onClick={() => onSave(draft)}>保存</Button>
      </div>
    </div>
  )
}
```

- 页头只保留页面主操作（如「新建记忆」），设置不再重复放在页头按钮；若要快捷入口，可让设置页签同时挂旧钩子 `data-nwm-open-settings`。
- 底部不放版本/数据根说明条；说明放在 `Banner` / `InfoHelp` 或表单 hint。

## 7. 右侧栏摘要 / 输入区开关

- 根节点加 `.wb-ui`（例如 `<div className="nwm-side wb-ui" data-workbench-memory-summary="">`），否则 `--wb-*` 令牌不可用。
- 槽位注册放在 `ctx.effect` 中，并返回清理函数；保留原有 `data-nwm-side-*` / `data-nkb-side-*` 钩子。
- 紧凑布局：标题行（小图标 + 名称 + 状态点）→ 计数/提示行 → 主按钮/链接；按钮用共享 `Button size="sm"` / `Pressable className="wb-link"`。
- 官方 `Switch`/`Checkbox` 外加 wrapper 挂 `data-*`；E2E 点击内部 `[role="switch"]` / `input`。
- 视觉令牌与主面板一致；不要重阴影或大圆角气泡。

## 8. 文档阅读器 / 编辑器工具栏（知识库模式）

```tsx
function DocToolbar({ mode, setMode, canEdit, onSplit, onMove, onDelete }: ToolbarProps) {
  return (
    <div className="nkb-doc-toolbar">
      <div className="nkb-doc-toolbar__main">
        {/* 面包屑 + 标题 + 状态行 */}
      </div>
      <div className="nkb-doc-toolbar__actions">
        {canEdit ? (
          <Segmented
            ariaLabel="阅读或编辑"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'read', label: '阅读', data: { 'data-nkb-edit-toggle': 'read' } },
              { value: 'edit', label: '编辑', data: { 'data-nkb-edit-toggle': 'edit' } },
            ]}
          />
        ) : null}
        <Button variant="outline" size="sm" icon={<IconCompareSplitOutlineRegular size={15} />} data-nkb-split="" onClick={onSplit}>分屏阅读</Button>
        <MenuButton
          icon={<IconMoreOutlineRegular size={16} />}
          tooltip="更多操作"
          triggerData={{ 'data-nkb-more': '' }}
          items={[
            { key: 'move', label: '移动到…', data: { 'data-nkb-open-move': '' }, onSelect: onMove },
            { key: 'delete', label: '删除', danger: true, data: { 'data-nkb-delete': '' }, onSelect: onDelete },
          ]}
        />
      </div>
    </div>
  )
}
```

- 阅读/编辑用 `Segmented` 并保留 `data-nkb-edit-toggle` / `data-nkb-editor-mode`；编辑态 `TextArea`（`data-nkb-textarea`）可等宽字体、满高。
- 阅读正文用官方 `MarkdownText` + `MarkdownDelegateProvider`；相对图片通过 `pathImages` 映射到 raw 路由，不手写 Markdown 解析器。
- 分屏阅读通过 `ctx.sidebarRight.openContent(kind, { rel }, { key })` 打开/复用原生右侧栏标签；`openTabs`/`closeIn` 只清理本插件 kind。

## 9. 测试钩子挂载速查

| 控件 | 钩子放在哪 | E2E 如何操作 |
|---|---|---|
| `SearchField` | `inputData={{ 'data-…': '' }}` → 内部 input | `locator('[data-…]').fill('…')` |
| `Input` / `TextArea` | 直接传 `data-…` → 内部 input/textarea | `fill()` / `inputValue()` |
| `Select` | `triggerData` → 触发按钮；选项自动 `data-wb-option` | 点 trigger → `.wb-select__menu` → `[data-wb-option="v"]`；Esc 关 |
| `MenuButton` | `triggerData` → 触发按钮；`item.data` → 菜单项 | 点 trigger → `[role="menu"] [data-…]`（项打开后才挂载） |
| `Segmented` | `option.data` → 对应分段按钮 | `click('[data-…="edit"]')` |
| 官方 `Switch` | wrapper 上放 `data-…`（组件不接受 data-*） | `locator('[data-…] [role="switch"]')`，读 `aria-checked` |
| 官方 `Checkbox` | wrapper 上放 `data-…` | `locator('[data-…] input')`，`check()/isChecked()` |
| `Button`/`IconButton`/`Pressable` | 直接传 `data-…` | `click()` |
| `Dialog`/`ConfirmDialog` | 确认/取消 `confirmData/cancelData` | 弹窗打开后点击对应按钮 |
| `SideSheet` | `data={{ 'data-…-sheet': 'editor' }}` | 等待 `.wb-sheet[role="dialog"]`；Esc 关闭 |
