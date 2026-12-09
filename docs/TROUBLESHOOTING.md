# 踩坑记录

都是实测撞出来的，别再试一遍。

## 播放与判定

- **倍速锁死**：每 300ms 设一次 `playbackRate = 2` 也会被播放器重置回 1。只跑 1x。
- **完成判定**：看目录绿勾 / 页面「任务点已完成」/ `video.ended`，不看进度条百分比。视频要实际播到 ≥90%。
- **换节后卡住**：新播放器常是 `duration = NaN`、`readyState = 0`，必须点一下 `.vjs-big-play-button` 才会取流，否则永远不开始。
- **后台限流**：Chrome 对后台/被遮挡标签的定时器限流，实测 6 分钟只前进 20 多秒。所以扩展用 `pause` 事件驱动续播，不靠 `setInterval`。
- **不能拖拽**：拖进度条不计入有效观看。

## 测验

- 测验 DOM 是三层 iframe：`#iframe` → 内层 → 再内层。第三层 `body.innerText` 是字体编码乱码，**只能截图读题**。
- 顶部 tab 的 id 会互换，必须按 `innerText` 找「视频」/「章节测验」，不能写死 `#dct3`。
- 直接 `goto` `cards?num=1` 会渲染成裸视频页，不是答题卡。
- 给 `#iframe` 赋 `num=1` 的 `src` 会被页面重载抵消。
- 提交链路是「提交」→ 2.5 秒 →「确定」→ 等 7–8 秒才出分；提前截图会读到未结算的页面。

## 调度

- **单任务最小间隔 3600 秒**：`*/10 7-23 * * *` 直接被拒，报 `cron interval too short, minExecInterval=3600 second`。6 分钟一轮只能由 10 个任务错峰提供。
- **本机单执行实例**：手动在会话里跑（尤其占着同一个 tab）时，cron 轮次会排队甚至被整轮丢弃——典型现象是某任务的 `next_trigger_time` 停在过去、状态仍是「未运行」。切节/做题期间不要手动插手。
- **长跑占队**：一轮拖到十几分钟，后面 2–3 个触发点会被吞。改成每轮硬限 3 分钟、只做一件事之后就稳了。
- **多终端冲突**：同时开两个 tab 播同一节，会被超星踢到 `i.mooc.chaoxing.com/space/index`。只留一个 `keepOpen` 的 `cx-study` tab。

## 工具链

- 单个 `mcp__browse__execute` 约 60 秒硬上限（`timeoutMs >= 60000` 会 TIMEOUT）。等视频推进必须拆成 `waitForTimeout(45000~56000)` + probe 的循环。
- `page.bringToFront()` 被 relay 拒绝。
- 内置浏览器（omni / gcu / computer_use）已明确禁用，只用本机 Chrome + browse relay。
- browse 不可用时兜底：`scripts/cx_ui.ps1 -Action shot|click|dclick|text|key|cursor`；或 `Get-Process chrome | Select MainWindowTitle` 读标题（形如 `[3.12] 5:20/19:09 播放`）。

## 已确认答错的题（复盘用）
