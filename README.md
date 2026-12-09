# auto-study

超星学习通（mooc1.chaoxing.com）课程自动播放 + 章节测验工作流。

把"盯视频 + 手工做章节测验"这件事拆成三块可独立维护的部件：

| 部件 | 位置 | 职责 |
|---|---|---|
| 浏览器扩展 | `extensions/` | 三个独立 MV3 扩展：静音续播+弹题自动答、旧版播放器、防平台暂停 |
| 驱动脚本 | `scripts/` | 通过本机 Chrome（browse relay）探状态、点选、提交、切节；PowerShell 兜底 |
| 调度与规程 | `config/` + `docs/` | 课程参数、章节 id 表、定时任务模板与执行规程 |

## 快速开始

1. **填配置**：把 `config/course.example.json` 复制成 `config/course.json`，填入自己课程的 `courseId / clazzid / cpi / enc` 和章节 id 表（都从课程页 URL 里抄）。要做定时巡逻的，再把 `config/cron-jobs.example.json` 复制成 `config/cron-jobs.json`。
2. **装扩展**（`chrome://extensions` → 开发者模式 → 加载已解压的扩展，三个目录分别加载，按需选）：
   - `extensions/chaoxing-autoplay/` — 主力：静音续播 + 换节唤醒播放器 + 自动答视频弹题 + 标题栏显示 `[节号] 进度`。章节表 `SECTIONS` 留空也能跑，只是显示 `[?]`。
   - `extensions/xuexitong-autoplay/` — 旧版（v8），机制相同但章节表是 `ORDER`/`LABELS` 两个数组，适配目录顺序不同的课程。
   - `extensions/xuexitong-nopause/` — 只做一件事：hook `HTMLMediaElement.prototype.pause`，吞掉平台因失焦/鼠标移开触发的暂停，保留用户手动暂停。
   - 两个 autoplay 扩展**不要同时装**，会互相抢续播。
3. **打开课程学习页**（就是 `config/course.json` 里 `urls.studentStudy` 渲染出来的地址）。
4. **按 `docs/SOP.md` 跑一轮**：探视频状态 → 续播 → 播完立刻做章节测验 → 进下一节。
5. **无人值守**：按 `config/cron-jobs.json` 建 10 个错峰定时任务（每个每小时触发一次，合起来 6 分钟一轮）。

## 目录

```
auto-study/
├─ config/
│  ├─ course.example.json    课程参数 / 章节 id 表 / 进度结构（复制成 course.json）
│  └─ cron-jobs.example.json 调度任务模板 + 平台硬约束（复制成 cron-jobs.json）
├─ docs/
│  ├─ SOP.md              单轮执行规程（每轮先读这篇）
│  └─ TROUBLESHOOTING.md  踩坑记录：为什么倍速无效、为什么会卡住
├─ extensions/            三个独立 MV3 扩展
│  ├─ chaoxing-autoplay/     主力：静音续播 + 弹题自动答 + 标题栏进度
│  ├─ xuexitong-autoplay/    旧版 v8：同机制，章节表为 ORDER/LABELS
│  └─ xuexitong-nopause/     防平台失焦暂停，保留手动暂停
├─ scripts/
│  ├─ probe.js            browse execute：读 video 状态 + 裁 cx_log
│  ├─ navigate.js         browse execute：跳到指定章节学习页并开播
│  ├─ quiz-select.js      browse execute：iframes 内点选，截图核对
│  ├─ quiz-submit.js      browse execute：提交 → 确定 → 读分
│  ├─ cx_ui.ps1           browse 不可用时的截图 / 精确点击兜底
│  └─ build-cron-queries.ps1  由 cron-jobs.json 生成 10 个任务的 schedule 与 query
└─ logs/                  本地留档，不入库
```

## 关键约束（别绕过去试）

- 播放器把倍速锁死在 1x，每 300ms 设 2x 也会被重置——不要浪费轮次试倍速。
- 单个 browse execute 调用约 60 秒硬上限，等视频推进必须拆成"短等 + 探一次"的循环。
- 定时任务同一 ID 的最小执行间隔是 **3600 秒**，`*/10` 这类表达式服务端直接拒（`minExecInterval=3600`）。6 分钟一轮只能靠 10 个任务错峰。
- 同一时刻只有一个执行实例，且所有轮次共用同一个 `cx-study` tab：手动跑的时候定时轮次会被排队甚至丢弃，二者不要并行。
- 完成判定只看目录绿勾 / 页面"任务点已完成"，不看进度条数字；视频要实际播到 ≥90%。
- 课程里如果有"阅读""问卷"类型的小节，把节号写进 `rules.skip`，不要当视频跑。

## 免责声明

仅供个人学习辅助与技术研究。自动化操作可能违反平台服务条款，账号风险与使用后果由使用者自行承担，作者不对任何封号、成绩或学术诚信问题负责。
