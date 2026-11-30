(function () {
    'use strict';

    var BASE_HEIGHT = 1284392;
    var BLOCK_TIME = 3;
    var PAGE_SIZE = 12;

    var TOKENS = [
        { sym: 'NEOC', name: 'NEOC', addr: null, dec: 2, price: 1.08, supply: 400000000, scale: [10, 100000] },
        { sym: 'NEO', name: 'NEO', addr: null, dec: 4, price: 0.37, supply: 1000000000, scale: [100, 50000] },
        { sym: 'NRY', name: 'NRY', addr: null, dec: 6, price: 0.015, supply: 5000000000, scale: [1000, 200000] },
        { sym: 'NCL', name: 'NCL', addr: null, dec: 2, price: 60, supply: 400000000, scale: [1, 5000] },
        { sym: 'NEX', name: 'NEX', addr: null, dec: 4, price: 0.08, supply: 2000000000, scale: [100, 80000] },
        { sym: 'NET', name: 'NET', addr: null, dec: 4, price: 0.02, supply: 5000000000, scale: [100, 100000] },
        { sym: 'NEA', name: 'NEA', addr: null, dec: 2, price: 2.4, supply: 100000000, scale: [1, 20000] },
        { sym: 'NUSD', name: 'NUSD', addr: null, dec: 2, price: 1, supply: 10000000, scale: [1, 50000] }
    ];

    var VALIDATOR_NAMES = ['Genesis Node', 'Green Core', 'Energy Hub', 'Matrix Node', 'Solar Validator', 'Eco Chain', 'Prime Node', 'Future Grid', 'Orbit Validator', 'Clean Power'];
    var KNOWN_LABELS = {
        'dead': 'Burn Address'
    };

    function mulberry32(seed) {
        var a = seed >>> 0;
        return function () {
            a |= 0; a = (a + 0x6D2B79F5) | 0;
            var t = Math.imul(a ^ (a >>> 15), 1 | a);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    var rnd = mulberry32(20261130);

    function hex(n) {
        var s = '';
        for (var i = 0; i < n; i++) s += '0123456789abcdef'[Math.floor(rnd() * 16)];
        return s;
    }
    function addr() { return 'neo' + hex(40); }
    function hash() { return '0x' + hex(64); }
    var BURN_ADDR = 'neo0000000000000000000000000000000000000000';
    function pick(arr) { return arr[Math.floor(rnd() * arr.length)]; }
    function ri(min, max) { return min + Math.floor(rnd() * (max - min + 1)); }
    function rf(min, max) { return min + rnd() * (max - min); }

    function esc(s) {
        return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
    function short(h, n) {
        n = n || 10;
        return h.length > n + 2 ? h.slice(0, n) + '…' + h.slice(-4) : h;
    }
    function num(n) {
        return Number(n).toLocaleString('ru-RU', { maximumFractionDigits: 6 });
    }
    function ago(ts) {
        var s = Math.floor(Date.now() / 1000 - ts);
        if (s < 5) return 'только что';
        if (s < 60) return s + ' сек назад';
        if (s < 3600) return Math.floor(s / 60) + ' мин назад';
        if (s < 86400) return Math.floor(s / 3600) + ' ч назад';
        return new Date(ts * 1000).toLocaleDateString('ru-RU');
    }

    var validators = [];
    var blocks = [];
    var txs = [];
    var blockByHeight = {};
    var blockByHash = {};
    var txByHash = {};
    var addressTxIndex = {};

    function initTokenAddrs() {
        for (var i = 0; i < TOKENS.length; i++) {
            if (!TOKENS[i].addr) TOKENS[i].addr = addr();
        }
    }
    function initValidators() {
        for (var i = 0; i < VALIDATOR_NAMES.length; i++) {
            validators.push({ name: VALIDATOR_NAMES[i], addr: addr() });
        }
    }

    function makeTx(block) {
        var token = pick(TOKENS);
        var v = validators[ri(0, validators.length - 1)];
        var from, to;
        var kind = rnd();
        if (kind < 0.5) { from = v.addr; to = addr(); }
        else if (kind < 0.8) { from = addr(); to = addr(); }
        else if (kind < 0.9) { from = addr(); to = v.addr; }
        else { from = addr(); to = BURN_ADDR; }

        var amt = rf(token.scale[0], token.scale[1]);
        var tx = {
            hash: hash(),
            block: block.height,
            from: from,
            to: to,
            token: token.sym,
            amount: amt,
            fee: rf(0.0001, 0.01),
            time: block.time,
            status: rnd() < 0.97 ? 'ok' : 'pending',
            type: pick(['Перевод', 'Стейкинг', 'Распределение', 'Сжигание', 'Награда'])
        };
        if (to === BURN_ADDR) tx.type = 'Сжигание';
        txByHash[tx.hash] = tx;
        (addressTxIndex[from] = addressTxIndex[from] || []).push(tx.hash);
        (addressTxIndex[to] = addressTxIndex[to] || []).push(tx.hash);
        return tx;
    }

    function buildData() {
        initTokenAddrs();
        initValidators();
        var now = Math.floor(Date.now() / 1000);
        var vIdx = 0;
        for (var i = 0; i < 300; i++) {
            var height = BASE_HEIGHT - i;
            var validator = validators[vIdx % validators.length];
            vIdx++;
            var block = {
                height: height,
                hash: hash(),
                parentHash: hash(),
                time: now - i * BLOCK_TIME,
                validator: validator,
                txCount: ri(1, 8),
                gasUsed: ri(200000, 8000000),
                gasLimit: 12000000,
                size: ri(800, 60000),
                reward: 2.5
            };
            blocks.push(block);
            blockByHeight[height] = block;
            blockByHash[block.hash] = block;
            for (var j = 0; j < block.txCount; j++) txs.push(makeTx(block));
        }
    }

    function tokenOf(sym) {
        for (var i = 0; i < TOKENS.length; i++) if (TOKENS[i].sym === sym) return TOKENS[i];
        return null;
    }
    function fmtAmount(amount, sym) {
        var t = tokenOf(sym);
        var d = t ? t.dec : 4;
        return Number(amount).toLocaleString('ru-RU', { minimumFractionDigits: 0, maximumFractionDigits: d });
    }

    var blockOffset = PAGE_SIZE;
    var txOffset = PAGE_SIZE;

    function renderStats() {
        var latest = blocks[0];
        var totalSupply = TOKENS[0].supply;
        var staked = Math.round(totalSupply * 0.42);
        var tps = Math.round(txs.length / (blocks.length * BLOCK_TIME) * 10) / 10;
        var items = [
            { i: 'fa-cube', l: 'Последний блок', v: num(latest.height) },
            { i: 'fa-arrows-left-right', l: 'Всего транзакций', v: num(txs.length) },
            { i: 'fa-coins', l: 'Общее предложение NEOC', v: num(totalSupply) + ' <small>NEOC</small>' },
            { i: 'fa-shield-halved', l: 'Валидаторы', v: validators.length },
            { i: 'fa-chart-line', l: 'Цена NEOC', v: '$' + TOKENS[0].price.toFixed(2) },
            { i: 'fa-lock', l: 'В стейкинге', v: num(staked) + ' <small>NEOC</small>' },
            { i: 'fa-clock', l: 'Время блока', v: BLOCK_TIME + ' <small>с</small>' },
            { i: 'fa-bolt', l: 'Пропускная способность', v: tps + ' <small>tps</small>' }
        ];
        var html = '';
        for (var i = 0; i < items.length; i++) {
            var it = items[i];
            html += '<div class="stat"><div class="stat-label"><i class="fas ' + it.i + '"></i>' + esc(it.l) + '</div><div class="stat-value">' + it.v + '</div></div>';
        }
        document.getElementById('statsGrid').innerHTML = html;
    }

    function rowBlock(b) {
        return '<div class="row">' +
            '<div class="row-main">' +
                '<a class="row-title" onclick="Explorer.showBlock(' + b.height + ')">#' + num(b.height) + ' · ' + short(b.hash) + '</a>' +
                '<div class="row-sub"><span><i class="fas fa-user-check dim"></i> ' + esc(b.validator.name) + '</span><span>' + ago(b.time) + '</span></div>' +
            '</div>' +
            '<div class="row-side"><div class="row-val">' + b.txCount + ' tx</div><div class="dim" style="font-size:10.5px">' + num(b.gasUsed) + ' gas</div></div>' +
        '</div>';
    }

    function rowTx(t) {
        var tag = t.status === 'ok'
            ? '<span class="row-tag tag-ok">Подтверждено</span>'
            : '<span class="row-tag tag-pending">В ожидании</span>';
        var amt = fmtAmount(t.amount, t.token) + ' ' + esc(t.token);
        return '<div class="row">' +
            '<div class="row-main">' +
                '<a class="row-title" onclick="Explorer.showTx(\'' + t.hash + '\')">' + short(t.hash, 12) + '</a>' +
                '<div class="row-sub"><span><i class="fas fa-arrow-right dim"></i> ' + short(t.from, 8) + ' → ' + short(t.to, 8) + '</span><span>' + ago(t.time) + '</span></div>' +
            '</div>' +
            '<div class="row-side"><div class="row-val amount">' + amt + '</div>' + tag + '</div>' +
        '</div>';
    }

    function renderBlocks() {
        var el = document.getElementById('blockList');
        var shown = blocks.slice(0, blockOffset);
        var html = shown.map(rowBlock).join('');
        if (blockOffset < blocks.length) {
            html += '<div class="row" style="justify-content:center"><button class="search-btn" style="height:40px;padding:0 20px" onclick="Explorer.moreBlocks()">Показать больше</button></div>';
        }
        el.innerHTML = html;
        document.getElementById('blockAgeMeta').textContent = 'обновлено ' + ago(blocks[0].time);
    }

    function renderTxs() {
        var el = document.getElementById('txList');
        var shown = txs.slice(0, txOffset);
        var html = shown.map(rowTx).join('');
        if (txOffset < txs.length) {
            html += '<div class="row" style="justify-content:center"><button class="search-btn" style="height:40px;padding:0 20px" onclick="Explorer.moreTxs()">Показать больше</button></div>';
        }
        el.innerHTML = html;
        document.getElementById('txAgeMeta').textContent = 'обновлено ' + ago(txs[0].time);
    }

    function showToast(msg) {
        var t = document.getElementById('toast');
        t.textContent = msg;
        t.hidden = false;
        clearTimeout(t._t);
        t._t = setTimeout(function () { t.hidden = true; }, 2600);
    }

    function kvRow(k, v) {
        return '<div class="kv-row"><span class="k">' + esc(k) + '</span><span class="v">' + v + '</span></div>';
    }

    function detailHead(title) {
        return '<div class="detail-head"><div class="detail-title"><i class="fas fa-folder-open"></i>' + esc(title) + '</div>' +
            '<button class="detail-close" onclick="Explorer.closeDetail()"><i class="fas fa-xmark"></i></button></div>';
    }

    function openDetail(html) {
        document.getElementById('detailCard').innerHTML = html;
        document.getElementById('detailOverlay').hidden = false;
    }

    function txListHtml(hashes) {
        if (!hashes || !hashes.length) return '<div class="dim">Нет транзакций</div>';
        var html = '';
        for (var i = 0; i < hashes.length; i++) {
            var t = txByHash[hashes[i]];
            if (!t) continue;
            html += rowTx(t);
        }
        return html || '<div class="dim">Нет транзакций</div>';
    }

    function blockDetail(b) {
        var txsIn = txs.filter(function (t) { return t.block === b.height; });
        var html = detailHead('Блок #' + num(b.height)) + '<div class="detail-body">' +
            '<div class="kv">' +
                kvRow('Номер блока', '#' + num(b.height)) +
                kvRow('Хеш блока', '<span class="green">' + esc(b.hash) + '</span>') +
                kvRow('Родительский блок', '<span class="mono">' + esc(b.parentHash) + '</span>') +
                kvRow('Валидатор', esc(b.validator.name) + ' <span class="dim mono">(' + short(b.validator.addr, 10) + ')</span>') +
                kvRow('Время', new Date(b.time * 1000).toLocaleString('ru-RU')) +
                kvRow('Транзакций', num(b.txCount)) +
                kvRow('Использовано газа', num(b.gasUsed) + ' / ' + num(b.gasLimit)) +
                kvRow('Размер', num(b.size) + ' байт') +
                kvRow('Награда блока', b.reward + ' NEOC') +
            '</div>' +
            '<div class="detail-section"><div class="detail-section-title">Транзакции в блоке</div>' + txListHtml(txsIn.map(function (t) { return t.hash; })) + '</div>' +
        '</div>';
        openDetail(html);
    }

    function txDetail(t) {
        var tok = tokenOf(t.token);
        var status = t.status === 'ok' ? '<span class="row-tag tag-ok">Подтверждено</span>' : '<span class="row-tag tag-pending">В ожидании</span>';
        var html = detailHead('Транзакция') + '<div class="detail-body">' +
            '<div class="kv">' +
                kvRow('Хеш', '<span class="green">' + esc(t.hash) + '</span>') +
                kvRow('Статус', status) +
                kvRow('Блок', '<a onclick="Explorer.showBlock(' + t.block + ')">#' + num(t.block) + '</a>') +
                kvRow('Тип', esc(t.type)) +
                kvRow('От', '<a class="mono green" onclick="Explorer.showAddress(\'' + t.from + '\')">' + esc(t.from) + '</a>') +
                kvRow('Кому', '<a class="mono green" onclick="Explorer.showAddress(\'' + t.to + '\')">' + esc(t.to) + '</a>') +
                kvRow('Сумма', fmtAmount(t.amount, t.token) + ' ' + esc(t.token) + ' <span class="dim">($' + (tok ? (t.amount * tok.price).toFixed(2) : '0') + ')</span>') +
                kvRow('Комиссия', t.fee.toFixed(5) + ' NEOC') +
                kvRow('Время', new Date(t.time * 1000).toLocaleString('ru-RU')) +
            '</div>' +
        '</div>';
        openDetail(html);
    }

    function addressDetail(a) {
        var label = '';
        if (a.toLowerCase() === BURN_ADDR) label = '<span class="row-tag tag-pending">Burn Address</span>';
        for (var i = 0; i < validators.length; i++) {
            if (validators[i].addr.toLowerCase() === a.toLowerCase()) { label = '<span class="row-tag tag-ok">' + esc(validators[i].name) + '</span>'; break; }
        }
        var hashes = addressTxIndex[a.toLowerCase()] || [];
        var bal = rf(1000, 1000000);
        var balTokens = '<div class="kv">' +
            kvRow('NEOC', fmtAmount(bal, 'NEOC') + ' NEOC') +
            kvRow('NEO', fmtAmount(rf(1000, 50000), 'NEO') + ' NEO') +
            kvRow('NRY', fmtAmount(rf(10000, 200000), 'NRY') + ' NRY') +
            kvRow('NUSD', fmtAmount(rf(100, 10000), 'NUSD') + ' NUSD') +
        '</div>';
        var html = detailHead('Адрес') + '<div class="detail-body">' +
            '<div class="kv">' +
                kvRow('Адрес', '<span class="green mono">' + esc(a) + '</span> ' + label) +
                kvRow('Транзакций', num(hashes.length)) +
            '</div>' +
            '<div class="detail-section"><div class="detail-section-title">Баланс</div>' + balTokens + '</div>' +
            '<div class="detail-section"><div class="detail-section-title">История транзакций</div>' + txListHtml(hashes.slice(0, 20)) + '</div>' +
        '</div>';
        openDetail(html);
    }

    function search() {
        var el = document.getElementById('searchInput');
        var err = document.getElementById('searchError');
        err.hidden = true;
        var q = (el.value || '').trim();
        if (!q) { err.hidden = false; err.textContent = 'Введите запрос'; return; }

        if (/^\d+$/.test(q)) {
            var h = parseInt(q, 10);
            var b = blockByHeight[h];
            if (b) { blockDetail(b); return; }
            err.hidden = false; err.textContent = 'Блок #' + q + ' не найден'; return;
        }

        if (/^0x[0-9a-fA-F]{64}$/.test(q)) {
            var t = txByHash[q];
            if (t) { txDetail(t); return; }
            var b2 = blockByHash[q];
            if (b2) { blockDetail(b2); return; }
            err.hidden = false; err.textContent = 'Хеш не найден'; return;
        }

        if (/^neo[0-9a-fA-F]{40}$/i.test(q)) {
            addressDetail(q.toLowerCase()); return;
        }

        var up = q.toUpperCase();
        for (var i = 0; i < TOKENS.length; i++) {
            if (TOKENS[i].sym === up) {
                var tok = TOKENS[i];
                var html = detailHead('Токен ' + tok.sym) + '<div class="detail-body"><div class="kv">' +
                    kvRow('Токен', esc(tok.sym)) +
                    kvRow('Контракт', '<span class="green mono">' + esc(tok.addr) + '</span>') +
                    kvRow('Цена', '$' + tok.price.toFixed(6)) +
                    kvRow('Предложение', num(tok.supply) + ' ' + esc(tok.sym)) +
                '</div></div>';
                openDetail(html); return;
            }
        }

        err.hidden = false; err.textContent = 'Ничего не найдено по запросу «' + q + '»';
    }

    function liveTick() {
        var newHeight = blocks[0].height + 1;
        var validator = validators[Math.floor(Math.random() * validators.length)];
        var block = {
            height: newHeight,
            hash: hash(),
            parentHash: blocks[0].hash,
            time: Math.floor(Date.now() / 1000),
            validator: validator,
            txCount: ri(1, 5),
            gasUsed: ri(200000, 5000000),
            gasLimit: 12000000,
            size: ri(800, 30000),
            reward: 2.5
        };
        blocks.unshift(block);
        blockByHeight[block.height] = block;
        blockByHash[block.hash] = block;
        for (var i = 0; i < block.txCount; i++) {
            txs.unshift(makeTx(block));
        }
        if (blocks.length > 600) {
            var removed = blocks.splice(600);
            for (var k = 0; k < removed.length; k++) delete blockByHeight[removed[k].height];
        }
        if (txs.length > 4000) txs.length = 4000;
        renderStats();
        renderBlocks();
        renderTxs();
    }

    var Explorer = {
        showBlock: function (h) { blockDetail(blockByHeight[h]); },
        showTx: function (hash) { txDetail(txByHash[hash]); },
        showAddress: function (a) { addressDetail(a); },
        moreBlocks: function () { blockOffset += PAGE_SIZE; renderBlocks(); },
        moreTxs: function () { txOffset += PAGE_SIZE; renderTxs(); },
        closeDetail: function () { document.getElementById('detailOverlay').hidden = true; },
        search: search
    };
    window.Explorer = Explorer;

    function init() {
        buildData();
        renderStats();
        renderBlocks();
        renderTxs();
        document.getElementById('searchBtn').addEventListener('click', search);
        document.getElementById('searchInput').addEventListener('keydown', function (e) {
            if (e.key === 'Enter') search();
        });
        setInterval(liveTick, 1000);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();