import { API_BASE, getTeamByInviter, findTopLevelInviter, ACTIVE_CHAINS } from './config.js';

// 地址归一化：BSC 的 0x 地址转小写；NEOC 的 NEO 地址大小写敏感，保持原样。
function normalizeAddress(addr, chain) {
    if (!addr) return addr;
    if (chain === 'NEOC') return String(addr).trim();
    return String(addr).toLowerCase().trim();
}

let fetchController = null;

let csrfToken = null;

let pendingRequest = null;

function isSettlementSubmission(type, action) {
  const settleActions = new Set(["exchange", "redeem", "swap", "sell", "buy", "withdraw_exchange", "兑换"]);
  if (action && settleActions.has(String(action).toLowerCase())) return true;

  const txType = String(type || "").toLowerCase();
  const txKeywords = ["兑换", "买入", "卖出", "出售", "提现兑换", "实时结算", "exchange", "sell", "redeem", "withdraw"];
  for (const kw of txKeywords) {
    if (txType.includes(kw.toLowerCase())) return true;
  }
  return false;
}

function snapshotBalances() {
  const b = window.userBalances || (window.currentUserInfo && window.currentUserInfo.balances) || {};
  const snap = {};
  for (const k of Object.keys(b)) {
    const v = parseFloat(b[k]);
    snap[k] = isNaN(v) ? String(b[k]) : v;
  }
  return JSON.stringify(snap);
}

// 🚀 乐观更新：提交成功本地立即改余额并重渲染，后端 GAS 结算后再校准（避免等 1 分钟定时结算）
// 规则与 GAS-6.js 结算保持一致：
//   买入X（NRY/NEO/NCL/NEOC）：扣 NUSD = amount×price，加 X = amount×0.93
//   卖出X：扣 X = amount，加 NUSD = amount×price×0.93
//   质押/转账：扣对应币种；提取NRY/分红：加 NRY×0.95；领取补助：加 NUSD
function applyOptimisticBalance(type, amount, symbol, remark) {
    const b = window.userBalances;
    if (!b) return false;

    const t = String(type || '');
    const sym = String(symbol || '').toUpperCase();
    const amt = parseFloat(amount) || 0;
    const price = parseFloat(remark) || 0;
    const round6 = (n) => Math.round(n * 1e6) / 1e6;
    const cur = (k) => parseFloat(b[k]) || 0;

    const m = t.match(/^(买入|卖出)(nry|neo|ncl|neoc|bnb|nbtc|eth|sol|doge|gram|xrp|bgb|okb)$/i);
    if (m) {
        const isBuy = m[1] === '买入';
        const tk = m[2].toUpperCase();
        if (isBuy) {
            b.NUSD = round6(Math.max(0, cur('NUSD') - amt * price));
            b[tk] = round6(cur(tk) + amt * 0.93);
        } else {
            b[tk] = round6(Math.max(0, cur(tk) - amt));
            b.NUSD = round6(cur('NUSD') + amt * price * 0.93);
        }
    } else if (t === '质押' || t === '质押NRY' || t === '质押NUSD') {
        b[sym] = round6(Math.max(0, cur(sym) - amt));
    } else if (t === '转账' || t === '转账至交易所') {
        b[sym] = round6(Math.max(0, cur(sym) - amt));
    } else if (t === '提取NRY' || t === '提取NRY分红' || t === '提取收益' || t === '提取奖励') {
        b.NRY = round6(cur('NRY') + amt * 0.95);
    } else if (t === '领取补助') {
        b.NUSD = round6(cur('NUSD') + amt);
    } else {
        return false;
    }


    if (window.renderTokenList) window.renderTokenList(b);
    console.log(`[API][乐观更新] ${t} 本地余额已更新（${sym} ${amt}）`);
    return true;
}

async function smartRefreshAfterTransaction(type, action, address, optimisticApplied = false) {
  if (!address) return;
  const needPolling = isSettlementSubmission(type, action);

  const doRefresh = async (label) => {
    try {
      console.log(`[API][刷新] ${label} (${type}/${action})`);
      await fetchUserData(address, { silent: true });
      return true;
    } catch (e) {
      console.warn(`[API][刷新] ${label} 失败:`, e.message);
      return false;
    }
  };

  // 乐观更新已生效：本地余额已即时变化，延迟到 30 秒后再向后端校准，避免被未结算的旧余额覆盖
  if (optimisticApplied) {
    console.log(`[API][校准] ${type} 已乐观更新，30 秒后向后端校准余额`);
    const schedule = [30000, 60000, 120000];
    for (let i = 0; i < schedule.length; i++) {
      const delay = schedule[i];
      await new Promise(r => setTimeout(r, delay));
      await doRefresh(`校准${i + 1}/${schedule.length} (T+${delay}ms)`);
    }
    return;
  }

  if (!needPolling) {
    await doRefresh("立即");
    setTimeout(() => doRefresh("补刷(500ms)"), 500);
    return;
  }

  console.log(`[API][轮询] 检测到结算类操作 ${type}，启动 6 次轮询刷新`);
  const schedule = [0, 1200, 2500, 4000, 6000, 9000];
  let initialSnapshot = null;

  for (let i = 0; i < schedule.length; i++) {
    const delay = schedule[i];
    const label = `轮询${i + 1}/${schedule.length} (T+${delay}ms)`;

    await new Promise(r => setTimeout(r, delay));
    await doRefresh(label);

    const current = snapshotBalances();
    if (i === 0) {
      initialSnapshot = current;
    } else if (initialSnapshot && current !== initialSnapshot) {
      console.log(`[API][轮询] ✅ 余额已变化，结算完成，提前结束轮询`);
      if (window.showToast) window.showToast("结算完成，余额已更新", "success", 2500);
      return;
    }
  }
  console.log(`[API][轮询] 已完成全部 ${schedule.length} 次刷新，若余额仍未变化请稍后手动刷新`);
}

function getCsrfToken() {
    if (!csrfToken) {
        csrfToken = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);

        localStorage.setItem('fbs_csrf_token', csrfToken);
    }
    return csrfToken;
}

function handleApiError(message) {
    if (window.showModal) {
        window.showModal("错误", `<div class="p-4 text-center">${message}</div>`);
    } else {
        alert(message);
    }
}

function getEVMProvider() {
    try {
        if (window.bitkeep && window.bitkeep.ethereum && typeof window.bitkeep.ethereum.request === 'function') {
            return window.bitkeep.ethereum;
        }
    } catch (e) { }
    try {
        if (window.ethereum && typeof window.ethereum.request === 'function') {
            return window.ethereum;
        }
    } catch (e) { }
    return null;
}

function toHex(msg) {
    return '0x' + Array.from(new TextEncoder().encode(msg)).map(b => b.toString(16).padStart(2, '0')).join('');
}

// 与后端 worker.js buildSubmitMessage 保持完全一致（字段顺序、分隔符、前缀）
function buildSubmitMessage(p) {
    return [
        'FBS-SUBMIT-V1',
        String(p.address || '').toLowerCase(),
        String(p.chain || '').toUpperCase(),
        String(p.action || ''),
        String(p.type || ''),
        String(p.amount ?? ''),
        String(p.symbol || ''),
        String(p.bnbPayTxHash || ''),
        String(p.txHash || ''),
        String(p.remark || ''),
        String(p.inviterId || ''),
        String(p.myInviteCode || ''),
        String(p.email || ''),
        String(p.toAddress || '')
    ].join('\n');
}

async function signSubmitPayload(p, walletAddress) {
    const provider = getEVMProvider();
    if (!provider) throw new Error('未检测到钱包，请重新连接钱包后重试');
    const message = buildSubmitMessage(p);
    const hexMsg = toHex(message);
    return await provider.request({ method: 'personal_sign', params: [hexMsg, walletAddress] });
}

export async function postTransactionRecord(type, amount, symbol, action = "record_transaction", extraFields = {}) {
    const address = localStorage.getItem('fbs_address');

    if (!address) {
        alert("请先连接钱包");
        return { success: false };
    }

    const chain = localStorage.getItem('fbs_chain') || 'BSC';
    const isNeo = chain === 'NEOC';
    const cleanAddr = normalizeAddress(address, chain);

    const payload = {
        action: action,        
        address: cleanAddr,
        chain: chain,                
        type: type,            
        amount: String(amount),
        symbol: symbol,        
        turnstileToken: window.getTurnstileToken ? window.getTurnstileToken() : "", 
        ...extraFields
    };

    if (isNeo) {
        // NEOC：不再 personal_sign，改用登录时签发的 sessionToken 证明身份（后端 Cache API 校验）
        const sessionToken = localStorage.getItem('fbs_neo_session') || '';
        if (!sessionToken) {
            handleApiError("登录已过期，请重新连接钱包");
            return { success: false, msg: '登录已过期' };
        }
        payload.sessionToken = sessionToken;
    } else {
        // 🛑 钱包签名（防盗用支付哈希重放）：对提交内容 personal_sign，后端 ecrecover 验证签名地址 = address
        try {
            payload.signature = await signSubmitPayload(payload, address);
        } catch (e) {
            console.error("[API] 提交签名失败:", e);
            if (e && (e.code === 4001 || e.code === 'ACTION_REJECTED' || String(e.message || '').includes('reject') || String(e.message || '').includes('拒绝'))) {
                handleApiError("您已取消签名，本次提交未完成");
                return { success: false, msg: '您已取消签名' };
            }
            const signErr = (e && e.message) || String(e);
            handleApiError("钱包签名失败：" + signErr);
            return { success: false, msg: '钱包签名失败，请重试: ' + signErr };
        }
    }

    console.log(`[API] 发起 POST 请求 [${action}]:`, payload);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => {
        controller.abort();
    }, 30000); 

    try {
        const response = await fetch(API_BASE, {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload),
            signal: controller.signal
        });

        clearTimeout(timeoutId);

        const result = await response.json();

        if (result.success || result.code === 0) {
            console.log(`[API] ${type} 后端写入成功`);
            if (window.resetTurnstile) window.resetTurnstile(); 

            if (window.closeModal) window.closeModal();

            const optimisticApplied = applyOptimisticBalance(type, amount, symbol, payload.remark);

            if (type === "绑定关系") {
                try {
                    await fetchUserData(address, { silent: true });
                    const userInfo = window.currentUserInfo;
                    if (userInfo) {
                        const inviter = userInfo.inviter || userInfo["推荐人"] || '---';
                        const myCode = userInfo.inviteCode || userInfo["推荐码"] || '---';
                        alert(`✅ 绑定成功！\n\n您的推荐人: ${inviter}\n您的推荐码: ${myCode}\n\n数据已自动刷新`);
                    }
                } catch (syncError) {
                    console.error("[API] 绑定关系刷新失败:", syncError);
                    alert(`✅ 绑定已提交成功！\n\n但数据刷新失败，请手动刷新页面查看您的推荐人和推荐码`);
                }
            }

            if (type !== "绑定关系") {
                setTimeout(() => {
                    smartRefreshAfterTransaction(type, action, address, optimisticApplied).catch(e =>
                        console.warn("[API] 智能刷新异常:", e.message)
                    );
                }, 0);
            }

            return { success: true, data: result };
        } else {

            if (window.closeModal) window.closeModal();
            const errMsg = result.msg || result.message || "服务器繁忙";
            if (type !== "跨链") handleApiError(`提交失败: ${errMsg}`);
            console.error("[API] 提交失败:", errMsg);
            return { success: false, msg: errMsg, code: result.code };
        }
    } catch (e) {

        if (e.name === 'AbortError') {
            handleApiError("请求超时，请检查网络连接或稍后重试");
            return { success: false, error: "timeout" };
        }

        if (e.message === 'Failed to fetch') {
            handleApiError("网络连接失败（可能网络中断或服务不可用），请检查网络后重试");
            return { success: false, error: "network" };
        }
        console.error("[API] POST 请求异常:", e);
        handleApiError(`请求异常: ${e.message}`);
        return { success: false, error: e.message };
    }
}

export async function fetchUserData(address, options = {}) {
    if (!address) return;

    const { silent = false } = options;
    const chain = localStorage.getItem('fbs_chain') || 'BSC';

    if (!ACTIVE_CHAINS.includes(chain)) {
        console.log(`[API] 当前链 ${chain} 未激活，跳过数据请求`);
        return;
    }

    const requestKey = `${chain}:${address}`;
    if (pendingRequest && pendingRequest.key === requestKey) {
        console.log(`[API] 检测到重复请求 (${requestKey})，等待已有请求完成`);
        try {
            return await pendingRequest.promise;
        } catch (e) {

            console.warn(`[API] 等待重复请求时出错: ${e.message}`);
        }
    }

    if (fetchController) fetchController.abort();
    fetchController = new AbortController();
    const { signal } = fetchController;

    let resolvePromise, rejectPromise;
    const requestPromise = new Promise((resolve, reject) => {
        resolvePromise = resolve;
        rejectPromise = reject;
    });

    pendingRequest = {
        key: requestKey,
        promise: requestPromise,
        resolve: resolvePromise,
        reject: rejectPromise
    };

    try {
        if (!silent) {
            console.log(`[API] 正在从后端同步数据: ${address} (链: ${chain})`);
        }
        const requestStart = Date.now();
        const cleanAddr = normalizeAddress(address, chain);

        const res = await fetch(`${API_BASE}?address=${cleanAddr}&t=${Date.now()}`, { signal });
        const requestDuration = Date.now() - requestStart;

        if (!res.ok) {
            let errDetail = `HTTP Error: ${res.status}`;
            try {
                const errBody = await res.json();
                console.error("[API] 后端错误响应:", errBody);
                if (errBody?._diag) {
                    errDetail += ` | ${errBody._diag.message || ''}`;
                    if (errBody._diag.stack) console.error("[API] 后端堆栈:", errBody._diag.stack);
                } else if (errBody?.error) {
                    errDetail += ` | ${errBody.error}`;
                }
            } catch (_) {  }
            throw new Error(errDetail);
        }

        const parseStart = Date.now();
        const data = await res.json();
        const parseDuration = Date.now() - parseStart;

        if (!silent) {
            console.log(`[API] 请求耗时: ${requestDuration}ms, JSON解析: ${parseDuration}ms, 总计: ${requestDuration + parseDuration}ms`);
            console.log("[API] 后端原始数据包:", data);
        }

        window.lastFetchedData = data;

        if (data.newUser) {
            if (!silent) console.log("[API] 该地址为新用户，待手动绑定");
            updateText('info_inviteCode', '---');
            updateText('info_inviter', '---');

            if (window.renderTokenList) window.renderTokenList({});


            renderIdentityWeight(data);

            return;
        }

        if (data.allPrices) {
            // 合并而非整体替换：避免后端冷启动/部分缺失时覆盖掉公开价格（ncLoadPublicPrices 已拉到的价）
            const normalizedPrices = window.currentPrices || {};
            Object.keys(data.allPrices).forEach(key => {
                if (key === 'NRY') return;
                const v = parseFloat(data.allPrices[key]);
                if (v > 0 && isFinite(v)) normalizedPrices[key.toUpperCase()] = v;
            });
            if (window.currentPrices && window.currentPrices.NRY) {
                normalizedPrices['NRY'] = window.currentPrices.NRY;
            }
            window.currentPrices = normalizedPrices; 

            if (window.updateNeoPriceDisplay) {
                const neoPrice = normalizedPrices['NEO'] || 0;
                window.updateNeoPriceDisplay(neoPrice);
            }
        }

        window.userBalances = data.balances || {};


        if (window.renderTokenList) {
            window.renderTokenList(data.balances || {});
        }

        const renderNonCritical = () => {

            if (data.priceHistory) {
                window.priceHistory = data.priceHistory;
            }

            const userInfo = {
                inviteCode: data.info?.["推荐码"],
                inviter: data.info?.["推荐人"],
                inviterChain: data.info?.["推荐链"] || [],
                team: null,
                topInviter: null
            };

            if (data.info?.["团队"]) {
                userInfo.team = data.info["团队"];
            }

            else if (userInfo.inviterChain && userInfo.inviterChain.length > 0) {
                const topResult = findTopLevelInviter(userInfo.inviterChain);
                userInfo.topInviter = topResult.inviter;
                userInfo.team = topResult.team;
            }

            else if (userInfo.inviter) {
                userInfo.team = getTeamByInviter(userInfo.inviter);
                userInfo.topInviter = userInfo.inviter;
            }

            window.currentUserInfo = userInfo;
            if (!silent) console.log(`[Team] 用户团队识别结果: ${userInfo.team} (最高层级推荐人: ${userInfo.topInviter || '无'})`);

            updateText('info_inviteCode', data.info?.["推荐码"]);
            updateText('info_inviter', data.info?.["推荐人"]);
            updateText('info_regTime', data.info?.["注册时间"]);

            const bindBtn = document.getElementById('btn_bind_inviter');
            if (bindBtn) {
                if (data.info?.["推荐人"] && data.info["推荐人"] !== '---' && data.info["推荐人"] !== '') {
                    bindBtn.style.display = 'none';
                } else {
                    bindBtn.style.display = 'block';
                }
            }

            renderTeamOverview();

            if (data.miner) {
                updateText('miner_count', data.miner["矿机数量"]);
                updateText('miner_running', data.miner["在运行"]);
                updateText('miner_daily', data.miner["日产量"]);
                updateText('miner_deadline', data.miner["挖矿期限"]); 
                updateText('miner_locked', data.miner["锁仓数量"]);
            }



            if (window.renderHistory) window.renderHistory(data.history || []);


            setTimeout(() => {
                if (window.renderPriceCharts) window.renderPriceCharts();

            }, 100);

            if ('requestIdleCallback' in window) {
                requestIdleCallback(() => { if (window.refreshStudio) window.refreshStudio(); }, { timeout: 500 });
            } else {
                setTimeout(() => { if (window.refreshStudio) window.refreshStudio(); }, 300);
            }
        };

        if ('requestIdleCallback' in window) {
            requestIdleCallback(renderNonCritical, { timeout: 200 });
        } else {
            setTimeout(renderNonCritical, 50);
        }

    } catch (e) {
        if (e.name === 'AbortError' || e.message === 'Failed to fetch') {
            console.warn("[API] 请求被中止或页面重载");
        } else {
            console.error("[API] 同步用户数据失败:", e);

            if (!silent) {
                handleApiError(`数据同步失败: ${e.message}`);
            }
        }

        if (pendingRequest && pendingRequest.key === requestKey) {
            pendingRequest.reject(e);
            pendingRequest = null;
        }

        throw e;
    }

    if (pendingRequest && pendingRequest.key === requestKey) {
        pendingRequest.resolve();
        pendingRequest = null;
    }
}

export async function submitBindInviter() {
    const inviterId = document.getElementById('input_inviter_id')?.value.trim();
    if (!inviterId) return alert("请输入推荐码");

    const myCode = Math.random().toString(36).substring(2, 8).toUpperCase();

    const res = await postTransactionRecord(
        "绑定关系", 
        "0", 
        "INFO", 
        "bind_inviter", 
        { inviterId: inviterId, myInviteCode: myCode }
    );

    if (res.success) {
        alert("✅ 推荐人绑定成功");
    }
}

export function updateText(id, value) {
    const el = document.getElementById(id);
    if (!el) return; 

    const isNumberField = id.includes('Sales') || id.includes('Reward') || id.includes('totalValue') || 
                          id.includes('bal_') || id.includes('val_') || id.includes('price_') || 
                          id.includes('locked') || id.includes('daily') || id.includes('Count');

    if (value === undefined || value === null || value === "" || value === "NaN") {
        el.innerText = isNumberField ? "0.00" : "--";
        return;
    }

    if (isNumberField && !isNaN(value)) {
        let num = parseFloat(value);

        let decimals = id.includes('price_') ? 4 : (id.includes('Sales') || id.includes('Reward')) ? 0 : 2;
        el.innerText = num.toLocaleString('en-US', {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals
        });
    } else {

        el.innerText = value;

        if (id === 'miner_deadline') {
            applyClampBehavior(el, String(value));
        }
    }
}

function applyClampBehavior(el, rawValue) {

    el.classList.remove('fbs-clamp');
    el.onclick = null;
    el.title = '';

    const raw = String(rawValue ?? '');

    const firstLine = (raw.split('\n')[0] || '').trim();
    const hasMore = raw.includes('\n');
    el.innerText = firstLine;

    el.classList.add('fbs-clamp');

    requestAnimationFrame(() => {

        const visible = el.offsetWidth > 0 || el.offsetHeight > 0;
        const overflow = visible ? (el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight) : false;

        const needClamp = hasMore || overflow || firstLine.length > 14;
        if (!needClamp) {

            el.classList.remove('fbs-clamp');
            return;
        }
        el.title = hasMore ? raw : firstLine; 
        el.onclick = function (e) {
            e.stopPropagation();
            if (!window.showModal) return;

            const safe = raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
            window.showModal("m_term", `<div class="p-2 text-left break-words whitespace-pre-wrap text-sm font-bold text-slate-700 leading-relaxed">${safe}</div>`);
        };
    });
}

const IDENTITY_DIVIDEND_RATIO = { 'N1': 10, 'N2': 20, 'N3': 30, 'N4': 40 };

function getHoldingNry() {
    const balNry = parseFloat(window.userBalances?.NRY) || 0;
    const nryMyNry = parseFloat(window.nryShareholderData?.user?.myNry) || 0;
    const nryPending = parseFloat(window.nryMiningData?.user?.pending) || 0;
    const nryMyDividend = parseFloat(window.nryShareholderData?.user?.pendingDividend) || 0;
    const lpReward = parseFloat(window.lpStakeData?.user?.reward) || 0;
    return balNry + nryMyNry + nryPending + nryMyDividend + lpReward;
}

function updateHoldingValue() {
    const holdingEl = document.getElementById('holding_value');
    if (!holdingEl) return 0;
    const total = getHoldingNry();
    holdingEl.textContent = total.toLocaleString('en-US', {
        minimumFractionDigits: 6,
        maximumFractionDigits: 6
    }) + ' NRY';
    return total;
}

function renderIdentityWeight() {
    const identityEl = document.getElementById('identity_level');
    const weightBar = document.getElementById('weight_bar');
    const weightValue = document.getElementById('weight_value');
    const dividendRatioEl = document.getElementById('dividend_ratio_value');
    if (!identityEl || !weightBar || !weightValue) return;

    const nryUser = (window.nryMiningData && window.nryMiningData.user) || {};
    const identity = String(nryUser.identity || '').trim();
    const idMatch = identity.match(/N([1-4])/i);
    const idKey = idMatch ? ('N' + idMatch[1]) : '';

    if (idKey) {
        identityEl.innerText = idKey;
        identityEl.className = 'text-[10px] font-black px-3 py-1 rounded-full bg-gradient-to-r from-orange-400 to-orange-500 text-white shadow-sm';
    } else {
        identityEl.innerText = '--';
        identityEl.className = 'text-[10px] font-black px-3 py-1 rounded-full bg-slate-100 text-slate-400';
    }

    if (dividendRatioEl) {
        const ratio = IDENTITY_DIVIDEND_RATIO[idKey];
        dividendRatioEl.innerText = (ratio != null ? ratio : '--') + '%';
    }

    const holding = updateHoldingValue();
    const weightPct = holding <= 0 ? 0 : Math.min((holding / 1000000) * 100, 100);
    weightValue.innerText = weightPct.toFixed(2) + '%';
    weightBar.style.width = Math.min(weightPct, 100) + '%';
    if (weightPct > 0) {
        const opacity = 0.15 + (Math.min(weightPct, 100) / 100) * 0.85;
        weightBar.style.background = `rgba(124, 58, 237, ${opacity})`;
    } else {
        weightBar.style.background = '#e2e8f0';
    }
}

function renderTeamOverview() {
    const nryUser = (window.nryMiningData && window.nryMiningData.user) || {};
    updateText('team_directCount', nryUser.directCount || 0);
    updateText('team_directSales', Math.round(nryUser.directVolume || 0));
    updateText('team_totalCount', Math.round(nryUser.indirectVolume || 0));
    updateText('team_totalSales', Math.round(nryUser.teamVolume || 0));
    renderIdentityWeight();
}

window.API_BASE = API_BASE;
window.fetchUserData = fetchUserData;
window.postTransactionRecord = postTransactionRecord;
window.submitBindInviter = submitBindInviter;
window.updateText = updateText;

window.renderIdentityWeight = renderIdentityWeight;
window.renderTeamOverview = renderTeamOverview;

export async function refreshBalances() {
    const address = window.currentAddress || localStorage.getItem('fbs_address');

    const refreshBtn = document.querySelector('button[onclick="refreshBalances()"] img');
    if (refreshBtn) {
        refreshBtn.classList.add('animate-spin');
    }

    try {
        if (window.ncLoadMarket) window.ncLoadMarket();
        if (window.ncLoadKlines) window.ncLoadKlines();
        if (window.ncLoadPublicPrices) window.ncLoadPublicPrices();
        if (window.ncLoadAssetKlines) window.ncLoadAssetKlines();
        if (address) {
            await fetchUserData(address, { silent: true });
            if (window.refreshNryMining) window.refreshNryMining(address);
            if (window.refreshNryShareholder) window.refreshNryShareholder(address);
        }
        console.log("[Refresh] 全局数据刷新成功");
    } catch (error) {
        console.error("[Refresh] 全局刷新失败:", error);
        alert("刷新失败，请重试");
    } finally {
        if (refreshBtn) {
            setTimeout(() => refreshBtn.classList.remove('animate-spin'), 500);
        }
    }
}
window.refreshBalances = refreshBalances;
