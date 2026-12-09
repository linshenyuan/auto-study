// scripts/quiz-select.js
// 用法：先按题号顺序把 PICKS 填好，再整段贴进 mcp__browse__execute({ tab: '<cx-study tab id>', code: 本文件全文, timeoutMs: 45000 })
// PICKS：选择题 0=A 1=B 2=C 3=D；判断题 0=对 1=错
// 前置：已点顶部「章节测验」tab 并等够 12 秒，三层 iframe 已加载
// 后续：page.screenshot 存图核对勾选，再跑 quiz-submit.js

const PICKS = [0, 2, 0];   // ← 改成本轮答案

const r = await page.evaluate((picks) => {
  const d1 = document.querySelector('#iframe').contentDocument;
  const d3 = d1.querySelector('iframe').contentDocument.querySelector('iframe').contentDocument;
  const all = Array.from(d3.querySelectorAll('input[type=radio]'));
  const names = [...new Set(all.map(e => e.name))];   // 顺序即题号顺序
  const acts = names.map((name, i) => {
    const el = all.filter(e => e.name === name)[picks[i]];
    if (!el) return 'missing';
    el.click();
    el.checked = true;
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return 'ok';
  });
  return { names, acts };
}, PICKS);

await page.waitForTimeout(1200);
await page.screenshot({ path: 'C:/Temp/quiz_check.png' });
return r;
