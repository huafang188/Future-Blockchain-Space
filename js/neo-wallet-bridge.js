// js/neo-wallet-bridge.js
// NEO Wallet 内置浏览器 postMessage 桥。
// 钱包不会注入 window.ethereum，BSC 请求统一走 bscRequest，NEOC 走 connect/signMessage/requestTransfer。
const DEFAULT_TIMEOUT = 120000;
let sequence = 0;
const pending = new Map();

function walletError(payload) {
  const error = new Error(payload?.message || 'Wallet request failed');
  error.code = payload?.code || 'WALLET_ERROR';
  return error;
}

window.addEventListener('message', (event) => {
  if (event.source !== window.parent) return;
  const data = event.data;
  if (!data || data.type !== 'neoc:response') return;
  const waiter = pending.get(data.id);
  if (!waiter) return;
  window.clearTimeout(waiter.timer);
  pending.delete(data.id);
  if (data.ok) waiter.resolve(data.result);
  else waiter.reject(walletError(data.error));
});

export function neoWalletRequest(method, params = {}, timeoutMs = DEFAULT_TIMEOUT) {
  if (window.parent === window) {
    return Promise.reject(Object.assign(new Error('Only available inside NEO Wallet'), { code: 'NOT_IN_WALLET' }));
  }
  const id = `fbs-${Date.now()}-${++sequence}`;
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      pending.delete(id);
      reject(Object.assign(new Error('NEO Wallet request timed out'), { code: 'TIMEOUT' }));
    }, timeoutMs);
    pending.set(id, { resolve, reject, timer });
    window.parent.postMessage({ type: 'neoc:request', id, method, params }, '*');
  });
}

let detectPromise = null;
export function detectNeoWallet() {
  if (!detectPromise) {
    detectPromise = (async () => {
      try {
        const info = await neoWalletRequest('ping', {}, 1000);
        window.__NEO_WALLET_INFO__ = info;
        return info;
      } catch {
        window.__NEO_WALLET_INFO__ = null;
        return null;
      }
    })();
  }
  return detectPromise;
}

export function getNeoWalletInfo() {
  return window.__NEO_WALLET_INFO__ || null;
}

export function createNeoWalletBscProvider() {
  const handlers = new Map();
  const provider = {
    isNeoWallet: true,
    async request({ method, params = [] }) {
      return neoWalletRequest('bscRequest', { method, params });
    },
    async enable() {
      return provider.request({ method: 'eth_requestAccounts', params: [] });
    },
    on(event, handler) {
      if (!handlers.has(event)) handlers.set(event, new Set());
      handlers.get(event).add(handler);
    },
    removeListener(event, handler) {
      handlers.get(event)?.delete(handler);
    },
    // 兼容部分旧代码；钱包目前不会主动发事件。
    removeAllListeners(event) {
      if (event) handlers.delete(event);
      else handlers.clear();
    },
  };
  return provider;
}

export async function connectNeoWallet() {
  const result = await neoWalletRequest('connect', {});
  return result.address;
}

export function signNeoWalletMessage(message) {
  return neoWalletRequest('signMessage', { message });
}

export function requestNeoWalletTransfer(params) {
  return neoWalletRequest('requestTransfer', params);
}

export async function revokeNeoWalletBsc() {
  try {
    await neoWalletRequest('bscRequest', { method: 'wallet_revokePermissions', params: [] });
  } catch {
    // 未连接或钱包不可用时忽略。
  }
}