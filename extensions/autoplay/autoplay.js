// 学习通自动播放 / 自动答弹题（扩展版 v9，按 config/course.json 的章节表显示节号）
// 章节表 SECTIONS 留空也能跑，只是标题栏显示 [?]；要与课程目录一致时按顺序填 [节号, chapterId]，cx_log 保留 50 条
// 与 chaoxing_autoplay.js 逻辑一致，但作为扩展常驻，刷新页面后自动生效，无需手动注入。
// 工作机制：
//   1. 每 2 秒巡检：视频暂停则静音续播；换节后播放器 duration=NaN 时点大播放按钮唤醒取流
//   2. 视频弹题（.tkTopic）自动作答，答错自动换选项重答，直到「回答正确」再点「继续」
//   3. 标题实时显示 [节号] 当前进度
//   4. 日志写 localStorage.cx_log（保留 80 条，超了剪到 50 条）
// 不做的事：不自动跳节（每节视频后必须做章节测验，下一节才解锁）
(function () {
    'use strict';

    // 只允许在顶层页面跑，避免 iframe 里重复执行
    try {
        if (window.top !== window.self) return;
    } catch (e) {
        return;
    }
    // 只在这门课的播放页生效
    if (!/mooc1\.chaoxing\.com/.test(location.hostname)) return;
    if (!/mycourse\/studentstudy|knowledge\/cards/.test(location.pathname)) return;

    // 章节表与 config/course.json 的 sections 保持一致（顺序即目录顺序）
    // 留空则标题栏只显示 [?]。填法：[节号, chapterId]，例如 ['1.1', '123456789']
    var SECTIONS = [];
    var ORDER = SECTIONS.map(function (s) { return s[1]; });
    var LABELS = SECTIONS.map(function (s) { return s[0]; });
    var LOG_MAX = 50;
    var running = false;
    var state = { lastBeat: 0 };

    function store(entry) {
        try {
            var log = JSON.parse(localStorage.getItem('cx_log') || '[]');
            log.push(entry);
            if (log.length > LOG_MAX) {
                log = log.slice(-50);
                log.push({ at: Date.now(), type: 'prune', kept: 50 });
            }
            localStorage.setItem('cx_log', JSON.stringify(log));
        } catch (e) {}
    }

    // 递归收集所有可访问的 iframe 文档（播放器在两层 iframe 里）
    function docs() {
        var out = [];
        (function walk(d, dep) {
            if (!d || dep > 8) return;
            out.push(d);
            var frs = [];
            try { frs = Array.prototype.slice.call(d.querySelectorAll('iframe')); } catch (e) {}
            for (var i = 0; i < frs.length; i++) {
                var dd = null;
                try { dd = frs[i].contentDocument; } catch (e) {}
                if (dd) walk(dd, dep + 1);
            }
        })(document, 0);
        return out;
    }

    function findVideo() {
        var ds = docs();
        var fallback = null;
        for (var i = 0; i < ds.length; i++) {
            var v = null;
            try { v = ds[i].querySelector('video'); } catch (e) {}
            if (!v) continue;
            if (v.duration > 0) return v;
            if (!fallback) fallback = v;
        }
        // 换节后播放器未初始化（duration=NaN）也要返回，交给 tick 里点大播放按钮唤醒
        return fallback;
    }

    function visible(el) {
        try { return !!el && el.offsetParent !== null; } catch (e) { return false; }
    }

    // 事件驱动的“被暂停即续播”。
    // 原因：Chrome 对后台/遮挡标签的定时器限流（实测 6 分钟只前进 20 多秒），
    // setInterval 巡检靠不住；pause 事件不受限流，用它兜底。有弹题时不抢。
    function hookPause(v) {
        try {
            if (v.__cxPauseHooked) return;
            v.__cxPauseHooked = true;
            v.addEventListener('pause', function () {
                setTimeout(function () {
                    try {
                        if (v.ended) return;
                        if (findQuiz()) return;
                        v.muted = true;
                        v.volume = 0;
                        var p = v.play();
                        if (p && p.catch) p.catch(function () {});
                    } catch (e) {}
                }, 250);
            });
        } catch (e) {}
    }

    function findQuiz() {
        var ds = docs();
        for (var i = 0; i < ds.length; i++) {
            var b = null;
            try { b = ds[i].querySelector('.tkTopic'); } catch (e) {}
            if (b && visible(b)) return { box: b, doc: ds[i] };
        }
        return null;
    }

    function sleep(ms) {
        return new Promise(function (r) { setTimeout(r, ms); });
    }

    function sectionLabel() {
        try {
            var f = document.getElementById('iframe');
            var src = f ? f.src : '';
            var m = /knowledgeid=(\d+)/.exec(src);
            if (m) {
                var k = ORDER.indexOf(m[1]);
                if (k >= 0) return LABELS[k];
            }
        } catch (e) {}
        return '?';
    }

    function fmt(s) {
        return Math.floor(s / 60) + ':' + ('0' + Math.floor(s % 60)).slice(-2);
    }

    async function answerQuiz(Q) {
        var box = Q.box;
        if (box.getAttribute('data-cx-done') || box.getAttribute('data-cx-doing')) return;
        box.setAttribute('data-cx-doing', '1');
        running = true;
        window.__CX_RUNAT = Date.now();
        try {
            var item = box.querySelector('.tkItem') || box;
            var qEl = item.querySelector('.tkItem_title');
            var q = ((qEl ? qEl.innerText : '') || item.innerText || '').replace(/\s+/g, ' ').slice(0, 200);
            var opts = item.querySelectorAll('.ans-videoquiz-opt');
            if (!opts.length) {
                box.setAttribute('data-cx-done', '1');
                store({ at: Date.now(), type: 'err', msg: 'quiz no options' });
                return;
            }
            var guesses = [];
            if (opts.length === 2) {
                // 判断题：题干含否定词先猜「错」，否则先猜「对」
                var first = /不是|没有|不属于|并非|错误|不准确|不可能|不能|不会|无法/.test(q) ? 1 : 0;
                guesses = [first, 1 - first];
            } else {
                for (var i = 0; i < opts.length && i < 4; i++) guesses.push(i);
            }
            var tries = [];
            var solved = false;
            for (var n = 0; n < guesses.length; n++) {
                var o = opts[guesses[n]];
                if (!o) break;
                try { o.click(); } catch (e) {}
                var inp = o.querySelector('input');
                if (inp) { try { inp.click(); } catch (e) {} }
                await sleep(450);
                var sub = Q.doc.getElementById('videoquiz-submit') || box.querySelector('#videoquiz-submit');
                if (!sub) {
                    tries.push({ pick: guesses[n], note: 'no-submit' });
                    break;
                }
                try { sub.click(); } catch (e) {}
                var ok = false, bad = false;
                for (var w = 0; w < 8; w++) {
                    await sleep(800);
                    var has = Q.doc.getElementById('spanHas');
                    var not = Q.doc.getElementById('spanNot');
                    if (visible(has) && /正确/.test(has.innerText || '')) { ok = true; break; }
                    if (visible(not) && /错误/.test(not.innerText || '')) { bad = true; break; }
                }
                tries.push({ pick: guesses[n], ok: ok, bad: bad });
                if (ok) {
                    store({ at: Date.now(), type: 'quiz', q: q.slice(0, 100), tries: tries });
                    solved = true;
                    break;
                }
                if (!bad) {
                    store({ at: Date.now(), type: 'quiz_unconfirmed', q: q.slice(0, 100), tries: tries });
                    solved = true;
                    break;
                }
                await sleep(300);
            }
            if (!solved) store({ at: Date.now(), type: 'quiz_giveup', q: q.slice(0, 100), tries: tries });
            var cont = Q.doc.getElementById('videoquiz-continue') || box.querySelector('#videoquiz-continue');
            if (cont) { try { cont.click(); } catch (e) {} }
            box.setAttribute('data-cx-done', '1');
        } catch (e) {
            store({ at: Date.now(), type: 'err', msg: 'quiz:' + String(e).slice(0, 110) });
        } finally {
            try { box.removeAttribute('data-cx-doing'); } catch (e) {}
            running = false;
            window.__CX_RUNAT = 0;
        }
    }

    function tick() {
        try {
            // 看门狗：running 卡住就强制复位（含 RUNAT 丢失的情况）
            if (running && (!window.__CX_RUNAT || Date.now() - window.__CX_RUNAT > 60000)) {
                running = false;
                window.__CX_RUNAT = 0;
                store({ at: Date.now(), type: 'err', msg: 'watchdog reset running' });
            }
            if (running) return;

            var Q = findQuiz();
            if (Q) {
                answerQuiz(Q);
                return;
            }

            var v = findVideo();
            if (!v) return;
            hookPause(v);

            // 换节后播放器常停在未初始化状态（duration=NaN、readyState=0），
            // 必须点一下大播放按钮才会去取流，否则永远不开始
            if (isNaN(v.duration) || v.readyState === 0) {
                try {
                    var d0 = v.ownerDocument;
                    var big = d0.querySelector('.vjs-big-play-button') || d0.querySelector('.vjs-play-control');
                    if (big) big.click();
                } catch (e) {}
            }
            if (v.paused && !v.ended) {
                v.muted = true;
                v.volume = 0;
                v.play().catch(function () {});
            }

            if (Date.now() - state.lastBeat > 300000) {
                state.lastBeat = Date.now();
                store({
                    at: Date.now(), type: 'beat', section: sectionLabel(),
                    t: Math.round(v.currentTime), dur: Math.round(v.duration || 0), paused: v.paused
                });
            }
        } catch (e) {
            running = false;
            store({ at: Date.now(), type: 'err', msg: String(e).slice(0, 120) });
        }
    }

    // 页面标题实时显示进度
    setInterval(function () {
        try {
            var v = findVideo();
            if (!v) return;
            document.title = '[' + sectionLabel() + '] ' + fmt(v.currentTime) + '/' + fmt(v.duration || 0) +
                (v.ended ? ' 待测验' : v.paused ? ' 暂停' : ' 播放');
        } catch (e) {}
    }, 2000);

    setInterval(tick, 2000);
    // 等 DOM 起来再首次巡检
    setTimeout(tick, 3000);
    try { console.log('[学习通助手] 自动播放/自动答题已启动'); } catch (e) {}
})();
