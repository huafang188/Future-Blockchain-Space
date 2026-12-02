
(function () {
    'use strict';

    function $(id) { return document.getElementById(id); }
    function fmt(n, d) { d = d == null ? 4 : d; return Number(n).toFixed(d); }
    function nowHM() {
        var d = new Date();
        return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + ':' + String(d.getSeconds()).padStart(2, '0');
    }
    function rand(min, max) { return Math.random() * (max - min) + min; }

    var state = {
        neoPrice: 0.325,
        side: 'buy',
        asks: [],
        bids: [],
        recent: [],
        powerList: []
    };

    function neoPrice() {
        var p = parseFloat(window.currentPrices && window.currentPrices['NEO']);
        return (p > 0) ? p : state.neoPrice;
    }

    function neoBalance() {
        var v = parseFloat(window.userBalances && window.userBalances['NEO']);
        return isNaN(v) ? 0 : v;
    }

    function nusdBalance() {
        var b = window.userBalances || {};
        var v = parseFloat(b['NUSD'] != null ? b['NUSD'] : b['USDT']);
        return isNaN(v) ? 0 : v;
    }

    function initOrderBook() {
        state.asks = [];
        state.bids = [];
        var base = neoPrice();
        for (var i = 0; i < 8; i++) {
            state.asks.push({
                price: base * (1 + 0.002 * (i + 1) + rand(0, 0.001)),
                amount: rand(10, 200)
            });
            state.bids.push({
                price: base * (1 - 0.002 * (i + 1) - rand(0, 0.001)),
                amount: rand(10, 200)
            });
        }
        state.asks.sort(function (a, b) { return b.price - a.price; });
        state.bids.sort(function (a, b) { return b.price - a.price; });
    }

    function initRecent() {
        state.recent = [];
        var base = neoPrice();
        for (var i = 0; i < 10; i++) {
            state.recent.push({
                price: base * (1 + rand(-0.01, 0.01)),
                amount: rand(1, 80),
                time: nowHM()
            });
        }
    }

    function initPowerList() {
        var specs = [
            { spec: 'A100 ×8', type: 'GPU', provider: 'Yandex NCL', price: 8.6, duration: '24h' },
            { spec: 'H100 ×4', type: 'GPU', providerKey: 'market_provider_siberian', price: 12.4, duration: '12h' },
            { spec: 'RTX 4090 ×10', type: 'GPU', providerKey: 'market_provider_polaris', price: 3.2, duration: '6h' },
            { spec: 'ASIC S21 ×100', type: 'ASIC', providerKey: 'market_provider_clean', price: 1.8, duration: '24h' },
            { spec: 'A100 ×32', type: 'GPU', provider: 'Yandex Chervonenkis', price: 8.4, duration: '48h' },
            { spec: 'CPU Xeon ×256', type: 'CPU', providerKey: 'market_provider_neo_coop', price: 0.6, duration: '12h' },
            { spec: 'H100 ×16', type: 'GPU', providerKey: 'market_provider_aurora', price: 11.8, duration: '24h' },
            { spec: 'A100 ×2', type: 'GPU', providerKey: 'market_provider_individual', providerSuffix: ' · 0x7f3a', price: 9.2, duration: '4h' }
        ];
        state.powerList = specs;
    }

    function getProviderName(p) {
        if (p.providerKey) {
            var lang = localStorage.getItem('fbs_lang') || 'zh-CN';
            var d = window.i18nData && window.i18nData[lang];
            var name = (d && d[p.providerKey]) || p.provider || p.providerKey;
            return name + (p.providerSuffix || '');
        }
        return p.provider || '';
    }

    function renderPrice() {
        var p = neoPrice();
        state.neoPrice = p;
        var el = $('marketNeoPrice');
        if (el) el.textContent = fmt(p, 4) + ' NUSD';
        var priceInput = $('marketOrderPrice');
        if (priceInput) priceInput.value = fmt(p, 4);
    }

    function renderBalanceForSide() {
        var balEl = $('marketBalance');
        if (!balEl) return;
        balEl.textContent = state.side === 'buy' ? fmt(nusdBalance(), 2) + ' NUSD' : fmt(neoBalance(), 2) + ' NEO';
    }

    function renderOrderBook() {
        var asksEl = $('marketAsksList');
        var bidsEl = $('marketBidsList');
        if (!asksEl || !bidsEl) return;
        asksEl.innerHTML = state.asks.map(function (o) {
            return '<div class="market-ob-row market-ob-ask">' +
                '<span class="market-ob-price">' + fmt(o.price, 4) + '</span>' +
                '<span class="market-ob-amt">' + fmt(o.amount, 2) + '</span>' +
                '</div>';
        }).join('');
        bidsEl.innerHTML = state.bids.map(function (o) {
            return '<div class="market-ob-row market-ob-bid">' +
                '<span class="market-ob-price">' + fmt(o.price, 4) + '</span>' +
                '<span class="market-ob-amt">' + fmt(o.amount, 2) + '</span>' +
                '</div>';
        }).join('');
    }

    function renderRecent() {
        var el = $('marketRecentList');
        if (!el) return;
        el.innerHTML = state.recent.slice(0, 10).map(function (r) {
            var cls = r.price >= neoPrice() ? 'market-recent-up' : 'market-recent-down';
            return '<div class="market-recent-row ' + cls + '">' +
                '<span>' + fmt(r.price, 4) + '</span>' +
                '<span>' + fmt(r.amount, 2) + '</span>' +
                '<span class="market-recent-time">' + r.time + '</span>' +
                '</div>';
        }).join('');
    }

    function renderPowerList() {
        var el = $('marketPowerList');
        if (!el) return;
        var rentLabel = '租用';
        try {
            var lang = localStorage.getItem('fbs_lang') || 'zh-CN';
            var d = window.i18nData && window.i18nData[lang];
            if (d && d.market_power_rent) rentLabel = d.market_power_rent;
        } catch (e) {}
        el.innerHTML = state.powerList.map(function (p, idx) {
            var typeClass = 'market-power-type-' + (p.type || '').toLowerCase();
            return '<div class="market-power-row">' +
                '<span class="market-power-spec-cell">' + p.spec + '</span>' +
                '<span class="market-power-type-cell ' + typeClass + '">' + p.type + '</span>' +
                '<span class="market-power-provider-cell">' + getProviderName(p) + '</span>' +
                '<span class="market-power-price-cell">' + fmt(p.price, 2) + ' USDT/h</span>' +
                '<span class="market-power-dur-cell">' + p.duration + '</span>' +
                '<button type="button" class="market-power-rent-btn" data-idx="' + idx + '">' + rentLabel + '</button>' +
                '</div>';
        }).join('');
    }

    function renderTotal() {
        var p = parseFloat($('marketOrderPrice').value) || neoPrice();
        var a = parseFloat($('marketOrderAmount').value) || 0;
        if ($('marketOrderTotal')) $('marketOrderTotal').textContent = fmt(p * a, 2) + ' NUSD';
    }

    function placeOrderLabel() {
        var key = state.side === 'buy' ? 'market_place_buy' : 'market_place_sell';
        var fallback = state.side === 'buy' ? '买入 NEO' : '卖出 NEO';
        try {
            var lang = localStorage.getItem('fbs_lang') || 'zh-CN';
            var d = window.i18nData && window.i18nData[lang];
            if (d && d[key]) return d[key];
        } catch (e) {}
        return fallback;
    }

    function switchSide(side) {
        state.side = side;
        var buyBtn = document.querySelector('.market-tab-buy');
        var sellBtn = document.querySelector('.market-tab-sell');
        var placeBtn = $('marketPlaceOrder');
        if (side === 'buy') {
            if (buyBtn) buyBtn.classList.add('active');
            if (sellBtn) sellBtn.classList.remove('active');
            if (placeBtn) {
                placeBtn.classList.add('market-place-buy');
                placeBtn.classList.remove('market-place-sell');
            }
        } else {
            if (sellBtn) sellBtn.classList.add('active');
            if (buyBtn) buyBtn.classList.remove('active');
            if (placeBtn) {
                placeBtn.classList.add('market-place-sell');
                placeBtn.classList.remove('market-place-buy');
            }
        }
        if (placeBtn) {
            var span = placeBtn.querySelector('span');
            if (span) span.textContent = placeOrderLabel();
        }
        renderBalanceForSide();
    }

    async function placeOrder() {
        var p = parseFloat($('marketOrderPrice').value) || neoPrice();
        var a = parseFloat($('marketOrderAmount').value);
        if (!(a > 0)) {
            if (window.showModal) window.showModal('提示', '<div class="p-6 text-center">请输入数量</div>');
            return;
        }
        var ok = await window.ncSubmitNeoOrder(state.side, a, p);
        if (ok) {
            $('marketOrderAmount').value = '';
            renderTotal();
            renderBalanceForSide();
        }
    }

    function applyQuickPct(pct) {
        var price = neoPrice();
        var priceInput = $('marketOrderPrice');
        if (!priceInput.value) priceInput.value = fmt(price, 4);
        var maxAmt = state.side === 'buy' ? nusdBalance() / price : neoBalance();
        $('marketOrderAmount').value = fmt(maxAmt * pct / 100, 4);
        renderTotal();
    }

    function rentPower(idx) {
        var p = state.powerList[idx];
        if (!p) return;
        var lang = localStorage.getItem('fbs_lang') || 'zh-CN';
        var dict = window.i18nData && window.i18nData[lang] || {};
        var rentTitle = dict.market_power_rent_title || '租用算力';
        var providerLabel = dict.market_power_provider_label || '提供方：';
        var priceLabel = dict.market_power_price_label || '单价：';
        var durLabel = dict.market_power_dur_label || '时长：';
        var matchingMsg = dict.market_power_matching || '链上撮合交付中…';
        if (window.showModal) window.showModal(rentTitle,
            '<div class="p-6">' +
            '<div class="text-center mb-3"><b>' + p.spec + '</b></div>' +
            '<div class="text-xs text-slate-500 text-center">' + providerLabel + getProviderName(p) + '</div>' +
            '<div class="text-xs text-slate-500 text-center">' + priceLabel + fmt(p.price, 2) + ' USDT/h · ' + durLabel + p.duration + '</div>' +
            '<div class="text-xs text-orange-500 text-center mt-3">' + matchingMsg + '</div>' +
            '</div>');
    }

    function showRules() {
        if (!window.showModal) return;
        var t = window.i18nData && window.i18nCore && window.i18nCore.lang ? window.i18nCore.lang() : 'zh-CN';
        var d = window.i18nData[t] || window.i18nData['zh-CN'];
        window.showModal(d.market_rules_title || '算力交易规则',
            '<div class="p-5 text-sm leading-relaxed">' +
            '<p class="mb-2">' + (d.market_rules_1 || '1. 所有挂单、撮合、结算均在 NEO 链上完成，公开透明、不可篡改。') + '</p>' +
            '<p class="mb-2">' + (d.market_rules_2 || '2. NEO 买卖支持限价挂单，按价格优先、时间优先原则撮合。') + '</p>' +
            '<p class="mb-2">' + (d.market_rules_3 || '3. 算力交易按规格 × 时长计费，链上自动交付与结算。') + '</p>' +
            '<p class="mb-2">' + (d.market_rules_4 || '4. 提供算力方需质押一定 NRY 作为算力质量保证金。') + '</p>' +
            '<p>' + (d.market_rules_5 || '5. 所有算力均来自清洁能源节点，零碳排放、可追溯。') + '</p>' +
            '</div>');
    }

    function tick() {
        var prev = state.neoPrice;
        var cur = neoPrice();
        state.neoPrice = cur;
        if (cur !== prev) {
            renderPrice();
            initOrderBook();
            renderOrderBook();
        }
        if (Math.random() < 0.6) {
            state.recent.unshift({
                price: cur * (1 + rand(-0.005, 0.005)),
                amount: rand(1, 80),
                time: nowHM()
            });
            if (state.recent.length > 20) state.recent.length = 20;
            renderRecent();
        }
        renderBalanceForSide();
    }

    function init() {
        initOrderBook();
        initRecent();
        initPowerList();
        renderPrice();
        renderBalanceForSide();
        renderOrderBook();
        renderRecent();
        renderPowerList();
        renderTotal();

        var tabs = document.querySelectorAll('.market-tab');
        tabs.forEach(function (t) {
            t.addEventListener('click', function () {
                switchSide(t.getAttribute('data-side'));
            });
        });

        var placeBtn = $('marketPlaceOrder');
        if (placeBtn) placeBtn.addEventListener('click', placeOrder);

        var amtInput = $('marketOrderAmount');
        if (amtInput) amtInput.addEventListener('input', renderTotal);

        var quickBtns = document.querySelectorAll('.market-form-quick button');
        quickBtns.forEach(function (b) {
            b.addEventListener('click', function () {
                applyQuickPct(parseInt(b.getAttribute('data-pct'), 10));
            });
        });

        var rentBtn = $('marketRentBtn');
        if (rentBtn) rentBtn.addEventListener('click', function () {
            var el = document.querySelector('.market-power-list-wrap');
            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });

        var learnBtn = $('marketLearnMoreBtn');
        if (learnBtn) learnBtn.addEventListener('click', showRules);

        var powerListEl = $('marketPowerList');
        if (powerListEl) powerListEl.addEventListener('click', function (e) {
            var btn = e.target.closest('.market-power-rent-btn');
            if (!btn) return;
            rentPower(parseInt(btn.getAttribute('data-idx'), 10));
        });

        window.addEventListener('onLanguageChanged', function () {
            renderPowerList();
            renderBalanceForSide();
            var placeBtn = $('marketPlaceOrder');
            if (placeBtn) {
                var span = placeBtn.querySelector('span');
                if (span) span.textContent = placeOrderLabel();
            }
        });

        setInterval(tick, 3000);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
