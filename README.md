# DSH Plugin Design Kit · 不加班工作台插件设计规范 + UI 复用

一套面向 **DeepSeek Harness（DSH）Web Client 插件**的界面设计规范与可复用 UI 套件，提取自「今天不加班 AI 工作台」中记忆（`workbench-memory`）与知识库（`workbench-knowledge`）两个插件 UI v3 的真实落地与浏览器验证。

- **一份设计规范**：No996 工作台视觉语言、64px 统一页头、满版布局、自绘控件、概览/主从/抽屉/设置/阅读器/侧栏摘要等页面模式、禁止项与验收清单。
- **一套共享 UI**：`shared/workbench-ui/client/{tokens.css,ui.tsx,api.ts}`，可直接安装进任意插件仓库复用。
- **一个 AI Skill**：`dsh-plugin-design-kit`，安装后下次开发 DSH 插件界面时会自动加载；先出定调图 → 复用共享层 → 按配方实现 → 静态契约 + 浏览器 E2E 验证。
- **可执行工具**：`install-shared-ui.mjs`（幂等安装共享层）、`check-ui-contract.mjs`（静态契约检查器）、自测与示例模板。
- **视觉锚点**：8 张已批准的定调图（记忆概览/条目/新建抽屉、知识库总控台/资料库/初始化/右侧栏分屏、共享控件总览）。

## 快速开始

### 1. 安装 Skill（全局）

```bash
npx skills add NewbieCheng/dsh-plugin-design-kit -g --skill dsh-plugin-design-kit --copy -y
```

安装后 skill 位于 `~/.agents/skills/dsh-plugin-design-kit/`（也可直接在本仓库 `skills/dsh-plugin-design-kit/` 使用）。在支持 skills 的 agent（DSH / Codex 等）中新开会话即可按描述自动加载，或显式引用 `dsh-plugin-design-kit`。

手动安装也可以：

```bash
git clone --depth 1 https://github.com/NewbieCheng/dsh-plugin-design-kit.git
cp -r dsh-plugin-design-kit/skills/dsh-plugin-design-kit ~/.agents/skills/
```

### 2. 在插件仓库复用共享 UI

```bash
# 在目标插件仓库根目录执行（脚本在本 skill 的 scripts/ 下）
node ~/.agents/skills/dsh-plugin-design-kit/scripts/install-shared-ui.mjs .
```

脚本会把 `tokens.css` / `ui.tsx` / `api.ts` 复制到 `<目标仓库>/shared/workbench-ui/client/`；已存在且内容不同时默认拒绝覆盖（`--dry-run` 预览，`--force` 强制升级）。

然后在插件入口：

```tsx
import {
  acquireSharedStyle,
  PageShell, PageHeader, PageBody,
  Button, IconButton, Pressable, Select, SearchField, Input, TextArea,
  Segmented, MenuButton, Dialog, ConfirmDialog, SideSheet,
  StatsStrip, NavRow, Chip, Banner, EmptyState, Skeleton, SkeletonRows, InfoHelp,
} from '../../../../shared/workbench-ui/client/ui'

ctx.effect(() => {
  const releaseShared = acquireSharedStyle()
  const style = document.createElement('style')
  style.setAttribute('data-plugin', 'no996-workbench-<name>')
  style.textContent = css
  document.head.appendChild(style)
  return () => { style.remove(); releaseShared() }
}, 'workbench-<name>: scoped styles')
```

> 共享样式由 `acquireSharedStyle()` 在文档中只注入一份并排在所有插件样式之前，避免多个插件各自注入 `SHARED_CSS` 时后加载者覆盖先加载插件的插件类规则（例如把 `.nwm-row` 的 padding 重置为 0）。

### 3. 检查 UI 契约

```bash
node ~/.agents/skills/dsh-plugin-design-kit/scripts/check-ui-contract.mjs --plugin plugins/workbench-<name>
```

检查：页面 TSX 无原生表单控件/裸 button、无硬编码颜色、无旧页头/footer/iframe、无直接 import 官方 Button/Input/Modal/SegmentedControl、已安装并使用共享 `PageShell/PageHeader/PageBody` 与 `acquireSharedStyle`（不得重复注入 `SHARED_CSS`）。

## 仓库结构

```text
skills/dsh-plugin-design-kit/
  SKILL.md                          # Skill 入口：何时用 + 工作流 + 硬性规则
  references/
    plugin-design-spec.md           # 完整设计规范（令牌/页头/页面模式/禁止项/验收）
    component-api.md                # 共享组件 props 速查与示例
    page-patterns.md                # 概览/主从/抽屉/设置/引导/摘要/阅读器配方
    verification.md                 # 静态契约 + Playwright E2E + 视觉验收 + 排坑
    mockup-brief.md                 # 定调图视觉方向与生成模板
  assets/
    shared-workbench-ui/            # tokens.css / ui.tsx / api.ts（可直接复制）
    mockups/                        # 8 张已批准锚点图（1200px 优化版）
  scripts/
    install-shared-ui.mjs           # 安装/升级共享层（幂等）
    check-ui-contract.mjs           # UI 静态契约检查器
  examples/
    panel-skeleton.tsx              # 最小 v3 主面板骨架（含页签/概览/主从/抽屉）
    ui-contract.test.mjs            # 仓库静态契约测试模板
tests/kit.test.mjs                  # 本仓库脚本自测（node --test）
```

## 自测

```bash
node --test tests/kit.test.mjs
```

覆盖：安装脚本幂等/冲突保护、干净插件夹具通过检查、原生控件/硬编码颜色/footer/旧 header/iframe/官方控件 import 被检出、共享层缺失或过期被检出、重复注入 `SHARED_CSS` 被检出。

## 设计要点（TL;DR）

- **统一壳**：每个页面（含 loading / error / 未配置）都是 `PageShell + PageHeader + PageBody`；页头 64px：20px/600 标题 + 同排下划线页签 + 右侧 actions；≤960px 折两行（91px）。
- **满版**：头部与 1px 底边通栏、页面根 100% 宽高；删除居中窄框与底部版本/数据根页脚。
- **自绘控件**：共享 `Select` 为 portal 自定义 listbox（单 chevron、键盘、Esc、外部点击），页面 TSX 不出现原生 `select/option/input/textarea/button`；官方 primitives 只用于图标、Tooltip、Checkbox、Switch、MarkdownText、ImageLightbox。
- **令牌**：只用 `--wb-*` / `--dsw-alias-*` / `color-mix`，强调色消费宿主 `--dsw-alias-brand-primary`（品牌环境为 `#FF6400`，纯官方 host 跟随宿主默认主色）；主按钮前景用 `--dsw-alias-label-primary-foreground`。
- **共享样式单例**：`acquireSharedStyle()` 在文档中只注入一份共享 `<style data-workbench-ui-shared>` 并排在所有插件 CSS 之前，引用计数随 `ctx.effect` 释放；禁止每个插件重复内联 `SHARED_CSS`（否则后挂载插件会覆盖先挂载插件的 `.nwm-row` 等单类规则）。
- **验证**：静态契约 + 真实 Host 浏览器 E2E（页头高度/标题一致、无原生 select、抽屉/下拉/键盘、820 窄屏、深色、品牌模式、相对图片、右侧栏分屏、0 page/console errors）。

## 参考实现

本套规范在 `NewbieCheng/no996-workbench-web` 的 `plugins/workbench-memory` 与 `plugins/workbench-knowledge` 中落地：

- 共享层：`shared/workbench-ui/client/{tokens.css,ui.tsx,api.ts}`（与本仓库 `assets/shared-workbench-ui/` 同源）
- 规范：主仓库 `docs/ui-guidelines.md` 的「记忆与知识库（UI v3）」章节（本仓库 `references/plugin-design-spec.md` 为完整版）
- 一致性 E2E：`tests/local/rework/ui-v3-design-parity.mjs`（支持 `UI_V3_BRAND=1` 验证品牌真实外观）
- 静态契约：`tests/local/rework/ui-v3-design-contract.test.mjs`

## 更新与同步

当主项目共享层或规范演进时：

1. 用 `assets/shared-workbench-ui/` 与主项目 `shared/workbench-ui/client/` 做 diff，同步更新并重建本仓库；
2. 更新 `references/` 对应章节与 `assets/mockups/` 锚点图；
3. 跑 `node --test tests/kit.test.mjs`；
4. 按语义化版本提交（示例：`feat: sync shared workbench-ui v3.1`）。
