import { tokenConfig, CONTRACT_ADDRS } from './config.js';

window.tokenConfig = tokenConfig;

export function mountModalHandlers() {

    const getLogoOptions = (selectedSymbol) => {
        return Object.keys(tokenConfig)
            .map(symbol => `<option value="${symbol}" ${symbol === selectedSymbol ? 'selected' : ''}>${symbol}</option>`)
            .join('');
    };

    window.copyInviteCode = function(text) {
        if (!text || text === '---') {
            alert("暂无数据可复制");
            return;
        }
        const textArea = document.createElement("textarea");
        textArea.value = text;
        textArea.style.position = "fixed";
        textArea.style.left = "-9999px";
        document.body.appendChild(textArea);
        textArea.select();
        try {
            document.execCommand('copy');
            alert("✅ 已复制: " + text);
        } catch (err) {
            alert("复制失败，请长按手动复制");
        }
        document.body.removeChild(textArea);
    };

    window.updateModalLogo = function(selectId, imgId) {
        const symbol = document.getElementById(selectId)?.value;
        const imgEl = document.getElementById(imgId);
        if (symbol && imgEl && tokenConfig[symbol]) {
            imgEl.src = tokenConfig[symbol].logo;
        }

        if (selectId.startsWith('s') && window.calcSwap) {
            window.calcSwap();
        }
    };

    window.openMinerModal = function(type) {

        if (typeof window.showModal !== 'function') {
            console.error('[Modal] showModal 未加载，脚本可能未完全初始化');
            alert('页面正在加载中，请稍后重试');
            return;
        }
        try {
            if (type === 'buy') {
            const nums = [1, 5, 10, 20, 50, 100];
            window.showModal("buy_miner", `
                <div class="space-y-4">
                    <input type="number" id="buyNumInput" oninput="window.setBuyNumInput(this)" data-i18n-placeholder="buy_num_placeholder" placeholder="输入数量 (1-100)" min="1" max="100" class="w-full p-4 bg-slate-50 rounded-2xl font-black outline-none border border-slate-200 text-center" style="appearance: textfield;">
                    <div class="flex gap-2 justify-center">
                        <button type="button" onclick="window.setBuyNumInputValue(1)" class="px-4 py-2 border border-slate-200 rounded-xl text-[10px] font-bold">1</button>
                        <button type="button" onclick="window.setBuyNumInputValue(10)" class="px-4 py-2 border border-slate-200 rounded-xl text-[10px] font-bold">10</button>
                        <button type="button" onclick="window.setBuyNumInputValue(50)" class="px-4 py-2 border border-slate-200 rounded-xl text-[10px] font-bold">50</button>
                        <button type="button" onclick="window.setBuyNumInputValue(100)" class="px-4 py-2 border border-slate-200 rounded-xl text-[10px] font-bold">100</button>
                    </div>
                    <div class="p-5 bg-blue-50 rounded-[2rem] flex justify-between items-center">
                        <span class="text-xs font-bold text-blue-600" data-i18n="expected_pay">预计支付</span>
                        <span id="buyTotal" class="text-xl font-black text-blue-700">$ 0.00</span>
                    </div>
                    <button type="button" onclick="window.doChainPay('MINER')" class="action-btn w-full mt-2" data-i18n="confirm_pay_bsc">确认支付 (BSC)</button>
                </div>`);
        } else {
            window.showModal("pay_fee", `
                <div class="space-y-4 text-left">
                    <input type="number" id="elecNum" oninput="window.calcElec()" data-i18n-placeholder="elec_num_placeholder" placeholder="矿机数量" class="w-full p-4 bg-slate-50 rounded-2xl font-black outline-none border-none">
                    <select id="elecDays" onchange="window.calcElec()" class="w-full p-4 bg-slate-50 rounded-2xl font-bold outline-none">
                        <option value="30" data-i18n="days_30">30 天</option>
                        <option value="90" data-i18n="days_90">90 天</option>
                        <option value="180" data-i18n="days_180">180 天</option>
                        <option value="360" data-i18n="days_360">360 天</option>
                    </select>
                    <div class="p-5 bg-slate-900 rounded-[2rem] flex justify-between items-center">
                        <span class="text-slate-400 text-xs font-bold" data-i18n="elec_cost">所需电费</span>
                        <span id="elecCost" class="text-yellow-500 font-black text-lg">0.00 USDT</span>
                    </div>
                    <button type="button" onclick="window.doChainPay('ELECTRIC')" class="action-btn w-full mt-2" data-i18n="confirm_pay_bsc">确认支付 (BSC)</button>
                </div>`);
        }
        } catch (err) {
            console.error('[Modal] openMinerModal 异常:', err);
            alert('打开弹窗失败: ' + err.message);
        }
    };


    window.openNeoBuyMinerModal = function() {
        if (typeof window.showModal !== 'function') return alert('页面正在加载中，请稍后重试');
        window.showModal("neo_buy_title", `
            <div class="space-y-3 text-left">
                <div class="flex items-start gap-2 px-3 py-2.5 bg-amber-50 border border-amber-200 rounded-xl">
                    <i class="fa-solid fa-bolt text-amber-500 text-[10px] mt-0.5"></i>
                    <span class="text-[10px] font-bold text-amber-700 leading-relaxed" data-i18n="neo_offer_buy">限时优惠：原价 <b>$150</b>/台，使用 NEO 购买仅需 <b>$145</b>/台</span>
                </div>
                <div>
                    <p class="text-[10px] font-black text-slate-500 uppercase mb-1.5 px-1" data-i18n="neo_count_label">矿机数量</p>
                    <input type="number" id="neoBuyCount" min="1" data-i18n-placeholder="neo_count_ph" placeholder="请输入矿机数量"
                           oninput="window.calcNeoBuy()"
                           class="w-full px-3 py-2 bg-slate-50 rounded-xl font-black text-sm border-none outline-none">
                </div>
                <div class="rounded-xl bg-purple-50 border border-purple-100 p-3 flex items-center justify-between gap-2">
                    <div class="flex-1 min-w-0">
                        <p class="text-[9px] font-black text-slate-400 uppercase mb-0.5" data-i18n="neo_need_ne">需消耗 NEO</p>
                        <p id="neoBuyNeed" class="text-sm font-black text-purple-700 tracking-tight truncate">--</p>
                    </div>
                    <div class="w-px h-8 bg-purple-200/60"></div>
                    <div class="flex-1 min-w-0 text-right">
                        <p class="text-[9px] font-black text-slate-400 uppercase mb-0.5" data-i18n="neo_bal_ne">可用 NEO</p>
                        <p id="neoBuyBal" class="text-sm font-black text-slate-700 tracking-tight truncate">--</p>
                    </div>
                </div>
                <button type="button" onclick="window.doNeoBuyMinerSubmit()" class="action-btn w-full mt-1"><span data-i18n="neo_submit">提交</span></button>
            </div>`);
        window.calcNeoBuy();
    };

    window.openNeoPayFeeModal = function() {
        if (typeof window.showModal !== 'function') return alert('页面正在加载中，请稍后重试');
        window.showModal("neo_fee_title", `
            <div class="space-y-3 text-left">
                <div class="flex items-start gap-2 px-3 py-2.5 bg-amber-50 border border-amber-200 rounded-xl">
                    <i class="fa-solid fa-bolt text-amber-500 text-[10px] mt-0.5"></i>
                    <span class="text-[10px] font-bold text-amber-700 leading-relaxed" data-i18n="neo_offer_fee">限时优惠：原价 <b>$30</b>/台/月，使用 NEO 缴纳仅需 <b>$28.5</b>/台/月</span>
                </div>
                <div>
                    <p class="text-[10px] font-black text-slate-500 uppercase mb-1.5 px-1" data-i18n="neo_count_label">矿机数量</p>
                    <input type="number" id="neoFeeCount" min="1" data-i18n-placeholder="neo_count_ph" placeholder="请输入矿机数量"
                           oninput="window.calcNeoFee()"
                           class="w-full px-3 py-2 bg-slate-50 rounded-xl font-black text-sm border-none outline-none">
                </div>
                <div>
                    <p class="text-[10px] font-black text-slate-500 uppercase mb-1.5 px-1" data-i18n="neo_fee_period">缴纳周期</p>
                    <div id="neoFeeDayGroup" class="grid grid-cols-4 gap-1.5">
                        ${[30, 90, 180, 360].map((d, i) => `
                            <button type="button" data-days="${d}" onclick="window.selectNeoFeeDays(${d})"
                                    class="neo-fee-day-btn py-2 rounded-lg text-[11px] font-black border transition-all ${i === 0 ? 'bg-purple-600 text-white border-purple-600' : 'bg-white text-slate-600 border-slate-200'}">
                                ${d}<span class="block text-[8px] font-bold" data-i18n="stake_days">天</span>
                            </button>`).join('')}
                    </div>
                    <input type="hidden" id="neoFeeDays" value="30">
                </div>
                <div class="rounded-xl bg-purple-50 border border-purple-100 p-3 flex items-center justify-between gap-2">
                    <div class="flex-1 min-w-0">
                        <p class="text-[9px] font-black text-slate-400 uppercase mb-0.5" data-i18n="neo_need_ne">需消耗 NEO</p>
                        <p id="neoFeeNeed" class="text-sm font-black text-purple-700 tracking-tight truncate">--</p>
                    </div>
                    <div class="w-px h-8 bg-purple-200/60"></div>
                    <div class="flex-1 min-w-0 text-right">
                        <p class="text-[9px] font-black text-slate-400 uppercase mb-0.5" data-i18n="neo_bal_ne">可用 NEO</p>
                        <p id="neoFeeBal" class="text-sm font-black text-slate-700 tracking-tight truncate">--</p>
                    </div>
                </div>
                <button type="button" onclick="window.doNeoPayFeeSubmit()" class="action-btn w-full mt-1"><span data-i18n="neo_submit">提交</span></button>
            </div>`);
        window.calcNeoFee();
    };

    window.calcNeeNeed = function(needId, balId, countValue, unitUsd) {
        const needEl = document.getElementById(needId);
        const balEl = document.getElementById(balId);
        if (!needEl) return;

        const count = parseFloat(countValue) || 0;
        const neoPrice = parseFloat(window.currentPrices?.NEO) || 0;
        const neoBal = parseFloat(window.userBalances?.NEO ?? 0) || 0;

        if (balEl) balEl.textContent = neoBal.toFixed(6);

        if (count <= 0) { needEl.textContent = '--'; return; }
        if (neoPrice <= 0) { needEl.textContent = '价格获取中…'; return; }

        const neoNeed = (unitUsd * count) / neoPrice;
        needEl.textContent = neoNeed.toFixed(6);

        needEl.className = 'text-sm font-black tracking-tight truncate ' + (neoNeed > neoBal ? 'text-red-600' : 'text-purple-700');
    };
    window.calcNeoBuy = function() {
        window.calcNeeNeed('neoBuyNeed', 'neoBuyBal', document.getElementById('neoBuyCount')?.value, 145);
    };
    window.calcNeoFee = function() {
        const days = Number(document.getElementById('neoFeeDays')?.value || 30);

        window.calcNeeNeed('neoFeeNeed', 'neoFeeBal', document.getElementById('neoFeeCount')?.value, 28.5 * (days / 30));
    };

    window.selectNeoFeeDays = function(days) {
        const hidden = document.getElementById('neoFeeDays');
        if (hidden) hidden.value = days;
        document.querySelectorAll('.neo-fee-day-btn').forEach(btn => {
            const active = Number(btn.dataset.days) === Number(days);
            btn.className = `neo-fee-day-btn py-2 rounded-lg text-[11px] font-black border transition-all ${active ? 'bg-purple-600 text-white border-purple-600' : 'bg-white text-slate-600 border-slate-200'}`;
        });
        window.calcNeoFee();
    };

    const CHAIN_TOKENS = {
        'BSC': {
            swap: ['NRY', 'USDT', 'NCL']
        }
    };

    function getChainTokens() {
        const chain = window.currentChain || 'BSC';
        return CHAIN_TOKENS[chain] || CHAIN_TOKENS['BSC'];
    }


    window.openTransferModal = function() {
        const transferTokens = { ...tokenConfig, NEOC: { logo: 'assets/neoc.webp', chartUrl: '' } };
        const symbols = Object.keys(transferTokens).filter(s => s !== 'BNB');
        const defaultSymbol = symbols.includes('NEOC') ? 'NEOC' : symbols[0];
        window.showModal("transfer", `
            <div class="space-y-4 text-left">

                <div class="flex items-center gap-2 p-4 bg-white rounded-2xl border border-slate-100 shadow-sm relative">
                    <img id="trfLogo" src="${transferTokens[defaultSymbol].logo}" class="w-8 h-8 object-contain rounded-full">
                    <div id="trfTokenWrap" class="relative flex-1">
                        <button type="button" id="trfTokenBtn" onclick="window.toggleTrfDropdown(event)" class="w-full flex items-center justify-between gap-1 bg-transparent font-black text-base text-left outline-none cursor-pointer">
                            <span id="trfTokenText">${defaultSymbol}</span>
                            <i class="fa-solid fa-chevron-down text-sm text-orange-400 transition-transform duration-200"></i>
                        </button>
                        <input type="hidden" id="trfToken" value="${defaultSymbol}">
                        <div id="trfTokenMenu" class="absolute left-0 right-0 top-full mt-2 bg-white rounded-2xl border border-slate-100 shadow-lg hidden z-30 max-h-64 overflow-y-auto">
                            ${symbols.map(symbol => 
                                `<button type="button" data-token="${symbol}" onclick="window.pickTrfToken('${symbol}')" class="w-full flex items-center gap-2 px-3 py-2.5 hover:bg-slate-50 transition-colors text-left">
                                    <img src="${transferTokens[symbol].logo}" class="w-6 h-6 object-contain rounded-full">
                                    <span class="font-black text-sm text-slate-700">${symbol}</span>
                                </button>`
                            ).join('')}
                        </div>
                    </div>
                </div>
                <div class="px-1 -mb-2">
                    <span id="trfBalanceHint" class="text-[11px] font-bold text-slate-700">可用余额：0.000000</span>
                </div>
                <div class="flex items-center gap-2">
                    <input type="text" id="trfTo" placeholder="对方钱包地址 (neo...)" class="flex-1 min-w-0 p-4 bg-slate-50 rounded-2xl font-black border-none outline-none">
                    <button type="button" onclick="window.openScanner()" class="shrink-0 w-12 h-12 flex items-center justify-center rounded-2xl bg-slate-50 text-slate-500 border border-slate-100 hover:bg-slate-100 transition-colors" title="扫码">
                        <i class="fa-solid fa-qrcode text-lg"></i>
                    </button>
                </div>
                <input type="number" id="trfAmount" placeholder="转账数量" oninput="window.updateTrfAmountUsd()" class="w-full p-4 bg-slate-50 rounded-2xl font-black border-none outline-none">
                <div id="trfAmountUsd" class="px-1 -mt-2 text-[11px] font-bold text-slate-400"></div>
                <button type="button" onclick="window.doTransferSignature()" class="action-btn w-full mt-2">确认转账</button>
            </div>`);

        window.__trfTokens = transferTokens;
        setTimeout(() => window.updateTrfBalanceHint(), 50);
    };

    window.toggleTrfDropdown = function(event) {
        if (event) event.stopPropagation();
        const menu = document.getElementById('trfTokenMenu');
        if (!menu) return;
        const willOpen = menu.classList.contains('hidden');
        const chevron = document.querySelector('#trfTokenBtn .fa-chevron-down');
        if (willOpen) {
            menu.classList.remove('hidden');
            if (chevron) chevron.classList.add('rotate-180');
            document.addEventListener('click', closeTrfDropdown, true);
        } else {
            menu.classList.add('hidden');
            if (chevron) chevron.classList.remove('rotate-180');
            document.removeEventListener('click', closeTrfDropdown, true);
        }
    };

    function closeTrfDropdown(e) {
        const wrap = document.getElementById('trfTokenWrap');
        if (wrap && wrap.contains(e.target)) return;
        const menu = document.getElementById('trfTokenMenu');
        if (menu) menu.classList.add('hidden');
        const chevron = document.querySelector('#trfTokenBtn .fa-chevron-down');
        if (chevron) chevron.classList.remove('rotate-180');
        document.removeEventListener('click', closeTrfDropdown, true);
    }

    window.pickTrfToken = function(symbol) {
        const hidden = document.getElementById('trfToken');
        const text = document.getElementById('trfTokenText');
        const menu = document.getElementById('trfTokenMenu');
        const logo = document.getElementById('trfLogo');
        if (hidden) hidden.value = symbol;
        if (text) text.textContent = symbol;
        if (logo && window.__trfTokens && window.__trfTokens[symbol]) logo.src = window.__trfTokens[symbol].logo;
        if (menu) menu.classList.add('hidden');
        const chevron = document.querySelector('#trfTokenBtn .fa-chevron-down');
        if (chevron) chevron.classList.remove('rotate-180');
        document.removeEventListener('click', closeTrfDropdown, true);
        window.updateTrfBalanceHint();
        window.updateTrfAmountUsd();
    };

    window.updateTrfBalanceHint = function() {
        const symbol = document.getElementById('trfToken')?.value || 'NEOC';
        const balances = window.userBalances || {};
        const balance = parseFloat(balances[symbol] || 0).toFixed(6);
        const hintEl = document.getElementById('trfBalanceHint');
        if (hintEl) {
            hintEl.textContent = `可用余额：${balance} ${symbol}`;
        }
    };

    window.updateTrfAmountUsd = function() {
        const el = document.getElementById('trfAmountUsd');
        if (!el) return;
        const symbol = document.getElementById('trfToken')?.value || 'NEOC';
        const amount = parseFloat(document.getElementById('trfAmount')?.value || 0);
        if (!amount || amount <= 0) {
            el.textContent = '';
            return;
        }
        const price = symbol === 'NUSD' ? 1 : (parseFloat(window.currentPrices?.[symbol]) || 0);
        const usd = amount * price;
        el.textContent = `≈ $${usd >= 1 ? usd.toFixed(2) : usd.toFixed(4)}`;
    };

    const EXCHANGES = {
        'Binance': { logo: 'assets/bajys.png' },
        'OKX': { logo: 'assets/ouyi.webp' },
        'Bitget': { logo: 'assets/bitget.png' }
    };

    window.openTransferToExchangeModal = function() {
        const defaultEx = 'Binance';
        window.__excExchanges = EXCHANGES;
        window.showModal("transfer_to_exchange", `
            <div class="space-y-4 text-left">
                <p class="text-[11px] font-bold text-slate-500 flex items-center gap-1.5">
                    <img src="assets/nusd.webp" class="w-5 h-5 object-contain rounded-full shrink-0">
                    <span data-i18n="trf_exchange_desc">将 NUSD 转入以下交易所账户</span>
                </p>

                <div class="flex items-center gap-2 p-4 bg-white rounded-2xl border border-slate-100 shadow-sm relative">
                    <img id="excLogo" src="${EXCHANGES[defaultEx].logo}" class="w-8 h-8 object-contain rounded-full">
                    <div id="excWrap" class="relative flex-1">
                        <button type="button" id="excBtn" onclick="window.toggleExcDropdown(event)" class="w-full flex items-center justify-between gap-1 bg-transparent font-black text-base text-left outline-none cursor-pointer">
                            <span id="excText">${defaultEx}</span>
                            <i class="fa-solid fa-chevron-down text-sm text-orange-400 transition-transform duration-200"></i>
                        </button>
                        <input type="hidden" id="excToken" value="${defaultEx}">
                        <div id="excMenu" class="absolute left-0 right-0 top-full mt-2 bg-white rounded-2xl border border-slate-100 shadow-lg hidden z-30">
                            ${Object.keys(EXCHANGES).map(ex =>
                                `<button type="button" data-ex="${ex}" onclick="window.pickExc('${ex}')" class="w-full flex items-center gap-2 px-3 py-2.5 hover:bg-slate-50 transition-colors text-left">
                                    <img src="${EXCHANGES[ex].logo}" class="w-6 h-6 object-contain rounded-full">
                                    <span class="font-black text-sm text-slate-700">${ex}</span>
                                </button>`
                            ).join('')}
                        </div>
                    </div>
                </div>

                <div class="px-1 -mb-2">
                    <span class="text-[11px] font-bold text-slate-700"><span data-i18n="trf_exchange_balance">可用余额</span>: <span id="excBalanceVal">0.000000</span> NUSD</span>
                </div>
                <div class="px-1 -mb-2">
                    <span class="text-[11px] font-bold text-orange-500" data-i18n="trf_exchange_fee">手续费 0.9 NUSD/笔</span>
                </div>

                <input type="number" id="excAmount" data-i18n-placeholder="trf_exchange_amount" placeholder="NUSD 数量" class="w-full p-4 bg-slate-50 rounded-2xl font-black border-none outline-none">
                <input type="text" id="excUid" data-i18n-placeholder="trf_exchange_uid" placeholder="交易所 UID 或邮箱" class="w-full p-4 bg-slate-50 rounded-2xl font-black border-none outline-none">

                <button type="button" onclick="window.doTransferToExchangeSignature()" class="action-btn w-full mt-2"><span data-i18n="trf_exchange_confirm">确认转账</span></button>

                <div class="pt-2 border-t border-slate-100">
                    <p class="text-[10px] font-bold text-slate-400 uppercase tracking-wide mb-1" data-i18n="trf_exchange_coming">即将支持的交易所</p>
                    <p class="text-[10px] font-bold text-slate-500 leading-relaxed">Coinbase Exchange · Upbit · Bybit · Gate · KuCoin</p>
                </div>
            </div>`);
        setTimeout(() => window.updateExcBalanceHint(), 50);
    };

    window.toggleExcDropdown = function(event) {
        if (event) event.stopPropagation();
        const menu = document.getElementById('excMenu');
        if (!menu) return;
        const willOpen = menu.classList.contains('hidden');
        const chevron = document.querySelector('#excBtn .fa-chevron-down');
        if (willOpen) {
            menu.classList.remove('hidden');
            if (chevron) chevron.classList.add('rotate-180');
            document.addEventListener('click', closeExcDropdown, true);
        } else {
            menu.classList.add('hidden');
            if (chevron) chevron.classList.remove('rotate-180');
            document.removeEventListener('click', closeExcDropdown, true);
        }
    };

    function closeExcDropdown(e) {
        const wrap = document.getElementById('excWrap');
        if (wrap && wrap.contains(e.target)) return;
        const menu = document.getElementById('excMenu');
        if (menu) menu.classList.add('hidden');
        const chevron = document.querySelector('#excBtn .fa-chevron-down');
        if (chevron) chevron.classList.remove('rotate-180');
        document.removeEventListener('click', closeExcDropdown, true);
    }

    window.pickExc = function(ex) {
        const hidden = document.getElementById('excToken');
        const text = document.getElementById('excText');
        const menu = document.getElementById('excMenu');
        const logo = document.getElementById('excLogo');
        if (hidden) hidden.value = ex;
        if (text) text.textContent = ex;
        if (logo && window.__excExchanges && window.__excExchanges[ex]) logo.src = window.__excExchanges[ex].logo;
        if (menu) menu.classList.add('hidden');
        const chevron = document.querySelector('#excBtn .fa-chevron-down');
        if (chevron) chevron.classList.remove('rotate-180');
        document.removeEventListener('click', closeExcDropdown, true);
    };

    window.updateExcBalanceHint = function() {
        const balances = window.userBalances || {};
        const balance = parseFloat(balances['NUSD'] || 0).toFixed(6);
        const el = document.getElementById('excBalanceVal');
        if (el) el.textContent = balance;
    };

    window.openReceiveModal = function() {
        const address = String(localStorage.getItem('fbs_address') || '').trim();
        if (!address) {
            alert("请先连接钱包");
            return;
        }
        const neoAddr = (typeof window.encodeNeoAddress === 'function' ? window.encodeNeoAddress(address) : '') || address;
        window.showModal("receive", `
            <div class="space-y-4 text-left">
                <div class="flex flex-col items-center gap-2">
                    <div class="p-4 bg-white rounded-2xl border border-slate-100 shadow-sm">
                        <canvas id="receiveQrCanvas" width="240" height="240"></canvas>
                    </div>
                    <p class="text-[10px] font-bold text-slate-400 uppercase tracking-wide" data-i18n="scan_tip">扫码向我转账</p>
                    <p class="text-[9px] font-bold text-orange-500" data-i18n="nc_receive_only_chain">仅支持New Energy Ore Chain资产</p>
                </div>
                <div class="flex items-center gap-2 p-3 bg-slate-50 rounded-2xl border border-slate-100">
                    <span id="receiveAddrText" class="flex-1 min-w-0 text-xs font-black text-slate-700 break-all">${neoAddr}</span>
                    <button type="button" onclick="window.copyAddress('${neoAddr}', this)" class="shrink-0 px-3 py-2 rounded-xl bg-orange-500 text-white text-xs font-bold" data-i18n="copy">复制</button>
                </div>
            </div>`);
        setTimeout(function() { window.renderReceiveQr(neoAddr); }, 60);
    };

    window.renderReceiveQr = function(text) {
        const canvas = document.getElementById('receiveQrCanvas');
        if (!canvas) return;
        try {
            if (!window.qrcode) throw new Error('qrcode 库未加载');
            const qr = window.qrcode(0, 'H');
            qr.addData(text);
            qr.make();
            const n = qr.getModuleCount();
            const size = canvas.width;
            const ctx = canvas.getContext('2d');
            const cell = size / n;
            ctx.clearRect(0, 0, size, size);

            const dotColor = '#16a34a';

            for (let r = 0; r < n; r++) {
                for (let c = 0; c < n; c++) {
                    if (!qr.isDark(r, c)) continue;
                    const inFinder =
                        (r < 8 && c < 8) ||
                        (r < 8 && c >= n - 8) ||
                        (r >= n - 8 && c < 8);
                    const cx = c * cell + cell / 2;
                    const cy = r * cell + cell / 2;
                    if (inFinder) {
                        ctx.fillStyle = dotColor;
                        ctx.fillRect(c * cell, r * cell, cell, cell);
                    } else {
                        ctx.fillStyle = dotColor;
                        ctx.beginPath();
                        ctx.arc(cx, cy, cell * 0.42, 0, Math.PI * 2);
                        ctx.fill();
                    }
                }
            }

            drawCenterLogo(ctx, size);
        } catch (e) {
            console.error('[ReceiveQR] 渲染失败', e);
        }
    };

    function drawCenterLogo(ctx, size) {
        const cx = size / 2;
        const cy = size / 2;
        const logoRadius = size * 0.085;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx, cy, logoRadius * 1.28, 0, Math.PI * 2);
        ctx.fill();

        const img = new Image();
        img.onload = function() {
            ctx.save();
            ctx.beginPath();
            ctx.arc(cx, cy, logoRadius, 0, Math.PI * 2);
            ctx.clip();
            ctx.drawImage(img, cx - logoRadius, cy - logoRadius, logoRadius * 2, logoRadius * 2);
            ctx.restore();
        };
        img.src = 'assets/neoc.webp';
    }

    window.openScanner = function() {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            alert("当前浏览器不支持摄像头扫码，请手动输入地址");
            return;
        }
        let layer = document.getElementById('scanOverlay');
        if (!layer) {
            layer = document.createElement('div');
            layer.id = 'scanOverlay';
            layer.style.cssText = 'position:fixed;inset:0;z-index:99999;display:none;flex-direction:column;align-items:center;justify-content:center;gap:20px;padding:24px;background:rgba(0,0,0,0.9);';
            layer.innerHTML = `
                <div style="position:relative;width:280px;height:280px;border-radius:20px;background:#000;overflow:hidden;flex-shrink:0;">
                    <video id="scanVideo" playsinline muted autoplay style="width:100%;height:100%;object-fit:cover;display:block;"></video>
                    <div id="scanHint" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#fff;font-size:13px;font-weight:600;pointer-events:none;background:rgba(0,0,0,0.25);">将二维码对准取景框</div>
                </div>
                <button type="button" onclick="window.stopScanner()" style="padding:12px 24px;border-radius:16px;background:#fff;color:#334155;font-size:14px;font-weight:700;border:none;cursor:pointer;">取消</button>`;
            document.body.appendChild(layer);
        }
        layer.style.display = 'flex';
        window._scanning = true;
        navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
            .then(function(stream) {
                window._scanStream = stream;
                const v = document.getElementById('scanVideo');
                if (v) {
                    v.srcObject = stream;
                    v.play().catch(function() {});
                    window._scanRaf = requestAnimationFrame(scanLoop);
                }
            })
            .catch(function(err) {
                window._scanning = false;
                window.stopScanner();
                alert("无法访问摄像头：" + (err && err.message ? err.message : err));
            });
    };

    function scanLoop() {
        if (!window._scanning) return;
        const video = document.getElementById('scanVideo');
        if (video && video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth) {
            const w = video.videoWidth;
            const h = video.videoHeight;
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(video, 0, 0, w, h);
            let imageData = null;
            try {
                imageData = ctx.getImageData(0, 0, w, h);
            } catch (e) {
                imageData = null;
            }
            if (imageData && window.jsQR) {
                const code = window.jsQR(imageData.data, w, h, { inversionAttempts: 'dontInvert' });
                if (code && code.data) {
                    const addr = String(code.data).trim();
                    window.stopScanner();
                    const input = document.getElementById('trfTo');
                    if (input) input.value = addr;
                    return;
                }
            }
        }
        window._scanRaf = requestAnimationFrame(scanLoop);
    }

    window.stopScanner = function() {
        window._scanning = false;
        if (window._scanRaf) {
            cancelAnimationFrame(window._scanRaf);
            window._scanRaf = null;
        }
        if (window._scanStream) {
            window._scanStream.getTracks().forEach(function(t) { t.stop(); });
            window._scanStream = null;
        }
        const layer = document.getElementById('scanOverlay');
        if (layer) layer.style.display = 'none';
    };

window.openExchangeModal = function() {
        const tokens = getChainTokens().swap;
        window.showModal("exchange", `
            <div class="space-y-3">
                <!-- 兑出区域 -->
                <div class="p-5 bg-slate-50 rounded-[2rem] border border-slate-100">
                    <div class="flex justify-between items-center mb-2">
                        <span class="text-xs font-bold text-slate-700 uppercase ml-1" data-i18n="swap_from">兑出资产</span>
                        <span class="text-[10px] font-bold text-indigo-500 mr-1 cursor-pointer" onclick="window.fillMax('sFromToken','sFromAmt')" data-i18n="max_available">最大可用</span>
                    </div>
                    <div class="flex items-center justify-between gap-2">
                        <!-- 左侧：Logo 和下拉框 -->
                        <div class="flex items-center gap-2 bg-white py-2 px-3 rounded-2xl border border-slate-100 shadow-sm shrink-0">
                            <img id="swapFromLogo" src="${tokenConfig[tokens[0]].logo}" class="w-6 h-6 object-contain rounded-full">
                            <select id="sFromToken" class="font-bold text-sm bg-transparent outline-none cursor-pointer"
                                    onchange="if(tokenConfig[this.value]){document.getElementById('swapFromLogo').src = tokenConfig[this.value].logo;} window.calcSwap();">
                                ${tokens.map(symbol => 
                                    `<option value="${symbol}" ${symbol === tokens[0] ? 'selected' : ''}>${symbol}</option>`
                                ).join('')}
                            </select>
                            <i class="fa-solid fa-chevron-down text-[8px] text-slate-300"></i>
                        </div>

                        <!-- 右侧：宽大的输入框，文字右对齐 -->
                        <input type="number" id="sFromAmt" oninput="window.calcSwap()" placeholder="0" 
                               class="flex-1 min-w-0 bg-transparent font-black text-2xl text-right outline-none border-none p-0 text-slate-800">
                    </div>
                </div>

                <!-- 中间装饰箭头 + 滑点控制 -->
                <div class="flex flex-col items-center -my-4 relative z-10">
                    <!-- 滑点/买卖税滑块 -->
                    <div class="w-full px-2 py-2 bg-indigo-50 rounded-xl border border-indigo-100 mb-2">
                        <div class="flex justify-between items-center mb-1 px-1">
                            <span class="text-[9px] font-bold text-indigo-600" data-i18n="swap_slippage">滑点/买卖税</span>
                            <span id="slippageValue" class="text-[9px] font-black text-indigo-500">10%</span>
                        </div>
                        <input type="range" id="slippageSlider" min="3" max="20" step="1" value="10" 
                               oninput="window.updateSlippage(this.value)"
                               class="w-full h-1.5 bg-indigo-200 rounded-lg appearance-none cursor-pointer accent-indigo-500">
                    </div>
                    <div class="flex items-center gap-3">
                        <div class="w-10 h-10 bg-white rounded-full shadow-md flex items-center justify-center border border-slate-50 text-indigo-500">
                            <i class="fa-solid fa-arrow-down"></i>
                        </div>
                        <button type="button" onclick="window.swapTokens()" class="w-10 h-10 bg-indigo-500 rounded-full shadow-md flex items-center justify-center text-white hover:bg-indigo-600 transition-colors">
                            <i class="fa-solid fa-arrows-rotate text-sm"></i>
                        </button>
                    </div>
                </div>

                <!-- 兑入区域 -->
                <div class="p-5 bg-slate-50 rounded-[2rem] border border-slate-100">
                    <div class="flex justify-between items-center mb-2">
                        <span class="text-xs font-bold text-slate-700 uppercase ml-1" data-i18n="expected_receive">预计兑入</span>
                    </div>
                    <div class="flex items-center justify-between gap-2">
                        <!-- 左侧：Logo 和下拉框 -->
                        <div class="flex items-center gap-2 bg-white py-2 px-3 rounded-2xl border border-slate-100 shadow-sm shrink-0">
                            <img id="swapToLogo" src="${tokenConfig[tokens.length > 1 ? tokens[1] : tokens[0]].logo}" class="w-6 h-6 object-contain rounded-full">
                            <select id="sToToken" class="font-bold text-sm bg-transparent outline-none cursor-pointer"
                                    onchange="if(tokenConfig[this.value]){document.getElementById('swapToLogo').src = tokenConfig[this.value].logo;} window.calcSwap();">
                                ${tokens.map(symbol => 
                                    `<option value="${symbol}" ${symbol === (tokens.length > 1 ? tokens[1] : tokens[0]) ? 'selected' : ''}>${symbol}</option>`
                                ).join('')}
                            </select>
                            <i class="fa-solid fa-chevron-down text-[8px] text-slate-300"></i>
                        </div>

                        <!-- 右侧：展示框，文字右对齐 -->
                        <input type="number" id="sToAmt" readonly placeholder="0" 
                               class="flex-1 min-w-0 bg-transparent font-black text-2xl text-right outline-none border-none p-0 text-indigo-600">
                    </div>
                </div>

                <button type="button" onclick="window.doExchangeSignature()" class="action-btn w-full mt-4">提交兑换签名</button>
            </div>`);
    };

    window.openStakeModal = function() {

        window.stakeRates = { 60: 10, 120: 20, 180: 25, 240: 32, 360: 53 };
        window.showModal("stake", `
            <div class="space-y-3 text-left">
                <!-- 第一项：质押代币 -->
                <div>
                    <p class="text-[10px] font-black text-slate-500 uppercase mb-1.5 px-1" data-i18n="stake_token">质押代币</p>
                    <div class="flex items-center gap-2">
                        ${['NEO', 'NCL'].map((s, i) => `
                            <button type="button" data-token="${s}" onclick="window.selectStakeToken('${s}')"
                                    class="stake-token-btn flex items-center gap-1.5 px-3 py-1 rounded-full border transition-all ${i === 0 ? 'bg-purple-600 text-white border-purple-600 shadow-sm' : 'bg-white text-slate-600 border-slate-200'}">
                                <img src="${tokenConfig[s].logo}" class="w-5 h-5 object-contain rounded-full">
                                <span class="text-xs font-black">${s}</span>
                            </button>`).join('')}
                    </div>
                    <input type="hidden" id="stakeToken" value="NEO">
                </div>

                <!-- 质押数量 -->
                <div>
                    <p class="text-[10px] font-black text-slate-500 uppercase mb-1.5 px-1" data-i18n="stake_amount">质押数量</p>
                    <input type="number" id="stakeAmount" data-i18n="stake_amount_ph" placeholder="请输入质押数量"
                           oninput="window.calcStakePreview()"
                           class="w-full px-3 py-2 bg-slate-50 rounded-xl font-black text-sm border-none outline-none">
                </div>

                <!-- 第二项：质押周期 -->
                <div>
                    <p class="text-[10px] font-black text-slate-500 uppercase mb-1.5 px-1" data-i18n="stake_period">质押周期</p>
                    <div id="stakeDayGroup" class="grid grid-cols-5 gap-1.5">
                        ${[60, 120, 180, 240, 360].map((d, i) => `
                            <button type="button" data-days="${d}" onclick="window.selectStakeDays(${d})"
                                    class="stake-day-btn py-2 rounded-lg text-[11px] font-black border transition-all ${i === 0 ? 'bg-purple-600 text-white border-purple-600' : 'bg-white text-slate-600 border-slate-200'}">
                                ${d}<span class="block text-[8px] font-bold" data-i18n="stake_days">天</span>
                            </button>`).join('')}
                    </div>
                </div>

                <!-- 预估收益 -->
                <div class="flex items-center justify-between px-3 py-1.5 bg-slate-50 rounded-lg">
                    <span class="text-[10px] font-black text-slate-500 uppercase" data-i18n="stake_preview">预估收益</span>
                    <span id="stakePreview" class="text-sm font-black text-purple-600 tracking-tight">--</span>
                </div>

                <!-- 第三项：利率显示 -->
                <div class="flex items-center justify-between px-3 py-1.5 bg-purple-50 rounded-lg border border-purple-100">
                    <span class="text-[10px] font-black text-purple-700 uppercase" data-i18n="stake_rate">质押利率</span>
                    <span id="stakeRateValue" class="text-base font-black text-purple-600 tracking-tight">10%</span>
                </div>

                <!-- 说明 -->
                <div class="flex items-start gap-2 px-3 py-2 bg-slate-50 rounded-xl border border-slate-100">
                    <i class="fa-solid fa-circle-info text-slate-400 text-[10px] mt-0.5"></i>
                    <span class="text-[9px] font-bold text-slate-500 leading-relaxed" data-i18n="stake_note">质押是为了平台更好的流动性，AI 公司会直接购买用户质押的 NEO 来租赁算力，这部分 NEO 不会进行销毁，除非到期后用户自行提取，随后交易则会销毁。</span>
                </div>

                <button type="button" onclick="window.doStakeSignature()" class="action-btn w-full mt-1"><span data-i18n="stake_confirm">确认质押签名</span></button>
            </div>`);
    };

    window.calcStakePreview = function() {
        const previewEl = document.getElementById('stakePreview');
        if (!previewEl) return;
        const symbol = document.getElementById('stakeToken')?.value || 'NEO';
        const amount = parseFloat(document.getElementById('stakeAmount')?.value) || 0;
        if (amount <= 0) {
            previewEl.textContent = '--';
            return;
        }
        const days = Number(window.selectedStakeDays || 60);
        const rates = window.stakeRates || { 60: 10, 120: 20, 180: 25, 240: 32, 360: 53 };
        const rate = rates[days] ?? 0;
        const total = amount * (1 + rate / 100);
        previewEl.textContent = total.toFixed(6) + ' ' + symbol;
    };

    window.selectStakeDays = function(days) {
        document.querySelectorAll('#stakeDayGroup .stake-day-btn').forEach(btn => {
            const active = Number(btn.dataset.days) === Number(days);
            btn.className = `stake-day-btn py-2 rounded-lg text-[11px] font-black border transition-all ${active ? 'bg-purple-600 text-white border-purple-600' : 'bg-white text-slate-600 border-slate-200'}`;
        });
        const rates = window.stakeRates || { 60: 10, 120: 20, 180: 25, 240: 32, 360: 53 };
        const rateEl = document.getElementById('stakeRateValue');
        if (rateEl) rateEl.innerText = (rates[days] ?? 0) + '%';
        window.selectedStakeDays = days;
        window.calcStakePreview();
    };

    window.selectStakeToken = function(symbol) {
        const hidden = document.getElementById('stakeToken');
        if (hidden) hidden.value = symbol;
        document.querySelectorAll('.stake-token-btn').forEach(btn => {
            const active = btn.dataset.token === symbol;
            btn.className = `stake-token-btn flex items-center gap-1.5 px-3 py-1 rounded-full border transition-all ${active ? 'bg-purple-600 text-white border-purple-600 shadow-sm' : 'bg-white text-slate-600 border-slate-200'}`;
        });
        window.calcStakePreview();
    };

    window.swapTokens = function() {
        const fromEl = document.getElementById('sFromToken');
        const toEl = document.getElementById('sToToken');
        if (!fromEl || !toEl) return;

        const fromVal = fromEl.value;
        const toVal = toEl.value;

        fromEl.value = toVal;
        toEl.value = fromVal;

        document.getElementById('swapFromLogo').src = tokenConfig[toVal].logo;
        document.getElementById('swapToLogo').src = tokenConfig[fromVal].logo;

        window.calcSwap();
    };


    window.updateSwapTokens = function() {
        const fromSelect = document.getElementById('sFromToken');
        const toSelect = document.getElementById('sToToken');
        if (!fromSelect || !toSelect) return;
        const tokens = getChainTokens().swap;
        const fromVal = fromSelect.value;
        const toVal = toSelect.value;

        fromSelect.innerHTML = tokens.map(symbol => 
            `<option value="${symbol}" ${symbol === fromVal ? 'selected' : ''}>${symbol}</option>`
        ).join('');
        toSelect.innerHTML = tokens.map(symbol => 
            `<option value="${symbol}" ${symbol === toVal ? 'selected' : ''}>${symbol}</option>`
        ).join('');

        if (!tokens.includes(fromVal)) {
            fromSelect.value = tokens[0];
            document.getElementById('swapFromLogo').src = tokenConfig[tokens[0]].logo;
        }
        if (!tokens.includes(toVal)) {
            toSelect.value = tokens[1] || tokens[0];
            document.getElementById('swapToLogo').src = tokenConfig[tokens[1] || tokens[0]].logo;
        }
        window.calcSwap();
    };

    window.openBindInviterModal = function() {
        window.showModal("modal_register_title", `
            <div class="space-y-4">
                <p class="text-xs text-amber-600 bg-amber-50 p-4 rounded-2xl" data-i18n="register_desc">请输入邀请码以激活账户</p>
                <input type="text" id="input_inviter_id" placeholder="推荐人 ID" class="w-full p-4 bg-slate-50 rounded-2xl font-black outline-none border-none">
                <button type="button" id="btn_bind_inviter" onclick="window.doSubmitBindInviter(event)" class="action-btn w-full !from-amber-500">立即绑定签名</button>
            </div>`);
    };

    window.openTeamDetailModal = function() {
        window.showModal("modal_team_title", `
            <div class="space-y-4">
                <p class="text-xs text-blue-600 bg-blue-50 p-4 rounded-2xl" data-i18n="team_email_desc">团队详情将通过邮件发送</p>
                <input type="email" id="team_email" placeholder="您的邮箱" class="w-full p-4 bg-slate-50 rounded-2xl font-black outline-none border-none">
                <button type="button" onclick="window.doTeamEmailSubmit()" class="action-btn w-full">提交申请签名</button>
            </div>`);
    };

    window.showModal = function(titleKey, html) {
        const overlay = document.getElementById('modalOverlay');
        const titleEl = document.getElementById('modalTitle');
        const contentEl = document.getElementById('modalContent');

        if (!overlay) {
            console.error('[Modal] modalOverlay 元素不存在');
            return;
        }
        if (!titleEl || !contentEl) {
            console.error('[Modal] titleEl 或 contentEl 不存在');
            return;
        }

        titleEl.setAttribute('data-i18n', titleKey);
        contentEl.innerHTML = html;

        overlay.style.display = 'flex';

        overlay.style.setProperty('display', 'flex', 'important');

        overlay.removeAttribute('hidden');
        overlay.classList.remove('hidden');

        void overlay.offsetHeight;

        if (!contentEl._modalKeyHandler) {
            contentEl._modalKeyHandler = function(e) {
                if (e.key === 'Enter' && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) {
                    e.preventDefault();
                    return false;
                }
            };
            contentEl.addEventListener('keydown', contentEl._modalKeyHandler, true);
        }

        if (!contentEl._modalClickHandler) {
            contentEl._modalClickHandler = function(e) {
                if (e.target.tagName === 'BUTTON') {
                    e.preventDefault();
                }
            };
            contentEl.addEventListener('click', contentEl._modalClickHandler, true);
        }

        if (window.i18nRender) {
            const currentLang = localStorage.getItem('fbs_lang') || 'zh-CN';
            window.i18nRender(currentLang);
        }
    };

    function createTokenSelector(selectId, imgId, selectedSymbol) {

        if (!tokenConfig[selectedSymbol]) {
            const keys = Object.keys(tokenConfig);
            selectedSymbol = keys.length > 0 ? keys[0] : 'USDT';
        }
        return `
            <div class="flex items-center gap-2 bg-white p-3 rounded-2xl border border-slate-100 shadow-sm">
                <img id="${imgId}" src="${tokenConfig[selectedSymbol].logo}" class="w-8 h-8 object-contain shrink-0 rounded-full">
                <select id="${selectId}" class="flex-1 font-black text-base text-left bg-transparent outline-none cursor-pointer" 
                        onchange="if(tokenConfig[this.value]){document.getElementById('${imgId}').src = tokenConfig[this.value].logo;} if(this.id.startsWith('s') && window.calcSwap) window.calcSwap();">
                    ${Object.keys(tokenConfig).map(symbol => 
                        `<option value="${symbol}" ${symbol === selectedSymbol ? 'selected' : ''}>${symbol}</option>`
                    ).join('')}
                </select>
                <i class="fa-solid fa-chevron-down text-[10px] text-slate-300"></i>
            </div>
        `;
    }

    window.closeModal = () => {
        const overlay = document.getElementById('modalOverlay');
        if (overlay) {
            overlay.style.display = 'none';
            overlay.style.setProperty('display', 'none', 'important');
        }
    };

    console.log("[Modal] 弹窗管理模块挂载成功");
}
