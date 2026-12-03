(function () {
    'use strict';

    var PLANS = {
        basic: { invest: 2500, daily: 27.78 },
        pro: { invest: 25000, daily: 277.78 },
        flagship: { invest: 250000, daily: 2777.78 }
    };

    function fmtMoney(n) {
        return '$' + n.toLocaleString('en-US', { maximumFractionDigits: 2 });
    }

    function parseMoney(text) {
        return parseFloat(String(text || '').replace(/[^0-9.\-]/g, '')) || 0;
    }

    function animateValue(el, from, to, formatter, duration) {
        duration = duration || 600;
        var start = null;
        function step(ts) {
            if (!start) start = ts;
            var p = Math.min((ts - start) / duration, 1);
            var eased = 1 - Math.pow(1 - p, 3);
            el.textContent = formatter(from + (to - from) * eased);
            if (p < 1) requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
    }

    function selectPlan(planId, btn) {
        var list = document.getElementById('ac-plan-list');
        if (list) {
            var btns = list.querySelectorAll('.ac-plan');
            for (var i = 0; i < btns.length; i++) btns[i].classList.remove('is-active');
        }
        if (btn) btn.classList.add('is-active');

        var plan = PLANS[planId];
        if (!plan) return;

        var nameEl = document.getElementById('ac-calc-plan-name');
        if (btn && nameEl) {
            var nameSpan = btn.querySelector('.ac-plan-name');
            if (nameSpan) nameEl.textContent = nameSpan.textContent;
        }

        var investEl = document.getElementById('ac-calc-invest');
        var dailyEl = document.getElementById('ac-calc-daily');
        if (investEl) animateValue(investEl, parseMoney(investEl.textContent), plan.invest, fmtMoney);
        if (dailyEl) animateValue(dailyEl, parseMoney(dailyEl.textContent), plan.daily, fmtMoney);
    }

    function goDevice() {
        if (typeof window.switchPage === 'function') window.switchPage('device');
    }

    function init() {
        var list = document.getElementById('ac-plan-list');
        if (list) {
            list.addEventListener('click', function (e) {
                var target = e.target;
                while (target && target !== list && !target.classList.contains('ac-plan')) {
                    target = target.parentElement;
                }
                if (target && target.classList.contains('ac-plan')) {
                    selectPlan(target.getAttribute('data-plan'), target);
                }
            });
        }

        var calcBtn = document.querySelector('.ac-calc-btn');
        if (calcBtn) calcBtn.addEventListener('click', goDevice);

        var ctaBtn = document.querySelector('.ac-cta-btn');
        if (ctaBtn) ctaBtn.addEventListener('click', goDevice);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();