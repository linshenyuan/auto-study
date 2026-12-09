// scripts/probe.js
// 用法：mcp__browse__execute({ tab: '<cx-study tab id>', code: 本文件全文, timeoutMs: 30000 })
// 一次探状态：自动续播 + 静音 + 裁 cx_log，返回 { v, done, url, title }
// v 形如 ["666/666 ended paused"]，done 表示页面出现「任务点已完成」

const st = await page.evaluate(() => {
  const res = { v: [], done: document.body.innerText.includes('任务点已完成') };
  const walk = (doc, dep) => {
    if (!doc || dep > 6) return;
    doc.querySelectorAll('video').forEach(v => {
      try {
        v.muted = true;
        v.volume = 0;
        if (v.paused && !v.ended) v.play().catch(() => {});
      } catch (e) {}
      res.v.push(
        Math.round(v.currentTime) + '/' + Math.round(v.duration) +
        (v.ended ? ' ended' : '') + (v.paused ? ' paused' : '')
      );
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

return { st, url: page.url(), title: await page.title() };
