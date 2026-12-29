# AGENTS.md

DigitalPlatform_app 移动端/App 指南。通用项目信息见根目录 [AGENTS.md](../AGENTS.md)。

## 技术栈

uni-app（Vue 3 + TypeScript）跨平台应用，支持 H5、Android、iOS、微信小程序。

## 关键命令

```bash
pnpm install                   # 安装依赖
pnpm run dev:h5                # H5 开发
pnpm run build:h5-pro          # H5 生产构建
pnpm run dev:app-android       # Android App 开发
pnpm run build:app-android     # Android App 打包
pnpm run dev:app-ios           # iOS App 开发
pnpm run build:app-ios         # iOS App 打包
pnpm run dev:mp-weixin         # 微信小程序开发
pnpm run type-check            # TypeScript 类型检查
```

H5 dev 的接口走 `vite.config.ts` 的 `^/api` proxy，后端地址只能从那里的 `target` 读，不要另猜。当前 `target` 是 `http://127.0.0.1:8097/`（本机 dev API）。仓库 HEAD 里的 `192.168.190.42:8097` 在本机连不通（curl 超时，全站接口 000），换机器前先 `curl` 确认目标可达。

⚠️ 本机默认 node 16.15.1 跑不动 pnpm，先切 `/usr/local/n/versions/node/20.12.1/bin`。

## 架构要点

- **页面**：`src/pages/`（追溯信息、工作计划、打卡、按灯、蓝牙打印等）；**API** `src/api/`（TS + Axios）；**状态** Pinia-like `src/store/`；**工具** `src/util/`；**内嵌免登**：H5 被 web 端「追溯管理 → 人工报工 / 计划报工」用 iframe 打开时，地址带 `?embed=1&token=xxx`；`util/initWeb.ts` 的 `takeEmbedToken()` 先落 token 再走登录判断，`embed=1` 时跳过「移动页面权限」校验（入口权限由 web 菜单控）。对应页面（`pages/traceManager/index`、`pages/workPlan/index`）在 embed 下不渲染 `CustomNavBar`；`traceManager` 在拉数据前兜底 `setUserInfo()`，`workPlan` 在拉列表前兜底比对并 `setToken()`（内嵌时页面可能比 App.vue 的初始化更早挂载）。**环境** `.env.dev` / `.env.tes` / `.env.pro`（**H5 开发**：`.env.dev` 的 `VITE_BASE_API_URL_WEB = /api/`，由 `vite.config.ts` 的 `server.proxy` 转到 `http://127.0.0.1:8097`；APP 端用 `.env` 的 `VITE_BASE_API_URL_APP_DEV`，真机连不到 127.0.0.1，得填本机局域网 IP）。**多端条件编译**：同一份代码构建 H5 / App / 小程序，平台差异用 `Platform.isApp()` 或 `/* #ifdef H5 */` 分流。
- **接口地址可在登录页右上角「系统配置」运行时覆盖**：登录页导航栏右侧入口 → `pages/config/index`（非登录页，H5 可直接访问）。值写 localStorage `apiBaseUrl`（`util/common.ts` 的 `API_BASE_URL_STORAGE_KEY`），保存时自动补结尾 `/`；`getBaseUrl()` 每次调用现读该 key，有配置用配置、没有才回落到环境变量默认（`getDefaultBaseUrl()`），「恢复默认」清 key。⚠️ **`api/instance.ts` 的 `uRequest` 必须传函数 `getBaseUrl`（`api/init.ts` 支持 `string | (() => string)`）**，别改回模块加载时固定字符串——否则登录前改配置对登录请求不生效。该配置只覆盖 HTTP 接口 base（含上传/文件地址/APK 下载），**MQTT websocket 仍取 `VITE_BASE_API_URL_WEB_WEBSOCKET`**。
- **app 页面权限只认「移动页面权限」**：`store/auth.ts` 的 `authList` 只取 `/token/getToken` 的 `menusDingdingRole` —— 即 web「角色管理 → 编辑权限 → 移动页面权限」勾选的项，存 `sys_role.menus_dingding_role`；权限树在 web 的 `views/organization/roleManagement/ddPage.json`（当前 6 项：`LdOnDuty`/`LdWorkPlan`/`LdAndon`/`Trace`/`TraceSearch`/`ProductJobList`）。⚠️ **不要再合并 `menusRoles`（PC 菜单权限）**：`LdOnDuty`/`LdAndon` 等名字既是 web 路由名又是 app 页面名，合并会让没勾移动权限的角色在首页凭空多出入口（生产曾出现只配 3 项却显示 5 个入口）。首页宫格与 H5 直接访问 `needLogin` 页面都按 `authList` 过滤；新增 app 可授权页面时要同步加 `ddPage.json`。首页「看板」入口仅 dev 构建显示、不进权限体系。
- **首页右上角抽屉：检查更新 + 退出登陆**（`pages/home/index.vue`，`up-popup mode="right"`，宽约视口 72% / 封顶 320px，与报工页右侧栏同一观感）。右上角仍是关机图标 `icon-guanji`，语义已从「退出」变成「打开更多菜单」，刻意没换图标。
  - **「检查更新」只在 App 端渲染**（`v-if="Platform.isApp()"`）—— 更新走 `plus.downloader` + `plus.runtime.install`，H5/钉钉/微信没有 `plus`，**H5 上抽屉里只有「退出登陆」，这是预期不是漏做**。**启动页 `pages/blank/index.vue`（`pages.json` 第一页）里没有 `versionCheck`**：更新只由这个按钮手动触发。**别在 blank 页加回来**，两处都查会重复弹升级弹窗。
  - **「退出登陆」没有二次确认**（抽屉本身就是那一步确认），走 `useLogout()` 的 `logout()` + `closeAfterLogout()`（`hook/useCloseApp.ts`：钉钉 `dingding.biz.navigation.close`、其余端 `redirectTo` 登录页）。`useCloseApp` 本体保留（报工内嵌页拿 `CLOSE_APP` 指令那处 `moldLink` 还在用）。
- **报工模板**：报工在 `src/pages/traceInfo/` 完成，按产线配置的流程编码分派 —— 仅「条码自配」(DZ014, `templateP014.vue`)。
- **产品缓存**：全局单 key `traceProduct`（localStorage），存 `{productCode, productName, cusProductCode}`。进页面 `applyCachedProduct()` 在条码规则解析之后读，**仅当本工序 `codeRules` 里存在该 productCode 才预选**（不命中保持空、不清缓存）；计划入口不读不写这个 key。
- **设备数据（报工页）**：`templateP014.vue` 不走 MQTT（旧 `initWebSocket` 函数仍留在文件里但 `onMounted` 未调用）。选中设备（含页面加载时读取缓存的设备）即开始每 3 秒轮询 `POST dataCollect/deviceRealtime`（form 参数 `equipmentCode`，请求带 `silent: true` 不弹全局错误；接口读后端 Redis `value_last_{设备}` 最新快照，与 web 数采总览同一接口），不等打开弹窗，先立即取一次再按间隔刷新。表单「设备名称」下方出现「设备数据」行 +「查看设备数据」入口（入口旁与弹窗 meta 行展示距下次轮询的倒计时 `Ns 后刷新` / `下次刷新：Ns`，每 200ms 按 `realtimeNextPollAt` 重算秒数，随轮询重置）；点开居中弹窗展示设备名、最后上报与 2 空格缩进 JSON（`hasData=false` 按 `lastSeenTime` 区分「数据已过期清理」/「该设备从未上报过数据」；请求失败展示「设备数据获取失败，稍后自动重试」，下一轮继续重试不断轮询）。关闭弹窗不停止轮询；清空/切换设备或页面卸载停止轮询并清空设备数据（弹窗、数据、错误状态），在途旧设备响应按 `equipmentCode` 比对后丢弃。拿到快照时写入 `form.equipmentContent`（JSON 字符串）；`submit` 在 `trace/add` 前对已选设备再取一次最新快照，随 `ld_trace.equipment_content` 落库（取不到不阻断报工，无快照不覆盖已有值）。

## 报工页（P014）

### 两条入口（同一套模板，靠 prop `noPlan` 区分）
- ⚠️ **壳页「正文空白」（只剩导航栏、无报错无提示）= 该产线明细不在可渲染的模板组合里**：`traceInfo/index.vue` 只在 `procedureKindCode == 4`（定制流程）**且** `procedureCode` 命中 `DZ014` 时才挂载模板，其余一律什么都不渲染。字段来自 `POST ldLine/findDetailByLineDetailId`（`queryById` 直出实体，不加工）。踩过的实例：dev 库 `ld_line_detail.procedure_kind_code` 被灌库工具压成 1 → 报工页全空白（见 [开发日志](../开发日志/2026-10-14.md)）。
- **计划入口**：`pages/workPlan/index` → `pages/traceInfo/index`（壳）→ 模板，跳转带 `lineDetailId + procedureName + planCode`；计划信息由 `getPlanInfo()` 扫计划单号带出，产品编码是只读框。**追溯入口**：`pages/traceManager/index` → `pages/traceProcess/index`（跳转 URL 追加 `&noPlan=1`）→ 同一壳页/模板，**不传 planCode**。
- **工作计划列表列**（`pages/workPlan/index`）：`序号 / 计划编号 / 排产日期 / 报工工序 / 产线 / 产品编号 / 产品名称 / 规格型号 / 计划数量 / 实际数量 / 操作`；计划数量取 `planNum`，实际数量取 `realNum`（空按 0），数据来自 `POST ldPlan/pageListWorkPlan`；`realNum` 口径 = 该计划 `sum(ld_trace.this_num) where del=0`（与 web 计划管理一致）。
- **工作计划筛选「是否完工」**：`u-checkbox-group` 多选（已完工=1 / 未完工=0，都不选或都选不过滤），选值以逗号拼成 `searchParam.finishStatus` 随查询传 `finishStatus=1` / `finishStatus=0` / `finishStatus=1,0`；已完工口径同 web：计划数量 = 有效报工 `sum(this_num) where del=0`。
- 壳页与模板都有 prop `noPlan?: string`，模板内 `const isTrace = computed(() => props.noPlan == "1")` 守门全部追溯模式行为。⚠️ **必须用显式 prop 判定，不要用 `!planCode` 隐式判断**（计划入口本来就允许 planCode 为空）；query 参数一律是字符串，判断用 `==`。⚠️ **`isTrace` 绝不能删**（超计划校验与 `applyCachedProduct` 还在用）。
- 追溯模式：隐藏计划单号/计划数量；产品编码换弹窗单选（`components/TraceProductPicker.vue`，传 `lineDetailId` 时后端 `ldProduct/pageList` 只返回该工序 `ld_line_detail_product` 关联且启用的产品；不传仍列全部启用产品）；`preSubmit()` 跳过计划 id 与超计划校验；`headTailCheck()` 首行 `if (isTrace.value) return true`；提交成功后走 `refreshAfterSubmit()`。
- **同一字段两入口标签与取数都不同**：追溯入口显示「当日数量」，调 `POST /trace/findRealNum`（**当前生产日 + 该产线明细 + 该产品**，不限计划；生产日按**工序档案的「预计加工时间段」**切，D = `[D 第一段加工开始时刻, D+1 第一段加工开始时刻)`，段后收尾/加班归前一段（该工序没配按自然日，不回落设备档案），由后端算窗口）；计划入口显示「实际数量」，由 `getPlanInfo()` 从 `trace/findPlan` 带出（口径 = 该计划 `sum(this_num)`，不按生产日/产品收窄）。标签用 `:label="isTrace ? '当日数量:' : '实际数量:'"`。⚠️ 追溯模式**不要**再用 `v-if="!isTrace"` 藏它，只换 placeholder。模板内 `refreshRealNum()` 在**切换产品**与**提交成功**两处重取。
- **底部「报工记录」列表固定展示第一码列 + 「全部条码」列**：序号后固定一列显示第一个码（表头 `codeRules[0]?.codeName`、值 `item.barcode1`），不再按规则数增减列；其余码与报工详情统一放在「全部条码」列的「查看详情」里（弹窗展示 `remark`，后端 DZ014 模板内容包含全部码值）。
- **底部「报工记录」列表（`TraceTablePK5.vue`）按 `lineDetailId/planId/productCode` 查全部历史**：不传 `currentProductionDay`，不按生产日过滤；换产品/换计划/提交后由 `refreshTraceTable()` 先 `reSetPage()` 再查。独立「报工记录」菜单页（`productJobList`）日期范围按**生产日期**解释（后端 `trace/pageList` 同口径）。**该页有「数据信息」列**（序号/流程名称/产品编码/报工人员/报工时间/数据信息）：取 `trace/pageList` 每行的 `content`（后端用与追溯查询相同的模板 handler 组装），非空显示「查看详情」，`up-popup` 居中按 `;` 分条展示，空值显示 `-`。
- **记录列表「操作 → 重打印」**（`TraceTablePK5.vue`，报工打印失败后的补救通道）：只在 `form.backendPrint == 1` 时出现「操作」列；行数据 `printItems`（后端按条码规则 `print_timing` 1/2 过滤好的可打印码，老记录没有 `code_rule_id` 时后端按码位补规则）非空显示「重打印」链接，空显示 `-`。点击弹 `up-popup`（居中，列出码名/条码值/打印时机「扫码后/报工后」），逐条「打印」调 `backendLinePrint`（`ldPrintBarcode/linePrint`，`items` 只带这一条）。**打印机取 `uni.getStorageSync("printer")`（与报工页共用）**，未选时不发请求、提示「请先在报工页选择打印机」；返回 `failed`/`skipped` 非空时 toast 第一条 `reason`，否则 `printed>0` 提示成功。行内 loading 用 `${codeRuleId}_${barcode}` 唯一键。⚠️ **`up-button` 在 H5 上宽度 100%**，放进 flex 行必须套定宽容器（`flex: 0 0 auto; width: 70px`），否则把左侧条码信息挤成一列竖排。同表「条码内容 / 设备数据」的「查看详情」只在对应字段有值（`remark` / `equipmentContent`）时显示链接，否则显示 `-`；空内容点链接提示「暂无详情」。设备数据弹窗：`equipmentContent` 是 JSON 对象/数组时用 `JSON.stringify(parsed, null, 2)` 按 2 空格缩进、等宽字体 `.detail-json` 保留换行（`white-space: pre-wrap; word-break: break-all`）展示，非 JSON 原样按 `;` 分行；条码内容/文本内容仍按 `(detail.content || '').split(';')` 逐行显示，老记录无备注不会抛 `null.split`。
- **报工页顶部「产线各流程提交情况」步骤条**：数据来自 `traceSearch` → `POST /trace/search2`；`up-steps` 的 `current` 是 **0 基**。⚠️ **一律用后端真实结果**（`1` 合格 / `0` 不合格 / `null` = 无报工记录），不要硬编码；未扫条码时不判状态（`:current="traced ? form.activeNum : -1"` + `:error` 前置 `traced &&`），否则显示一片假红叉。⚠️ `preSubmit` 跳过的判据是 `Number(key) != Number(form.value.activeNum)`（**跳过"当前报工的工序"，不是"最后一道"**）。
- ⚠️ **报工的前置条件：上道工序必须先有报工记录**（`prev_check=1` 且 `prev_id1` 非空时，本工序配置的「关联码」码值必须在上道自己配置的关联码里找到 `result=1` 的 `ld_trace` 记录，否则扫码弹「上道工序检查未通过」；关联码在 web「修改流程配置」维护，未配置时扫码直接拦下）—— **这不是 bug**。若两条规则都是「精准」，后端要求**提交的条码数与规则数一致（都要填）**。

### 检验单 / 文档 / 附件（三块都是「主页面一行入口 + `up-popup mode="right"` 右侧弹出栏」）
- ⚠️ **uview-plus 的 `mode="right"` 只合并 `{top:0,bottom:0}`，宽度必须靠 `:customStyle` 给**（本项目其它 `up-popup` 都是 `mode="bottom"`，没有可抄的现成写法）：宽屏（≥768）取视口 70% 且不超过 720px，窄屏 85%。
- **检验单**：入口 `v-if="checkRecords && checkRecords.length"`（工序没开检验或没配检验项时不渲染）。数据 `getCheckItemListApi({lineDetailId, productCode})` → `POST ldCheckItem/checkList`；提交落 `ld_trace_check_main` + `ld_trace_check_item`，**与 web「检验单管理」手工录入同一张表**。⚠️ **「已填 M 项」与进度条的判据 `isCheckItemFilled` 必须与 `preSubmit` 的校验项逐条对齐**（测量值 / 图片 / 检测结果 / result=0 时的失效模式+理由），否则「入口显示已填、提交却被拦」。改 `preSubmit` 时**同步改这个函数**。⚠️ **检验项的 `checkItemId` 不能造超过 `Number.MAX_SAFE_INTEGER`（9007199254740991）的值**：接口以 JSON number 下发，JS 端丢精度（用 19 位数造数回传会变成 …000）→ 后端按 id 回查 miss → 主数据为 null → web「查看检验单」整张弹窗空白。造数走真实雪花 ID 量级（15~16 位）。
  - ⚠️ 「最终结果（是否合格）」那一项要先把 `ld_line_detail.statistics` 打开才出现（**归 `statistics`，不归 `reworked`**）。
  - ⚠️ **`up-cell` 的 `#value` 插槽内容都要套 `<view class="u-cell-text cell-value">`**（`width:60%`）：插槽内容直接是 `.u-cell__body`（flex）的子项，放一个 `width:100%` 的组件（如失效模式选择器 `.tfmp`）会把左侧 `flex:1` 的 label 挤成 0 宽。
- **文档**：数据 `getTraceFilesListApi({lineDetailId, productCode})` → `POST ldTraceFiles/listByLineDetail`，取 web「文档管理」按**本工序 + 本产品**维护的文档，h5 只读。入口 `v-if="fileList.length"`。
  - **三个调用点**与检验单并列（都在 `if (form.value.checked == "1") await getCheckItemList()` 之后）：`getPlanInfo` / `productSelect` / `refreshAfterSubmit`；另 `initFormPlan()` 里清空 `traceFiles`。**`getTraceFiles()` 自带 try/catch**（文档是附属信息，查不到不该带崩报工流程）。
  - **三种展示方式由扩展名决定**（`components/TraceFileEntry.vue`）：图片 → `uni.previewImage`；pdf → 「点击查看」；**其余「点击下载」**。后两种走 `openRemoteFile()`：H5 `window.open(url,"_blank")`，APP `uni.downloadFile` + `uni.openDocument`。⚠️ **取扩展名要先剥 `?`/`#` 再取最后一个 `.` 之后的段**（URL 带查询串时不能直接 `split(".")`）。
  - **`fileNames`/`fileUrls` 是两个平行逗号串，按位置一一配对**；名字缺失时回落到 URL 末段。⚠️ **图片预览要压在右侧弹出栏之上**：H5 的 `uni.previewImage` 在 `body` 插一个 `div`、**内联 `z-index:999`**，而 `up-popup` 是 **10075** —— 不处理会被抽屉整块盖住（现象：点图片"没反应"）。修法是 `App.vue` 的 `#ifdef H5` 块里一条全局规则（选择器认「fixed + 内联 z-index:999 + 子树含 `uni-swiper`」）。**检验单的图片预览走同一个覆盖层、一并覆盖**。
- **附件**：入口 `v-if="form.uploadFile == '1'"`（值来自 `ld_line_detail.upload_file`，与 `checked`/`reworked` 同链路，都是字符串故写 `== "1"`）。组件 `components/TraceAttachUpload.vue`，**直接复用 `form.images`**（提交那两行 `params.fileUrl`/`params.fileName` 一行不用改）。上传失败时 `item.message` 取后端返回的 `msg`（如扩展名不在系统参数「允许上传的文件类型」里时的「不支持上传「.exe」类型的文件，仅允许上传：…」），`statusText` 优先显示它，空才回落「上传失败，点击重试」。
  - ⚠️ **附件是「选传」**：开关只控入口显隐、不做必传校验；但**一旦选了就必须传完** —— `preSubmit` 里 `if (form.uploadFile == "1" && form.images.some(i => i.status != "success"))` 拦下，挡的是「把本地临时路径当附件路径提交」（上传中/失败时 `item.url` 还是本机路径，落库就是脏数据）。闸门**带开关条件**。
  - **能选什么按端分流**：**H5 走 `uni.chooseFile`（任意文件）**；**App 走 `uni.chooseImage`（只图片）**。**上传落库的是相对路径**：磁盘名用「时间戳 + 随机数」的**纯 ASCII 唯一名**（避免中文名/重名进 URL），**原始文件名留给 `file_name` 列**（磁盘名 ≠ 展示名）。失败可重试（`status: uploading/success/fail`）。
- **附件地址口径：库里只存相对路径、展示时拼 base**：`util/common.ts` 的 **`genFileUrl(path)`**（展示，带守卫：已是 `http(s):`/`data:`/`blob:` 不拼；`/` 开头的历史值 H5 只补 origin）/ **`genFilePath(url)`**（入库），与 web 的 `fileUrl()`/`filePath()` 同口径；**不再追加 `?token2=fujianhuichuan`**（后端零消费方）。⚠️ **配对约定**：上传组件列表里存「展示地址」的，提交前必须过 `genFilePath` 还原成相对路径（`MediaUpload.vue` 那条链）；存「相对路径」的不需要转换（`TraceAttachUpload.vue` 那条链刻意如此）。
  - ⚠️ **升级顺序约束**：升级链路是「**旧 App** 读**新库**值」，所以 `app_version.url`（`util/app.ts` 的 `startUpdate` 走 `genFileUrl`）必须**先发新版 App、再清洗库里的老绝对地址**，否则老 App 拿到相对路径会下载失败。

### 后端打印（打印机选择 + 打印时机）

- **入口**：工序 `ld_line_detail.backend_print=1` 时，设备信息之后出现「打印机」行（只读 `up-input` + 放大镜图标唤起 `up-picker`），列表来自 `POST printer/list`。选择结果写 `uni.setStorageSync("printer", name)`，下次进页面回显；**列表里没有缓存名称时清缓存并 toast「原打印机不可用，请重新选择」**（接口失败保留缓存，不清）。
- **提交前拦截**：`preSubmit()` 末尾 —— `backendPrint == 1`、存在 `printTiming` 为 1/2 的规则、且未选打印机 → 弹「请先选择打印机」返回 false；全部规则不打印时不打扰。
- **打印时机完全由前端判断**（后端不读 `print_timing`、不查 `backend_print`，收到什么打什么）：
  - **单码校验（不限打印）**：除最后一个码外，每扫完一个码都调 `traceCheckOneApi`（`trace/checkBarcodeOne`：只校验该码自身规则 + 精准重码，不查关联码/上工序/额度），期间显示 `uni.showLoading({ mask: true, title: "条码校验中" })` 遮罩 loading，`finally` 中 `uni.hideLoading()` 收起（与整批校验同文案）。**不通过走与整批校验同一个红色 `CustomModal`**（多行 `checkCodeMsg`，不用会自消失的 toast），点取消/确认关闭后由 `clearOneBarcode(item)` 清空该码输入框（连 `checkedBarcode`/`printedBarcode`）并重新聚焦，操作员重扫。**最后一个码扫完（所有输入项都有值）不再单码校验**，直接 `submit()`，由整批 `checkBarcode` 统一校验 —— 它若需要扫码后打印，在整批校验通过后由 `printUnprintedTiming1()` 补打。
  - 扫码后打印（`printTiming=1`）：单码校验通过后 `printByTiming(1, [该码])` **只打这一张**，不等整批扫完。没选打印机时提示先选；接口异常不阻断报工、只是不打印。同一码值的 `change`/`blur` 重复触发用 `checkedBarcode`/`printedBarcode` + `checking` 去重。
  - 报工后（`submit`）：`await productJobSubmit(params)` 成功后、`refreshAfterSubmit()` 清码之前快照 `codeRules`，调 `printByTiming(2, snapshot)`。
- **整批校验弹窗关闭后清空问题码**：`trace/checkBarcode` 不通过时回 `failBarcodeTypes`（从 1 开始，对应页面输入框顺序），`setCustomModal` 的 **取消/确认都调 `clearFailedBarcodes()`**：清空这些输入项的 `barCode`（连 `checkedBarcode`/`printedBarcode` 一起清，避免同值重扫被去重跳过），并聚焦第一个。操作员只重扫有问题的码，不用全部重来。额度/关联码/上工序这类整批失败不带码位，不清空。
- **前工序明细表格**：整批校验因前工序未通过时，弹窗除了顶部原提示 `checkCodeMsg`，还在 `CustomModal` 插槽里用 `.prev-check-table`（flex 多行，不用 HTML `<table>`）列出 `prevProcessList` 全部前工序：表头 工序 / 结果 / 条码 / 设备参数；结果列由 `prevResultLabel` 统一显示简洁标签（1 合格 / 0 不合格 / -1 无数据 / -2 配置异常，`is-pass` / `is-fail` 区分），详细原因只在弹窗顶部 `checkCodeMsg`；无数据/配置异常时条码列与设备参数列显示「-」（后端此时 `barcodes`/`barcodeDetails` 为空列表），正常行条码列**全部条码逐行显示**，每条按 `条码名称:条码值`（`barcodeLines(item)` 读后端 `barcodeDetails` 的 `barcodeName:barcode`，无码名只显示码值；老接口无 `barcodeDetails` 时回落 `barcodes`），设备参数展示 `equipmentName(equipmentCode)` + 「查看详情」链接（`.param-link`），**不直接在表格里显示 `equipmentContent`**；点击「查看详情」打开居中 `up-popup`（内容节点 `.equipment-detail-popup`，uview 默认层叠在 `CustomModal` 之上）：标题「设备数据」+ 设备名 + 经 `formatEquipmentContent` 格式化的 `equipmentContent`（JSON 对象/数组缩进、原样文本保留，内容限高 `55vh` 内滚），点遮罩关闭；`equipmentContent` 为空时只显示设备名（或 `-`）。只有 `prevProcessList` 非空才显示表格（`showPrevProcessTable`），单码校验失败与其它校验失败仍显示原有验证码输入框；弹窗重置/重新校验时同步关闭设备数据弹窗；表格外面包一层 `.prev-check-scroll`（`overflow-x: auto`）做横向滚动，`.prev-check-table` `width: 100%; min-width: 860rpx`，四列用 `flex: <grow> 0 <基准 rpx>`（`flex-shrink: 0`，基准 170/110/340/240rpx）：宽屏按 grow 分摊富余宽度铺满，窄屏列宽不被压缩、整表横向滚动；`CustomModal.vue` 的 `.slot-content` 限高 `50vh` 可滚动，避免表格把底部按钮顶出屏幕。
- `printByTiming(timing, list)` 只把 `printTiming == timing && barCode` 的条目发给 `POST ldPrintBarcode/linePrint`（JSON）；**fire-and-forget**，响应体 `failed`/`skipped` 非空时 toast 第一条 `reason`，异常 toast「打印失败，请检查打印机」——**任何打印问题都不阻断报工**。接口始终业务 status=200。

### 其它
- **条码校验失败提示是多行文本**：后端 `MsgVO.checkCodeMsg` 回 `\n` 分隔的六行（首行「XXX校验失败」+ 段名称/位置/类型/期望值/实际值）。模板只是**原样**塞进 `setCustomModal({ content })`、不解析不拆分，**要改格式只改后端**。条码「总数」额度校验也走同一条通路，**app 侧零改动**。⚠️ **`CustomModal.vue` 的 `.content` 必须保留 `white-space: pre-wrap`**（配 `word-break: break-all`）：`{{ customModalStore.content }}` 是单个插值，没有这条样式 `\n` 会**塌成一个空格**、六行糊成一行。⚠️ **`CustomModal.vue` 的 `.slot-content` 保留 `max-height: 50vh; overflow-y: auto`**：前工序明细表等插槽内容过长时在内部滚动，不把底部取消/确认按钮顶出屏幕。
- **返工提交链路**：`reworked=1` 时出「是否返工：是/否」（`'2'`=是 / `'1'`=否）。提交落库后老 `ld_trace` 行置 `del=1`、新记录 `submit_type=2`，流水号复用老记录的（不消耗新流水号）。⚠️ **顺序约束**：`codeRuleScanSuccess()` 在条码填满时**直接调 `submit()`**，而 `submitType` 是提交那一刻才读 `form.submitType` 的 —— **工人必须先选返工再扫码**，先扫已有条码会当场被重复校验拦下、改「是」也来不及。

## 关键坑

- **`uni-pagination` 的 `@change` 不能直接绑 `searchList()`**：分页组件会回传 `{ current }`，直接调 `searchList()` 会丢掉页码，`searchParam.currentPage` 永远是 1，翻页始终查第一页（`TraceLinePicker`、`TraceFailureModePicker` 曾中招）。统一绑 `pageSearch(page)`：先 `searchParam.value.currentPage = page.current`，再 `searchList()`。
- ⚠️ **别用 `page.goto` 打开 h5**：`http://localhost:5173/h5` 会把**已登录会话踢回** `/h5/pages/login/index`。点测时先登一次，之后一律用页面内导航（`.grid-item` 点击 / `history.back()`）。
- **H5 输入框主题色 + 空值呼吸光晕**（`App.vue` 的 `#ifdef H5` 块）：有边框的输入框边框与文字统一主题蓝 `#549df8`（= `store/theme.ts` 的 `globalColor.primary`，**不是** uview-plus 的 `$u-primary` `#3c9cff`），且**只在空值时**外圈 `box-shadow` 呼吸。⚠️ **别想拿 `border-color` 做动画**：`common.scss` 里 `.u-border` 的 `border-color` 带 `!important`，优先级高于 `@keyframes`，动画是死的 → 呼吸落在 `box-shadow` 上。⚠️ **判空不能用 `:placeholder-shown`**：uni-app 的 H5 **没给原生 input 挂 placeholder 属性**（占位是它自己另画的 div），该伪类**永远匹配不上**。实际信号是那个 div 的**内联 style**（空值 `"color: ...;"`、有值才追加 `display: none;`），故用 `:has([class*="placeholder"]:not([style*="display: none"])…)` 反向选中。`:has()` 老浏览器不认会整条跳过、降级成「没有光晕」。
- **报工页 PC（宽屏浏览器）兼容层**（`traceInfo/index.vue` 的 `<style>`，整段在 `/* #ifdef H5 */` 内、由 `.report-page` 包住）。⚠️ **页面 `<style>` 块不写 `scoped` 也会被自动加作用域**（`[data-v-xxx]`），表单/按钮/表格都在子组件里，**必须 `:deep()` 才穿透得到**。⚠️ **`up-button` 在 H5 上渲染成 `uni-button`**，uni-app 的全局 base 样式带 `margin-left/right: auto`，固定宽度前要显式清掉。⚠️ **垂直居中的位置别搞混**：`.u-form-item` 是**纵向** flex，要在它上面加 `justify-content: center`（纵向主轴）+ `.u-form-item__body { align-items: center }`；**不能在 `.u-form-item` 上加 `align-items: center`**（那是交叉轴 = 横向，会把内容横向居中）。
- **表单按语义分块**：P014 的 `up-form` 分成 基础信息 / 自定义条码 / 数量 / 是否合格 四块独立卡片。⚠️ **块级 `v-if` 必须跟着块内子项的条件走**，否则渲染成一张只有 2px 边框的空卡片。

## 已下线（勿再找）

- **仓储管理整块**（12 个页面 + 9 个 `*DefaultSetPage` + 入库/出库/调拨/退货/扫码检验链路 + `api/{business,checkVouch,deliveryMaterial,purchaseArrival}.ts` + 20 个专用组件 + 11 个仓储宫格图标）；`pages.json` 的「仓库管理」块摘除、**只保留块内的 `board`（TV 看板）**。⚠️ **保留的易混项**：`api/trace.ts` 的 `codeCheckInfoApi` 与删掉的 `api/checkVouch.ts`/`codeCheck` 页**不是一回事**，它被报工模板 P014 使用；`board` 页借用的 `static/home/out_sr_doc_upload.svg` 也保留。`UpInputScan`/`UpInputDatePicker`/`MediaUpload` 等被保留页继续使用，不属仓储孤儿。
- **报工模板两段死逻辑**：首末件检查（`checkHeadTail` + `headTailCheck()` + `firstNum/finalNum`，后端 `ld_check_ff_set`/`ld_check_ff_audit` 已 DROP）；`resetPlc`（`if (form.value.resetPlc)` 调 `traceResetPlc` —— **该端点从未存在**、只会打 404）。
- **「打包」(DZ015) 报工模板整块**（`templateP015.vue`、`components/BoxBarcodePrinter.vue`、`BoxBarcodeRePrinter.vue`、`traceInfo/util.ts`、`api/codeRule.ts`、`trace/findPackageNum`）—— 打包改由 DZ014 模板报工，箱码生成/重打印与包装数量链路已删；web 端「条码打印管理/模版管理」保留。`ld_line_detail.printed` 列**两库均已 DROP**。
- **「报工打印」页整块**（`pages/productJobPrinter/index.vue`、`components/PrinterPicker.vue`、`api/common.ts`（仅 `getPrinterList`）、`api/trace.ts` 的 `getProductJobDetail`/`printProductJob`、`pages.json`/`type/route.ts` 的 `ProductJobPrinter` 路由）—— 该页从未挂到首页宫格或任何跳转，`tracePrint/print` 链路同步删除；后端 `box_num`/`print_edit_able` 两列与 `ld_trace_label` 表**两库均已 DROP**。`trace/findDetail` 接口保留（仍被其他入口调用），只删了前端封装。
- **设备维护重构的接口契约**（⚠️ 这批 h5 改动只做过静态检查、未实机实测）：`/trace/findEquipment` 返回体字段是 **`equipmentCode`/`equipmentName`**（不是 `moldCode`/`moldName`）；`ldEquipment/findCardByUrl` 端点不存在，h5 没有「扫工模卡片二维码自动换出设备编码/工装编码」逻辑。**代价（用户已拍板接受）**：扫到网址串时条码值就是**网址本身**。

**失效模式的两条录入路径（`pages/traceInfo/templateP014`）**：① 检验单项里选（每项一个，存 `ld_trace_check_item`）；② 主表单「是否合格=否」后的「失效模式」可多选（存 `ld_trace_failure_mode`）。检验单填完后 `setFailureMod()` 会把各项的失效模式去重合并到 `failureModSelected`，**并调 `failuerModSelect()` 写回 `form.failureModeIds`** —— 主表单那块是 `readonly` 展示，不写回的话提交时 `failureModeIds` 为空、`ld_trace_failure_mode` 就没有数据（看板/统计读这张表）。后端 `saveTrace` 另有兜底：`failureModeIds` 为空时从 `checkList` 收集。

**失效模式选择器（`components/TraceFailureModePicker.vue`）**：
- 列表两列：失效模式名称 / **失效模式类型**（后端回填的 `failureModeTypeName`）。
- 弹窗顶部一行「**类型:**」+ 只读输入框（placeholder「按失效模式类型筛选」+ 放大镜），点开是**类型多选弹窗**：搜索框 + **列表**（序号 / 失效模式类型，点行勾选）+ 清空 + 确定；**确定后才按 `typeIds` 重查列表**。类型列表走 `api/trace.ts` 的 `getFailureModTypeList`（`ldFailureModeType/listAll`）。
- ⚠️ **`u-popup` 必须挂在组件根节点下**，塞进 `up-input` 的 `#suffix` 插槽里这个 uview-plus 版本**不会渲染**（表现为点图标没反应）—— 曾经踩过。

**文件/图片路径（`util/common.ts` 的 `genFileUrl` / `genFilePath`，与 web 的 `utils/index.js#fileUrl` 同口径）**：库里存的是后端映射的相对路径（如 `uploadFiles/file/标准图片/202611/xxx.png`），展示前一律过 `genFileUrl` 拼当前环境 base（dev `/api/`、pro `/digitalPlatform_api_prod/`），入库前用 `genFilePath` 还原成相对路径。绝对地址（`http(s)/data:/blob:`）原样放行。
⚠️ **H5 下 `genFileUrl` 输出的必须是带 origin 的全绝对地址**（`http://host/api/uploadFiles/...`）：uni-h5 的图片组件内部走 `getRealPath → addBase`，会把 `/` 开头的 src 再拼一次路由 base（`/digitalPlatform_h5/`），`/digitalPlatform_api_prod/uploadFiles/...` 变成 `/digitalPlatform_h5/digitalPlatform_api_prod/...` → 拿回 index.html，图片全挂。`genFilePath` 入库前把 `origin + base` 一起剥掉；`/` 开头的历史值在 H5 下也只补 origin、不改路径。
**内嵌（`embed=1`）不改 base**：web 与 H5 的接口前缀在各环境本来就一致（pro 都是 `/digitalPlatform_api_prod/`，dev 都是 `/api/`），iframe 又与 web 同源，直接用 H5 自己的 base 即可。

**检验单「不合格理由」是选填**：`templateP014` 的 `preSubmit` 里**没有**理由必填校验（不合格项仍必填「失效模式」）；`CheckRecord.vue` 的输入框 placeholder 写「请输入不合格理由（选填）」。理由为空时 `ld_trace_check_item.reason` 存空串。
