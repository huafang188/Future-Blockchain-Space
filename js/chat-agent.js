
(function () {
    'use strict';

    const STORAGE_KEY = 'fbs_agent_history';
    const API_URL = 'https://api.neoneo.ink/api/chat';
    const MAX_HISTORY = 20;

    const SYSTEM_PROMPT = [
        '你是「NEO AI」，NEO AI 算力矩阵生态的官方智能助手。请用与用户相同的语言友好回答，回答简洁、结构清晰，可用条目列举。',
        '',
        'NEO AI 算力矩阵是一个「区块链 + AI 算力」生态平台，主要功能模块：',
        '- 首页：行情、公告、核心数据与快捷入口。',
        '- 算力市场（market）：矿机与算力产品选购、投资。',
        '- 机房设备（device）：3D 服务器机柜在线选购，覆盖从单卡工作站到 48U 超算集群的多档预算，支持加入选购清单并提交订单需求。',
        '- NEO 公链（chain）：独立的区块链浏览器（explorer.html）。',
        '- 学院（academy）：NEO 相关知识科普与教程。',
        '- 交易（trade）：行情与交易数据。',
        '- 生态（mine）：质押挖矿（NRY/NUSD）、LP 质押、团队业绩、股东分红。',
        '- 钱包（user）：余额、提现、兑换、绑定推荐人、资产管理。',
        '',
        '平台币种：NEO、NEX、NET、NEA、NRY、NCL、NUSD、NEOC；NUSD 为站内稳定等值单位，NRY 为生态通证。',
        '质押/挖矿核心规则：算力 = 质押价值 × 2；每日释放 = 算力 × 1%（按当日价格折算）；直推/间推有推荐奖励；NRY 提取会扣除一定手续费。',
        '',
        '回答要求：',
        '- 若用户询问某功能如何操作，给出清晰步骤，并尽量附上可跳转动作。',
        '- 引导跳转时，使用如下格式输出（一行一个，标签简短）：',
        '  [[page:home|返回首页]] [[page:market|算力市场]] [[page:device|机房设备]] [[page:trade|交易]] [[page:mine|生态质押]] [[page:user|钱包]] [[page:academy|学院]]',
        '- 不要编造不存在的功能或收益承诺；涉及实时余额、算力、质押等，请结合下文「当前用户数据」作答。'
    ].join('\n');

    function buildUserContext() {
        var parts = [];
        var addr = window.currentAddress || (typeof localStorage !== 'undefined' && localStorage.getItem('fbs_address'));
        if (addr) parts.push('钱包地址 ' + addr);

        var b = window.userBalances || {};
        var balKeys = ['NEO', 'NEX', 'NET', 'NEA', 'NRY', 'NCL', 'NUSD', 'NEOC', 'USDT'];
        var balArr = [];
        balKeys.forEach(function (k) {
            var v = b[k];
            if (v !== null && v !== undefined && v !== '') balArr.push(k + '=' + v);
        });
        if (balArr.length) parts.push('账户余额 ' + balArr.join(', '));

        var info = window.currentUserInfo || {};
        if (info.inviteCode) parts.push('推荐码 ' + info.inviteCode);
        if (info.inviter && info.inviter !== '---') parts.push('推荐人 ' + info.inviter);
        if (info.team) parts.push('团队 ' + info.team);

        var mu = (window.nryMiningData && window.nryMiningData.user) || {};
        var mp = [];
        if (mu.identity) mp.push('等级 ' + mu.identity);
        if (mu.stake !== null && mu.stake !== undefined && mu.stake !== '') mp.push('质押 ' + mu.stake + ' NUSD');
        if (mu.hashrate !== null && mu.hashrate !== undefined && mu.hashrate !== '') mp.push('算力 ' + mu.hashrate + ' NUSD');
        if (mu.income !== null && mu.income !== undefined && mu.income !== '') mp.push('累计收益 ' + mu.income + ' NUSD');
        if (mu.pending !== null && mu.pending !== undefined && mu.pending !== '') mp.push('待领取 ' + mu.pending + ' NRY');
        if (mp.length) parts.push('质押挖矿 ' + mp.join(', '));

        if (!parts.length) return '';
        return '【当前用户数据】' + parts.join('；') + '。';
    }

    let isResponding = false;

    function loadHistory() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            return raw ? JSON.parse(raw) : [];
        } catch (e) {
            return [];
        }
    }

    function saveHistory(history) {
        try {

            const trimmed = history.slice(-MAX_HISTORY * 2);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
        } catch (e) {  }
    }

    function escapeHtml(s) {
        return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }
    function inlineMd(s) {
        return s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    }
    function formatAgentText(text) {
        const safe = escapeHtml(text || '');
        return safe.split('\n').map(function (line) {
            const t = line.trim();
            if (/^(-{3,}|\*{3,}|_{3,})$/.test(t)) return '<div class="fbs-md-hr"></div>';
            let m;
            if ((m = t.match(/^#{1,6}\s*(.*)$/))) return '<div class="fbs-md-h">' + inlineMd(m[1]) + '</div>';
            if ((m = t.match(/^[-*]\s+(.*)$/))) return '<div class="fbs-md-li">• ' + inlineMd(m[1]) + '</div>';
            return '<div>' + inlineMd(line) + '</div>';
        }).join('');
    }

    const VALID_PAGES = ['home', 'agent', 'trade', 'mine', 'user', 'academy', 'market', 'device'];

    function renderRichText(text) {
        const actions = [];
        const withPlaceholders = String(text).replace(/\[\[page:([a-zA-Z_-]+)\|([^\]]+)\]\]/g, function (m, page, label) {
            if (VALID_PAGES.indexOf(page) === -1) return m;
            actions.push({ page: page, label: label });
            return '\u0000' + (actions.length - 1) + '\u0000';
        });
        let html = formatAgentText(withPlaceholders);
        for (let i = 0; i < actions.length; i++) {
            const a = actions[i];
            const btn = '<button type="button" class="fbs-action-btn" onclick="window.switchPage(\'' + a.page + '\')">' +
                escapeHtml(a.label) + '<i class="fas fa-chevron-right"></i></button>';
            html = html.split('\u0000' + i + '\u0000').join(btn);
        }
        return html;
    }

    function renderMessage(role, content, opts) {
        opts = opts || {};
        const container = document.getElementById('agentMessages');
        if (!container) return null;

        const msg = document.createElement('div');
        msg.className = 'fbs-msg fbs-msg--' + role;
        if (opts.welcome) msg.classList.add('fbs-msg--welcome');
        if (opts.error) msg.classList.add('fbs-msg--error');
        if (opts.id) msg.id = opts.id;

        const avatar = document.createElement('div');
        avatar.className = 'fbs-msg-avatar';
        avatar.innerHTML = role === 'ai'
            ? '<i class="fas fa-robot"></i>'
            : '<i class="fas fa-user"></i>';

        const bubble = document.createElement('div');
        bubble.className = 'fbs-msg-bubble';
        if (role === 'ai') {
            bubble.innerHTML = renderRichText(content);
        } else {
            bubble.textContent = content || '';
        }

        msg.appendChild(avatar);
        msg.appendChild(bubble);
        container.appendChild(msg);
        container.scrollTop = container.scrollHeight;
        return bubble;
    }

    function renderTypingIndicator() {
        const container = document.getElementById('agentMessages');
        if (!container) return null;

        const msg = document.createElement('div');
        msg.className = 'fbs-msg fbs-msg--ai';
        msg.id = 'typing-indicator';

        const avatar = document.createElement('div');
        avatar.className = 'fbs-msg-avatar';
        avatar.innerHTML = '<i class="fas fa-robot"></i>';

        const bubble = document.createElement('div');
        bubble.className = 'fbs-msg-bubble';
        bubble.innerHTML = '<div class="fbs-typing-dots"><span></span><span></span><span></span></div>';

        msg.appendChild(avatar);
        msg.appendChild(bubble);
        container.appendChild(msg);
        container.scrollTop = container.scrollHeight;
        return msg;
    }

    function removeTypingIndicator() {
        const el = document.getElementById('typing-indicator');
        if (el) el.remove();
    }

    function showWelcomeIfEmpty() {
        const container = document.getElementById('agentMessages');
        if (!container || container.children.length > 0) return;

        const welcomeText = (window.i18n && window.i18n('agent_welcome'))
            || '你好！我是 NEO AI 助手。可以问我关于 NCL、挖矿、AI 战略等问题。';
        renderMessage('ai', welcomeText, { welcome: true });
    }

    async function sendUserMessage(text) {
        if (isResponding) return;
        text = (text || '').trim();
        if (!text) return;

        const history = loadHistory();
        history.push({ role: 'user', content: text });

        renderMessage('user', text);
        saveHistory(history);

        const input = document.getElementById('agentInput');
        if (input) {
            input.value = '';
            autoResizeAgentInput(input);
        }

        setResponding(true);
        renderTypingIndicator();

        try {
            const replyText = await streamChat(history);
            removeTypingIndicator();

            if (replyText !== null) {
                renderMessage('ai', replyText);
                history.push({ role: 'ai', content: replyText });
                saveHistory(history);
            }
        } catch (err) {
            removeTypingIndicator();
            const errText = (window.i18n && window.i18n('agent_error'))
                || '抱歉，发生错误，请稍后重试。';
            renderMessage('ai', errText, { error: true });
            console.error('[Agent] stream error:', err);
        } finally {
            setResponding(false);
        }
    }

    function setResponding(val) {
        isResponding = val;
        const btn = document.getElementById('agentSendBtn');
        if (btn) btn.disabled = val;
    }

    async function streamChat(history) {
        const lang = (localStorage.getItem('fbs_lang') || 'zh-CN').split('-')[0];
        const messages = [{ role: 'system', content: SYSTEM_PROMPT }];
        const ctx = buildUserContext();
        if (ctx) messages.push({ role: 'system', content: ctx });
        for (let i = Math.max(0, history.length - 12); i < history.length; i++) messages.push(history[i]);

        const resp = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                messages: messages,
                lang: lang
            })
        });

        if (!resp.ok) {
            const errData = await resp.json().catch(() => ({}));
            throw new Error(errData.msg || ('HTTP ' + resp.status));
        }

        const contentType = resp.headers.get('content-type') || '';
        if (!contentType.includes('text/event-stream')) {

            const data = await resp.json();
            return data.response || data.msg || '';
        }

        const reader = resp.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let buffer = '';
        let fullText = '';

        const container = document.getElementById('agentMessages');
        const liveMsg = document.createElement('div');
        liveMsg.className = 'fbs-msg fbs-msg--ai';
        const liveAvatar = document.createElement('div');
        liveAvatar.className = 'fbs-msg-avatar';
        liveAvatar.innerHTML = '<i class="fas fa-robot"></i>';
        const liveBubble = document.createElement('div');
        liveBubble.className = 'fbs-msg-bubble';
        liveMsg.appendChild(liveAvatar);
        liveMsg.appendChild(liveBubble);
        container.appendChild(liveMsg);

        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });

            const lines = buffer.split('\n');
            buffer = lines.pop() || '';

            for (const line of lines) {
                const trimmedLine = line.trim();
                if (!trimmedLine.startsWith('data:')) continue;
                const data = trimmedLine.slice(5).trim();
                if (!data || data === '[DONE]') continue;
                let obj;
                try { obj = JSON.parse(data); } catch (e) { continue; }
                if (obj.error) {
                    liveMsg.remove();
                    throw new Error(obj.error);
                }
                const token = obj.token || obj.response || '';
                if (token) {
                    fullText += token;
                    liveBubble.textContent = fullText;
                    container.scrollTop = container.scrollHeight;
                }
            }
        }

        liveMsg.remove();

        return fullText || '(空回复)';
    }

    window.sendAgentMessage = function () {
        const input = document.getElementById('agentInput');
        if (!input) return;
        sendUserMessage(input.value);
    };


    window.clearAgentChat = function () {
        if (!confirm((window.i18n && window.i18n('agent_clear_confirm')) || '确定清空所有对话？')) return;
        localStorage.removeItem(STORAGE_KEY);
        const container = document.getElementById('agentMessages');
        if (container) container.innerHTML = '';
        showWelcomeIfEmpty();
    };

    window.autoResizeAgentInput = function (el) {
        el.style.height = 'auto';
        el.style.height = Math.min(el.scrollHeight, 100) + 'px';
    };

    window.handleAgentKeydown = function (e) {

        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendAgentMessage();
        }
    };

    window.addEventListener('DOMContentLoaded', () => {
        const container = document.getElementById('agentMessages');
        if (!container) return;

        const history = loadHistory();
        if (history.length === 0) {
            showWelcomeIfEmpty();
        } else {
            history.forEach(msg => {
                renderMessage(msg.role === 'user' ? 'user' : 'ai', msg.content);
            });
        }

    });

    const origSwitchPage = window.switchPage;
    if (origSwitchPage) {
        window.switchPage = function (page) {
            origSwitchPage(page);
            if (page === 'agent') {
                const container = document.getElementById('agentMessages');
                if (container) {
                    setTimeout(() => {
                        container.scrollTop = container.scrollHeight;
                    }, 100);
                }
            }
        };
    }
})();
