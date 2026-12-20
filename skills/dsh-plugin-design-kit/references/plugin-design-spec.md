# 不加班工作台 · DSH 插件 UI 设计规范（v3）

本规范来自「记忆」（`workbench-memory`）与「知识库」（`workbench-knowledge`）两个插件在 UI v3 的真实落地与浏览器验证，适用于所有「今天不加班」工作台风格的 DSH Web Client 插件主面板、侧栏摘要、文档阅读器与设置界面。

定调锚点图见 `assets/mockups/`；共享实现见 `assets/shared-workbench-ui/`。

## 1. 设计目标

- **同一产品**：多个插件共享同一页头、同一页面骨架、同一控件、同一字体尺度与间距；用户切换插件时不应感到换了一个产品。
- **满版工作台**：主面板 100% 宽高铺开，页头与 1px 分隔线通栏延伸；不再有居中窄帧、外层浮动大卡片、底部版本/数据根说明条。
- **纸面质感**：浅色纸面 + 细线 + 克制的橙色强调；面板通过 1px 边线与留白分隔，而不是重阴影和堆叠卡片。
- **控件统一**：所有按钮、下拉、搜索、输入、分段、菜单、弹窗、抽屉统一由共享层自绘；页面中不出现浏览器原生表单控件。
- **主题跟随**：颜色只引用语义令牌，自动跟随宿主浅/深色与品牌覆盖；不写死颜色。
- **行为兼容**：Host 接口、数据流、槽位注册、右侧栏分屏阅读与既有测试钩子保持可用。

## 2. 视觉语言与令牌

共享令牌定义在 `tokens.css` 的 `.wb-ui` 作用域内，永远不要写 `:root` / `body` / `html` 选择器。

### 2.1 颜色（映射到宿主语义令牌，由品牌层注入 No996 覆盖）

| 令牌 | 宿主来源 | 默认/品牌浅色 | 用途 |
|---|---|---|---|
| `--wb-bg` | `--dsw-alias-bg-base` | `#FBFBFC` | 页面与页头底色 |
| `--wb-surface` | `--dsw-alias-bg-layer-1` | `#FFFFFF` | 面板、输入、菜单、弹窗、抽屉表面 |
| `--wb-surface-2` | `--dsw-alias-bg-layer-2` | `#F7F8FA` | 分段底、弱填充、图标框 |
| `--wb-surface-3` | `--dsw-alias-bg-layer-3` | `#F1F3F5` | 更强弱底、只读框 |
| `--wb-fg` / `--wb-fg-2` / `--wb-muted` | `--dsw-alias-label-primary/secondary/tertiary` | `#0A0B0D` / `#63666E` / `#81858C` | 主文 / 次文 / 辅助 |
| `--wb-border` / `-strong` / `-stronger` | `--dsw-alias-border-l1/l2/l3` | 细线 | 分隔线 / 控件边 / hover 边 |
| `--wb-hover` / `--wb-active` | `--dsw-alias-interactive-bg-hover/active` | 浅灰 / 暖橙 | hover / 选中行 |
| `--wb-accent` / `--wb-accent-hover` / `--wb-accent-soft` | `--dsw-alias-brand-primary` / `--dsw-alias-button-primary-hover` / mix | `#FF6400` | 主操作、激活页签下划线、强调条、选中文本 |
| `--wb-on-accent` | `--dsw-alias-label-primary-foreground` | 随主题 | 主按钮/橙色底上的前景色（**不要用 label-on-color**，默认深色下会白底白字） |
| `--wb-ok` / `--wb-warn` / `--wb-danger`（及 `-soft`） | `--dsw-alias-state-*` | 绿 / 黄 / 红 | 状态、标签、错误 |
| `--wb-focus` | `--dsw-focus-ring-color` | 强调色 | 键盘 focus-visible |
| `--wb-elevation` | `--dsw-elevation-panel` | 轻阴影 | 仅浮层/菜单/抽屉 |

> 强调色必须消费宿主 `--dsw-alias-brand-primary`：在「今天不加班」品牌环境下是 `#FF6400` 橙色；在纯官方 Host 下会跟随宿主默认主色（深色下近白、浅色下近黑），这是正常且正确的主题跟随，不要为了截图好看而硬编码橙色。

### 2.2 字体与尺度

- 字体：`--wb-font`（`--dsw-font-family`，Alibaba PuHuiTi / PingFang SC / Microsoft YaHei 栈）。
- 字号：`xs 11.5` / `sm 12.5` / `base 13.5` / `md 15` / `lg 18` / `xl 20`；行高 1.55。
- 页头标题：20px / 600 / 28px 行高；页签：13.5px（激活 600 + 2px 强调色下划线，贴底边）。
- 概览数字：30px / 600，等宽数字（`font-variant-numeric: tabular-nums`）。
- 正文字号：条目/正文 13.5–14px；元信息 12.5px；小标签 11.5px。
- 粗体字重统一 600（`--wb-weight-strong`），避免 700 造成廉价感。

### 2.3 形态

- 圆角：按钮/输入/下拉 `10px`；面板/菜单/弹窗/抽屉 `12px`；标签 `6px`；分段控件外层 `10px`、内项 `7px`；图标框 `10px`。
- 控件高度：默认 36px（`--wb-control-h`），小号 30px；行内分段 30px；页面图标按钮 36px。
- 间距：页面左右 `--wb-gutter: clamp(16px, 1.7vw, 24px)`；内容块间距 16px；卡片/面板内边距 14–20px；主从列表分隔用 1px 细线，不靠大间距。
- 阴影：页面内容不用阴影；仅菜单/弹窗/抽屉/浮层使用 `--wb-elevation`。
- 图标：官方 `Icon*OutlineRegular` 线性图标，尺寸 14/16/18/20；禁止 emoji、文字箭头（`→` 仅可作按钮文案的一部分，箭头图标用官方 icon）、混用其他图标库。
- 动效：120–180ms 交互过渡（菜单/抽屉/按钮 hover）；`prefers-reduced-motion: reduce` 时关闭动画；不要页面级入场动画或持续闪烁。

## 3. 页面骨架与页头

### 3.1 结构

```tsx
<PageShell className="nwm-root" data-workbench-memory-panel="">
  <PageHeader
    title="记忆"
    titleId="nwm-title"
    tabs={MEMORY_TABS}
    activeTab={tab}
    onTabChange={...}
    tabsLabel="记忆页面导航"
    actions={headerActions}
  />
  <PageBody fill={...} data-nwm-panel={tab}>
    ...
  </PageBody>
</PageShell>
```

- `PageShell` 渲染 `.wb-page.wb-ui.<className>`：`width/height:100%`、`overflow:hidden`、纵向 flex、页面底色。
- `PageHeader` 渲染 `.wb-topbar`：总高 64px（含 1px 底边），由标题、可选返回按钮、下划线页签（`role="tablist"` / `role="tab"`）、右侧 actions 组成。
  - 页签通过 `tabs` 传入 `{ key, label, count?, hot?, data? }`；`data` 放测试钩子（如 `data-nwm-tab="overview"`）。
  - `actions` 放在最右，建议最多：一个图标按钮 + 一个主按钮（+ 可选状态点/图标按钮）；不要重复放置页面内已有入口（例如设置已是页签，页头就不要再放「数据根与设置」按钮）。
  - `back` 仅在需要返回的整页场景使用；主页面通常用顶部页签切换。
- `PageBody`：可滚动内容区，`padding: 20px gutter 32px`，列间距 16px；`fill` 形态为 `overflow:hidden; padding: 16px gutter`，供满高主从布局使用（内部面板各自滚动）。
- 所有状态（正常 / 加载 / 错误 / 未配置引导）都复用同一个 `PageShell + PageHeader`；加载/错误/引导不应脱离外壳或出现大片空白带。
- 不要给 `PageBody` 或根节点再加 `max-width` 居中框；只有阅读正文列（约 720–780px，左对齐）和设置表单（约 720–900px）可以在满版页面内限宽。

### 3.2 响应式（断点）

- `≤960px`：`.wb-topbar__row` 自动折两行：标题 + 右侧操作在第一行（44px），页签整行在第二行（40px），总高约 91px；两个插件必须保持同样的折行行为。页头右侧次要操作（如「立即同步」）可隐藏文字只留图标；主按钮保留短文案。
- `≤700px`：`--wb-gutter` 缩小，`PageBody` 边距 12px；`StatsStrip` 可改纵向或横向滚动；表单单列；主从布局切换为单列（列表↔详情/目录↔阅读），提供返回图标按钮。
- 交互目标 ≥30px；`focus-visible` 使用 2px 强调色描边 + 2px offset。
- 暗色与品牌：令牌驱动；不要为深色单独写死颜色。`Dialog` 使用官方 `Modal`（z-index 1000），`SideSheet` 1100，共享下拉/菜单 1300，确保浮层永远在抽屉/弹窗之上。

## 4. 共享控件规范

所有组件从 `shared/workbench-ui/client/ui.tsx` 导入；共享样式通过 `acquireSharedStyle()` 在文档中只注入一份（引用计数，排在所有插件自有 CSS 之前），`ctx.effect` 清理时释放；插件只把自己的 `<style data-plugin="...">` 追加在共享样式之后。**不要**每个插件各自拼接 `SHARED_CSS`，否则多个插件都挂载时，后注入的共享规则会覆盖先注入插件的单类选择器。完整 props 见 `references/component-api.md`。

| 组件 | 关键规则 |
|---|---|
| `Button` | `variant: primary / outline / ghost / danger / danger-ghost`；`size: md(36) / sm(30) / lg(40)`；主按钮每屏一个（主操作）；次按钮白底细边；danger-ghost 用于危险但非主操作（浅红底/红字）；支持 `icon`、`loading`、`disabled`，forwardRef 可作 Tooltip 锚点 |
| `IconButton` | 36px（sm 30px）图标按钮，内置官方 `Tooltip`（`label` 必填）；仅图标按钮必须有可访问名称 |
| `Pressable` | 语义按钮的轻量封装（`.wb-pressable`），用于列表行/树节点/卡片等整块可点击区域；页面里不得出现裸 `<button>` |
| `SearchField` | 自绘搜索框：放大镜 + 原生 input + 清除按钮；`inputData` 把 `data-*` 落到 input；支持回车 `onSubmit`、`size`、`fullWidth` |
| `Input` | 字段包装：label / hint / error / icon；原生属性与 `data-*` 落到内部 `<input>`；必填可用 label 文案「标题 *」 |
| `TextArea` | 多行字段：label / hint / error；原生属性与 `data-*` 落到 `<textarea>`；支持 `textareaClassName` |
| `Select` | **自定义 combobox，无原生 select**；`variant='toolbar'`（灰标签+黑值+单 chevron）用于筛选条，`variant='field'`（标签在上方）用于表单；菜单 portal 到 body，`.wb-ui` 作用域，`position:fixed` 自动上下翻转与视口夹取；键盘 ↑↓/Home/End/Enter/Space/Esc/Tab、首字母定位、外部点击关闭；选项 `role="option"`、`data-wb-option={value}`、选中显示一个 check；`triggerData/menuData/optionData` 传钩子 |
| `Segmented` | 自绘分段控件（`role="tablist"`/`role="tab"`），用于阅读/编辑等互斥模式；option 可带 `data`（如 `data-nkb-edit-toggle="edit"`） |
| `MenuButton` | 触发按钮 + portal 菜单（`role="menu"`/`menuitem`）；`items` 支持 icon/danger/disabled/onSelect/data；菜单项只在打开时挂载（测试先点触发器再点项）；可用 `triggerData`、`menuData` |
| `Dialog` | 基于官方 `Modal`；宽度通过 `.wb-dialog--sm/md/lg/xl` 覆盖官方默认 380px；内容与 footer 自动包 `.wb-ui`；`title`/`description`/`footer` |
| `ConfirmDialog` | 确认/危险操作：`tone: default/danger`、`busy`、`confirmData/cancelData`；危险确认按钮用 `danger`（浅红底红字）或按场景选用 primary，保持一致 |
| `SideSheet` | 右侧抽屉：默认宽 520px（`width` 可调）；遮罩 + 从右滑入；Esc 关闭、焦点圈定、关闭后返回触发元素焦点；头部标题 + 关闭 IconButton，底部固定操作区（取消在左，主按钮在右）；`data` 可挂 `data-nwm-sheet` |
| `StatsStrip` | 概览数字条：上下 1px 细线，列间 1px 竖线；每项 `{ key, value, label, hint?, onClick?, data? }`；可点击项渲染 button 并支持 `data-nwm-stat="entries"` 等钩子 |
| `NavRow` | 概览分类/入口行：38px 细边图标框 + 标题/说明 + 右侧计数 + 单 chevron；行间 1px 细线；可点击时渲染 button；`data` 挂 `data-nwm-category` / `data-nkb-entry` 等 |
| `Chip` | 小标签：accent/ok/warn/danger/neutral；不要用大色块徽章 |
| `Banner` | 状态条（info/ok/warn/error），可带 `action`；`role="alert"`/`status`；用于保存成功、错误、警告、离线等轻提示 |
| `EmptyState` | 安静空状态：图标 + 标题 + 一行说明 + 一个主操作；`compact` 用于面板内；一个空场景只给一个空状态，不要双空卡片 |
| `Skeleton` / `SkeletonRows` | 骨架块/文本行；按真实布局形状使用（概览=数字条+行；列表=工具栏+行；资料库=树+正文） |
| `InfoHelp` | 信息气泡（原生 `<details>`，Esc 关闭），用于作用域说明等辅助文案；不要用浏览器 alert/tooltip 塞长说明 |

### 4.1 官方 primitives 允许清单

- 图标：`Icon*OutlineRegular`（如 `IconPlusOutlineRegular`、`IconSearchOutlineRegular`、`IconChevronDownOutlineRegular`、`IconCloseOutlineRegular`、`IconInfoOutlineRegular`、`IconWarningOutlineRegular`、`IconClockOutlineRegular`、`IconEditOutlineRegular`、`IconCompareSplitOutlineRegular` 等）。
- `Tooltip`（共享 `IconButton`/`MenuButton` 已在内部使用；新增自定义图标按钮时也可用）。
- `Checkbox` / `Switch`（官方控件不可用自绘替代时；官方组件不透传 `data-*`，测试钩子挂在 wrapper 上）。
- `MarkdownText` / `MarkdownDelegateProvider`、`ImageLightbox` 相关工具（知识库阅读器）。
- 布局/主题/会话相关官方组件按插件既有能力使用；**不要**直接 import 官方 `Button`、`Input`、`Modal`、`SegmentedControl` 来替代共享控件。

## 5. 页面模式

### 5.1 概览页

- `PageHeader`（标题 + 页签 + 主操作）。
- `PageBody`（非 fill）：`StatsStrip` + `NavRow` 列表（+ 既有说明/摘要区）。
- 数字与计数必须来自真实接口；不可用字段显示「—」或隐藏该项，绝不显示示例数字或 0 兜底。
- 空库：一个安静的 `EmptyState` + 主操作；点击统计项/分类行/更新行应进入对应页签并带筛选（例如记忆概览数字 → 条目页、分类行 → 对应分类筛选、更新记录 → 条目页更新时间视图）。
- 页签内的空状态/加载/错误留在同一页面外壳内。

### 5.2 主从列表页（条目/资料库）

- `PageBody fill` + 两栏细边面板（12px 圆角、白底、1px 边、填满可用高度）；窄屏切换为单栏。
- 列表侧：顶部工具栏（搜索 + 筛选 Select + `InfoHelp` + 重置文本按钮）+ 列表头（计数/排序等）+ 可滚动列表。
  - 行：细线分隔、14px 上下留白；选中行 `--wb-active` 暖底 + 左侧 3px 强调色竖条；hover `--wb-hover`。
  - 行内容：标题 600 / 元信息 Chip / 一行摘要（可 2 行截断）/ 更新时间等。
- 详情侧：顶部标题与操做按钮；内容块用细线网格或分隔线，不加嵌套卡片/重阴影；正文/摘要编辑入口明确；空/加载/错误状态就地显示。
- 工具栏 `Select` 用 `variant="toolbar"`，通过 `triggerData` 保留原 `data-*` 筛选钩子；`[data-wb-option]` 用于 E2E 选值。
- 窄屏：列表隐藏详情、选中行进入详情并显示返回 `IconButton`（保留 `data-…-secondary-back` 等钩子）；返回后恢复列表滚动/搜索状态。

### 5.3 新建/编辑抽屉

- `SideSheet` 宽度 520（长表单可 560），头部标题（新建/编辑）；body 表单纵向排列，底部固定「取消」「保存」。
- 字段：`Input` / `TextArea` / `Select variant="field"`；保留原 `data-*` 字段钩子（例如 `data-nwm-field="title|body|category|scope|projectId|tags|revisionNote"`、`data-nkb-*`）。
- `Select` 在抽屉内打开菜单时 portal 到 body（z-index 1300 > 抽屉 1100），不被抽屉裁剪；Esc 优先关闭菜单，其次关闭抽屉（确保事件不会同时触发）。
- 保存成功：关闭抽屉 + 在页面顶部显示轻量 `Banner`/notice 并刷新数据；失败：内联 error 或 `Banner tone="error"`，不关闭抽屉、不丢输入。
- 版本冲突/CAS 等错误原样展示可读说明，不要只显示错误码。
- 删除/恢复等破坏性操作使用 `ConfirmDialog`。

### 5.4 设置页 / 数据根设置

- 作为页签时：满版内容 + 限宽表单（约 720–960px 左对齐，不居中整页窄卡）。
- 当前值用只读 `Input` 或描边信息行展示；修改区用 `Input` + 保存/取消（`Button primary`/`outline`）。
- 来源/锁定状态、提示 `Banner`、`InfoHelp` 用共享样式；页面底部不放版本号、数据根常驻说明条。
- 未配置/初始化引导：同一 `PageShell + PageHeader`（页签可隐藏），`PageBody` 内一个聚焦的引导面板（宽约 680–920px，左对齐或轻微居中皆可，但不要占满无边界）；主按钮提供明确下一步（如「设置记忆位置」「初始化知识库」），可展开为确认步骤并显示将创建的目录/影响说明。

### 5.5 侧栏摘要 / 输入区开关 / 阅读器

- 根节点带 `.wb-ui`（确保令牌可用）；保留原槽位注册与 `data-*` 钩子。
- 摘要：紧凑的标题行 + 状态点 + 计数 + 少量按钮；不嵌套大卡片/滚动条；颜色/圆角/字号与主面板一致。
- 阅读器：工具栏用共享 `IconButton`/`Button` + 官方 `Tooltip`；正文用官方 `MarkdownText` / 图片灯箱；不出现页脚/版本条；阅读正文可限宽，工具栏不裁切。
- 分屏阅读沿用原生右侧栏服务与 key 复用逻辑；只清理本插件 kind 的标签。

## 6. 参考落点：记忆插件（`workbench-memory`）

- 页签：`overview` 概览 / `memories` 条目 / `proposals` 待确认 / `traces` 自动记忆 / `settings` 设置；`data-nwm-tab="<key>"` 在页签上；`data-nwm-open-settings` 可作为 settings 页签别名。
- 页头：标题「记忆」；右侧刷新 `IconButton` + 主按钮「新建记忆」（空库可「新建第一条记忆」，`data-nwm-action="new-memory"`）。
- 根钩子：`data-workbench-memory-panel`、`data-nwm-root-source`、`data-nwm-root-locked`。
- 概览：`data-nwm-overview`；`StatsStrip`（`data-nwm-stat="entries|pending|cases"`）；`NavRow`（`data-nwm-category`、`data-nwm-entry="updates"`）；无示例数字；空库单个空状态（`data-nwm-overview-empty`）。
- 条目：`data-nwm-panel="memories"`；`SearchField`（`data-nwm-field="search"`）；筛选 `Select`（`data-nwm-field="category|scope|status"`，分类含 `uncategorized` 未分类）；`InfoHelp`；有筛选/搜索时显示「重置」；`.nwm-row` / `[data-doc-id]`；窄屏返回 `data-nwm-secondary-back`；详情保留 `编辑 / 改范围`、`版本历史` 等操作。
- 新建/编辑抽屉：`data-nwm-sheet="editor"`，字段 `data-nwm-field="title|body|category|scope|privacy|projectId|tags|revisionNote"`，保存 `data-nwm-action="save-document"`；分类/作用域/隐私选项使用纯中文标签（不要把内部 key 拼进可见文案）。
- 待确认：`.nwm-proposal`、接受/拒绝（`data-nwm-action="accept|reject"`、冲突时 keep-both/overwrite）。
- 自动记忆：`[data-workbench-memory-auto]`、`[data-nwm-auto-policy]`、`[data-nwm-native-status]`、`[data-nwm-paused-state]`、`[data-nwm-auto-setting]`（开关钩子在行 wrapper 上，内部为官方 `[role="switch"]`；`retentionDays` 在原生输入上）、`data-nwm-action="save-auto-settings"`、`[data-nwm-auto-settings-notice]`、`data-nwm-action="lookup-binding"`、`.nwm-traces`、`.wb-link.nwm-mono`。
- 设置：当前数据根、来源/锁定状态、修改数据根（`data-nwm-field="data-root"`、`data-nwm-action="save-config"`、`data-nwm-action="edit-config"`）；未配置引导「设置记忆位置」`data-nwm-action="setup-root"`；加载/错误/未配置均共用 `PageHeader`。
- 右侧摘要/输入区开关：保留 `data-workbench-memory-summary`、`data-nwm-side-*`、`data-nwm-side-control="aggregate"`（wrapper）、`data-workbench-memory-toggle` 等；官方 `Switch` 用于暂停/自动聚合开关。

## 7. 参考落点：知识库插件（`workbench-knowledge`）

- 页签：`home` 总控台 / `library` 资料库 / `projects` 项目 / `skills` 技能库 / `recent` 最近更新；`data-nkb-tab="<id>"`；面板 `data-nkb-panel` 与 `id="nkb-panel-*"`。
- 页头：标题「知识库」；右侧状态点 +「自动同步 · 文件监听」（≤960px 隐藏文字）、同步按钮（桌面「立即同步」/窄屏仅图标，`data-nkb-sync`）、主按钮「+ 添加资料」（`data-nkb-action="add-material"`；与新建文档入口 `data-nkb-toggle-new-doc` 衔接）、齿轮 `data-nkb-reconfigure`（tooltip「数据根与设置」）。
- **页脚已删除**：`nkb-footer` 的 JSX/CSS、任何插件版本号/数据根/说明条不得出现在页面底部或最近更新页底部。
- 总控台：`data-nkb-overview`；`StatsStrip`（`data-nkb-stat="docs|projects|recent"`）；`NavRow`（`data-nkb-entry={key}`，以及 `data-nkb-more`/`data-nkb-more-skills`）；`data-nkb-action="search-material"`；空状态 `data-nkb-overview-empty`/`data-nkb-home-empty`。
- 初始化/未配置：`data-nkb-overview-unconfigured`、`data-nkb-action="setup-root"`、`data-nkb-root-input`、`data-nkb-preview-btn`、`data-nkb-preview`、`data-nkb-dir`、`data-nkb-confirm-btn`、`data-nkb-setup-back` 等；preview→confirm 流程与 11 目录说明保留。
- 资料库：左侧目录树面板（约 240–262px）+ 右侧阅读/编辑面板；树顶部 `SearchField`（`data-nkb-search-input`）与搜索按钮/包含归档（`data-nkb-search-btn`、`data-nkb-search-include-archive`/`data-nkb-include-archive` 包裹官方 Checkbox）、新建文档 `+`（`data-nkb-toggle-new-doc`）；`data-nkb-tree` / `data-nkb-tree-dir` / `data-nkb-tree-file`；搜索/分类筛选条保留 `data-nkb-search-results`、`data-nkb-search-result`、`data-nkb-search-clear`、`data-nkb-category-bar`、`data-nkb-clear-category`、`data-nkb-category-empty`、`data-nkb-category-search-empty`。
- 文档工具栏：阅读/编辑 `Segmented`（`data-nkb-edit-toggle="edit|read"`、`data-nkb-editor-mode`）、分屏阅读（`data-nkb-split`）、更多 `MenuButton`（`data-nkb-more`，菜单项 `data-nkb-open-move` / `data-nkb-delete` 仅在打开后挂载）；编辑用共享 `TextArea`（`data-nkb-textarea`、`data-nkb-save`、`data-nkb-saved`、`data-nkb-dirty`）；新建/移动/删除用 `Dialog`/`ConfirmDialog`/`Input`/`Select`（保留 `data-nkb-new-doc-*`、`data-nkb-confirm-btn`、`data-nkb-target` 等）。
- 阅读器：继续用官方 `MarkdownText` + `MarkdownDelegateProvider`，相对图片经 `pathImages` 映射到 `/api/workbench-knowledge/raw?rel=...`；`data-nkb-reader`、`data-nkb-reader-title`、`data-nkb-reader-refresh`；右侧栏 `data-nkb-sidebar-reader`、`sidebarRightTabs.register`、`openContent(READER_KIND, ...)`、`openTabs`/`closeIn` 清理逻辑不变。
- 项目：`data-nkb-project-card` / `data-nkb-project-id` / `data-nkb-project-new`（打开新建项目 Dialog，提交 `data-nkb-project-create`）/ `data-nkb-field`（名称/类别/负责人/目标/下一步）/ `data-nkb-set-delivery` / `data-nkb-open-delivery` / `data-nkb-drafts` / `data-nkb-delivery-none`；`Select` 触发按钮（`data-nkb-delivery-select` 等）点击后用 `[data-wb-option]` 选值。
- 技能库：`data-nkb-skills-notice`、`data-nkb-skill`、`data-skill-status/valid/error/source/version` 等；保留“不执行/不安装/不启用”的诚实说明。
- 最近更新：`data-nkb-recent`、`data-nkb-check-now`、`data-nkb-sync-status`、`data-nkb-last-scan`、`data-nkb-changes` 等；不要在底部加回数据根说明条。
- 右侧栏摘要：`data-workbench-knowledge-summary` 与 `data-nkb-sidebar-summary` 并存；保留全部 `data-nkb-side-*` 钩子与 `sideState` 状态机；折叠/窄屏逻辑不要破坏。

## 8. 硬性禁止项（可自动化检查）

1. `plugins/*/src/client/*.tsx` 中不得出现原生 `<select` / `<option` / `<input` / `<textarea` / `<button` 标签，也不得用 `createElement` 创建它们。
2. 不得出现 `nkb-footer` / `nwm-footer`、底部插件版本号或数据根常驻说明条。
3. 插件 TSX/CSS 中不得写死颜色（hex / rgb / hsl）；只用 `--wb-*`、`--dsw-alias-*`、`color-mix(...)` 或映射到它们的局部变量。
4. 不得保留/新增 `.nkb-header*`、`.wb-header*`、`.nwm-page-head`、`.nwm-frame*` 等旧页头/窄框结构；统一 `PageHeader`。
5. 不得用 iframe；不得新增 npm 依赖；不得修改 DSH 核心或其他插件；未授权不改 Host 路由/协议。
6. 不得删除/改名关键测试钩子；因结构变化必须调整时，同步修改对应静态测试与 E2E，并在交付说明中列出变化。
7. 不得在页面 TSX 直接 import 官方 `Button` / `Input` / `Modal` / `SegmentedControl`。

## 9. 验证与验收

### 9.1 静态检查

- `node <skillDir>/scripts/check-ui-contract.mjs --plugin plugins/workbench-<name>`
- 在仓库静态测试中补充契约断言（见 `examples/ui-contract.test.mjs`）：无原生表单控件、无直接官方控件 import、无硬编码颜色、使用共享 `PageShell/PageHeader/PageBody`、保留关键 `data-*` 钩子、无 footer/旧 header、无 iframe。
- 构建：`node plugins/workbench-<name>/scripts/build.mjs --client-only` 成功，产物包含 `wb-topbar` 与共享 CSS（如 `--wb-radius`），官方 primitives 保持 external。

### 9.2 浏览器 E2E 至少覆盖

1. 真实官方 Host 隔离环境安装插件 → 从侧栏入口打开插件面板，确认不自动选中、不劫持首屏。
2. 页头一致性：记忆/知识库两插件 `.wb-topbar` 高度差 ≤0.5px（桌面 64px、窄屏 91px），标题 fontSize/fontWeight/lineHeight/左偏移一致；`.wb-topbar` 宽度 = 面板宽度；`PageBody` `max-width: none`。
3. 无页脚：面板文本不含「插件 no996-… v」「停用或卸载插件不会删除…」，无 `.nkb-footer`/`.nwm-footer`。
4. 自绘下拉：面板内 `select` 数量 0；触发器为 `role="combobox"` 的 button 且只有 1 个 chevron SVG；点击后 `.wb-select__menu[role="listbox"]` portal 到 body、`.wb-ui`、视口内夹取、选项含 `data-wb-option`、选中一个 check；Esc 关闭且 `aria-expanded=false`；点击选项后关闭并更新值。
5. 抽屉/弹窗：打开后内容不透明（截图前等 ≥220ms 动画完成）、Esc 可关闭、焦点返回、按钮/字段可操作。
6. 知识库资料库：树/搜索/编辑切换/阅读/相对图片 `naturalWidth > 0` 且 src 走 raw 路由；分屏阅读复用同一右侧栏标签；不出现 iframe。
7. 窄屏 820、深色（`prefers-color-scheme: dark` 或宿主暗色）、可选品牌模式（安装品牌+侧栏插件）截图；0 page errors、0 console errors（品牌模式缺业务服务时仅容忍 `/local/v1/*` 的 503）。
8. 保留业务 E2E：双向安装/知识库设置/项目/交付/绑定/分屏 intent/记忆共存/记忆自动记忆开关等。

### 9.3 验收标准

- 两插件（或新插件与参照插件）页头/页面骨架/控件视觉一致；核心页面截图与锚点图风格一致。
- 静态测试、浏览器 E2E 全部通过；无未处理错误；无控制台报错。
- 新页面在浅色/深色/820px/品牌模式下均可读可用；列表/详情/表单不发生溢出或裁切；页面满版铺开。

## 10. 已知坑与决策记录

- 官方 `Switch` / `Checkbox` 不接受 `data-*`：把测试钩子放包裹行/`<span data-...>` 上，E2E 用 `[role="switch"]` 或 `input` 操作。官方控件不支持 ref/data 时不要硬塞。
- 官方 `Modal` 宽度固定较窄且 z-index 1000：用 `.wb-dialog--sm/md/lg/xl` 双类覆盖宽度；内容/footer 要包 `.wb-ui` 以继承令牌（共享 `Dialog` 已处理）。
- 下拉/菜单使用 portal 后，React 事件仍会沿组件树冒泡：抽屉/根节点的全局 Esc 监听要判断当前是否有打开的浮层，避免 Esc 同时关闭菜单与抽屉。
- `SideSheet` / 下拉菜单有 120–220ms 入场动画；测试截图前应等待动画完成，否则截图会显得半透明。
- 主按钮文字色必须用 `--dsw-alias-label-primary-foreground`（不要用 `label-on-color`）：默认深色下主色近白，用错会导致白底白字。
- 品牌覆盖 vs 纯官方 Host：强调色会随宿主/品牌令牌变化；不要在插件里硬编码 `#FF6400`、也不要为了截图好看改变主题令牌。
- `PageHeader` DOM 是 `.wb-topbar__row` 直接包含 back/title/tabs/actions；窄屏折行由 CSS flex-wrap 完成，不要在各插件内自行重写页头。
- 标签/按钮文案不要带内部枚举值（如「个人偏好（preference）」）；内部值放 `value` 与 `data-*`，可见文案保持纯中文。
- 筛选重置按钮可在无筛选时隐藏（更干净）；如需常显，提供 disabled 样式而非可点击无操作。
- 正文编辑保存后以服务端结果为准；CAS 冲突保留用户输入并提供可读提示。
- 静态检查里的“无原生控件”只扫描页面 TSX（共享 `ui.tsx` 内部当然会渲染 input/button）；不要把共享实现或官方 primitives 误判为违规。
- 不要把 `.verify/`、截图、临时脚本提交到产品仓库；本 skill 仓库的 `assets/mockups/` 是专门保留的锚点图。
- **跨插件共享 CSS 冲突**：两个插件都内联 `SHARED_CSS` 时，后挂载插件的 `.wb-pressable { padding: 0 }` 等共享规则会覆盖先挂载插件的 `.nwm-row { padding: 18px ... }`（同特异性、后者在后），表现为列表行挤在一起、按钮/输入间距丢失。必须用 `acquireSharedStyle()` 单例；并在双插件 E2E 里断言关键插件类的 computed padding/gap 不为 0（单插件 E2E 发现不了这个回归）。
