// scripts/navigate.js
// 用法：先按 config/course.json 填下面四个常量 + 目标节 chapterId，再整段贴进 mcp__browse__execute({ tab: '<cx-study tab id>', code: 本文件全文, timeoutMs: 52000 })
// 作用：跳到本节学习页 → 点「视频」→ 起播 → 裁 cx_log；返回播放状态

const CHAPTER_ID = '<章节ID>';   // ← 改成本轮目标节的 chapterId
const COURSE_ID = '<courseId>';
const CLAZZ_ID = '<clazzid>';
const ENC = '<enc>';

await page.setViewportSize({ width: 1707, height: 1067 });
await page.goto(
  'https://mooc1.chaoxing.com/mooc-ans/mycourse/studentstudy?chapterId=' + CHAPTER_ID +
  '&courseId=' + COURSE_ID + '&clazzid=' + CLAZZ_ID + '&enc=' + ENC,
  { waitUntil: 'domcontentloaded', timeout: 40000 }
);

await page.waitForTimeout(9000);

// 顶部 tab 的 id 会互换，必须按文字找
await page.evaluate(() => {
  const el = Array.from(document.querySelectorAll('[id^=dct]'))
    .find(e => (e.innerText || '').trim() === '视频');
  if (el) el.click();
});

await page.waitForTimeout(8000);

const st = await page.evaluate(() => {
  const res = { v: [] };
  const walk = (doc, dep) => {
    if (!doc || dep > 6) return;
    doc.querySelectorAll('video').forEach(v => {
      try {
        v.muted = true;
        v.volume = 0;
        if (v.paused && !v.ended) v.play().catch(() => {});
      } catch (e) {}
      res.v.push(Math.round(v.currentTime) + '/' + Math.round(v.duration) + (v.paused ? ' paused' : ''));
    });
    doc.querySelectorAll('iframe').forEach(f => {
      try { walk(f.contentDocument, dep + 1); } catch (e) {}
    });
  };
  walk(document, 0);
  try {
    const log = JSON.parse(localStorage.getItem('cx_log') || '[]');
    if (log.length > 50) localStorage.setItem('cx_log', JSON.stringify(log.slice(-50)));
  } catch (e) {}
  return res;
});

return { st, title: await page.title() };
