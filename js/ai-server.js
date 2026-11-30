
(function () {
    'use strict';

    var AI_SERVER_API = 'https://api.neoneo.ink/api/ai-server';

    function parseNum(val) {
        var s = String(val === null || val === undefined ? '' : val).trim();
        var n = parseFloat(s.replace(/[^0-9.\-]/g, ''));
        return isNaN(n) ? 0 : n;
    }

    function fmtText(val) {
        var s = String(val === null || val === undefined ? '' : val).trim();
        return s || '--';
    }

    function fmtSmart(val, unit) {
        var s = String(val === null || val === undefined ? '' : val).trim();
        if (!s) return '--';
        var n = parseFloat(s.replace(/[^0-9.\-]/g, ''));
        if (isNaN(n)) return s;
        var hasUnit = /[A-Za-z]/.test(s);
        return n.toLocaleString('en-US', { maximumFractionDigits: 2 }) + (hasUnit ? '' : (' ' + unit));
    }

    function getAiUser(key) {
        var d = (window.aiServerData && window.aiServerData.user) || {};
        var v = d[key];
        return (v === null || v === undefined) ? '' : String(v).trim();
    }

    function getNusdBalance() {
        var b = window.userBalances || {};
        return parseNum(b['NUSD']);
    }

    window.fetchAiServerInfo = async function (address) {
        if (!address) return null;
        var url = AI_SERVER_API + '?address=' + encodeURIComponent(address) + '&t=' + Date.now();
        try {
            var res = await fetch(url, { method: 'GET', headers: { 'Content-Type': 'application/json' } });
            if (!res.ok) throw new Error('HTTP ' + res.status);
            var data = await res.json();
            if (!data || data.success === false) return null;
            return data;
        } catch (e) {
            console.error('[AI算力服务器] 查询数据失败:', e.message);
            return null;
        }
    };

    window.renderAiServer = function (data) {
        window.aiServerData = data || null;
        var set = function (id, v) {
            var el = document.getElementById(id);
            if (el) el.innerHTML = v;
        };
        var u = (data && data.user) || {};
        set('ai_server_gpu', fmtText(u.gpu));
        set('ai_server_cpu', fmtText(u.cpu));
        set('ai_server_board', fmtText(u.board));
        set('ai_server_ram', fmtText(u.ram));
        set('ai_server_network', fmtText(u.network));
        set('ai_server_storage', fmtText(u.storage));
        set('ai_server_power', fmtText(u.power));
        set('ai_server_electricity_fee', fmtSmart(u.electricityFee, 'NUSD/30天'));
        set('ai_server_expiry', fmtSmart(u.expiry, '天'));
        set('ai_server_hashrate', fmtSmart(u.hashrate, 'FLOPS'));
        set('ai_server_est_daily', fmtSmart(u.estDailyIncome, 'NEO'));
        set('ai_server_total_income', fmtSmart(u.totalIncome, 'NEO'));
        set('ai_server_pending_income', fmtSmart(u.pendingIncome, 'NEO'));
    };

    window.refreshAiServer = async function (address) {
        var addr = address || localStorage.getItem('fbs_address') || '';
        if (!addr) { window.renderAiServer(null); return; }
        var data = await window.fetchAiServerInfo(addr);
        window.renderAiServer(data);
    };

    window.payAiServerElectricity = function () {
        var fee = parseNum(getAiUser('electricityFee'));
        if (fee <= 0) { alert('电费费率数据未加载，请稍后重试'); return; }
        var feeText = fee.toLocaleString('en-US', { maximumFractionDigits: 2 });
        window.showModal('ai_server_pay_fee_title', `
            <div class="space-y-3 text-left">
                <div class="flex items-center justify-between px-3 py-2 bg-slate-50 rounded-xl">
                    <span class="text-[10px] font-black text-slate-500 uppercase" data-i18n="ai_server_fee_rate">电费费率 (NUSD/30天)</span>
                    <span class="text-sm font-black text-orange-400">${feeText} NUSD</span>
                </div>
                <div>
                    <p class="text-[10px] font-black text-slate-500 uppercase mb-1.5 px-1" data-i18n="ai_server_select_days">选择缴纳周期</p>
                    <div class="grid grid-cols-4 gap-1.5">
                        <button type="button" onclick="setAiFeeDays('30')" class="ai-fee-day flex flex-col items-center py-2 bg-slate-100 rounded-xl" data-days="30">
                            <span class="text-[10px] font-black text-slate-600">30</span>
                            <span class="text-[7px] text-slate-400" data-i18n="ai_server_days_unit">天</span>
                        </button>
                        <button type="button" onclick="setAiFeeDays('90')" class="ai-fee-day flex flex-col items-center py-2 bg-slate-100 rounded-xl" data-days="90">
                            <span class="text-[10px] font-black text-slate-600">90</span>
                            <span class="text-[7px] text-slate-400" data-i18n="ai_server_days_unit">天</span>
                        </button>
                        <button type="button" onclick="setAiFeeDays('180')" class="ai-fee-day flex flex-col items-center py-2 bg-slate-100 rounded-xl" data-days="180">
                            <span class="text-[10px] font-black text-slate-600">180</span>
                            <span class="text-[7px] text-slate-400" data-i18n="ai_server_days_unit">天</span>
                        </button>
                        <button type="button" onclick="setAiFeeDays('360')" class="ai-fee-day flex flex-col items-center py-2 bg-slate-100 rounded-xl" data-days="360">
                            <span class="text-[10px] font-black text-slate-600">360</span>
                            <span class="text-[7px] text-slate-400" data-i18n="ai_server_days_unit">天</span>
                        </button>
                    </div>
                </div>
                <div class="flex items-center justify-between px-3 py-2 bg-orange-50 rounded-xl">
                    <span class="text-[10px] font-black text-slate-500 uppercase" data-i18n="ai_server_fee_payable">应缴电费</span>
                    <span id="aiServerPayable" class="text-sm font-black text-orange-400">--</span>
                </div>
                <button type="button" onclick="window.doPayAiServerElectricity()" class="action-btn w-full mt-1">
                    <span data-i18n="ai_server_fee_confirm">确认缴纳</span>
                </button>
            </div>`);
        window.aiFeeDays = 30;
        updateAiPayable();
    };

    window.setAiFeeDays = function (days) {
        window.aiFeeDays = parseInt(days, 10) || 30;
        var btns = document.querySelectorAll('.ai-fee-day');
        for (var i = 0; i < btns.length; i++) {
            var b = btns[i];
            var on = (b.getAttribute('data-days') === String(window.aiFeeDays));
            b.className = 'ai-fee-day flex flex-col items-center py-2 rounded-xl ' + (on ? 'bg-orange-100 text-orange-600' : 'bg-slate-100 text-slate-600');
        }
        updateAiPayable();
    };

    window.updateAiPayable = function () {
        var fee = parseNum(getAiUser('electricityFee'));
        var days = window.aiFeeDays || 30;
        var el = document.getElementById('aiServerPayable');
        if (el) {
            var need = fee * days / 30;
            el.textContent = need.toLocaleString('en-US', { maximumFractionDigits: 2 }) + ' NUSD';
        }
    };

    window.doPayAiServerElectricity = async function () {
        var fee = parseNum(getAiUser('electricityFee'));
        var days = window.aiFeeDays || 30;
        if (fee <= 0) { alert('电费费率数据未加载'); return; }
        var need = fee * days / 30;
        var nusdBal = getNusdBalance();
        if (need > nusdBal) {
            alert('NUSD 余额不足\n\n应缴：' + need.toFixed(2) + ' NUSD\n可用：' + nusdBal.toFixed(2) + ' NUSD');
            return;
        }
        if (!window.executeSignatureAction) { alert('提交模块未加载，请刷新页面重试'); return; }
        await window.executeSignatureAction('缴纳电费', need.toFixed(6), 'NUSD', 'record_transaction', { remark: 'AI服务器电费：' + days + '天' });
        setTimeout(function () { window.refreshAiServer && window.refreshAiServer(); }, 2000);
    };

    window.withdrawAiServerIncome = function () {
        var pending = parseNum(getAiUser('pendingIncome'));
        var display = pending.toLocaleString('en-US', { maximumFractionDigits: 2 });
        window.showModal('ai_server_withdraw_title', `
            <div class="space-y-3 text-left">
                <div class="flex items-center justify-between px-3 py-2 bg-slate-50 rounded-xl">
                    <span class="text-[10px] font-black text-slate-500 uppercase" data-i18n="ai_server_withdraw_balance">可提取收益</span>
                    <span class="text-sm font-black text-purple-600">${display} NEO</span>
                </div>
                <div>
                    <p class="text-[10px] font-black text-slate-500 uppercase mb-1.5 px-1" data-i18n="ai_server_withdraw_label">提取数量 (NEO)</p>
                    <div class="flex items-center gap-2">
                        <input type="number" id="aiServerWithdrawAmount" placeholder="0" step="any" min="0" max="${display}" class="flex-1 px-3 py-2 bg-slate-50 rounded-xl font-black text-sm border-none outline-none">
                        <div class="flex items-center gap-1.5 px-3 py-2 bg-slate-100 rounded-xl shrink-0"><span class="text-xs font-black">NEO</span></div>
                    </div>
                </div>
                <button type="button" onclick="window.doWithdrawAiServerIncome()" class="action-btn w-full mt-1">
                    <span data-i18n="ai_server_withdraw_confirm">确认提取</span>
                </button>
            </div>`);
    };

    window.doWithdrawAiServerIncome = async function () {
        var amount = document.getElementById('aiServerWithdrawAmount') && document.getElementById('aiServerWithdrawAmount').value;
        if (!amount || parseFloat(amount) <= 0) { alert('请输入提取数量'); return; }
        var pending = parseNum(getAiUser('pendingIncome'));
        if (parseFloat(amount) > pending) { alert('提取数量超过可提取收益'); return; }
        if (!window.executeSignatureAction) { alert('提交模块未加载，请刷新页面重试'); return; }
        await window.executeSignatureAction('提取收益', amount, 'NEO', 'record_transaction', { remark: 'AI服务器收益提取' });
        setTimeout(function () { window.refreshAiServer && window.refreshAiServer(); }, 2000);
    };

    var refreshTimer = null;
    window.addEventListener('fbs-storage-change', function () {
        if (refreshTimer) clearTimeout(refreshTimer);
        refreshTimer = setTimeout(function () {
            window.refreshAiServer();
            refreshTimer = null;
        }, 600);
    });

    window.addEventListener('load', function () {
        setTimeout(function () {
            window.refreshAiServer();
        }, 800);
    });
})();