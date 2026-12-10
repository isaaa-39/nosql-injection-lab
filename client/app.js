'use strict';

const API_BASE = String(window.NOSQL_LAB_API || '').replace(/\/$/, '');
const attackPayload = {
  username: { $ne: null },
  password: { $ne: null }
};

const $ = (id) => document.getElementById(id);

function showResult(target, { status, data, error }) {
  const box = $(target);
  box.classList.remove('result-success', 'result-failure', 'result-error');

  if (error) {
    box.classList.add('result-error');
    box.innerHTML = `<div class="result-top"><strong>Bağlantı xətası</strong><span class="http-code">—</span></div><p>${escapeHtml(error)}</p><small>Backend URL, Render servisi və CORS ayarlarını yoxlayın.</small>`;
    return;
  }

  const success = Boolean(data && data.success);
  box.classList.add(success ? 'result-success' : 'result-failure');
  const statusLabel = Number.isFinite(status) ? `HTTP ${status}` : 'HTTP —';
  const title = success ? 'Sorğu qəbul edildi' : 'Sorğu rədd edildi';
  const details = data && data.explanation ? `<small>${escapeHtml(data.explanation)}</small>` : '';
  const user = data && data.user ? `<div class="result-user">Demo hesabı: <strong>${escapeHtml(data.user)}</strong></div>` : '';
  box.innerHTML = `<div class="result-top"><strong>${title}</strong><span class="http-code">${statusLabel}</span></div><p>${escapeHtml((data && data.message) || 'Server cavabı alındı.')}</p>${user}${details}`;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[character]));
}

async function postJson(path, body, resultTarget) {
  if (!API_BASE || API_BASE.includes('YOUR-RENDER-SERVICE')) {
    showResult(resultTarget, { error: 'Backend URL hələ config.js faylında təyin edilməyib.' });
    return;
  }

  const buttons = document.querySelectorAll('button');
  buttons.forEach((button) => { button.disabled = true; });
  try {
    const response = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const data = await response.json().catch(() => ({ success: false, message: 'Server JSON formatında cavab qaytarmadı.' }));
    showResult(resultTarget, { status: response.status, data });
  } catch (_error) {
    showResult(resultTarget, { error: 'Backend ilə əlaqə qurulmadı. Render servisi işləyir və CORS düzgün qurulub?' });
  } finally {
    buttons.forEach((button) => { button.disabled = false; });
  }
}

async function checkHealth() {
  const status = $('health-status');
  if (!API_BASE || API_BASE.includes('YOUR-RENDER-SERVICE')) {
    status.innerHTML = '<span class="status-dot pending"></span><span>Backend URL təyin edilməyib</span>';
    return;
  }
  status.innerHTML = '<span class="status-dot pending"></span><span>MongoDB bağlantısı yoxlanılır...</span>';
  try {
    const response = await fetch(`${API_BASE}/api/health`);
    const data = await response.json();
    if (response.ok && data.database === 'connected') {
      status.innerHTML = '<span class="status-dot online"></span><span>Backend aktivdir · MongoDB Atlas qoşulub</span>';
    } else {
      status.innerHTML = '<span class="status-dot offline"></span><span>Backend cavab verdi, verilənlər bazası əlçatan deyil</span>';
    }
  } catch (_error) {
    status.innerHTML = '<span class="status-dot offline"></span><span>Backend ilə əlaqə yoxdur</span>';
  }
}

$('v-normal').addEventListener('click', () => {
  postJson('/api/lab/vulnerable-login', {
    username: $('v-user').value,
    password: $('v-pass').value
  }, 'v-result');
});

$('v-attack').addEventListener('click', () => {
  postJson('/api/lab/vulnerable-login', attackPayload, 'v-result');
});

$('s-normal').addEventListener('click', () => {
  postJson('/api/lab/secure-login', {
    username: $('s-user').value,
    password: $('s-pass').value
  }, 's-result');
});

$('s-attack').addEventListener('click', () => {
  postJson('/api/lab/secure-login', attackPayload, 's-result');
});

$('check-health').addEventListener('click', checkHealth);
checkHealth();
