(function () {
    'use strict';

    var COLORS = [
        '#f87171', '#fbbf24', '#34d399', '#60a5fa',
        '#f472b6', '#fde047', '#a78bfa', '#fb923c',
        '#2dd4bf', '#e2e8f0', '#f59e0b', '#93c5fd'
    ];

    function decorateTitle() {
        var title = document.getElementById('xmas-title');
        if (!title) return;
        var text = title.textContent;
        title.textContent = '';
        var chars = Array.from(text);
        for (var i = 0; i < chars.length; i++) {
            var span = document.createElement('span');
            span.className = 'xmas-char';
            span.textContent = chars[i];
            if (chars[i] !== ' ') {
                span.style.color = COLORS[i % COLORS.length];
                span.style.animationDelay = (i * 0.08) + 's';
            }
            title.appendChild(span);
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', decorateTitle);
    } else {
        decorateTitle();
    }
})();