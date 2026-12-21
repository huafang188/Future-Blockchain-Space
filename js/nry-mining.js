
(function () {
    'use strict';

    var NRY_MINING_API = 'https://api.neoneo.ink/api/nry-mining';
    var NRY_SHAREHOLDER_API = 'https://api.neoneo.ink/api/nry-shareholder';

    window.copyAddress = function (addr, el) {
        var ok = syncCopyText(addr);
        if (ok) {
            showCopyFeedback(el, true);
            return;
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(addr).then(function () {
                showCopyFeedback(el, true);
            }).catch(function () {
                showCopyFeedback(el, false);
            });
        } else {
            showCopyFeedback(el, false);
        }
    };
    function syncCopyText(text) {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '0';
        ta.style.left = '0';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        try {
            ta.setSelectionRange(0, text.length);
        } catch (e) {}
        var ok = false;
        try { ok = document.execCommand('copy'); } catch (e) {}
        document.body.removeChild(ta);
        return ok;
    }
    function showCopyFeedback(el, ok) {
        if (!el) return;
        var icon = el.querySelector('.fa-copy');
        if (icon) {
            var origClass = icon.className;
            icon.className = ok ? 'fa-solid fa-check text-green-500 text-[9px]' : 'fa-solid fa-xmark text-red-500 text-[9px]';
            setTimeout(function () { icon.className = origClass; }, 1500);
            return;
        }
        var orig = el.textContent;
        el.textContent = ok ? '✅ 已复制' : '复制失败';
        setTimeout(function () { el.textContent = orig; }, 1500);
    }

    window.fetchNryMiningInfo = async function (address) {
        if (!address) return null;
        var url = NRY_MINING_API + '?address=' + encodeURIComponent(address) + '&t=' + Date.now();
        try {
            var res = await fetch(url, { method: 'GET', headers: { 'Content-Type': 'application/json' } });
            if (!res.ok) throw new Error('HTTP ' + res.status);
            var data = await res.json();
            if (!data || data.success === false) return null;
            return data;
        } catch (e) {
            console.error('[NRY算力挖矿] 查询数据失败:', e.message);
            return null;
        }
    };

    function fmtNum(val) {
        var s = (val === null || val === undefined) ? '' : String(val).trim();
        if (!s) return '--';
        var num = s.replace(/[^0-9.]/g, '');
        var unit = s.replace(/[0-9.,\s]/g, '');
        var n = parseFloat(num);
        if (isNaN(n)) return s;
        var out = n.toLocaleString('en-US', { maximumFractionDigits: 2 });
        var u = unit || 'NRY';
        return out + ' ' + u;
    }

    function fmtUnit(val, unit) {
        var s = (val === null || val === undefined) ? '' : String(val).trim();
        if (!s) return '--';
        var n = parseFloat(s.replace(/[^0-9.\-]/g, ''));
        if (isNaN(n)) return '--';
        return n.toLocaleString('en-US', { maximumFractionDigits: 2 }) + ' ' + unit;
    }

    function fmtNry(val) {
        var s = (val === null || val === undefined) ? '' : String(val).trim();
        if (!s) return '--';
        var num = s.replace(/[^0-9.\-]/g, '');
        var n = parseFloat(num);
        if (isNaN(n)) return s;
        return n.toLocaleString('en-US', { maximumFractionDigits: 2 }) + ' NRY';
    }

    function fmtUSD(val) {
        var s = (val === null || val === undefined) ? '' : String(val).trim();
        if (!s) return '$--';
        var num = s.replace(/[^0-9.\-]/g, '');
        var n = parseFloat(num);
        if (isNaN(n)) return '$--';
        return '$' + n.toLocaleString('en-US', { maximumFractionDigits: 2 });
    }

    var LOGO_CLS = 'inline w-4 h-4 object-contain rounded-full align-middle mr-1';
    function fmtUsdtLogo(val) {
        var s = (val === null || val === undefined) ? '' : String(val).trim();
        if (!s) return usdtLogo(LOGO_CLS) + '--';
        var n = parseFloat(s.replace(/[^0-9.\-]/g, ''));
        if (isNaN(n)) return usdtLogo(LOGO_CLS) + '--';
        return usdtLogo(LOGO_CLS) + n.toLocaleString('en-US', { maximumFractionDigits: 2 });
    }
    function fmtNusdLogo(val) {
        var s = (val === null || val === undefined) ? '' : String(val).trim();
        if (!s) return nusdLogo(LOGO_CLS) + '--';
        var n = parseFloat(s.replace(/[^0-9.\-]/g, ''));
        if (isNaN(n)) return nusdLogo(LOGO_CLS) + '--';
        return nusdLogo(LOGO_CLS) + n.toLocaleString('en-US', { maximumFractionDigits: 2 });
    }
    function fmtNryLogo(val) {
        var s = (val === null || val === undefined) ? '' : String(val).trim();
        if (!s) return nryLogo(LOGO_CLS) + '--';
        var n = parseFloat(s.replace(/[^0-9.\-]/g, ''));
        if (isNaN(n)) return nryLogo(LOGO_CLS) + '--';
        return nryLogo(LOGO_CLS) + n.toLocaleString('en-US', { maximumFractionDigits: 2 });
    }

    function fmtInt(val) {
        var s = (val === null || val === undefined) ? '' : String(val).trim();
        if (!s) return '--';
        var num = s.replace(/[^0-9.\-]/g, '');
        var n = parseInt(num, 10);
        if (isNaN(n)) return s;
        return String(n);
    }

    function fmtText(val) {
        var s = (val === null || val === undefined) ? '' : String(val).trim();
        return s || '--';
    }

    function animateValue(id, targetStr, formatter, duration) {
        var el = document.getElementById(id);
        if (!el) return;
        var num = parseFloat(String(targetStr).replace(/[^0-9.\-]/g, '')) || 0;
        var finalText = formatter(String(num));
        el.innerHTML = finalText;
        if (num === 0) return;
        var start = 0, t0 = null, dur = duration || 800;
        function step(ts) {
            if (!t0) t0 = ts;
            var p = Math.min((ts - t0) / dur, 1);
            var eased = 1 - Math.pow(1 - p, 3);
            var cur = start + (num - start) * eased;
            el.innerHTML = formatter(String(cur));
            if (p < 1) requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
    }

    window.renderNryMining = function (data) {
        var set = function (id, v) {
            var el = document.getElementById(id);
            if (el) el.innerHTML = v;
        };
        window.nryMiningData = data || null;
        if (!data || !data.user) {
            set('nry_identity', '--');
            set('nry_stake', fmtUSD(null));
            set('nry_hashrate', fmtUSD(null));
            set('nry_income', fmtUSD(null));
            set('nry_withdrawn', fmtNryLogo(null));
            set('nry_pending', fmtNryLogo(null));


            if (window.renderTeamOverview) window.renderTeamOverview();
            return;
        }
        var u = data.user || {};
        var idEl = document.getElementById('nry_identity');
        if (idEl) {
            var idVal = fmtText(u.identity);
            idEl.textContent = idVal;
            idEl.className = 'stat-value nry-identity-badge';
            var vMatch = idVal.match(/N([0-4])/i);
            if (vMatch) idEl.classList.add('v' + vMatch[1].toLowerCase());
            else idEl.classList.add('v0');
        }
        animateValue('nry_stake', u.stake, fmtUSD);
        animateValue('nry_hashrate', u.hashrate, fmtUSD);
        animateValue('nry_income', u.income, fmtUSD);
        animateValue('nry_withdrawn', u.withdrawn, fmtNryLogo);
        animateValue('nry_pending', u.pending, fmtNryLogo);



        renderDistribution(data.distribution);
        if (window.renderTeamOverview) window.renderTeamOverview();
    };

    function renderDistribution(dist) {
        var colors = ['#f97316', '#fb923c', '#94a3b8', '#22c55e'];
        var defaultData = [
            { name: '矿池', ratio: '50%', poolLevel: 'N1', poolAmount: '' },
            { name: '底池', ratio: '20%', poolLevel: 'N2', poolAmount: '' },
            { name: '黑洞', ratio: '0%', poolLevel: 'N3', poolAmount: '' },
            { name: '流通', ratio: '20%', poolLevel: 'N4', poolAmount: '' }
        ];
        var list = (dist && dist.length) ? dist : defaultData;

        var pieEl = document.getElementById('nryPieChart');
        if (pieEl) {
            var acc = 0;
            var stops = [];
            for (var i = 0; i < list.length; i++) {
                var pct = parseFloat(String(list[i].ratio || '0').replace(/[^0-9.]/g, '')) || 0;
                var color = colors[i] || '#e2e8f0';
                stops.push(color + ' ' + acc + '% ' + (acc + pct) + '%');
                acc += pct;
            }
            if (acc < 100) stops.push('#e2e8f0 ' + acc + '% 100%');
            pieEl.style.background = 'conic-gradient(' + stops.join(', ') + ')';
        }

        for (var j = 0; j < 4; j++) {
            var item = list[j] || {};
            var ratioEl = document.getElementById('nry_dist_ratio_' + j);
            var poolEl = document.getElementById('nry_dist_pool_' + j);
            var amtEl = document.getElementById('nry_dist_amount_' + j);
            if (ratioEl) ratioEl.textContent = item.ratio || '--';
            if (poolEl) {
                var level = item.poolLevel || '';
                poolEl.textContent = level ? level + '分红池' : '分红池';
            }
            if (amtEl) {
                var raw = String(item.poolAmount || '').trim();
                var amt = parseFloat(raw.replace(/[^0-9.]/g, '')) || 0;
                amtEl.textContent = amt.toLocaleString('en-US') + ' NRY';
            }
        }
    }

    window.refreshNryMining = async function (address) {
        var addr = address || localStorage.getItem('fbs_address') || '';
        if (!addr) { window.renderNryMining(null); return; }
        var data = await window.fetchNryMiningInfo(addr);
        window.renderNryMining(data);
    };

    window.fetchNryShareholderInfo = async function (address) {
        if (!address) return null;
        var url = NRY_SHAREHOLDER_API + '?address=' + encodeURIComponent(address) + '&t=' + Date.now();
        try {
            var res = await fetch(url, { method: 'GET', headers: { 'Content-Type': 'application/json' } });
            if (!res.ok) throw new Error('HTTP ' + res.status);
            var data = await res.json();
            if (!data || data.success === false) return null;
            return data;
        } catch (e) {
            console.error('[NRY股东] 查询数据失败:', e.message);
            return null;
        }
    };

    function isShareholder(u) {
        if (!u) return false;
        return ['myNry', 'myUsdt', 'dailyDividend', 'lastMonthDividend', 'releasedDividend', 'pendingDividend']
            .some(function (k) { return String(u[k] || '').trim() !== ''; });
    }

    window.renderNryShareholder = function (data) {
        window.nryShareholderData = data || null;
        var set = function (id, v) {
            var el = document.getElementById(id);
            if (el) el.innerHTML = v;
        };
        var section = document.getElementById('nry_shareholder_section');
        var u = (data && data.user) || {};
        if (section) {
            if (isShareholder(u)) section.classList.remove('hidden');
            else section.classList.add('hidden');
        }
        set('nry_my_nry', fmtNryLogo(u.myNry));
        set('nry_my_usdt', fmtUsdtLogo(u.myUsdt));
        set('nry_daily_dividend', fmtNryLogo(u.dailyDividend));
        set('nry_last_month_dividend', fmtNryLogo(u.lastMonthDividend));
        set('nry_released_dividend', fmtNryLogo(u.releasedDividend));
        set('nry_my_dividend', fmtNryLogo(u.pendingDividend));
        if (window.renderTeamOverview) window.renderTeamOverview();
    };

    window.refreshNryShareholder = async function (address) {
        var addr = address || localStorage.getItem('fbs_address') || '';
        if (!addr) { window.renderNryShareholder(null); return; }
        var data = await window.fetchNryShareholderInfo(addr);
        window.renderNryShareholder(data);
    };

    window.forceRefreshNry = async function () {
        var addr = localStorage.getItem('fbs_address') || '';
        if (!addr) { alert('请先连接钱包'); return; }
        if (window.showModal) window.showModal('modal_processing', '正在刷新数据...');
        try {
            var data = await window.fetchNryMiningInfo(addr);
            window.renderNryMining(data);
            if (window.refreshLPStake) await window.refreshLPStake(addr);
            if (window.refreshNryShareholder) await window.refreshNryShareholder(addr);
        } catch (e) {
            console.error('[NRY算力挖矿] 强制刷新失败:', e.message);
        }
        if (window.closeModal) window.closeModal();
    };

    var refreshTimer = null;
    window.addEventListener('fbs-storage-change', function () {
        if (refreshTimer) clearTimeout(refreshTimer);
        refreshTimer = setTimeout(function () {
            window.refreshNryMining();
            if (window.refreshNryShareholder) window.refreshNryShareholder();
            refreshTimer = null;
        }, 600);
    });

    window.addEventListener('load', function () {
        setTimeout(function () {
            window.refreshNryMining();
            if (window.refreshNryShareholder) window.refreshNryShareholder();
        }, 800);
    });

    var NRY_CONTRACT = '0xD61F3ADB5dB97eA40b9D719fD7458e251770e51e';

    var USDT_BSC = '0x55d398326f99059ff775485246999027b3197955';
    var PRIVATE_POOL_ADDR = '0xa59Ee12770664e002E6e0dDcAC447707AD873F33';
    var SWAP_PROXY = 'https://api.neoneo.ink/api/swap-proxy'; 

    function getNryProvider() {
        try { if (window.ethereum && typeof window.ethereum.request === 'function') return window.ethereum; } catch (e) {}
        try { if (window.bitkeep && window.bitkeep.ethereum && typeof window.bitkeep.ethereum.request === 'function') return window.bitkeep.ethereum; } catch (e) {}
        try { if (window.tokenpocket && window.tokenpocket.ethereum && typeof window.tokenpocket.ethereum.request === 'function') return window.tokenpocket.ethereum; } catch (e) {}
        return null;
    }

    function nryLogo(cls) {
        return '<img src="assets/NRY.webp" alt="NRY" class="' + (cls || 'w-5 h-5 object-contain rounded-full') + '" onerror="this.src=\'assets/head_logo.webp\'">';
    }

    function getNryUser(key) {
        var d = (window.nryMiningData && window.nryMiningData.user) || {};
        var v = d[key];
        return (v === null || v === undefined) ? '' : String(v).trim();
    }

    function getNryShareholder(key) {
        var d = (window.nryShareholderData && window.nryShareholderData.user) || {};
        var v = d[key];
        return (v === null || v === undefined) ? '' : String(v).trim();
    }

    function parseNum(val) {
        var s = String(val || '').replace(/[^0-9.]/g, '');
        var n = parseFloat(s);
        return isNaN(n) ? 0 : n;
    }

    function usdtLogo(cls) {
        return '<img src="assets/USDT.webp" alt="USDT" class="' + (cls || 'w-5 h-5 object-contain rounded-full') + '" onerror="this.src=\'assets/head_logo.webp\'">';
    }

    function nusdLogo(cls) {
        return '<img src="assets/NUSD.webp" alt="NUSD" class="' + (cls || 'w-5 h-5 object-contain rounded-full') + '" onerror="this.src=\'assets/head_logo.webp\'">';
    }

    function usdcLogo(cls) {
        return '<img src="assets/USDC.png" alt="USDC" class="' + (cls || 'w-5 h-5 object-contain rounded-full') + '" onerror="this.src=\'assets/head_logo.webp\'">';
    }

    function getNryPrice() {
        var prices = window.currentPrices || {};
        return parseFloat(prices['NRY']) || 0;
    }

    window.stakeNry = function () {
        var price = getNryPrice();
        var priceText = price > 0 ? ('1 NRY ≈ $' + price.toFixed(4)) : 'NRY 价格加载中...';
        window.showModal('nry_btn_stake', `
            <div class="space-y-3 text-left">
                <div class="flex items-center gap-2 px-3 py-2 bg-slate-50 rounded-xl">
                    <i class="fa-solid fa-circle-info text-slate-400 text-[10px]"></i>
                    <span class="text-[9px] font-bold text-slate-500" id="nryPriceInfo">${priceText}</span>
                </div>
                <div>
                    <p class="text-[10px] font-black text-slate-500 uppercase mb-1.5 px-1" data-i18n="nry_stake_label">质押价值 (NUSD)</p>
                    <div class="flex items-center gap-2">
                        <input type="number" id="nryStakeAmount" placeholder="100" step="any" min="100" class="flex-1 px-3 py-2 bg-slate-50 rounded-xl font-black text-sm border-none outline-none" oninput="updateStakeNryDisplay()">
                        <div class="flex items-center gap-1.5 px-3 py-2 bg-slate-100 rounded-xl shrink-0">${nusdLogo()}<span class="text-xs font-black">NUSD</span></div>
                    </div>
                </div>
                <div id="nryStakeNryDisplay" class="flex items-center justify-between px-3 py-2 bg-orange-50 rounded-xl">
                    <span class="text-[10px] font-black text-slate-500 uppercase" data-i18n="nry_stake_nry_amount">对应 NRY 数量</span>
                    <div class="flex items-center gap-1.5">${nryLogo('w-4 h-4 object-contain rounded-full')}<span id="nryStakeNryValue" class="text-sm font-black text-orange-400">--</span></div>
                </div>
                <div class="flex items-center justify-between px-3 py-2 bg-slate-50 rounded-xl">
                    <span class="text-[10px] font-black text-slate-500 uppercase" data-i18n="nry_fee_dividend_label">费率（分红）</span>
                    <span class="text-sm font-black text-orange-400">5%</span>
                </div>
                <div class="grid grid-cols-5 gap-1.5">
                    <button type="button" onclick="setNryStakeAmount('100')" class="flex flex-col items-center py-2 bg-slate-100 rounded-xl">
                        <span class="text-[10px] font-black text-slate-600">100</span>
                        <span class="text-[7px] text-slate-400">NUSD</span>
                    </button>
                    <button type="button" onclick="setNryStakeAmount('500')" class="flex flex-col items-center py-2 bg-slate-100 rounded-xl">
                        <span class="text-[10px] font-black text-slate-600">500</span>
                        <span class="text-[7px] text-slate-400">NUSD</span>
                    </button>
                    <button type="button" onclick="setNryStakeAmount('1000')" class="flex flex-col items-center py-2 bg-slate-100 rounded-xl">
                        <span class="text-[10px] font-black text-slate-600">1K</span>
                        <span class="text-[7px] text-slate-400">NUSD</span>
                    </button>
                    <button type="button" onclick="setNryStakeAmount('5000')" class="flex flex-col items-center py-2 bg-slate-100 rounded-xl">
                        <span class="text-[10px] font-black text-slate-600">5K</span>
                        <span class="text-[7px] text-slate-400">NUSD</span>
                    </button>
                    <button type="button" onclick="setNryStakeAmount('10000')" class="flex flex-col items-center py-2 bg-slate-100 rounded-xl">
                        <span class="text-[10px] font-black text-slate-600">10K</span>
                        <span class="text-[7px] text-slate-400">NUSD</span>
                    </button>
                </div>
                <button type="button" onclick="window.doStakeNry()" class="action-btn w-full mt-1">
                    <span data-i18n="nry_stake_confirm">确认质押</span>
                </button>
            </div>`);
        setTimeout(updateStakeNryDisplay, 100);
    };
    window.updateStakeNryDisplay = function () {
        var nusdAmount = parseFloat(document.getElementById('nryStakeAmount') && document.getElementById('nryStakeAmount').value) || 0;
        var price = getNryPrice();
        var nryEl = document.getElementById('nryStakeNryValue');
        if (nryEl) {
            if (price > 0 && nusdAmount > 0) {
                var nryAmount = nusdAmount / price;
                nryEl.textContent = nryAmount.toLocaleString('en-US', { maximumFractionDigits: 2 }) + ' NRY';
            } else {
                nryEl.textContent = '--';
            }
        }
    };
    window.setNryStakeAmount = function (v) {
        var el = document.getElementById('nryStakeAmount');
        if (el) { el.value = v; updateStakeNryDisplay(); }
    };
    window.doStakeNry = async function () {
        var nusdAmount = parseFloat(document.getElementById('nryStakeAmount') && document.getElementById('nryStakeAmount').value);
        if (!nusdAmount || nusdAmount <= 0) { alert('请输入质押价值'); return; }
        if (nusdAmount < 100) { alert('最低质押价值为 100 NUSD'); return; }
        var price = getNryPrice();
        if (price <= 0) { alert('NRY 价格未加载，请稍后重试'); return; }
        var nryAmount = nusdAmount / price;
        var nryBal = parseFloat((window.userBalances || {})['NRY'] || 0);
        if (nryAmount > nryBal) { alert('NRY 余额不足\n\n需质押：' + nryAmount.toFixed(2) + ' NRY\n可用余额：' + nryBal.toFixed(2) + ' NRY'); return; }
        if (!window.executeSignatureAction) { alert('提交模块未加载，请刷新页面重试'); return; }
        await window.executeSignatureAction('质押NRY', String(nryAmount), 'NRY', 'record_transaction', { remark: nusdAmount + ' NUSD' });
        setTimeout(function () { window.refreshNryMining && window.refreshNryMining(); }, 2000);
    };

    window.stakeNusd = function () {
        window.showModal('nry_btn_stake_nusd', `
            <div class="space-y-3 text-left">
                <div class="flex items-center gap-2 px-3 py-2 bg-slate-50 rounded-xl">
                    <i class="fa-solid fa-circle-info text-slate-400 text-[10px]"></i>
                    <span class="text-[9px] font-bold text-slate-500" data-i18n="nry_stake_nusd_tip">直接质押 NUSD，算力 = 质押 × 2</span>
                </div>
                <div>
                    <p class="text-[10px] font-black text-slate-500 uppercase mb-1.5 px-1" data-i18n="nry_stake_nusd_label">质押数量 (NUSD)</p>
                    <div class="flex items-center gap-2">
                        <input type="number" id="nusdStakeAmount" placeholder="100" step="any" min="100" class="flex-1 px-3 py-2 bg-slate-50 rounded-xl font-black text-sm border-none outline-none">
                        <div class="flex items-center gap-1.5 px-3 py-2 bg-slate-100 rounded-xl shrink-0">${nusdLogo()}<span class="text-xs font-black">NUSD</span></div>
                    </div>
                </div>
                <div class="flex items-center justify-between px-3 py-2 bg-slate-50 rounded-xl">
                    <span class="text-[10px] font-black text-slate-500 uppercase" data-i18n="nry_fee_dividend_label">费率（分红）</span>
                    <span class="text-sm font-black text-orange-400">5%</span>
                </div>
                <div class="grid grid-cols-5 gap-1.5">
                    <button type="button" onclick="setNusdStakeAmount('100')" class="flex flex-col items-center py-2 bg-slate-100 rounded-xl">
                        <span class="text-[10px] font-black text-slate-600">100</span>
                        <span class="text-[7px] text-slate-400">NUSD</span>
                    </button>
                    <button type="button" onclick="setNusdStakeAmount('500')" class="flex flex-col items-center py-2 bg-slate-100 rounded-xl">
                        <span class="text-[10px] font-black text-slate-600">500</span>
                        <span class="text-[7px] text-slate-400">NUSD</span>
                    </button>
                    <button type="button" onclick="setNusdStakeAmount('1000')" class="flex flex-col items-center py-2 bg-slate-100 rounded-xl">
                        <span class="text-[10px] font-black text-slate-600">1K</span>
                        <span class="text-[7px] text-slate-400">NUSD</span>
                    </button>
                    <button type="button" onclick="setNusdStakeAmount('5000')" class="flex flex-col items-center py-2 bg-slate-100 rounded-xl">
                        <span class="text-[10px] font-black text-slate-600">5K</span>
                        <span class="text-[7px] text-slate-400">NUSD</span>
                    </button>
                    <button type="button" onclick="setNusdStakeAmount('10000')" class="flex flex-col items-center py-2 bg-slate-100 rounded-xl">
                        <span class="text-[10px] font-black text-slate-600">10K</span>
                        <span class="text-[7px] text-slate-400">NUSD</span>
                    </button>
                </div>
                <button type="button" onclick="window.doStakeNusd()" class="action-btn w-full mt-1">
                    <span data-i18n="nry_stake_confirm">确认质押</span>
                </button>
            </div>`);
    };
    window.setNusdStakeAmount = function (v) {
        var el = document.getElementById('nusdStakeAmount');
        if (el) el.value = v;
    };
    window.doStakeNusd = async function () {
        var nusdAmount = parseFloat(document.getElementById('nusdStakeAmount') && document.getElementById('nusdStakeAmount').value);
        if (!nusdAmount || nusdAmount <= 0) { alert('请输入质押数量'); return; }
        if (nusdAmount < 100) { alert('最低质押数量为 100 NUSD'); return; }
        var nusdBal = parseFloat((window.userBalances || {})['NUSD'] || 0);
        if (nusdAmount > nusdBal) { alert('NUSD 余额不足\n\n需质押：' + nusdAmount.toFixed(2) + ' NUSD\n可用余额：' + nusdBal.toFixed(2) + ' NUSD'); return; }
        if (!window.executeSignatureAction) { alert('提交模块未加载，请刷新页面重试'); return; }
        await window.executeSignatureAction('质押NUSD', String(nusdAmount), 'NUSD', 'record_transaction', {});
        setTimeout(function () { window.refreshNryMining && window.refreshNryMining(); }, 2000);
    };

    function stableStakeModal(kind, title, tipKey, labelKey, logoHtml) {
        window.showModal(title, `
            <div class="space-y-3 text-left">
                <div class="flex items-center gap-2 px-3 py-2 bg-slate-50 rounded-xl">
                    <i class="fa-solid fa-circle-info text-slate-400 text-[10px]"></i>
                    <span class="text-[9px] font-bold text-slate-500" data-i18n="${tipKey}">直接质押 ${kind}，算力 = 质押 × 2</span>
                </div>
                <div>
                    <p class="text-[10px] font-black text-slate-500 uppercase mb-1.5 px-1" data-i18n="${labelKey}">质押数量 (${kind})</p>
                    <div class="flex items-center gap-2">
                        <input type="number" id="stableStakeAmount" placeholder="100" step="any" min="100" class="flex-1 px-3 py-2 bg-slate-50 rounded-xl font-black text-sm border-none outline-none">
                        <div class="flex items-center gap-1.5 px-3 py-2 bg-slate-100 rounded-xl shrink-0">${logoHtml}<span class="text-xs font-black">${kind}</span></div>
                    </div>
                </div>
                <div class="flex items-center justify-between px-3 py-2 bg-slate-50 rounded-xl">
                    <span class="text-[10px] font-black text-slate-500 uppercase" data-i18n="nry_fee_dividend_label">费率（分红）</span>
                    <span class="text-sm font-black text-orange-400">5%</span>
                </div>
                <div class="grid grid-cols-5 gap-1.5">
                    <button type="button" onclick="setStableStakeAmount('100')" class="flex flex-col items-center py-2 bg-slate-100 rounded-xl">
                        <span class="text-[10px] font-black text-slate-600">100</span>
                        <span class="text-[7px] text-slate-400">${kind}</span>
                    </button>
                    <button type="button" onclick="setStableStakeAmount('500')" class="flex flex-col items-center py-2 bg-slate-100 rounded-xl">
                        <span class="text-[10px] font-black text-slate-600">500</span>
                        <span class="text-[7px] text-slate-400">${kind}</span>
                    </button>
                    <button type="button" onclick="setStableStakeAmount('1000')" class="flex flex-col items-center py-2 bg-slate-100 rounded-xl">
                        <span class="text-[10px] font-black text-slate-600">1K</span>
                        <span class="text-[7px] text-slate-400">${kind}</span>
                    </button>
                    <button type="button" onclick="setStableStakeAmount('5000')" class="flex flex-col items-center py-2 bg-slate-100 rounded-xl">
                        <span class="text-[10px] font-black text-slate-600">5K</span>
                        <span class="text-[7px] text-slate-400">${kind}</span>
                    </button>
                    <button type="button" onclick="setStableStakeAmount('10000')" class="flex flex-col items-center py-2 bg-slate-100 rounded-xl">
                        <span class="text-[10px] font-black text-slate-600">10K</span>
                        <span class="text-[7px] text-slate-400">${kind}</span>
                    </button>
                </div>
                <button type="button" onclick="window.doStableStake('${kind}')" class="action-btn w-full mt-1">
                    <span data-i18n="nry_stake_confirm">确认质押</span>
                </button>
            </div>`);
    }
    window.setStableStakeAmount = function (v) {
        var el = document.getElementById('stableStakeAmount');
        if (el) el.value = v;
    };
    window.doStableStake = async function (kind) {
        var amount = parseFloat(document.getElementById('stableStakeAmount') && document.getElementById('stableStakeAmount').value);
        if (!amount || amount <= 0) { alert('请输入质押数量'); return; }
        if (amount < 100) { alert('最低质押数量为 100 ' + kind); return; }
        var bal = parseFloat((window.userBalances || {})[kind] || 0);
        if (amount > bal) { alert(kind + ' 余额不足\n\n需质押：' + amount.toFixed(2) + ' ' + kind + '\n可用余额：' + bal.toFixed(2) + ' ' + kind); return; }
        if (!window.executeSignatureAction) { alert('提交模块未加载，请刷新页面重试'); return; }
        await window.executeSignatureAction('质押' + kind, String(amount), kind, 'record_transaction', {});
        setTimeout(function () { window.refreshNryMining && window.refreshNryMining(); }, 2000);
    };

    window.stakeUsdt = function () {
        stableStakeModal('USDT', 'nry_btn_stake_usdt', 'nry_stake_usdt_tip', 'nry_stake_usdt_label', usdtLogo());
    };
    window.stakeUsdc = function () {
        stableStakeModal('USDC', 'nry_btn_stake_usdc', 'nry_stake_usdc_tip', 'nry_stake_usdc_label', usdcLogo());
    };

    window.withdrawNry = function () {
        var pending = parseNum(getNryUser('pending'));
        var display = pending.toLocaleString('en-US', { maximumFractionDigits: 2 });
        window.showModal('nry_btn_withdraw', `
            <div class="space-y-3 text-left">
                <div class="flex items-center justify-between px-3 py-2 bg-slate-50 rounded-xl">
                    <span class="text-[10px] font-black text-slate-500 uppercase" data-i18n="nry_withdraw_balance">可提取收益</span>
                    <div class="flex items-center gap-1.5">${nryLogo()}<span class="text-sm font-black text-purple-600">${display} NRY</span></div>
                </div>
                <div class="flex items-center justify-between px-3 py-2 bg-slate-50 rounded-xl">
                    <span class="text-[10px] font-black text-slate-500 uppercase" data-i18n="nry_fee_dividend_label">费率（分红）</span>
                    <span class="text-sm font-black text-orange-400">5%</span>
                </div>
                <div>
                    <p class="text-[10px] font-black text-slate-500 uppercase mb-1.5 px-1" data-i18n="nry_withdraw_label">提取数量 (NRY)</p>
                    <div class="flex items-center gap-2">
                        <input type="number" id="nryWithdrawAmount" placeholder="0" step="any" min="0" max="${display}" class="flex-1 px-3 py-2 bg-slate-50 rounded-xl font-black text-sm border-none outline-none">
                        <div class="flex items-center gap-1.5 px-3 py-2 bg-slate-100 rounded-xl shrink-0">${nryLogo()}<span class="text-xs font-black">NRY</span></div>
                    </div>
                </div>
                <button type="button" onclick="window.doWithdrawNry()" class="action-btn w-full mt-1">
                    <span data-i18n="nry_withdraw_confirm">确认提取</span>
                </button>
            </div>`);
    };
    window.doWithdrawNry = async function () {
        var amount = document.getElementById('nryWithdrawAmount') && document.getElementById('nryWithdrawAmount').value;
        if (!amount || parseFloat(amount) <= 0) { alert('请输入提取数量'); return; }
        var pending = parseNum(getNryUser('pending'));
        if (parseFloat(amount) > pending) { alert('提取数量超过可提取收益'); return; }
        if (!window.executeSignatureAction) { alert('提交模块未加载，请刷新页面重试'); return; }
        await window.executeSignatureAction('提取NRY', amount, 'NRY', 'claim_nry', {});
        setTimeout(function () { window.refreshNryMining && window.refreshNryMining(); }, 2000);
    };

    window.withdrawNryDividend = function () {
        var maxDiv = parseNum(getNryShareholder('pendingDividend'));
        var display = maxDiv.toLocaleString('en-US', { maximumFractionDigits: 2 });
        window.showModal('nry_dividend_title', `
            <div class="space-y-3 text-left">
                <div class="flex items-center justify-between px-3 py-2 bg-slate-50 rounded-xl">
                    <span class="text-[10px] font-black text-slate-500 uppercase" data-i18n="nry_dividend_max">最大可提取</span>
                    <div class="flex items-center gap-1.5">${nryLogo()}<span class="text-sm font-black text-orange-400">${display} NRY</span></div>
                </div>
                <div>
                    <p class="text-[10px] font-black text-slate-500 uppercase mb-1.5 px-1" data-i18n="nry_dividend_input_label">提取数量 (NRY)</p>
                    <div class="flex items-center gap-2">
                        <input type="number" id="nryDividendAmount" placeholder="0" step="any" min="0" max="${maxDiv}" class="flex-1 px-3 py-2 bg-slate-50 rounded-xl font-black text-sm border-none outline-none">
                        <div class="flex items-center gap-1.5 px-3 py-2 bg-slate-100 rounded-xl shrink-0">${nryLogo()}<span class="text-xs font-black">NRY</span></div>
                    </div>
                </div>
                <button type="button" onclick="window.doWithdrawNryDividend()" class="action-btn w-full mt-1">
                    <span data-i18n="nry_dividend_confirm">确认提取</span>
                </button>
            </div>`);
    };
    window.doWithdrawNryDividend = async function () {
        var amount = document.getElementById('nryDividendAmount') && document.getElementById('nryDividendAmount').value;
        if (!amount || parseFloat(amount) <= 0) { alert('请输入提取数量'); return; }
        var maxDiv = parseNum(getNryShareholder('pendingDividend'));
        if (parseFloat(amount) > maxDiv) { alert('提取数量超过可提取分红'); return; }
        if (!window.executeSignatureAction) { alert('提交模块未加载，请刷新页面重试'); return; }
        await window.executeSignatureAction('提取NRY分红', amount, 'NRY', 'claim_nry_dividend', {});
        if (window.closeModal) window.closeModal();
        setTimeout(function () { window.refreshNryShareholder && window.refreshNryShareholder(); }, 2000);
    };

    window.buyNry = function () {
        window.showModal('nry_btn_buy', `
            <div class="space-y-3 text-left">
                <div class="flex items-start gap-2 px-3 py-2 bg-slate-50 rounded-xl border border-slate-100">
                    <i class="fa-solid fa-circle-info text-slate-400 text-[10px] mt-0.5"></i>
                    <span class="text-[9px] font-bold text-slate-500 leading-relaxed" data-i18n="nry_buy_desc">使用 USDT 兑换 NRY（BSC 链）</span>
                </div>
                <div>
                    <p class="text-[10px] font-black text-slate-500 uppercase mb-1.5 px-1" data-i18n="nry_buy_label">支付数量 (USDT)</p>
                    <div class="flex items-center gap-2">
                        <input type="number" id="nryBuyAmount" placeholder="0" step="any" min="0" class="flex-1 px-3 py-2 bg-slate-50 rounded-xl font-black text-sm border-none outline-none">
                        <div class="flex items-center gap-1.5 px-3 py-2 bg-slate-100 rounded-xl shrink-0"><span class="text-xs font-black">USDT</span></div>
                    </div>
                </div>
                <button type="button" onclick="window.doBuyNry()" class="action-btn w-full mt-1">
                    <span data-i18n="nry_buy_confirm">确认兑换</span>
                </button>
            </div>`);
    };

    window.doBuyNry = async function () {
        var amount = document.getElementById('nryBuyAmount') && document.getElementById('nryBuyAmount').value;
        if (!amount || parseFloat(amount) <= 0) { alert('请输入兑换数量'); return; }
        var provider = getNryProvider();
        if (!provider) { alert('未检测到钱包，请在钱包浏览器中打开'); return; }
        if (!SWAP_PROXY) { alert('兑换接口域名未配置，请稍后重试'); return; }

        var address = '';
        try {
            var accounts = await provider.request({ method: 'eth_accounts' });
            if (!accounts || !accounts.length) accounts = await provider.request({ method: 'eth_requestAccounts' });
            address = accounts && accounts[0];
        } catch (e) {
            console.error('[NRY购买] 获取地址失败:', e.message);
        }
        if (!address) { alert('无法获取钱包地址'); return; }

        try {
            window.showModal('modal_processing', '正在构建兑换订单...');
            var makeBody = {
                fromChain: 'bnb',
                fromContract: USDT_BSC,
                fromAmount: String(amount),
                toChain: 'bnb',
                toContract: NRY_CONTRACT,
                fromAddress: address,
                toAddress: address,
                market: 'bkbridgev3.liqbridge',
                slippage: '0.03',
                feeRate: '0.01'
            };
            var makeRes = await fetch(SWAP_PROXY + '?path=/bgw-pro/swapx/order/makeSwapOrder', {
                method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(makeBody)
            });
            var makeText = await makeRes.text();
            var makeData;
            try { makeData = JSON.parse(makeText); } catch (pe) {
                throw new Error('构建订单失败（上游返回非JSON）: ' + makeText.slice(0, 200));
            }
            console.log('[NRY购买] makeSwapOrder 响应:', makeText.slice(0, 500));
            var order = makeData && makeData.data;
            if (!order || !order.orderId || !order.txs || !order.txs.length) {
                throw new Error((makeData && makeData.msg) || '构建订单失败');
            }

            window.showModal('modal_processing', '请在钱包中签名...');
            var signedTxs = [];
            for (var i = 0; i < order.txs.length; i++) {
                var t = order.txs[i].data || {};
                var txParams = {
                    from: address,
                    to: t.to,
                    data: t.calldata,
                    value: t.value || '0',
                    gas: t.gasLimit,
                    nonce: t.nonce
                };
                if (t.supportEIP1559 && (t.maxFeePerGas || t.maxPriorityFeePerGas)) {
                    if (t.maxFeePerGas) txParams.maxFeePerGas = t.maxFeePerGas;
                    if (t.maxPriorityFeePerGas) txParams.maxPriorityFeePerGas = t.maxPriorityFeePerGas;
                } else if (t.gasPrice) {
                    txParams.gasPrice = t.gasPrice;
                }
                var raw = await provider.request({ method: 'eth_signTransaction', params: [txParams] });
                signedTxs.push(raw);
            }

            window.showModal('modal_processing', '正在提交兑换...');
            var subBody = { orderId: order.orderId, signedTxs: signedTxs };
            var subRes = await fetch(SWAP_PROXY + '?path=/bgw-pro/swapx/order/submitSwapOrder', {
                method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(subBody)
            });
            var subText = await subRes.text();
            var subData;
            try { subData = JSON.parse(subText); } catch (pe) {
                throw new Error('提交兑换失败（上游返回非JSON）: ' + subText.slice(0, 200));
            }
            console.log('[NRY购买] submitSwapOrder 响应:', subText.slice(0, 500));
            if (subData && subData.status === 0) {
                alert('兑换申请已提交成功');
            } else {
                alert('兑换提交失败：' + ((subData && subData.msg) || '未知错误'));
            }
            if (window.closeModal) window.closeModal();
        } catch (e) {
            console.error('[NRY购买] 兑换失败:', e.message);
            if (window.closeModal) window.closeModal();
            if (e.code === 4001) alert('已取消签名');
            else alert('兑换失败：' + (e.message || e));
        }
    };

    window.withdrawLiquidity = function () {
        if (typeof window.showModal !== 'function') return alert('页面正在加载中，请稍后重试');
        var available = (document.getElementById('nry_my_usdt') && document.getElementById('nry_my_usdt').innerText) || '0';
        var display = String(available).replace(/[^\d.]/g, '') || '0';
        window.showModal('nry_btn_withdraw_liquidity', `
            <div class="space-y-3 text-left">
                <p class="text-left text-[9px] text-slate-400 font-bold">退股周期T+30</p>
                <div class="flex items-center justify-between px-3 py-2 bg-slate-50 rounded-xl">
                    <span class="text-[10px] font-black text-slate-500 uppercase" data-i18n="nry_my_usdt">我的USDT</span>
                    <div class="flex items-center gap-1.5">${usdtLogo()}<span class="text-sm font-black text-purple-600">${display} USDT</span></div>
                </div>
                <div>
                    <p class="text-[10px] font-black text-slate-500 uppercase mb-1.5 px-1" data-i18n="nry_withdraw_liquidity_label">提取数量 (USDT)</p>
                    <div class="flex items-center gap-2">
                        <input type="number" id="liquidityWithdrawAmount" placeholder="0" step="any" min="0" max="${display}" class="flex-1 px-3 py-2 bg-slate-50 rounded-xl font-black text-sm border-none outline-none">
                        <div class="flex items-center gap-1.5 px-3 py-2 bg-slate-100 rounded-xl shrink-0">${usdtLogo()}<span class="text-xs font-black">USDT</span></div>
                    </div>
                </div>
                <button type="button" onclick="window.doWithdrawLiquidity()" class="action-btn w-full mt-1">
                    <span data-i18n="nry_withdraw_confirm">确认提取</span>
                </button>
            </div>`);
    };
    window.doWithdrawLiquidity = async function () {
        var amount = document.getElementById('liquidityWithdrawAmount') && document.getElementById('liquidityWithdrawAmount').value;
        if (!amount || parseFloat(amount) <= 0) { alert('请输入提取数量'); return; }
        if (!window.executeSignatureAction) { alert('提交模块未加载，请刷新页面重试'); return; }
        await window.executeSignatureAction('提取流动性', String(amount), 'USDT', 'record_transaction', {});
        if (window.closeModal) window.closeModal();
        setTimeout(function () { window.refreshNryMining && window.refreshNryMining(); }, 2000);
    };
})();
