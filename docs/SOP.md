# 单轮执行规程（SOP）

一轮只做一件事，硬限 3 分钟。做不完就收尾，交给下一轮——长跑会占住执行队列，把后面到点的轮次直接吞掉。

## 1. 前置

- 课程参数、章节 id、当前进度：`config/course.json`。
- 只用一个常开的 agent tab：`mcp__browse__tabs` 选 id=`cx-study`（`keepOpen: true`）。不存在就 `new` 一个并保持，**绝不要关它**。
- 不要同时开第二个 tab 播同一节：超星会判定"多终端登录"，把页面踢到 `i.mooc.chaoxing.com/space/index`。
- 不要和定时轮次并行手动操作，本机只有一个执行实例。

## 2. 探状态（一次就够）

用 `scripts/probe.js` 贴进 `mcp__browse__execute`（`tab` 传 `cx-study` 的 id）：

读 `video.currentTime / duration / paused / ended`，以及 `document.body.innerText` 里有没有「任务点已完成」。
同时把 `localStorage.cx_log` 裁到 50 条。

判定：

- 没有 video 或 `duration` 为 0 → 播放器没初始化，点一下 `.vjs-big-play-button`，10 秒后再探一次，仍不行就 `goto` 本节 `studentstudy` 重载。
- `paused && !ended` → `play()`，顺手 `muted = true`、`volume = 0`。
- 未播完 → **本轮到此结束**，报一句进度。例外：剩余不足一两分钟时不收尾，短探等到播完，直接进第 2 步把本节测验做完。
- `ended` 或页面出现「任务点已完成 / 待测验」→ 进第 2 步。

## 3. 做本节章节测验

1. 在学习页点顶部 tab：`Array.from(document.querySelectorAll('[id^=dct]')).find(e => e.innerText.trim() === '章节测验')`。
   - id 会互换，不要写死 `#dct3`。
   - 直接 `goto cards?num=1` 会渲染成裸视频页，无效；给 `#iframe` 改 src 也常被页面重载抵消。
2. 等 10–13 秒让三层 iframe 加载，`setViewportSize({width:1500,height:1400})` 后截图，**靠读图上文字判题**——第三层 `body.innerText` 是字体编码乱码，文本读不出题。
3. 点选：取三层 doc 后
   ```js
   const d1 = document.querySelector('#iframe').contentDocument;
   const d3 = d1.querySelector('iframe').contentDocument.querySelector('iframe').contentDocument;
   const all = Array.from(d3.querySelectorAll('input[type=radio]'));
   const names = [...new Set(all.map(e => e.name))];   // 顺序即题号顺序
   el.click(); el.checked = true; el.dispatchEvent(new Event('change', {bubbles:true}));
   ```
4. 再截一张图核对勾选位置，确认没点错题。
5. 提交：`find(e => (e.innerText||e.value||'').trim() === '提交')` → 等 2.5 秒 → `确定` → 等 7–8 秒 → 截图读分。
6. 把得分写回 `config/course.json` 对应 section 的 `quizScore`，`status` 改 `done`。

## 4. 进下一节

`goto` 下一节 `studentstudy` URL，等 9 秒，点顶部「视频」tab，确认 `video` 在 `playing`（`0:0x / 时长`）。恢复 `setViewportSize({width:1707,height:1067})`。

下一节交给下一轮开播即可，本轮不必守着。

## 5. 收尾报告

2–4 句，必须包含：本节名称与视频进度（或已完成）、本章测验得分、当前停在哪一节、下一节是什么。只写"已执行完毕"等于没执行。

## 6. 断流与异常

- `currentTime` 数分钟不动、`readyState` 掉到 0：整页 `goto` 本节 `studentstudy` 重载，播放器重建后按服务端进度续播，累计时长照记。
- 被踢到空间首页：说明有第二个 tab 或另一台设备在播，先关掉多余 tab 再 `goto` 回本节。
- 弹题浮层：交给扩展 `extensions/autoplay/autoplay.js` 自动答，不抢它的 `running` 锁。
- 验证码 / 登录失效：停下来报给用户，不要盲目重试。
