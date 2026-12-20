# 验证手册（静态契约 + 浏览器 E2E + 视觉验收）

目标：证明插件 UI **真的**符合设计规范，而不只是「看起来差不多」。最少要有：静态契约测试 + 真实 Host 浏览器 E2E + 截图验收。

## 1. 构建与静态检查

```bash
# 1) 只重建 Client（未改 Host 时不要重建 lib/host.js）
node plugins/workbench-<name>/scripts/build.mjs --client-only

# 2) 用本 skill 的检查器扫描插件
node <skillDir>/scripts/check-ui-contract.mjs --plugin plugins/workbench-<name>

# 3) 在仓库测试目录加入静态契约测试（模板见 examples/ui-contract.test.mjs）
node --experimental-strip-types --test tests/local/rework/<name>-ui.test.mjs
```

`check-ui-contract.mjs` 检查项：

- 插件 TSX 无原生 `<select>/<option>/<input>/<textarea>/<button>` 与 `createElement` 构造；
- 不直接 import 官方 `Button`/`Input`/`Modal`/`SegmentedControl`（`SelectField` 等旧封装同样禁用）；
- 插件 TSX/CSS 无写死颜色（hex/rgb/hsl）；
- 使用共享层：`shared/workbench-ui/client/ui`、`acquireSharedStyle`、`PageShell`、`PageHeader`、`PageBody`；不得再每个插件内联 `SHARED_CSS`；
- 无旧页头类（`.nkb-header`/`.wb-header`/`.nwm-page-head`）、无 footer（`nkb-footer`/`nwm-footer`）、无 iframe；
- 可选：确认目标仓库 `shared/workbench-ui/client/ui.tsx` 存在（`--shared-dir` 或 `<repo>/shared/...`）。

插件自己的静态测试还应断言（见模板）：

- 关键 `data-*` 钩子仍在源码/构建产物中；
- 右/左侧槽位、分屏注册代码仍在（如 `sidebarRightTabs.register`、`openContent(`、`MarkdownText`、`pathImages`）；
- 构建产物 `lib/client.js` 含 `wb-topbar`、`--wb-radius` 且官方 primitives 保持 external；
- 业务纯模型测试（数字/空值/可用性判断）保留。

## 2. 浏览器 E2E（Playwright / 官方 Host 隔离环境）

参考仓库里的真实测试（按可移植性排序）：

- 双装 UI 一致性：`tests/local/rework/ui-v3-design-parity.mjs`（页头/页脚/下拉/抽屉/窄屏/深色/图片/品牌模式）
- 阅读与右侧栏分屏：`tests/local/rework/ui-v2-browser-e2e.mjs`
- 记忆单装：`tests/local/workbench-memory-native/browser-e2e.mjs`
- 知识库单装：`tests/local/workbench-knowledge/browser-e2e.mjs`
- 双装合并：`tests/local/workbench-first-phase/browser-e2e.mjs`、`tests/local/workbench-m2/browser-e2e.mjs`

### 2.1 环境骨架

- 用 `mkdtemp` 隔离 `DSH_HOME`、workspace、数据根、设置目录；不碰真实用户 profile/凭据。
- 首次 `startOfficialHost` 预热 → `dsh plugin --profile web add <pluginDir...>` 安装插件 → 再次启动 Host。
- 测试数据通过真实服务写入或受权 API 配置（例如 memory 用 `createBrainService` 种子；knowledge 用 `/config` + `/bootstrap/confirm` + 写文件 + `/sync`）。
- 读取登录 URL 后不打印/保存 token；日志需脱敏。
- 浏览器：`chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox'] })`；viewport 1440×900 与 820×1000。

### 2.2 视觉一致性测量（核心）

```js
const measure = (panelSel) => page.evaluate((sel) => {
  const panel = document.querySelector(sel)
  const header = panel?.querySelector('.wb-topbar')
  const title = header?.querySelector('.wb-topbar__title')
  const body = panel?.querySelector('.wb-page__body')
  if (!panel || !header || !title || !body) return null
  const pr = panel.getBoundingClientRect()
  const hr = header.getBoundingClientRect()
  const ts = getComputedStyle(title)
  return {
    panel: { x: pr.x, y: pr.y, w: pr.width, h: pr.height },
    header: { x: hr.x, y: hr.y, w: hr.width, h: hr.height },
    title: { fontSize: ts.fontSize, fontWeight: ts.fontWeight, lineHeight: ts.lineHeight },
    titleLeft: title.getBoundingClientRect().left - pr.left,
    bodyMaxWidth: getComputedStyle(body).maxWidth,
    nativeSelects: panel.querySelectorAll('select').length,
  }
}, panelSel)
```

断言参考（两插件对比）：

- 桌面：`|mem.header.h - kb.header.h| <= 0.5` 且约 64px；标题 `20px / 600 / 28px`；`titleLeft` 差 ≤1px。
- 窄屏 820：两插件页头高度相等（约 91px）；标题字号一致；`header.w <= panel.w + 1`。
- 满版：`|header.w - panel.w| <= 1`；`bodyMaxWidth === 'none'`。
- 页脚：面板文本不含「插件 no996-… v」「停用或卸载插件不会删除…」；无 `.nkb-footer`/`.nwm-footer`。

### 2.3 自绘下拉验收

```js
const trigger = page.locator('[data-…-panel] [data-nwm-field="category"]').first()
assert.equal(await trigger.getAttribute('role'), 'combobox')
assert.equal(await trigger.locator('svg').count(), 1, 'single chevron')
assert.equal(await page.locator('[data-…-panel] select').count(), 0, 'no native select')
await trigger.click()
const menu = page.locator('.wb-select__menu[role="listbox"]')
await menu.waitFor()
await page.waitForTimeout(220) // 等入场动画结束再截图
// 菜单：portal 到 body、.wb-ui、role=listbox、选项 [data-wb-option]、选中一个 check、视口内
await page.screenshot({ path: join(evidenceDir, 'dropdown-open.png') })
await page.keyboard.press('Escape')
await page.waitForFunction(() => !document.querySelector('.wb-select__menu[role="listbox"]'))
assert.equal(await trigger.getAttribute('aria-expanded'), 'false')
await trigger.click()
await page.locator('.wb-select__menu [data-wb-option="preference"]').click()
// 断言 trigger 显示值更新且菜单关闭
```

### 2.4 抽屉/弹窗验收

- 等待 `.wb-sheet[role="dialog"]` 后等 ≥260ms 再截图（避免 180ms 入场动画导致半透明）。
- 验证标题、关键字段钩子、Esc 关闭/焦点返回；保存后关闭抽屉并出现成功提示；失败不关闭。
- `ConfirmDialog`/`Dialog`：验证 `open` 后 title/buttons；确认/取消回调；`confirmData` 点击。

### 2.4 双插件共享样式验收（必做）

同时安装/打开两个使用共享层的插件（例如记忆 + 知识库），然后断言插件自有类的关键间距没有被另一插件的共享 CSS 重置：

```js
const row = await page.evaluate(() => {
  const el = document.querySelector('[data-workbench-memory-panel] .nwm-row')
  const cs = getComputedStyle(el)
  return { paddingTop: parseFloat(cs.paddingTop), paddingBottom: parseFloat(cs.paddingBottom), paddingLeft: parseFloat(cs.paddingLeft), gap: parseFloat(cs.gap) }
})
assert.ok(row.paddingTop >= 14 && row.paddingBottom >= 14, `row padding survives dual-plugin CSS: ${JSON.stringify(row)}`)
assert.equal(await page.locator('style[data-workbench-ui-shared]').count(), 1, 'shared stylesheet is injected once')
```

单插件 E2E 无法发现 `.wb-pressable` 覆盖 `.nwm-row` 这类跨插件同级特异性冲突，必须有双插件断言。

### 2.5 深色 / 窄屏 / 品牌模式

- 深色：`await page.emulateMedia({ colorScheme: 'dark' })`（或宿主主题切换），等待 ≥800ms；断言面板背景亮度下降（例如 `luminance(dark) < luminance(light)`），截图；确保主按钮前景可见（不会白底白字）。
- 窄屏：`page.setViewportSize({ width: 820, height: 1000 })`；测量页头、检查无横向溢出、列表↔详情返回可用；截图。
- 品牌模式（可选但推荐）：额外安装 `workbench-sidebar` + `workbench-brand`（顺序：sidebar → brand → 目标插件），验证橙色强调、品牌侧栏、真实外观。若隔离环境没有业务服务，品牌侧栏的 `/local/v1/*` 可能返回 503；只容忍该路径的 503，其余错误仍应失败。默认模式应保持 0 page/console errors。
- 导航兼容：品牌模式下入口可能是 `getByRole('button', { name, exact: true }).last()`（aria-label 在窄屏图标态仍可用）；非品牌模式用侧栏按钮 `.first()`。

### 2.6 知识库阅读器专项

- 打开文档后等待 `[data-nkb-reader="<rel>"]`；断言其中 `img` 的 `complete && naturalWidth > 0` 且 `src` 含 `/api/workbench-knowledge/raw?rel=`。
- 切到编辑：`[data-nkb-edit-toggle="edit"]` → `[data-nkb-textarea]` 可见；切回阅读；`data-nkb-editor-mode` 同步。
- 分屏：点击 `[data-nkb-split]`，等待原生右侧栏 `[data-nkb-sidebar-reader="<rel>"]`；切换第二篇文档时同一右侧栏 key 复用，不新增重复标签；无 iframe。
- 确认页面底部无版本/数据根页脚（包括最近更新页）。

## 3. 截图与证据

- 保存到 `.verify/<feature>/`（git 忽略，不提交）；命名 `01-…png`、`02-…png`。
- 交付时挑选关键截图展示：概览、主从列表、下拉打开态、新建抽屉、资料库阅读、窄屏/深色/品牌模式。
- 截图前等交互动画结束；固定 viewport；关闭无关 toast/弹层。

## 4. 常见失败与排查

| 现象 | 原因 | 处理 |
|---|---|---|
| 主按钮白底白字（默认深色） | 用了 `label-on-color` 作前景 | `--wb-on-accent` 用 `--dsw-alias-label-primary-foreground` |
| 下拉/菜单透明或位置被裁 | 截图撞上动画；或菜单未 portal | 截图前等 ≥220ms；确认 `position: fixed` + `.wb-ui` + portal 到 body |
| 下拉在弹窗/抽屉被挡 | z-index 小于浮层 | 共享下拉/菜单 1300 > SideSheet 1100 > Modal 1000 |
| Esc 同时关了菜单和抽屉 | 事件冒泡到根/抽屉监听 | 抽屉/根监听先判断 `[role="listbox"]`/`[role="menu"]` 或 `defaultPrevented` |
| `data-*` 钩子测试找不到 | 官方 Switch/Checkbox 不透传 data | 钩子挂 wrapper；用 `[role="switch"]`/`input` 操作 |
| 列表行/按钮在双插件环境里挤在一起、padding 变 0 | 每个插件都内联了一份 `SHARED_CSS`；后挂载插件的共享重置覆盖了先挂载插件的插件类 | 改用 `acquireSharedStyle()` 单例（排在插件 CSS 之前）；双插件 E2E 断言 computed padding 与共享 style 数量 |
| 自绘 Select 选择后无变化 | 测试用了 `.selectOption()` | 改点击 trigger + `[data-wb-option="value"]`；同名 field 用容器限定 |
| 窄屏页头高度不一致 | 两插件 actions 文案/数量导致额外折行，或自定义了 header | 统一 `PageHeader`；≤960px 次要按钮隐藏文字只留图标 |
| 浏览器测试出现 503 | 品牌/业务服务未安装或数据根未配置 | 只容忍预期的 `/local/v1/*` 503；其余必须为 0 |
| 构建产物仍是旧 UI | 只改了源没重建 | `node plugins/workbench-<name>/scripts/build.mjs --client-only` |
| 静态测试误报原生控件 | 扫到评论/共享实现/官方控件 | 只扫插件 `src/client` 的页面 TSX；注释写「select element」而不是 `<select>` |

## 5. 验收清单（交付前逐项打勾）

- [ ] 页面全部走 `PageShell + PageHeader + PageBody`；loading/error/未配置同样有页头。
- [ ] 桌面页头 64px、窄屏 91px，两个插件高度/标题样式/左偏移一致（≤0.5px）。
- [ ] 满版：无窄帧、`PageBody max-width: none`、页头宽度=面板宽度。
- [ ] 无页脚/版本/数据根常驻条；无旧 header 类。
- [ ] 页面 TSX 无原生表单控件/裸 button；共享 Select 为 portal listbox、单 chevron、键盘与外部点击可用。
- [ ] 选中行暖底 + 左强调条；空状态安静且唯一；按钮层级正确（每屏一个主按钮）。
- [ ] 深色/窄屏/品牌模式截图检查通过；无文字溢出/裁切。
- [ ] 静态测试、业务 Host 测试、浏览器 E2E 全绿；0 page/console errors。
- [ ] 保留所有关键 `data-*` 钩子；变更清单已写入交付说明。
- [ ] 未提交 `.verify/`、临时文件；未擅自 commit/push。
