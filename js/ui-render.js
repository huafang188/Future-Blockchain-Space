import { tokenConfig } from './config.js';

// 资产列表展示配置：NEOC 作为原生币置顶展示。
// 稳定币 NUSD/USDT/USDC 集中展示在 NUSD 之后。
// USDT/USDC 不加入 tokenConfig，避免影响转账/兑换/质押等处的代币下拉。
const ASSET_CONFIG = (() => {
    const base = {
        'NEOC': { logo: 'assets/neoc.webp', chartUrl: '' },
        ...tokenConfig
    };
    const ordered = {};
    Object.keys(base).forEach(sym => {
        ordered[sym] = base[sym];
        if (sym === 'NUSD') {
            ordered['USDT'] = { logo: 'assets/USDT.webp', chartUrl: '' };
            ordered['USDC'] = { logo: 'assets/USDC.png', chartUrl: '' };
        }
    });
    return ordered;
})();

// 稳定币固定 $1：NUSD/USDT/USDC 不参与行情报价
const STABLECOINS = new Set(['NUSD', 'USDT', 'USDC']);

function escapeHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

/**
 * 数字滚动动画函数
 * @param {HTMLElement} element - 目标元素
 * @param {number} targetValue - 目标值
 * @param {number} duration - 动画持续时间(毫秒)
 * @param {number} decimals - 小数位数
 */
export function animateNumber(element, targetValue, duration = 1500, decimals = 2) {
    if (!element) return;

    const startValue = parseFloat(element.innerText.replace(/[^0-9.-]/g, '')) || 0;
    const startTime = performance.now();

    function update(currentTime) {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);

        // 使用缓动函数
        const easeOutQuart = 1 - Math.pow(1 - progress, 4);
        const currentValue = startValue + (targetValue - startValue) * easeOutQuart;

        element.innerText = currentValue.toLocaleString(undefined, {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals
        });

        if (progress < 1) {
            requestAnimationFrame(update);
        }
    }

    requestAnimationFrame(update);
}

/**
 * 更新单个数字显示（带动画）
 * @param {string} elementId - 元素ID
 * @param {number} value - 目标值
 * @param {object} options - 选项 { duration, decimals, prefix, suffix }
 */
export function updateNumberWithAnimation(elementId, value, options = {}) {
    const element = document.getElementById(elementId);
    if (!element) return;

    const { 
        duration = 1200, 
        decimals = 2, 
        prefix = '', 
        suffix = '',
        splitDecimal = false
    } = options;

    const startValue = parseFloat(element.innerText.replace(/[^0-9.-]/g, '')) || 0;
    const startTime = performance.now();

    function animate(currentTime) {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const easeOutQuart = 1 - Math.pow(1 - progress, 4);
        const currentValue = startValue + (value - startValue) * easeOutQuart;

        const formatted = currentValue.toLocaleString(undefined, {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals
        });

        if (splitDecimal) {
            const parts = formatted.split('.');
            const intPart = parts[0];
            const decPart = parts[1] ? `.${parts[1]}` : '';
            const intEl = element.querySelector('.tv-int');
            const decEl = element.querySelector('.tv-dec');
            if (intEl) intEl.textContent = intPart;
            if (decEl) decEl.textContent = decPart;
        } else {
            element.innerText = `${prefix}${formatted}${suffix}`;
        }

        if (progress < 1) {
            requestAnimationFrame(animate);
        }
    }

    requestAnimationFrame(animate);
}

/**
 * 刷新资产数据显示
 * @param {object} balances - 余额数据
 */
export function refreshAssetDisplay(balances = {}) {
    const livePrices = window.currentPrices || {};
    let totalValUSD = 0;

    Object.keys(tokenConfig).forEach(symbol => {
        const priceKey = symbol.toUpperCase();
        let unitPrice = STABLECOINS.has(symbol) ? 1 : (parseFloat(livePrices[priceKey]) || 0);
        const balance = parseFloat(balances[symbol] || 0);
        const currentTokenValue = balance * unitPrice;
        totalValUSD += currentTokenValue;

        // 刷新单个代币余额
        const balEl = document.getElementById(`bal_${symbol}`);
        if (balEl) {
            updateNumberWithAnimation(`bal_${symbol}`, balance, { decimals: 6 });
        }

        // 刷新单个代币价值
        const valEl = document.getElementById(`val_${symbol}`);
        if (valEl) {
            updateNumberWithAnimation(`val_${symbol}`, currentTokenValue, { 
                decimals: 6, 
                prefix: '$' 
            });
        }

        // 刷新代币价格
        const priceEl = document.getElementById(`price_${symbol}`);
        if (priceEl) {
            updateNumberWithAnimation(`price_${symbol}`, unitPrice, { 
                decimals: 6, 
                prefix: '$' 
            });
        }
    });

    // 刷新总资产
    const totalEl = document.getElementById('totalValue');
    if (totalEl) {
        updateNumberWithAnimation('totalValue', totalValUSD, { decimals: 2, splitDecimal: true });
    }
}

/**
 * 辅助函数：获取国际化标签数据
 */
function getI18nLabels(lang) {
    const currentLang = lang || localStorage.getItem('fbs_lang') || 'en';
    if (window.i18nData && window.i18nData[currentLang]) {
        return window.i18nData[currentLang];
    }
    // Fallback: 如果没有匹配语言，尝试取第一个可用语言
    if (window.i18nData) {
        const availableLangs = Object.keys(window.i18nData);
        if (availableLangs.length > 0) return window.i18nData[availableLangs[0]];
    }
    return null;
}

/**

 * 2. 渲染行情详情页 (包含嵌入式 K 线图表)
 */
export function renderStatsPage(lang) {
    const container = document.getElementById('token-detail-list');
    if (!container) return;

    const labels = getI18nLabels(lang);
    if (!labels || !labels.tokens) return;

    const tokens = labels.tokens;
    const tLabels = labels.token_labels || {};

    container.innerHTML = tokens.map(token => {
        const config = tokenConfig[token.symbol] || {};
        const configLogo = config.logo || `assets/${token.symbol.toLowerCase()}_logo.webp`;
        const chartUrl = config.chartUrl || ""; 

        return `
        <div class="glass-card p-5 mb-6 transition-all border border-white/60">
            <div class="flex justify-between items-start mb-4">
                <div class="flex items-center gap-3">
                    <div class="w-10 h-10 bg-white rounded-xl flex items-center justify-center shadow-sm border p-1">
                        <img src="${configLogo}" alt="${token.symbol}" class="w-full h-full object-contain rounded-full" onerror="this.src='assets/head_logo.webp'">
                    </div>
                    <div>
                        <h3 class="font-black text-slate-800 text-base tracking-tighter leading-none">${token.symbol}</h3>
                        <p class="text-[9px] text-blue-500 font-black uppercase tracking-widest mt-1">${token.name}</p>
                    </div>
                </div>
                <div class="flex items-center gap-1.5 bg-slate-50 px-2 py-1 rounded-full border border-slate-100">
                    <span class="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse"></span>
                    <span class="text-[8px] font-black text-slate-400 uppercase">Live</span>
                </div>
            </div>

            <div class="relative w-full h-48 bg-slate-900/5 rounded-2xl mb-5 border border-white/50 overflow-hidden shadow-inner">
                <canvas id="chart-${token.symbol}" class="w-full h-full"></canvas>
            </div>

            <div class="space-y-4">
                <div class="grid grid-cols-2 gap-3 bg-white/40 rounded-2xl p-4 border border-white/60 shadow-sm">
                    <div class="flex flex-col gap-0.5">
                        <span class="text-slate-400 uppercase text-[8px] font-black tracking-tight">${tLabels.position || 'Position'}</span>
                        <span class="text-slate-800 text-[10px] font-bold leading-tight">${token.desc}</span>
                    </div>
                    <div class="flex flex-col gap-0.5 text-right border-l border-white/60 pl-3">
                        <span class="text-slate-400 uppercase text-[8px] font-black tracking-tight">${tLabels.supply || 'Total Supply'}</span>
                        <span class="text-slate-800 text-xs font-black tracking-tighter">${token.total}</span>
                    </div>
                </div>

                <div class="px-1 space-y-3">
                    <div>
                        <span class="text-slate-400 uppercase text-[8px] font-black tracking-widest flex items-center gap-1">
                            <i class="fa-solid fa-gears text-[7px]"></i> ${tLabels.mechanism || 'Mechanism'}
                        </span>
                        <p class="text-[10px] text-slate-600 mt-1 font-medium leading-relaxed">${token.mech}</p>
                    </div>
                    <div class="pt-2 border-t border-slate-100/50">
                        <span class="text-slate-400 uppercase text-[8px] font-black tracking-widest">${tLabels.distribution || 'Distribution'}</span>
                        <p class="text-[10px] text-slate-500 mt-1 font-medium italic opacity-70 leading-relaxed">${token.dist}</p>
                    </div>
                </div>
            </div>
        </div>`;
    }).join('');

    renderPriceCharts();
}

/**
 * 3. 渲染钱包资产列表 (动态计算价值)
 */
export function renderTokenList(balances = {}) {
    const container = document.getElementById('tokenRows');
    if (!container) return;

    // 不在资产列表中显示的代币
    const HIDDEN_TOKENS = [];

    // 从全局变量获取 Worker 抓取的实时价格
    const livePrices = window.currentPrices || {}; 

    let totalValUSD = 0;
    let html = '';

    // 遍历资产配置确保显示顺序一致（NEOC 置顶）
    Object.keys(ASSET_CONFIG).forEach(symbol => {
        if (HIDDEN_TOKENS.includes(symbol)) return;
        const config = ASSET_CONFIG[symbol];

        const priceKey = symbol.toUpperCase();
        let unitPrice = STABLECOINS.has(symbol) ? 1 : (parseFloat(livePrices[priceKey]) || 0);
        const balance = parseFloat(balances[symbol] || 0);
        const currentTokenValue = balance * unitPrice;

        totalValUSD += currentTokenValue;

        html += `
        <div class="flex justify-between items-center p-4 hover:bg-slate-50/50 transition-colors border-b border-slate-50 last:border-none">
            <div class="flex items-center gap-3">
                <div class="w-10 h-10 bg-white rounded-xl flex items-center justify-center shadow-sm border border-slate-100 p-1">
                    <img src="${config.logo}" alt="${symbol}" class="w-full h-full object-contain rounded-full" onerror="this.src='assets/head_logo.webp'">
                </div>
                <div>
                    <div class="font-bold text-sm text-slate-800">${symbol}</div>
                    <div class="text-[10px] text-slate-400 font-black tracking-tight" id="price_${symbol}">
                        $${unitPrice.toFixed(6)}
                    </div>
                </div>
            </div>
            <div class="text-right">
                <div class="font-black text-sm text-slate-800" id="bal_${symbol}">${balance.toFixed(6)}</div>
                <div class="text-[9px] text-slate-400 font-bold" id="val_${symbol}">$${currentTokenValue.toFixed(6)}</div>
            </div>
        </div>`;
    });

    container.innerHTML = html;

    // 使用 requestAnimationFrame 确保 DOM 渲染完成后再执行动画
    requestAnimationFrame(() => {
        // 带动画更新页面顶部的总资产数值显示
        const totalEl = document.getElementById('totalValue');
        if (totalEl) {
            updateNumberWithAnimation('totalValue', totalValUSD, { decimals: 2, splitDecimal: true });
        }

        // 带动画更新各个代币的价格、余额和价值
        Object.keys(ASSET_CONFIG).forEach(symbol => {
            if (HIDDEN_TOKENS.includes(symbol)) return;
            const unitPrice = STABLECOINS.has(symbol) ? 1 : (parseFloat(livePrices[symbol.toUpperCase()]) || 0);
            const balance = parseFloat(balances[symbol] || 0);
            const currentTokenValue = balance * unitPrice;

            // 更新价格
            const priceEl = document.getElementById(`price_${symbol}`);
            if (priceEl) {
                updateNumberWithAnimation(`price_${symbol}`, unitPrice, { 
                    decimals: 6, 
                    prefix: '$' 
                });
            }

            // 更新余额
            const balEl = document.getElementById(`bal_${symbol}`);
            if (balEl) {
                updateNumberWithAnimation(`bal_${symbol}`, balance, { decimals: 6 });
            }

            // 更新价值
            const valEl = document.getElementById(`val_${symbol}`);
            if (valEl) {
                updateNumberWithAnimation(`val_${symbol}`, currentTokenValue, { 
                    decimals: 6, 
                    prefix: '$' 
                });
            }
        });
    });
}

/**
 * 重算并更新总资产价值（与资产列表价值保持一致）
 * 供 K 线实时价格波动时同步调用
 */
export function updateTotalValue(balances) {
    const livePrices = window.currentPrices || {};
    const src = balances || window.userBalances || {};
    const HIDDEN_TOKENS = [];
    let totalValUSD = 0;
    Object.keys(ASSET_CONFIG).forEach(symbol => {
        if (HIDDEN_TOKENS.includes(symbol)) return;
        const unitPrice = STABLECOINS.has(symbol) ? 1 : (parseFloat(livePrices[symbol.toUpperCase()]) || 0);
        const balance = parseFloat(src[symbol] || 0);
        totalValUSD += balance * unitPrice;
    });
    updateNumberWithAnimation('totalValue', totalValUSD, { decimals: 2, splitDecimal: true });
}

/**
 * 获取代币 Logo
 */
function getTokenLogo(symbol) {
    const logoMap = {
        'NEO': '<img src="assets/NEO.webp" alt="NEO" class="w-full h-full object-contain rounded-full">',
        'NEX': '<img src="assets/NEX.webp" alt="NEX" class="w-full h-full object-contain rounded-full">',
        'NEA': '<img src="assets/NEA.webp" alt="NEA" class="w-full h-full object-contain rounded-full">',
        'NRY': '<img src="assets/NRY.webp" alt="NRY" class="w-full h-full object-contain rounded-full">',
        'NCL': '<img src="assets/NCL.webp" alt="NCL" class="w-full h-full object-contain rounded-full">',
        'NET': '<img src="assets/net_logo.webp" alt="NET" class="w-full h-full object-contain rounded-full">',
        'NUSD': '<img src="assets/NUSD.webp" alt="NUSD" class="w-full h-full object-contain rounded-full">',
        'NEOC': '<img src="assets/neoc.webp" alt="NEOC" class="w-full h-full object-contain rounded-full">',
        'GAS': '⛽',
        'ETH': '🟣',
        'BTC': '₿',
        'USDT': '💵',
        'USDC': '💳',
        'BNB': '<img src="assets/BNB.webp" alt="BNB" class="w-full h-full object-contain rounded-full">',
        'NBTC': '<img src="assets/BTC.webp" alt="NBTC" class="w-full h-full object-contain rounded-full">',
        'SOL': '<img src="assets/Solana.webp" alt="SOL" class="w-full h-full object-contain rounded-full">',
        'DOGE': '<img src="assets/Doge.webp" alt="DOGE" class="w-full h-full object-contain rounded-full">',
        'GRAM': '<img src="assets/GRAM.svg" alt="GRAM" class="w-full h-full object-contain rounded-full">',
        'XRP': '<img src="assets/xrp.webp" alt="XRP" class="w-full h-full object-contain rounded-full">',
        'BGB': '<img src="assets/BGB.webp" alt="BGB" class="w-full h-full object-contain rounded-full">',
        'OKB': '<img src="assets/OKX.webp" alt="OKB" class="w-full h-full object-contain rounded-full">',
        'ADA': '🔶',
        'DOT': '🔵',
        'MATIC': '🟢'
    };
    return logoMap[symbol] || '🔹';
}

// 交易历史分类缓存与当前激活的分类标签页
let _historyCache = [];
let _historyCategory = 'all';

const HISTORY_TABS = ['all', 'stake', 'withdraw', 'trade', 'transfer', 'bridge', 'other'];

// 按交易类型关键词归入分类（质押/提取/交易/转账/跨链/其他）
function getHistoryCategoryId(type) {
    const t = String(type || '').trim();
    if (/质押/.test(t)) return 'stake';
    if (/提取|领取补助/.test(t)) return 'withdraw';
    if (/买入|卖出|兑换/.test(t)) return 'trade';
    if (/转账|收款/.test(t)) return 'transfer';
    if (/跨链/.test(t)) return 'bridge';
    return 'other';
}

/**
 * 4. 渲染交易流水 (充值/提现/奖励等)，按分类标签页展示
 */
export function renderHistory(history = []) {
    const container = document.getElementById('historyList');
    if (!container) return;

    _historyCache = Array.isArray(history) ? history : [];

    // 当前分类下已无数据时回退到「全部」
    if (_historyCategory !== 'all') {
        const has = _historyCache.some(item => getHistoryCategoryId(item['交易类型'] || item.type) === _historyCategory);
        if (!has) _historyCategory = 'all';
    }

    paintHistory();
}

function paintHistory() {
    const container = document.getElementById('historyList');
    if (!container) return;

    const history = _historyCache;
    const lang = localStorage.getItem('fbs_lang') || 'zh-CN';
    const langData = (window.i18nData && window.i18nData[lang]) || {};

    if (!Array.isArray(history) || history.length === 0) {
        const noDataText = langData.no_data || 'No Records';
        container.innerHTML = `<div class="p-12 text-center text-slate-400 uppercase text-[10px] font-black tracking-widest opacity-40">${noDataText}</div>`;
        return;
    }

    const isZh = lang === 'zh-CN' || lang === 'zh-HK';

    // 分类标签文案（优先取语言包，兜底中/英）
    const tabLabel = {
        all: langData.history_tab_all || (isZh ? '全部' : 'All'),
        stake: langData.history_tab_stake || (isZh ? '质押' : 'Stake'),
        withdraw: langData.history_tab_withdraw || (isZh ? '提取' : 'Withdraw'),
        trade: langData.history_tab_trade || (isZh ? '交易' : 'Trade'),
        transfer: langData.history_tab_transfer || (isZh ? '转账' : 'Transfer'),
        bridge: langData.history_tab_bridge || (isZh ? '跨链' : 'Bridge'),
        other: langData.history_tab_other || (isZh ? '其他' : 'Other')
    };

    // 分类标签页栏
    const tabBar = `
    <div class="flex flex-wrap gap-1.5 mb-3">
        ${HISTORY_TABS.map(id => {
            const active = id === _historyCategory;
            const cls = active
                ? 'bg-orange-400 text-white shadow-sm'
                : 'bg-slate-100 text-slate-500 hover:bg-slate-200';
            return `<button type="button" onclick="switchHistoryCategory('${id}')" class="px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider transition-all ${cls}">${tabLabel[id]}</button>`;
        }).join('')}
    </div>`;

    // 交易类型多语言映射
    function translateType(type) {
        if (langData[type]) return langData[type];
        // 兜底：常见类型映射
        const fallback = {
            '挖矿': 'Mining',
            '兑换': 'Exchange',
            '提现': 'Withdraw',
            '充值': 'Recharge',
            '矿机转让': 'Miner Transfer',
            '内部转账': 'Internal Transfer'
        };
        return fallback[type] || type;
    }

    // 状态颜色映射
    function getStatusStyle(status) {
        const s = status.trim();
        if (s === '已提交' || s === 'Submitted') return 'color: #3b82f6;'; // 蓝色
        if (s === '待处理' || s === 'Pending') return 'color: #f59e0b;'; // 橙色
        if (s === '处理中' || s === 'Processing') return 'color: #8b5cf6;'; // 紫色
        if (s === '成功' || s === 'Success') return 'color: #10b981;'; // 绿色
        if (s === '失败' || s === 'Failed') return 'color: #ef4444;'; // 红色
        return 'color: #94a3b8;'; // 默认灰色
    }

    // 状态多语言映射
    function translateStatus(status) {
        const s = String(status || '').trim();
        if (langData[s]) return langData[s];
        const fallback = {
            '已提交': 'Submitted',
            '待处理': 'Pending',
            '处理中': 'Processing',
            '成功': 'Success',
            '失败': 'Failed'
        };
        return fallback[s] || s;
    }

    // 按当前分类筛选
    const filtered = history.filter(item => {
        if (_historyCategory === 'all') return true;
        return getHistoryCategoryId(item['交易类型'] || item.type) === _historyCategory;
    });

    const listHtml = filtered.map(item => {
        const type = escapeHtml(item['交易类型'] || item.type || 'Transaction');
        const amount = parseFloat(item['交易数量'] || item.amount || 0);
        const symbol = escapeHtml(item['交易代币'] || item.symbol || '');
        const status = item['交易状态'] || item.status || 'Success';
        const time = escapeHtml(item['交易时间'] || item.time || '--');
        const note = escapeHtml(item['备注'] || item.remark || item.note || '');
        const tokenLogo = getTokenLogo(symbol);

        // 判断资金流向渲染颜色（仅用于图标背景）
        const isPositive = amount > 0 || type.includes('充值') || type.includes('奖励') || type.includes('收益') || type.includes('挖矿');

        const translatedType = translateType(type);
        const translatedStatus = translateStatus(status);
        const statusStyle = getStatusStyle(status);
        // 去掉 +/- 符号
        const displayAmount = Math.abs(amount);

        return `
        <div class="flex items-center justify-between p-4 mb-2 bg-white/50 rounded-2xl border border-slate-50 hover:border-blue-100 transition-all">
            <div class="flex items-center gap-3 min-w-0 flex-1">
                <div class="w-7 h-7 ${isPositive ? 'bg-emerald-50' : 'bg-blue-50'} rounded-lg flex items-center justify-center border border-white text-[14px] shrink-0">
                    ${tokenLogo}
                </div>
                <div class="min-w-0">
                    <p class="text-[11px] font-black text-slate-800 tracking-tight">${translatedType}</p>
                    <p class="text-[8px] text-slate-400 font-bold uppercase">${time}</p>
                    ${note ? `<p class="text-[8px] text-slate-500 font-bold break-all">${note}</p>` : ''}
                </div>
            </div>
            <div class="text-right shrink-0">
                <p class="text-xs font-black ${isPositive ? 'text-emerald-500' : 'text-slate-800'}">${displayAmount} ${symbol}</p>
                <p class="text-[8px] font-bold uppercase tracking-tighter" style="${statusStyle}">${translatedStatus}</p>
            </div>
        </div>`;
    }).join('');

    const emptyHtml = `<div class="p-12 text-center text-slate-400 uppercase text-[10px] font-black tracking-widest opacity-40">${langData.no_data || 'No Records'}</div>`;

    container.innerHTML = tabBar + (filtered.length ? listHtml : emptyHtml);
}

/**

 * 解析日期字符串（处理飞书格式 DD/MM/YYYY）
 */
function parseDate(dateStr) {
    if (!dateStr) return new Date();
    // 检测格式 DD/MM/YYYY
    const match = dateStr.match(/(\d{2})\/(\d{2})\/(\d{4})/);
    if (match) {
        const day = parseInt(match[1], 10);
        const month = parseInt(match[2], 10) - 1; // 月份从0开始
        const year = parseInt(match[3], 10);
        return new Date(year, month, day);
    }
    return new Date(dateStr);
}

function updateNeoPriceDisplay(price) {
    const priceElement = document.getElementById('neo-price-value');
    if (priceElement) {
        priceElement.textContent = `$${price.toFixed(4)}`;
    }
}

/**
 * 构建 K 线图表数据（历史数据或模拟数据）
 * 真实数据：全部显示（抓取到多少条就显示多少条，不再截断）
 * 模拟数据：仍按 days 参数生成，避免无限长
 */
function buildChartData(symbol, basePrice, days = 30) {
    const priceHistory = window.priceHistory || {};
    const symbolHistory = priceHistory[symbol] || [];
    const labels = [];
    const data = [];

    if (symbolHistory.length > 0 && symbolHistory[0] && symbolHistory[0].price) {
        const sortedHistory = [...symbolHistory].sort((a, b) => {
            const dateA = parseDate(a.execute_time);
            const dateB = parseDate(b.execute_time);
            return dateA - dateB;
        });
        sortedHistory.forEach(record => {
            const date = parseDate(record.execute_time);
            labels.push(`${date.getMonth() + 1}/${date.getDate()}`);
            data.push(parseFloat(record.price) || 0);
        });
    } else {
        let price = basePrice * 0.65;
        for (let i = 0; i < days; i++) {
            const date = new Date();
            date.setDate(date.getDate() - (days - 1 - i));
            labels.push(`${date.getMonth() + 1}/${date.getDate()}`);
            const volatility = basePrice * 0.03;
            const drift = (basePrice - price) / (days - i) * 0.15;
            const noise = (Math.random() - 0.48) * volatility;
            price = Math.max(basePrice * 0.3, price + drift + noise);
            data.push(parseFloat(price.toFixed(4)));
        }
    }
    return { labels, data };
}

/**
 * 通用 K 线图渲染函数
 */
function renderChart(canvas, labels, data, colors, animated = false) {
    if (!canvas || typeof Chart === 'undefined') return null;
    if (canvas._chart) canvas._chart.destroy();

    const ctx = canvas.getContext('2d');
    const chartData = animated ? new Array(data.length).fill(null) : data;

    canvas._chart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                data: chartData,
                borderColor: colors.line,
                backgroundColor: colors.fill,
                borderWidth: 2,
                fill: true,
                tension: 0.4,
                pointRadius: 0,
                pointHoverRadius: 4,
                pointHoverBackgroundColor: colors.line
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { intersect: false, mode: 'index' },
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: ctx => `$${ctx.parsed.y.toFixed(4)}`
                    }
                }
            },
            scales: {
                x: {
                    display: true,
                    grid: { display: false },
                    ticks: { color: '#94a3b8', font: { size: 8 }, maxTicksLimit: 6 }
                },
                y: {
                    display: true,
                    grid: { color: 'rgba(148,163,184,0.08)' },
                    ticks: { color: '#94a3b8', font: { size: 8 }, callback: v => '$' + v.toFixed(2) }
                }
            },
            ...(animated ? { animation: { duration: 0 } } : {})
        }
    });

    if (animated) {
        const TOTAL_DURATION = 2500;
        const HOLD_DURATION = 5000;
        const easeOutCubic = t => 1 - Math.pow(1 - t, 3);
        let startTime = null;
        let rafId = null;

        const applyProgress = (progress) => {
            const showCount = Math.min(data.length, Math.floor(progress * data.length) + 1);
            for (let i = 0; i < data.length; i++) {
                canvas._chart.data.datasets[0].data[i] = i < showCount ? data[i] : null;
            }
            canvas._chart.update('none');
        };

        const fadeInCanvas = () => {
            canvas.style.opacity = '0';
            canvas.style.transition = 'opacity 800ms ease-out';
            requestAnimationFrame(() => {
                canvas.style.opacity = '1';
            });
        };

        const animateChart = (timestamp) => {
            if (!startTime) startTime = timestamp;
            const elapsed = timestamp - startTime;
            const raw = Math.min(1, elapsed / TOTAL_DURATION);
            const eased = easeOutCubic(raw);
            applyProgress(eased);

            if (raw < 1) {
                rafId = requestAnimationFrame(animateChart);
            } else {
                rafId = null;
                setTimeout(() => {
                    startTime = null;
                    applyProgress(0);
                    rafId = requestAnimationFrame(animateChart);
                }, HOLD_DURATION);
            }
        };

        fadeInCanvas();
        setTimeout(() => {
            rafId = requestAnimationFrame(animateChart);
        }, 600);
    }

    return canvas._chart;
}

function renderPriceCharts() {
    console.log('[Chart] renderPriceCharts 调用, Chart loaded:', typeof Chart !== 'undefined');
    if (typeof Chart === 'undefined') return;

    const prices = window.currentPrices || {};
    const tokenSymbols = ['NEO', 'NCL', 'NRY', 'NEOC'];
    const trendColors = {
        NEO: { line: '#22c55e', fill: 'rgba(34,197,94,0.15)' },
        NCL: { line: '#8b5cf6', fill: 'rgba(139,92,246,0.1)' },
        NRY: { line: '#ef4444', fill: 'rgba(239,68,68,0.1)' },
        NEOC: { line: '#06b6d4', fill: 'rgba(6,182,212,0.1)' }
    };

    // 渲染行情页 K 线图
    tokenSymbols.forEach(symbol => {
        const canvas = document.getElementById(`chart-${symbol}`);
        if (!canvas) return;
        const basePrice = parseFloat(prices[symbol]) || 1;
        const colors = trendColors[symbol] || trendColors.NEO;
        const { labels, data } = buildChartData(symbol, basePrice);
        renderChart(canvas, labels, data, colors);
    });

    // 渲染矿机页面的 NEO K线图（带动画）
    const minerCanvas = document.getElementById('chart-NEO-miner');
    if (minerCanvas) {
        const basePrice = parseFloat(prices['NEO']) || 1;
        const { labels, data } = buildChartData('NEO', basePrice);
        renderChart(minerCanvas, labels, data, trendColors['NEO'], true);
        updateNeoPriceDisplay(basePrice);
    }

    // 渲染矿机页面的 NCL K线图
    const nclMinerCanvas = document.getElementById('chart-NCL-miner');
    if (nclMinerCanvas) {
        const basePrice = parseFloat(prices['NCL']) || 1;
        const { labels, data } = buildChartData('NCL', basePrice);
        renderChart(nclMinerCanvas, labels, data, trendColors['NCL']);
    }

}

// 全局挂载，方便外部调用

window.renderStatsPage = renderStatsPage;
window.renderTokenList = renderTokenList;
window.renderHistory = renderHistory;
window.updateTotalValue = updateTotalValue;

// 切换交易历史分类标签页
window.switchHistoryCategory = function(id) {
    if (HISTORY_TABS.indexOf(id) === -1) id = 'all';
    _historyCategory = id;
    paintHistory();
};

window.renderPriceCharts = renderPriceCharts;
window.updateNeoPriceDisplay = updateNeoPriceDisplay;
