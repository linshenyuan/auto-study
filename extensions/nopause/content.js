// 学习通视频防暂停
// 原理：平台用定时轮询检测焦点/鼠标位置，然后直接调 video.pause()。
// 本脚本在主世界 hook HTMLMediaElement.prototype.pause，吞掉平台调用，
// 只放行用户点击播放器控制条产生的暂停。
(function () {
    'use strict';

    /** 用户主动暂停的放行截止时间（毫秒时间戳） */
    var allowPauseUntil = 0;

    /** 用户主动暂停过的 video，防止双保险逻辑把它拉回来 */
    var userPaused = new WeakSet();

    /**
     * 判断点击目标是否为播放器控制条
     * @param {Element} el 点击目标
     * @returns {boolean}
     */
    function isPlayerControl(el) {
        try {
            return !!(el && el.closest && (
                el.closest('.vjs-play-control') ||
                el.closest('.vjs-big-play-button') ||
                el.closest('.vjs-play-control-main')
            ));
        } catch (e) {
            return false;
        }
    }

    // 捕获阶段记录用户点击意图：点播放器控制条时放行 800ms 内的 pause
    document.addEventListener('click', function (e) {
        if (!isPlayerControl(e.target)) return;

        var v = document.querySelector('video');
        if (v) {
            if (v.paused) {
                // 点击时处于暂停态 → 用户想播放
                userPaused.delete(v);
            } else {
                // 点击时正在播放 → 用户想暂停
                userPaused.add(v);
            }
        }
        allowPauseUntil = Date.now() + 800;
    }, true);

    // 拦截平台暂停
    var _nativePause = HTMLMediaElement.prototype.pause;
    HTMLMediaElement.prototype.pause = function () {
        if (Date.now() < allowPauseUntil) {
            // 用户主动暂停，标记后放行
            try { userPaused.add(this); } catch (e) {}
            return _nativePause.call(this);
        }
        // 平台防挂机暂停，直接吞掉
        try {
            console.log('[防暂停] 已拦截平台暂停 @' + (this.currentTime || 0).toFixed(1) + 's');
        } catch (e) {}
    };

    // 双保险：被其他方式暂停时尝试恢复（用户主动暂停的不干预）
    setInterval(function () {
        var list = document.querySelectorAll('video');
        for (var i = 0; i < list.length; i++) {
            var v = list[i];
            if (v.paused && !v.ended && v.duration > 0 && !userPaused.has(v)) {
                v.play().catch(function () {});
            }
        }
    }, 2000);
})();
