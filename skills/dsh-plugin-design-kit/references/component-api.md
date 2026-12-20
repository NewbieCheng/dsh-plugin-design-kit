# 共享组件 API 速查（`shared/workbench-ui/client/ui.tsx`）

导入路径（从 `plugins/<name>/src/client/*.tsx` 出发）：

```tsx
import {
  acquireSharedStyle,
  PageShell, PageHeader, PageBody,
  Button, IconButton, Pressable, Segmented,
  SearchField, Input, TextArea, Select,
  MenuButton, Dialog, ConfirmDialog, SideSheet,
  StatsStrip, NavRow, Chip, Banner, EmptyState, Skeleton, SkeletonRows, InfoHelp,
} from '../../../../shared/workbench-ui/client/ui'
```

样式注入：

```tsx
import css from './styles.css' // esbuild 以 text 方式载入

ctx.effect(() => {
  const releaseShared = acquireSharedStyle()
  const style = document.createElement('style')
  style.setAttribute('data-plugin', 'no996-workbench-<name>')
  style.textContent = css
  document.head.appendChild(style)
  return () => { style.remove(); releaseShared() }
}, 'workbench-<name>: scoped styles')
```

### 共享样式生命周期

```ts
acquireSharedStyle(): () => void
```

- 在 `document.head` 维护唯一的 `<style data-workbench-ui-shared>`，内容为 `tokens.css`（`SHARED_CSS` 文本），引用计数挂在 DOM 节点上（`data-refs`），跨插件 bundle 共享。
- 必须在追加插件自有 `<style data-plugin="...">` **之前**调用；这样共享默认规则永远排在所有插件 CSS 之前，插件类（如 `.nwm-row`）总能覆盖共享重置（如 `.wb-pressable { padding: 0 }`），与插件加载/挂载顺序无关。
- `ctx.effect` 清理时调用返回的 release；引用归零时移除共享 `<style>`。`released` 保护确保重复调用安全。
- `SHARED_CSS` 仍导出以兼容直接读取文本的场景，但**不要**把它再拼进每个插件的 style 里，否则会造成跨插件污染。

> 所有共享类与令牌都在 `.wb-ui` 作用域下；portal 浮层会自动带 `.wb-ui`。不要写 `:root`/`body` 覆盖。

## 页面壳

### `PageShell`

```ts
{
  fill?: boolean            // 加 .wb-page--fill（配合满高布局时用）
  className?: string        // 保留插件根类，如 "nwm-root"
  children: ReactNode
} & HTMLAttributes<HTMLDivElement>
```

- 渲染 `<div className="wb-page wb-ui ...">`；传 `data-workbench-<name>-panel=""` 等钩子（会落到根 div）。
- 页面根必须 100% 高宽由宿主面板决定；不要外层再包 `max-width` 容器。

### `PageHeader`

```ts
type HeaderTab = { key: string; label: ReactNode; count?: ReactNode; hot?: boolean; data?: DataAttrs }

{
  title: ReactNode
  titleId?: string
  tabs?: readonly HeaderTab[]
  activeTab?: string
  onTabChange?: (key: string) => void
  tabsLabel?: string                // 默认 "页面导航"
  actions?: ReactNode
  back?: { label: string; onClick: () => void; data?: DataAttrs }
  className?: string
  data?: DataAttrs
}
```

- 渲染 `.wb-topbar`（64px，含 1px 底边）：`.wb-topbar__row` 直接包含 `back`、`h1.wb-topbar__title`、`.wb-topbar__tabs[role=tablist]`、`.wb-topbar__actions`。
- 页签按钮带 `role="tab"` / `aria-selected` / `tabIndex`；`tab.data` 放 `data-nwm-tab` 等钩子。
- 窄屏（≤960px）自动折成两行（标题+操作、页签整行）；不要插件内另写页头。
- 示例：

```tsx
<PageHeader
  title="记忆"
  titleId="nwm-title"
  tabs={[
    { key: 'overview', label: '概览', data: { 'data-nwm-tab': 'overview' } },
    { key: 'memories', label: '条目', data: { 'data-nwm-tab': 'memories' } },
  ]}
  activeTab={tab}
  onTabChange={(key) => setTab(key as Tab)}
  tabsLabel="记忆页面导航"
  actions={<>
    <IconButton label="刷新" icon={<IconRefreshOutlineRegular size={16} />} onClick={refresh} />
    <Button variant="primary" icon={<IconPlusOutlineRegular size={16} />} data-nwm-action="new-memory" onClick={startCreate}>新建记忆</Button>
  </>}
/>
```

### `PageBody`

```ts
{
  fill?: boolean            // 满高主从布局；内部面板各自滚动
  className?: string
  children: ReactNode
} & HTMLAttributes<HTMLDivElement>
```

- 默认 `padding: 20px var(--wb-gutter) 32px; gap:16px; overflow:auto`；`fill` 时 `padding:16px gutter; overflow:hidden; gap:12px`。
- 透传 `data-nwm-panel={tab}` 等属性。

## 按钮

### `Button`

```ts
type Variant = 'primary' | 'outline' | 'ghost' | 'danger' | 'danger-ghost'
type Size = 'md' | 'sm' | 'lg'
{
  variant?: Variant        // 默认 ghost
  size?: Size              // md=36px（默认），sm=30px，lg=40px
  icon?: ReactNode
  loading?: boolean        // 显示 spinner 并 disabled
  className?: string
  children?: ReactNode     // 不传 children 且传 icon 时为纯图标方形按钮
} & ButtonHTMLAttributes<HTMLButtonElement>
```

- forwardRef；可直接作为 `Tooltip` 锚点；`type="button"` 默认。
- 每屏只安排一个 primary 主操作；危险但非主操作优先 `danger-ghost`；确认弹窗危险操作用 `danger` 或统一规范。
- 常用：`<Button variant="outline" size="sm" icon={<IconEditOutlineRegular size={14} />} onClick={edit}>编辑 / 改范围</Button>`。

### `IconButton`

```ts
{
  label: string            // 同时作为 aria-label 与 Tooltip 文案
  icon: ReactNode
  variant?: Variant
  size?: Size
  tooltipSide?: 'top' | 'bottom' | 'left' | 'right'  // 默认 bottom
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'aria-label'>
```

- 内部已包官方 `Tooltip`（portal）；按钮带 `.wb-icon-btn`（36×36，sm=30）。只用图标时必须提供 `label`。
- 保留测试钩子直接传 `data-*`（如 `data-nkb-sync`、`data-nkb-reconfigure`）或 `data` 透传。

### `Pressable`

```ts
ButtonHTMLAttributes<HTMLButtonElement> // forwardRef；渲染带 .wb-pressable 的 <button type="button">
```

- 用于列表行、树节点、可点击卡片等整块点击区域；不要写裸 `<button>`。
- 例如：`<Pressable className={`nkb-tree-row ${active ? 'is-active' : ''}`} data-nkb-tree-file={rel} onClick={...}>…</Pressable>`。

## 表单与选择

### `SearchField`

```ts
{
  value: string
  onChange: (value: string) => void
  placeholder?: string
  ariaLabel: string
  inputData?: DataAttrs    // 落到内部原生 <input>
  className?: string
  inputClassName?: string
  disabled?: boolean
  onSubmit?: () => void    // 回车触发
  allowClear?: boolean     // 默认 true
  clearLabel?: string
  autoFocus?: boolean
  size?: 'md' | 'sm'
  fullWidth?: boolean
}
```

- 原生 input 带 `data-nwm-field="search"` / `data-nkb-search-input` 等钩子；清除按钮是内部 `<button>`（共享实现，页面 TSX 不出现标签）。
- 搜索防抖/请求由插件逻辑处理；回车可立即触发。

### `Input`

```ts
{
  label?: ReactNode
  hint?: ReactNode
  error?: ReactNode
  icon?: ReactNode
  containerClassName?: string
} & InputHTMLAttributes<HTMLInputElement>
```

- 原生属性与 `data-*` 落到内部 `<input>`（例如 `data-nwm-field="title"`、`data-nkb-root-input`）；`label` 自动关联 htmlFor；`error` 为 `role="alert"`。
- 必填用 label 文案「标题 *」；`readOnly` 样式自动呈只读表面（`.wb-input` 内）。

### `TextArea`

```ts
{
  label?: ReactNode
  hint?: ReactNode
  error?: ReactNode
  containerClassName?: string
  textareaClassName?: string
} & TextareaHTMLAttributes<HTMLTextAreaElement>
```

- `data-*` 落到 `<textarea>`（例如 `data-nwm-field="body"`、`data-nkb-textarea`）；编辑器的等宽/全高样式可用 `textareaClassName` 或外层局部类控制。

### `Select`（自绘 combobox）

```ts
type SelectOption = { value: string; label: string; disabled?: boolean }
{
  value: string
  options: readonly SelectOption[]
  onChange: (value: string) => void
  ariaLabel: string
  label?: ReactNode                  // toolbar 形态显示在触发器内的灰色标签
  placeholder?: string               // 默认 "请选择"
  disabled?: boolean
  variant?: 'toolbar' | 'field'      // toolbar：灰标签+黑值+单 chevron；field：标签在上方
  size?: 'md' | 'sm'
  align?: 'start' | 'end'            // 菜单对齐
  hint?: ReactNode
  error?: ReactNode
  className?: string
  triggerClassName?: string
  triggerData?: DataAttrs            // 触发器上的 data-*（筛选钩子放这里）
  menuData?: DataAttrs
  optionData?: (option, index) => DataAttrs
  minMenuWidth?: number              // 默认 176
  id?: string
}
```

行为：

- 触发器：`<button role="combobox" aria-expanded aria-haspopup="listbox">`，文本 `label`（灰）+ 当前值/placeholder + 一个 `IconChevronDownOutlineRegular`，打开时旋转 180°。
- 菜单：`createPortal(..., document.body)`，`.wb-ui.wb-select__menu` + `role="listbox"`；`position: fixed` 根据触发器视口位置定位，空间不足自动向上翻转并夹取；`z-index: 1300`。选项 `role="option"`、`data-wb-option={value}`、`aria-selected`、选中项显示一个 check 图标；禁用选项 `aria-disabled`。
- 键盘：触发器上 ↑↓/Home/End/Enter/Space 打开并定位；菜单内 ↑↓/Home/End 移动 active descendant，Enter/Space 选择，Esc 关闭并还原焦点，Tab 关闭；按可打印字符首字母定位；外部 pointerdown 关闭。
- 测试：点击 `[data-nwm-field="category"]`（`triggerData`），等待 `.wb-select__menu[role="listbox"]`，点击 `[data-wb-option="preference"]`；用 `trigger.innerText` 断言显示值；Esc 后断言 `aria-expanded="false"`。
- 同一时刻 editor 抽屉内也可能有同名 `data-nwm-field="scope"`；E2E 用 `.wb-sheet [data-nwm-field="scope"]` 或 `getByRole('combobox', { name: '作用域' })` 限定作用域。
- 可见 label 用纯中文（不要「个人（personal）」）；`value` 保留内部枚举值。

### `Segmented`

```ts
{
  value: T
  options: readonly { value: T; label: ReactNode; disabled?: boolean; title?: string; data?: DataAttrs }[]
  onChange: (value: T) => void
  ariaLabel: string
  size?: 'md' | 'sm'
  disabled?: boolean
  className?: string
}
```

- 渲染 `.wb-seg[role=tablist] > button.wb-seg__item[role=tab]`；激活项白底 + 内阴影；`option.data` 挂 `data-nkb-edit-toggle` 等钩子。

### `MenuButton`

```ts
type MenuItemDef = {
  key: string
  label: ReactNode
  icon?: ReactNode
  danger?: boolean
  disabled?: boolean
  onSelect: () => void
  data?: DataAttrs
}
{
  items: readonly MenuItemDef[]
  icon?: ReactNode
  label?: ReactNode            // 不传 label 时渲染图标按钮（aria-label = tooltip）
  variant?: Variant
  size?: Size
  tooltip?: string
  triggerData?: DataAttrs
  menuData?: DataAttrs
  align?: 'start' | 'end'      // 默认 end
  menuWidth?: number           // 默认 208
  className?: string
}
```

- 触发器 `aria-haspopup="menu" aria-expanded aria-controls`；菜单 portal 到 body，`.wb-ui.wb-menu[role=menu]`，项 `role="menuitem"`；键盘对应；点击外部/Esc/Tab 关闭；菜单项只在打开时挂载（E2E 先点 `[data-nkb-more]` 再点菜单项）。
- 常用：`<MenuButton icon={<IconMoreOutlineRegular size={16} />} tooltip="更多操作" triggerData={{ 'data-nkb-more': '' }} items={[{ key:'move', label:'移动到…', data:{'data-nkb-open-move':''}, onSelect: openMove }, { key:'delete', label:'删除', danger:true, data:{'data-nkb-delete':''}, onSelect: askDelete }]} />`。

## 浮层

### `Dialog`（基于官方 `Modal`）

```ts
{
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children?: ReactNode
  footer?: ReactNode
  size?: 'sm' | 'md' | 'lg' | 'xl'   // .wb-dialog--sm/md/lg/xl 覆盖宽度
  closeLabel?: string                // 默认 "关闭"
  className?: string
  bodyClassName?: string
}
```

- children/footer 自动包 `.wb-ui`，因此内部共享控件在 portal 后仍拿到令牌。
- 关闭由官方 Modal 负责（Esc/遮罩/关闭按钮）；表单提交中可用 `busy` 禁用按钮。

### `ConfirmDialog`

```ts
{
  open: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  message?: ReactNode
  children?: ReactNode
  confirmLabel?: string      // 默认 "确定"
  cancelLabel?: string       // 默认 "取消"
  tone?: 'default' | 'danger'
  busy?: boolean
  confirmData?: DataAttrs
  cancelData?: DataAttrs
}
```

- 内部是 `Dialog size="sm"` + 取消/确认按钮；`tone='danger'` 时确认按钮为 `danger` variant；`busy` 时 loading 且 onClose 被忽略。
- 例：`confirmData={{ 'data-nkb-confirm-btn': '' }}`。

### `SideSheet`

```ts
{
  open: boolean
  onClose: () => void
  title: string
  children?: ReactNode
  footer?: ReactNode
  width?: number             // 默认 520
  closeLabel?: string        // 默认 "关闭"
  className?: string
  bodyClassName?: string
  data?: DataAttrs           // 例如 { 'data-nwm-sheet': 'editor' }
}
```

- 自绘 portal 到 body；根 `.wb-sheet-root`（z-index 1100）> `.wb-sheet__scrim` + `.wb-sheet[role=dialog][aria-modal=true]`；从右滑入 + 淡入动画（0.16–0.18s）。
- 打开时焦点进面板；Tab/Shift+Tab 在面板内循环；Esc 关闭；关闭后焦点回到打开前元素。
- 面板高度铺满视口；`.wb-sheet__body` 独立滚动；`.wb-sheet__foot` 固定底部（建议右对齐按钮，取消在左）。
- 与 `Select` 同用时菜单 portal z-index 1300 在抽屉之上；抽屉的 Esc 监听需避免与菜单 Esc 同时触发（共享菜单打开时会在 keydown 中 stopPropagation/关闭；插件根级 Esc 处理应检查 `[role="listbox"]`/`[role="menu"]` 或避免处理）。

## 概览与状态

### `StatsStrip`

```ts
type StatItem = { key: string; value: ReactNode; label: ReactNode; hint?: ReactNode; onClick?: () => void; data?: DataAttrs }
{ items: readonly StatItem[]; className?: string }
```

- 上下 1px 细线，项间 1px 竖线；数字 `.wb-stat__value` 30px/600 等宽；可点击项渲染 `<button class="wb-stat" data-...>`；不可点击值不可用（null/—）时照实显示「—」。
- 例：`<StatsStrip items={[{ key:'entries', value: model.entries, label:'记忆条目', hint:'生效中的正式记忆', onClick: openEntries, data: { 'data-nwm-stat': 'entries' } }]} />`。

### `NavRow`

```ts
{
  icon: ReactNode
  title: ReactNode
  hint?: ReactNode
  count?: ReactNode
  onClick?: () => void
  data?: DataAttrs
  className?: string
}
```

- 行高约 62–66px；左侧 38px 细边图标框；标题 600 + 一行说明；右侧计数 + 单 chevron；行间 1px 细线；可点击时渲染 `<button type="button" class="wb-navrow" data-...>`。
- 例：`<NavRow icon={<IconUserOutlineRegular size={18} />} title="个人档案" hint="身份、经历、人设与长期定位" count={counts.profile} data={{ 'data-nwm-category': 'profile' }} onClick={...} />`。

### `Chip`

```ts
{ tone?: 'neutral' | 'accent' | 'ok' | 'warn' | 'danger'; children: ReactNode; title?: string; className?: string }
```

- 小号 6px 圆角标签；accent=暖橙底橙字，ok=浅绿，warn=浅黄，danger=浅红，neutral=浅灰。

### `Banner`

```ts
{
  tone?: 'info' | 'ok' | 'warn' | 'error'   // 默认 info
  children: ReactNode
  action?: ReactNode
  role?: 'alert' | 'status'
  className?: string
} & DataAttrs
```

- 左侧状态图标 + 文案 + 可选 action；`data-*` 透传到根（如 `data-nwm-auto-settings-notice`、`data-nkb-skills-notice`）。

### `EmptyState`

```ts
{
  icon?: ReactNode
  title: string
  hint?: ReactNode
  action?: ReactNode
  compact?: boolean
  className?: string
} & DataAttrs
```

- 安静空状态：图标 + 标题 + 说明 + 一个主操作；`compact` 用于面板/抽屉内。一个空场景只给一个空状态。

### `Skeleton` / `SkeletonRows`

```ts
Skeleton: { width?: number|string; height?: number|string; radius?: number|string; className?: string }
SkeletonRows: { rows?: number; label?: string; widths?: readonly number[]; className?: string }
```

- `SkeletonRows` 带 `role=status`、`aria-live=polite`、`aria-label`；`widths` 为百分比数组；用于 loading 骨架，避免空白页。

### `InfoHelp`

```ts
{ label: string; children: ReactNode; className?: string }
```

- 渲染原生 `<details class="wb-help">` + info 图标 summary + `.wb-help__panel[role=note]`；Esc 关闭；适合作用域说明、字段解释；支持 `data-*` 透传（通过展开属性或外层）。

## API 客户端（`api.ts`）

从 `shared/workbench-ui/client/api.ts` 导入：

```ts
import { createApiClient, ApiError, isApiError, isAbortError, describeWorkbenchError, errorCodeOf } from '../../../../shared/workbench-ui/client/api'
const api = createApiClient('workbench-memory') // 生成同源 /api/workbench-memory/* 请求
```

- `createApiClient(prefix, defaults?)` → `api(path, { method, body, signal, headers, ... })`；内部带同源凭据、JSON、错误归一化。
- `describeWorkbenchError(error, fallback?)` 输出用户可读中文错误（不含原始错误码）；`errorCodeOf(error)` 用于业务分支判断；`isAbortError(error)` 忽略取消。
- 不要在 UI 文案里直接拼接错误码/堆栈；错误提示用 `Banner` 或内联 `error`。
