(function () {
  'use strict';

  const toolsRegistry = new Map();
  let currentLang = localStorage.getItem('textlab_ui_lang') || 'en';
  let activeToolId = 'translator';

  function t(key) {
    const dict = window.TextLabI18n[currentLang] || window.TextLabI18n.en;
    return dict[key] !== undefined ? dict[key] : (window.TextLabI18n.en[key] || key);
  }

  function getLang() {
    return currentLang;
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function countWords(text) {
    if (!text || typeof text !== 'string') return 0;
    const trimmed = text.trim();
    if (!trimmed) return 0;
    const matches = trimmed.match(/[\p{Letter}\p{Number}]+/gu);
    return matches ? matches.length : 0;
  }

  function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    container.appendChild(toast);

    requestAnimationFrame(() => toast.classList.add('show'));
    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 220);
    }, 3200);
  }

  function copyText(text) {
    if (!text || !text.trim()) return;
    navigator.clipboard.writeText(text).then(
      () => showToast(t('copied'), 'success'),
      () => showToast('Copy failed.', 'error')
    );
  }

  function downloadTxt(filename, content) {
    if (!content || !content.trim()) return;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function postAiJson(endpoint, payload) {
    if (window.location.protocol === 'file:') {
      throw new Error(
        currentLang === 'vi'
          ? 'Tính năng AI cần chạy qua server backend. Hãy mở terminal và chạy "node server.js", sau đó truy cập http://localhost:3000'
          : 'AI features require the backend server. Run "node server.js" and open http://localhost:3000'
      );
    }

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, uiLang: currentLang })
    });

    let data;
    try {
      data = await response.json();
    } catch {
      throw new Error(t('errGenericAi'));
    }

    if (!response.ok) {
      throw new Error(data.error || t('errGenericAi'));
    }

    return data;
  }

  function registerTool(toolDef) {
    toolsRegistry.set(toolDef.id, toolDef);
  }

  function updateBreadcrumb() {
    const tool = toolsRegistry.get(activeToolId);
    if (!tool) return;
    const catEl = document.getElementById('topbar-category');
    const titleEl = document.getElementById('topbar-title');
    if (catEl) catEl.textContent = t(tool.categoryKey);
    if (titleEl) titleEl.textContent = t(tool.navKey);
  }

  function applyLocalization() {
    document.documentElement.lang = currentLang;
    const flagEl = document.getElementById('lang-flag');
    const textEl = document.getElementById('lang-text');
    if (flagEl) flagEl.textContent = t('flag');
    if (textEl) textEl.textContent = t('langName');

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      el.textContent = t(key);
    });

    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      const key = el.getAttribute('data-i18n-placeholder');
      el.placeholder = t(key);
    });

    updateBreadcrumb();

    toolsRegistry.forEach((tool) => {
      if (typeof tool.onLanguageChange === 'function') {
        tool.onLanguageChange();
      }
    });
  }

  function switchTool(toolId) {
    if (!toolsRegistry.has(toolId)) return;
    activeToolId = toolId;

    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tool === toolId);
    });

    document.querySelectorAll('.tool-workspace').forEach((sec) => {
      sec.classList.toggle('active', sec.id === `tool-${toolId}`);
    });

    updateBreadcrumb();
    closeMobileSidebar();

    const prevTool = toolsRegistry.get(toolId);
    if (prevTool && typeof prevTool.onActivate === 'function') {
      prevTool.onActivate();
    }
  }

  function closeMobileSidebar() {
    document.getElementById('app-sidebar')?.classList.remove('open');
    document.getElementById('sidebar-backdrop')?.classList.remove('open');
  }

  async function checkAiHealth() {
    const pill = document.getElementById('ai-health-pill');
    const textEl = document.getElementById('ai-health-text');
    if (!pill || !textEl) return;

    if (window.location.protocol === 'file:') {
      pill.classList.remove('checking', 'ready');
      pill.classList.add('missing');
      textEl.textContent = currentLang === 'vi' ? 'Chạy node server.js để dùng AI' : 'Run node server.js for AI';
      return;
    }

    try {
      const res = await fetch('/api/health');
      const data = await res.json();
      pill.classList.remove('checking', 'ready', 'missing');
      if (data.aiConfigured) {
        pill.classList.add('ready');
        textEl.setAttribute('data-i18n', 'aiReady');
        textEl.textContent = t('aiReady');
      } else {
        pill.classList.add('missing');
        textEl.setAttribute('data-i18n', 'aiMissing');
        textEl.textContent = t('aiMissing');
      }
    } catch {
      pill.classList.remove('checking');
      pill.classList.add('missing');
    }
  }

  function init() {
    const root = document.getElementById('workspace-root');
    toolsRegistry.forEach((tool) => {
      const section = document.createElement('section');
      section.className = 'tool-workspace';
      section.id = `tool-${tool.id}`;
      section.innerHTML = tool.render();
      root.appendChild(section);
      if (typeof tool.bind === 'function') {
        tool.bind(section);
      }
    });

    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchTool(btn.dataset.tool));
    });

    document.getElementById('lang-toggle-btn')?.addEventListener('click', () => {
      currentLang = currentLang === 'en' ? 'vi' : 'en';
      localStorage.setItem('textlab_ui_lang', currentLang);
      applyLocalization();
    });

    document.getElementById('sidebar-open-btn')?.addEventListener('click', () => {
      document.getElementById('app-sidebar')?.classList.add('open');
      document.getElementById('sidebar-backdrop')?.classList.add('open');
    });

    document.getElementById('sidebar-close-btn')?.addEventListener('click', closeMobileSidebar);
    document.getElementById('sidebar-backdrop')?.addEventListener('click', closeMobileSidebar);

    applyLocalization();
    switchTool('translator');
    checkAiHealth();
  }

  window.TextLabApp = {
    registerTool,
    switchTool,
    t,
    getLang,
    escapeHtml,
    countWords,
    showToast,
    copyText,
    downloadTxt,
    postAiJson,
    init
  };
})();
