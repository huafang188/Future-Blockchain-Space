
import { detectNeoWallet, createNeoWalletBscProvider, connectNeoWallet, signNeoWalletMessage, revokeNeoWalletBsc, getNeoWalletInfo } from './neo-wallet-bridge.js';
import { setCurrentChain, API_BASE } from './config.js';

// 页面加载时异步探测 NEO Wallet（不阻塞首屏）；connectWallet 内也会 await 一次以复用缓存结果。
detectNeoWallet();

// ===== neo 地址编解码（0x 地址 <-> neo 开头地址，base58 可逆编码，纯字节实现，不依赖 BigInt） =====
const BASE58_CHARS = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const BASE58_MAP = {};
for (let i = 0; i < BASE58_CHARS.length; i++) BASE58_MAP[BASE58_CHARS[i]] = i;

function bytesToBase58(bytes) {
    const digits = [0];
    for (let i = 0; i < bytes.length; i++) {
        let carry = bytes[i];
        for (let j = 0; j < digits.length; j++) {
            carry += digits[j] << 8;
            digits[j] = carry % 58;
            carry = (carry / 58) | 0;
        }
        while (carry > 0) {
            digits.push(carry % 58);
            carry = (carry / 58) | 0;
        }
    }
    let out = '';
    for (let k = 0; k < bytes.length && bytes[k] === 0; k++) out += '1';
    for (let m = digits.length - 1; m >= 0; m--) out += BASE58_CHARS[digits[m]];
    return out;
}

function base58ToBytes(str) {
    const bytes = [0];
    for (let i = 0; i < str.length; i++) {
        const val = BASE58_MAP[str[i]];
        if (val === undefined) return null;
        let carry = val;
        for (let j = 0; j < bytes.length; j++) {
            carry += bytes[j] * 58;
            bytes[j] = carry & 0xff;
            carry = carry >> 8;
        }
        while (carry > 0) {
            bytes.push(carry & 0xff);
            carry = carry >> 8;
        }
    }
    for (let k = 0; k < str.length && str[k] === '1'; k++) bytes.push(0);
    bytes.reverse();
    return bytes;
}

export function encodeNeoAddress(addr) {
    const hex = String(addr || '').trim().toLowerCase().replace(/^0x/, '');
    if (!/^[0-9a-f]{40}$/.test(hex)) return '';
    const bytes = [];
    for (let i = 0; i < 40; i += 2) bytes.push(parseInt(hex.substr(i, 2), 16));
    return 'NEO' + bytesToBase58(bytes);
}

export function decodeNeoAddress(neoAddr) {
    const s = String(neoAddr || '').trim();
    if (!s.toLowerCase().startsWith('neo')) return '';
    const body = s.slice(3);
    if (!body || !/^[1-9A-HJ-NP-Za-km-z]+$/.test(body)) return '';
    const bytes = base58ToBytes(body);
    if (!bytes || bytes.length !== 20) return '';
    let hex = '';
    for (let i = 0; i < bytes.length; i++) {
        hex += ('0' + bytes[i].toString(16)).slice(-2);
    }
    return '0x' + hex;
}

// 校验原生 NEO 地址格式（大写 NEO 前缀 + 合法 base58 主体），与后端 isValidNeoAddress 保持一致
export function isValidNeoAddress(addr) {
    const s = String(addr || '').trim();
    if (!s.startsWith('NEO')) return false;
    const body = s.slice(3);
    if (!body || body.length < 20 || body.length > 44) return false;
    return /^[1-9A-HJ-NP-Za-km-z]+$/.test(body);
}

window.encodeNeoAddress = encodeNeoAddress;
window.decodeNeoAddress = decodeNeoAddress;
window.isValidNeoAddress = isValidNeoAddress;

export function mountWalletClickHandler() {

    let isProcessing = false;

    function handleWalletClick() {
        console.log("[Wallet] 按钮点击");

        if (isProcessing) {
            console.log("[Wallet] 正在处理中，忽略重复点击");
            return;
        }

        const savedAddr = localStorage.getItem('fbs_address');

        if (savedAddr) {

            isProcessing = true;
            try {
                logout();
            } finally {

                isProcessing = false;
            }
        } else {

            isProcessing = true;

            const unlock = () => { isProcessing = false; };
            const p = connectWallet();
            if (p && typeof p.then === 'function') {
                p.then(unlock, unlock);
            } else {
                isProcessing = false;
            }
        }
    }

    window.handleWalletClick = handleWalletClick;

    function bindTouchFeedback() {
        const walletBtn = document.getElementById('walletAddr');
        if (walletBtn && !walletBtn.dataset.touchBound) {
            walletBtn.dataset.touchBound = '1';
            walletBtn.addEventListener('touchstart', function() {
                this.style.transform = 'scale(0.95)';
            }, { passive: true });
            walletBtn.addEventListener('touchend', function() {
                this.style.transform = 'scale(1)';
            }, { passive: true });
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bindTouchFeedback);
    } else {
        bindTouchFeedback();
    }
}

function getEVMProvider() {

    // NEO Wallet 内、当前链为 BSC 时，优先使用桥 Provider（钱包不会注入 window.ethereum）。
    if (window.__NEO_WALLET_INFO__ && (localStorage.getItem('fbs_chain') || 'BSC') === 'BSC') {
        const info = window.__NEO_WALLET_INFO__;
        if (!window.__neoWalletBscProvider && info.chains && info.chains.includes('bsc')) {
            window.__neoWalletBscProvider = createNeoWalletBscProvider();
        }
        if (window.__neoWalletBscProvider) return window.__neoWalletBscProvider;
    }

    try {
        if (window.ethereum && typeof window.ethereum.request === 'function') {
            return window.ethereum;
        }
    } catch (e) {  }

    try {
        if (window.bitkeep) {
            try {
                if (window.bitkeep.ethereum && typeof window.bitkeep.ethereum.request === 'function') {
                    return window.bitkeep.ethereum;
                }
            } catch (e) {  }

            if (typeof window.bitkeep.request === 'function') return window.bitkeep;
            if (typeof window.bitkeep.send === 'function') return window.bitkeep;
            return window.bitkeep;
        }
    } catch (e) {  }

    try {
        if (window.tokenpocket) {
            try {
                if (window.tokenpocket.ethereum && typeof window.tokenpocket.ethereum.request === 'function') {
                    return window.tokenpocket.ethereum;
                }
            } catch (e) {  }

            if (typeof window.tokenpocket.request === 'function') return window.tokenpocket;
            if (typeof window.tokenpocket.toEthereum === 'function') {
                return window.tokenpocket.toEthereum();
            }
            return window.tokenpocket;
        }
    } catch (e) {  }

    try {
        if (window.ethereum && window.ethereum.isMetaMask) {
            return window.ethereum;
        }
    } catch (e) {  }

    try {
        if (window.trustwallet) {
            try {
                if (window.trustwallet.ethereum && typeof window.trustwallet.ethereum.request === 'function') {
                    return window.trustwallet.ethereum;
                }
            } catch (e) {  }
            if (typeof window.trustwallet.request === 'function') return window.trustwallet;
            return window.trustwallet;
        }
    } catch (e) {  }

    try {
        if (window.okxwallet) {
            try {
                if (window.okxwallet.ethereum && typeof window.okxwallet.ethereum.request === 'function') {
                    return window.okxwallet.ethereum;
                }
            } catch (e) {  }
            if (typeof window.okxwallet.request === 'function') return window.okxwallet;
            return window.okxwallet;
        }
    } catch (e) {  }

    try {
        if (window.tp) {
            try {
                if (window.tp.ethereum && typeof window.tp.ethereum.request === 'function') {
                    return window.tp.ethereum;
                }
            } catch (e) {  }
            if (typeof window.tp.request === 'function') return window.tp;
            return window.tp;
        }
    } catch (e) {  }

    try {
        if (window.ethereum && (typeof window.ethereum.request === 'function' || typeof window.ethereum.send === 'function')) {
            return window.ethereum;
        }
    } catch (e) {  }

    return null;
}

async function getEVMProviderWithRetry(maxRetries, delayMs) {
    maxRetries = maxRetries || 8;
    delayMs = delayMs || 1500;

    let provider = getEVMProvider();
    if (provider) return provider;

    for (let i = 0; i < maxRetries; i++) {
        const currentDelay = delayMs * Math.pow(1.2, i);
        console.log('[Wallet] Provider 未就绪，等待 ' + Math.round(currentDelay) + 'ms 后重试 (' + (i + 1) + '/' + maxRetries + ')');
        await new Promise(function(resolve) { setTimeout(resolve, currentDelay); });
        provider = getEVMProvider();
        if (provider) return provider;
    }

    return null;
}

export function detectWalletEnv() {
    if (window.__NEO_WALLET_INFO__) return 'neowallet';
    if (window.bitkeep && window.bitkeep.ethereum) return 'bitget';
    if (window.tokenpocket && window.tokenpocket.ethereum) return 'tokenpocket';
    if (window.ethereum) return 'evm';
    return 'none';
}

export async function connectWallet() {
    return await connectWithChainSelection();
}

function getCurrentChain() {
    return localStorage.getItem('fbs_chain') || 'BSC';
}

async function connectWithChainSelection() {
    await detectNeoWallet();
    if (typeof window.showModal === 'function') {
        showChainSelector();
    } else {
        await connectBsc();
    }
}

function showChainSelector() {
    const html = `
        <div class="flex flex-col gap-3">
            <p class="text-center text-xs text-slate-500 mb-1" data-i18n="choose_chain">请选择要连接的网络</p>
            <button type="button" onclick="window.__fbsConnectChain('BSC')"
                class="w-full flex items-center justify-between px-4 py-3 rounded-2xl border border-amber-200 bg-amber-50 text-amber-700 font-black text-sm transition-transform active:scale-95">
                <span>BSC</span><span class="text-[10px] font-bold text-amber-500">BNB Smart Chain</span>
            </button>
            <button type="button" onclick="window.__fbsConnectChain('NEOC')"
                class="w-full flex items-center justify-between px-4 py-3 rounded-2xl border border-emerald-200 bg-emerald-50 text-emerald-700 font-black text-sm transition-transform active:scale-95">
                <span>NEOC</span><span class="text-[10px] font-bold text-emerald-500">New Energy Ore Chain</span>
            </button>
        </div>`;
    window.__fbsConnectChain = function(chain) {
        if (typeof window.closeModal === 'function') window.closeModal();
        if (chain === 'NEOC') connectNeo();
        else connectBsc();
    };
    window.showModal('connect', html);
}

async function connectBsc() {
    await detectNeoWallet();
    if (window.__NEO_WALLET_INFO__) {
        await connectBscWithBridge();
    } else {
        await connectEVMWallet();
    }
}

async function connectBscWithBridge() {
    const provider = getEVMProvider();
    if (!provider) {
        alert("无法连接 BSC 桥，请确认 NEO Wallet 已解锁并已绑定 BSC 账户");
        return;
    }
    try {
        let accounts = null;
        try {
            accounts = await provider.request({ method: 'eth_requestAccounts' });
        } catch (e) {
            if (e && e.code === 'NO_BSC_ACCOUNT') {
                alert('请在 NEO Wallet 中切换到已绑定 BSC 的账户后再连接');
                return;
            }
            throw e;
        }

        const address = accounts && accounts[0];
        if (!address) {
            alert("无法获取钱包账户，请检查钱包授权设置");
            return;
        }

        const msg = 'FBS Login\nAddress: ' + address + '\nTime: ' + Date.now();
        const hexMsg = '0x' + Array.from(new TextEncoder().encode(msg)).map(function(b) { return b.toString(16).padStart(2, '0'); }).join('');

        await provider.request({ method: 'personal_sign', params: [hexMsg, address] });

        localStorage.setItem('fbs_address', address);
        localStorage.setItem('fbs_chain', 'BSC');
        localStorage.setItem('user_logout_manual', 'false');
        setCurrentChain('BSC');

        console.log('[Wallet] BSC 桥连接成功:', address);
        finishLogin();
    } catch (e) {
        handleConnectError(e);
    }
}

async function connectNeo() {
    const info = await detectNeoWallet();
    if (!info) {
        alert('请使用 NEO Wallet 打开本页面');
        return;
    }
    try {
        const address = await connectNeoWallet();
        if (!address) {
            alert("无法获取 NEOC 地址，请检查钱包状态");
            return;
        }

        // 1) 后端签发一次性 nonce（Cache API 5 分钟有效）
        const nonceUrl = API_BASE.replace(/\/api\/user$/, '/api/wallet/nonce');
        const nonceRes = await fetch(`${nonceUrl}?address=${encodeURIComponent(address)}`);
        const nonceData = await nonceRes.json().catch(() => ({}));
        if (!nonceData.success || !nonceData.nonce) {
            alert("获取登录验证失败，请重试");
            return;
        }
        const nonce = nonceData.nonce;
        const expiresAt = nonceData.expiresAt;

        // 2) 组装登录消息并 signMessage（不要加钱包保留前缀；后端对 message 做单次 SHA-256 后验签）
        const message = 'www.neoneo.ink login\nAddress: ' + address + '\nNonce: ' + nonce + '\nExpires: ' + expiresAt;
        let signature = await signNeoWalletMessage(message);
        if (signature && typeof signature === 'object') signature = signature.signature || signature.result || '';
        signature = String(signature || '').replace(/^0x/, '');

        // 3) 验签并签发 session（2 小时有效）
        const verifyUrl = API_BASE.replace(/\/api\/user$/, '/api/wallet/verify');
        const verifyRes = await fetch(verifyUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                address: address,
                nonce: nonce,
                signature: signature,
                message: message,
                turnstileToken: window.getTurnstileToken ? window.getTurnstileToken() : ""
            })
        });
        const verifyData = await verifyRes.json().catch(() => ({}));
        if (!verifyData.success || !verifyData.sessionToken) {
            alert("钱包验证失败：" + (verifyData.msg || "请重试"));
            return;
        }

        localStorage.setItem('fbs_address', address);
        localStorage.setItem('fbs_chain', 'NEOC');
        localStorage.setItem('fbs_neo_session', verifyData.sessionToken);
        localStorage.setItem('user_logout_manual', 'false');
        setCurrentChain('NEOC');
        console.log('[Wallet] NEOC 连接成功:', address);
        finishLogin();
    } catch (e) {
        handleConnectError(e);
    }
}

function handleConnectError(e) {
    console.error('[Wallet] 连接取消或失败:', e);
    if (e.code === 4001 || e.code === 'ACTION_REJECTED' || e.code === 'USER_REJECTED') {
        alert('您已取消签名授权');
    } else if (e.code === 'NO_BSC_ACCOUNT') {
        alert('请在 NEO Wallet 中切换到已绑定 BSC 的账户后再连接');
    } else if (e.message && e.message.includes('rejected')) {
        alert('您已取消授权');
    } else {
        alert('连接失败，请检查钱包状态\n\n错误信息: ' + (e.message || e.toString()));
    }
}

async function connectEVMWallet() {
    const provider = await getEVMProviderWithRetry(8, 1500);
    if (!provider) {
        alert("请在Bitget钱包内置浏览器中打开（电脑用户请在Chrome商店中安装Bitget钱包插件）");
        return;
    }

    try {
        var accounts = null;
        var address = null;

        const methods = ['eth_requestAccounts', 'eth_accounts'];
        for (var i = 0; i < methods.length; i++) {
            try {
                accounts = await provider.request({ method: methods[i] });
                if (accounts && accounts.length > 0) {
                    address = accounts[0];
                    break;
                }
            } catch (e) {
                console.log('[Wallet] ' + methods[i] + ' 失败:', e.message);
            }
        }

        if (!address && typeof provider.enable === 'function') {
            try {
                accounts = await provider.enable();
                if (accounts && accounts.length > 0) {
                    address = accounts[0];
                }
            } catch (e) {
                console.log('[Wallet] provider.enable() 失败:', e.message);
            }
        }

        if (!address) {
            alert("无法获取钱包账户，请检查钱包授权设置");
            return;
        }

        var msg = 'FBS Login\nAddress: ' + address + '\nTime: ' + Date.now();
        var hexMsg = '0x' + Array.from(new TextEncoder().encode(msg)).map(function(b) { return b.toString(16).padStart(2, '0'); }).join('');

        const signMethods = [
            { method: 'personal_sign', params: [hexMsg, address] }
        ];

        var signed = false;
        for (var i = 0; i < signMethods.length; i++) {
            try {
                await provider.request(signMethods[i]);
                signed = true;
                break;
            } catch (e) {
                console.log('[Wallet] ' + signMethods[i].method + ' 失败:', e.message);
            }
        }

        if (!signed) {
            console.warn('[Wallet] 所有签名方法均失败，取消连接');
            alert('连接失败：未完成钱包签名授权\n\n请重新连接，并在钱包弹窗中确认签名');
            return;
        }

        localStorage.setItem('fbs_address', address);
        localStorage.setItem('fbs_chain', 'BSC');
        localStorage.setItem('user_logout_manual', 'false');
        setCurrentChain('BSC');

        console.log('[Wallet] EVM 连接成功:', address);

        finishLogin();

    } catch (e) {
        handleConnectError(e);
    }
}

export function finishLogin() {
    const addr = localStorage.getItem('fbs_address');

    updateWalletUI(addr);

    if (typeof window.fetchUserData === 'function') {
        window.fetchUserData(addr);
    }

    if (typeof window.closeModal === 'function') {
        window.closeModal();
    }
}

export function updateWalletUI(addr) {
    const el = document.getElementById('walletAddr');
    if (el) {
        const chain = localStorage.getItem('fbs_chain') || 'BSC';
        let displayAddr = addr;
        if (chain !== 'NEOC') {
            displayAddr = encodeNeoAddress(addr) || addr;
        }
        const short = displayAddr.slice(0, 6) + '...' + displayAddr.slice(-4);
        el.innerText = chain + ' ' + short;
        el.removeAttribute('data-i18n');
        el.className = "cursor-pointer font-black bg-emerald-50 text-emerald-600 px-4 py-2 rounded-full text-[10px] border border-emerald-100 mb-4 inline-block transition-transform active:scale-95 focus:outline-none";
    }
}

export function resetWalletUI() {
    const el = document.getElementById('walletAddr');
    if (el) {
        el.innerText = '连接钱包';
        el.setAttribute('data-i18n', 'connect');
        el.className = "cursor-pointer font-black bg-purple-50 text-purple-600 px-4 py-2 rounded-full text-[10px] border border-purple-100 mb-4 inline-block transition-transform active:scale-95 focus:outline-none";

        if (window.i18nRender) {
            const savedLang = localStorage.getItem('fbs_lang') || 'zh-CN';
            window.i18nRender(savedLang);
        }
    }
}

const registeredListeners = [];
let listenersMounted = false;

export function logout(showConfirm) {
    if (showConfirm === undefined) showConfirm = true;

    if (showConfirm && !confirm("确定要退出登录吗？")) {
        return;
    }

    const prevChain = localStorage.getItem('fbs_chain');

    localStorage.removeItem('fbs_address');
    localStorage.removeItem('fbs_chain');
    localStorage.removeItem('fbs_neo_session');
    localStorage.removeItem('user_logout_manual');
    setCurrentChain('BSC');

    if (prevChain === 'BSC' && window.__NEO_WALLET_INFO__) {
        revokeNeoWalletBsc();
    }

    if (window.userBalances) window.userBalances = {};
    if (window.lastFetchedData) window.lastFetchedData = null;
    if (window.currentUserInfo) window.currentUserInfo = null;

    if (typeof window.renderHistory === 'function') window.renderHistory([]);

    if (typeof window.renderTokenList === 'function') window.renderTokenList({});

    const teamFields = ['team_directCount', 'team_directSales', 'team_totalCount', 'team_totalSales', 'team_totalReward'];
    teamFields.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.innerText = '0';
    });

    const minerFields = ['miner_count', 'miner_running', 'miner_daily', 'miner_deadline', 'miner_locked'];
    minerFields.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.innerText = '0';
    });

    const identityEl = document.getElementById('identity_level');
    if (identityEl) {
        identityEl.innerText = '--';
        identityEl.className = 'text-[10px] font-black px-3 py-1 rounded-full bg-slate-100 text-slate-400';
    }
    const weightBar = document.getElementById('weight_bar');
    if (weightBar) {
        weightBar.style.width = '0%';
        weightBar.style.background = '#e2e8f0';
    }
    const weightValue = document.getElementById('weight_value');
    if (weightValue) weightValue.innerText = '0%';
    const holdingValue = document.getElementById('holding_value');
    if (holdingValue) holdingValue.innerText = '0.000000 NRY';
    const dividendRatioEl = document.getElementById('dividend_ratio_value');
    if (dividendRatioEl) dividendRatioEl.innerText = '--%';

    const provider = getEVMProvider();
    if (provider) {
        registeredListeners.forEach(({ event, handler }) => {
            try {
                provider.removeListener(event, handler);
                console.log('[Wallet] 移除事件监听器:', event);
            } catch (e) {
                console.log('[Wallet] 移除监听器失败:', e.message);
            }
        });
        registeredListeners.length = 0;
    }

    listenersMounted = false;

    if (typeof window.syncWalletUI === 'function') {
        window.syncWalletUI();
    } else {
        resetWalletUI();
    }
}

export function getCurrentAddress() {
    return localStorage.getItem('fbs_address');
}

export function syncWalletUI() {
    const addr = localStorage.getItem('fbs_address');
    if (addr) {
        updateWalletUI(addr);

        if (typeof window.fetchUserData === 'function') {
            window.fetchUserData(addr);
        }
    } else {

        if (window.userBalances) window.userBalances = {};
        if (window.lastFetchedData) window.lastFetchedData = null;
        if (window.currentUserInfo) window.currentUserInfo = null;

        if (typeof window.renderHistory === 'function') window.renderHistory([]);

        if (typeof window.renderTokenList === 'function') window.renderTokenList({});

        resetWalletUI();
    }
}

export function setCurrentAddress(addr) {
    localStorage.setItem('fbs_address', addr);
}

export function mountAccountChangeListener() {
    const chain = window.currentChain || 'BSC';
    if (chain !== 'BSC') {
        console.log(`[Wallet] 当前链 ${chain} 不支持账户变化监听`);
        return;
    }

    const provider = getEVMProvider();
    if (!provider) return;

    if (listenersMounted) {
        console.log("[Wallet] 监听器已挂载，跳过重复注册");
        return;
    }
    listenersMounted = true;

    console.log("[Wallet] 挂载 EVM 账户变化监听器");

    const accountsChangedHandler = async (accounts) => {
        console.log("[Wallet] 检测到账户变化:", accounts);

        const storedAddress = localStorage.getItem('fbs_address');

        if (!accounts || accounts.length === 0) {
            console.log("[Wallet] 钱包已锁定或无账户");
            resetWalletUI();
            return;
        }

        const newAddress = accounts[0];

        if (newAddress !== storedAddress) {
            console.log("[Wallet] 钱包地址变化，重置登录状态");
            logout(false);
        }
    };

    const chainChangedHandler = (chainId) => {
        console.log("[Wallet] EVM 网络变更:", chainId);

        const storedChain = localStorage.getItem('fbs_chain');
        if (storedChain === 'BSC') {

            localStorage.removeItem('fbs_address');
            localStorage.removeItem('fbs_chain');
            localStorage.setItem('user_logout_manual', 'true');

            if (window.userBalances) window.userBalances = {};
            if (window.lastFetchedData) window.lastFetchedData = null;
            if (window.currentUserInfo) window.currentUserInfo = null;

            if (typeof window.syncWalletUI === 'function') window.syncWalletUI();

            setTimeout(() => {
                alert('检测到钱包网络已切换，请重新连接钱包');
            }, 300);
        }
    };

    provider.on('accountsChanged', accountsChangedHandler);
    provider.on('chainChanged', chainChangedHandler);

    registeredListeners.push(
        { event: 'accountsChanged', handler: accountsChangedHandler },
        { event: 'chainChanged', handler: chainChangedHandler }
    );
}
