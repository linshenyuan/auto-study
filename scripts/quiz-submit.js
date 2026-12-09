// scripts/quiz-submit.js
// 用法：勾选核对无误后整段贴进 mcp__browse__execute({ tab: '<cx-study tab id>', code: 本文件全文, timeoutMs: 48000 })
// 链路：提交 → 2.5s → 确定 → 8s → 截图读分
// 返回 { r: 'submitted', r2: 'confirmed' }；分数靠读 C:/Temp\quiz_score.png

const r = await page.evaluate(() => {
  const d1 = document.querySelector('#iframe').contentDocument;
  const d3 = d1.querySelector('iframe').contentDocument.querySelector('iframe').contentDocument;
  const btn = Array.from(d3.querySelectorAll('a,button,input'))
    .find(e => ((e.innerText || e.value || '').trim() === '提交'));
  if (btn) btn.click();
  return btn ? 'submitted' : 'notfound';
});

await page.waitForTimeout(2500);

const r2 = await page.evaluate(() => {
  const d1 = document.querySelector('#iframe').contentDocument;
  const d3 = d1.querySelector('iframe').contentDocument.querySelector('iframe').contentDocument;
  const btn = Array.from(d3.querySelectorAll('a,button,input'))
    .find(e => ((e.innerText || e.value || '').trim() === '确定'));
  if (btn) btn.click();
  return btn ? 'confirmed' : 'noconfirm';
});

await page.waitForTimeout(8000);
await page.screenshot({ path: 'C:/Temp/quiz_score.png' });

return { r, r2 };
