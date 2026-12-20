---
name: dsh-plugin-design-kit
description: >-
  Design, build, or upgrade DeepSeek Harness (DSH) Web Client plugin panels in the No996 workbench visual language: unified 64px PageHeader with inline tabs, full-bleed PageBody, self-drawn Select/Input/Button/Dialog/SideSheet controls, overview / master-detail / settings / reader layouts, dark + narrow (<=960px) behavior, design mockups, and UI contract + browser E2E verification. Use when building or polishing a DSH plugin main panel, sidebar summary, right-rail reader, or settings UI (e.g. workbench-memory / workbench-knowledge style), or when reusing the shared workbench-ui tokens/ui.tsx layer.
---

# DSH Plugin Design Kit（不加班工作台风格 · 插件设计规范 + UI 复用）

一套可复用的 DeepSeek Harness（DSH）Web Client 插件界面方案：**统一页头、满版布局、自绘控件、共享令牌、可复用 `ui.tsx`**，已在「记忆」「知识库」两个真实插件上落地并经浏览器 E2E 验证。

> 下方所有相对路径均相对本 skill 目录（安装后通常位于 `~/.agents/skills/dsh-plugin-design-kit/`）。
> 仓库：`https://github.com/NewbieCheng/dsh-plugin-design-kit`。

## 何时使用

- 新建一个 DSH Web Client 插件的主面板 / 侧栏入口 / 右侧栏摘要 / 阅读器 / 设置页。
- 把现有插件界面统一升级为「今天不加班」工作台风格：满版、细线、浅纸面、橙色强调、自绘控件。
- 需要直接复用 `shared/workbench-ui/client/`（`tokens.css`、`ui.tsx`、`api.ts`）及其页面模式与测试守卫。

不适用于：Host/后端协议设计（用 `dsh-plugin-backend`）、纯聊天/输入框微调（用 `dsh-ui-extension`）、通用网站设计（用 `no996-design-kit`）。

## 核心原则（先记住）

1. **一套壳**：每个页面（含 loading / error / 未配置引导）都由 `PageShell + PageHeader + PageBody` 组成；页头 64px，标题与下划线页签同行，右侧 actions；≤960px 自动折两行（91px）。
2. **满版**：页面根 100% 宽高，头部与 1px 底边通栏；不要居中窄帧、外层浮动大卡片、底部版本/数据根页脚。
3. **控件自绘**：页面 TSX 禁写原生 `<select>/<option>/<input>/<textarea>/<button>`；一律用共享组件或 `Pressable`。官方 primitives 仅用于：图标、`Tooltip`、`Checkbox`、`Switch`、`MarkdownText`/`MarkdownDelegateProvider`、`ImageLightbox` 相关工具、`HoverCard`。不要再直接 import 官方 `Button`、`Input`、`Modal`、`SegmentedControl`。
4. **令牌化**：只用 `var(--wb-*)` / `var(--dsw-alias-*)` / `color-mix(...)`；不在插件 TSX/CSS 写死 hex/rgb/hsl。`.wb-ui` 是令牌作用域，portal 到 body 的浮层也要带 `.wb-ui`（共享封装已处理）。
5. **行为不变**：Host 接口、路由、数据流、槽位注册、右侧栏分屏、既有 `data-*` 测试钩子全部保留；交互形态变化（原生 select → 自绘 Select 等）必须同步更新测试。
6. **先图后码**：视觉任务先出定调图并让用户确认，再实现；实现后用真实浏览器截图对照验收。

## 工作流

### 1. 读项目与约束

- 读目标仓库 `AGENTS.md`、插件 README、`shared/workbench-ui/client/{ui.tsx,tokens.css,api.ts}`、现有页面源码与测试。
- 确认 Host/Client 构建方式（例如 `plugins/<name>/scripts/build.mjs --client-only`）、样式注入方式、槽位与测试钩子。
- 记录不能破坏的 `data-*` 钩子与关键业务行为（参考 `references/verification.md`）。

### 2. 定调图（视觉任务必做）

- 按 `references/mockup-brief.md` 生成或复用定调图；参考锚点图在 `assets/mockups/`：记忆概览/条目、知识库总控台/资料库、新建抽屉、初始化引导、右侧栏分屏、共享控件总览。
- 先给用户确认视觉方向（页头、字体尺度、面板、下拉、按钮、选中态、空态），再开始改代码。
- 已有设计系统时直接令牌映射；不要把 mockup 里的假文案/假数字带入实现。

### 3. 复用共享层

```bash
# 在目标插件仓库根目录执行；脚本会把 assets/shared-workbench-ui 复制到 shared/workbench-ui/client/
node <skillDir>/scripts/install-shared-ui.mjs .
```

- 已存在且内容不同时默认拒绝覆盖；确认要升级时加 `--force`（先用 `--dry-run` 预览）。
- 在插件 client 入口中：

```tsx
import {
  acquireSharedStyle,
  PageShell, PageHeader, PageBody,
  Button, IconButton, Pressable, Select, SearchField, Input, TextArea,
  Segmented, MenuButton, Dialog, ConfirmDialog, SideSheet,
  StatsStrip, NavRow, Chip, Banner, EmptyState, Skeleton, SkeletonRows, InfoHelp,
} from '../../../../shared/workbench-ui/client/ui'
import css from './styles.css' // 构建器按 text 载入

// apply(ctx) 内注入（示例）
ctx.effect(() => {
  const releaseShared = acquireSharedStyle() // 全文档只装一份共享样式
  const style = document.createElement('style')
  style.setAttribute('data-plugin', 'no996-workbench-<name>')
  style.textContent = css // 插件自有 CSS 追加在共享样式之后
  document.head.appendChild(style)
  return () => { style.remove(); releaseShared() }
}, 'workbench-<name>: scoped styles')
```

- **共享样式只装一份**：用 `acquireSharedStyle()`（引用计数，随 ctx.effect 释放），不要把 `SHARED_CSS` 拼进每个插件自己的 `<style>`。否则多个插件同时加载时，后注入的共享规则（如 `.wb-pressable { padding: 0 }`）会覆盖先注入插件的单类选择器（如 `.nwm-row` 的 padding），造成列表行挤在一起等跨插件样式冲突。插件自有 CSS 必须排在共享样式之后，才能可靠覆盖共享默认值。

- 组件完整 props 见 `references/component-api.md`，页面配方见 `references/page-patterns.md`。

### 4. 页面实现

- 根：`<PageShell className="<prefix>-root" data-workbench-<name>-panel="">`；内部 `PageHeader` + `PageBody`。
- 页签放 `PageHeader` 的 `tabs`，用 `tab.data` 挂 `data-nwm-tab` / `data-nkb-tab` 等钩子；`activeTab` 与面板切换由插件状态驱动。
- 两种主内容骨架：
  - **概览**：`PageBody` + `StatsStrip`（数字条，可点击）+ `NavRow`（细线分类行，可点击）+ 安静空状态。
  - **主从列表**：`PageBody fill` + 左列表面板（`.row` 钩子、选中行暖底+左强调条）+ 右详情（扁平细线，无嵌套卡片）；≤960px 列表↔详情切换并返回。
- 新建/编辑用 `SideSheet`（默认 520）；确认/删除用 `Dialog`/`ConfirmDialog`；设置作为页签或对话框；loading/error/未配置引导同样套 `PageShell + PageHeader`。
- 按需保留 `data-*` 钩子；交互控件挂载方式：
  - 自绘 `Select`：`triggerData={{ 'data-nwm-field': 'category' }}`；菜单项自动带 `[data-wb-option="<value>"]`。
  - `SearchField`：`inputData={{ 'data-nwm-field': 'search' }}`。
  - `Input`/`TextArea`：`data-*` 透传到内部原生 input/textarea。
  - 官方 `Checkbox`/`Switch` 不透传 `data-*`：把钩子放在包裹元素上，测试通过内部 `input` / `[role="switch"]` 操作。

### 5. 测试与验证

- 运行静态守卫（可直接套用本仓库的 `scripts/check-ui-contract.mjs`）：

```bash
node <skillDir>/scripts/check-ui-contract.mjs --plugin plugins/workbench-<name>
```

- 在仓库测试目录补一份静态契约测试（模板：`examples/ui-contract.test.mjs`）与浏览器 E2E（路线见 `references/verification.md`）。
- 浏览器 E2E 至少覆盖：页头一致性（高度/标题字号/左对齐/满版宽度）、无原生 `<select>` 且触发器只有 1 个 chevron、菜单 portal/键盘/外部点击、抽屉 Esc/焦点、窄屏 820、深色主题、0 page/console errors、截图到 `.verify/`（不提交）。
- 若有品牌插件/真实工作台，额外用品牌模式跑一次截图（验证橙色强调与品牌侧栏）；纯官方 host 下强调色跟随宿主默认主色，属正常。
- 构建产物：用 `--client-only` 重建 `lib/client.js`；不要在没有 Host 改动时重建 `lib/host.js`。

### 6. 交付

- 列清改动文件、保留/变更的 `data-*` 钩子、测试结果与截图路径。
- 未经用户明确要求不提交/推送；不把 `.verify/`、截图、临时脚本提交。

## 硬性规则

- 页面 TSX 中不得出现原生 `select/option/input/textarea/button` 标签，不得用 `createElement` 构造它们。
- 共享样式只用 `acquireSharedStyle()` 注入一次；不得在每个插件里重复注入 `SHARED_CSS`。
- 不写死颜色；不写 `.wb-header` / `.nkb-header` / 页脚（`nkb-footer`、版本号、数据根常驻条）等旧结构。
- 不用 iframe；不引入新 npm 依赖；不改 DSH 核心或其他插件；Host 路由/协议保持兼容。
- 浮层层级：官方 `Modal` 1000（共享 `Dialog` 通过 `.wb-dialog` 覆盖宽度）、`SideSheet` 1100、共享菜单/下拉 1300。
- 聊天/输入框/官方会话不要重画；插件只负责自己的主面板、侧栏摘要与文档阅读器等自有表面。

## 参考文件

| 文件 | 内容 |
|---|---|
| `references/plugin-design-spec.md` | 完整设计规范：令牌、页头/布局、逐页模式、禁止项、验收 |
| `references/component-api.md` | 共享组件 props 速查与用法示例 |
| `references/page-patterns.md` | 概览 / 主从 / 抽屉 / 设置 / 引导 / 摘要 / 阅读器代码配方 |
| `references/verification.md` | 静态守卫、Playwright E2E 模板、视觉一致性测量与排坑 |
| `references/mockup-brief.md` | 定调图 brief、配色/布局锚点、AI 生成与分析检查清单 |
| `assets/shared-workbench-ui/` | 可直接复制的 `tokens.css` / `ui.tsx` / `api.ts` |
| `assets/mockups/` | 已批准的 8 张视觉锚点图（1200px 优化版） |
| `scripts/install-shared-ui.mjs` | 将共享层安装到目标仓库（幂等、默认拒绝覆盖） |
| `scripts/check-ui-contract.mjs` | 插件 UI 静态契约检查器（可接入 CI） |
| `examples/` | 最小页面骨架与静态契约测试模板 |
