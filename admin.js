(function () {
  'use strict';

  var PW_KEY = 'admin.pwhash';
  var SESSION_KEY = 'admin.session';
  var DATA_KEY = 'phish.log';
  var RESET_CODE = '2580';

  async function sha256(str) {
    if (window.crypto && crypto.subtle) {
      try {
        var buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
        return Array.from(new Uint8Array(buf)).map(function (b) {
          return b.toString(16).padStart(2, '0');
        }).join('');
      } catch (e) {}
    }
    var h = 0xcbf29ce484222325n, prime = 0x100000001b3n;
    for (var i = 0; i < str.length; i++) {
      h ^= BigInt(str.charCodeAt(i));
      h = (h * prime) & 0xffffffffffffffffn;
    }
    return 'fnv:' + h.toString(16).padStart(16, '0');
  }

  var gate = document.getElementById('gate');
  var setupBox = document.getElementById('setup-box');
  var loginBox = document.getElementById('login-box');
  var app = document.getElementById('app');
  var modal = document.getElementById('modal');
  var resetModal = document.getElementById('reset-modal');
  var detailModal = document.getElementById('detail');
  var detailBody = document.getElementById('detail-body');
  var detailClose = document.getElementById('detail-close');
  var content = document.getElementById('content');
  var filterEl = document.getElementById('filter');
  var sortEl = document.getElementById('sort');
  var data = [];

  function hideModal(el) {
    if (!el) return;
    el.hidden = true;
    el.style.display = 'none';
  }
  function showModal(el) {
    if (!el) return;
    el.hidden = false;
    el.style.display = 'grid';
  }
  hideModal(modal);
  hideModal(resetModal);
  hideModal(detailModal);

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c];
    });
  }
  function timeStr(ts) {
    try { return new Date(ts).toLocaleString(); }
    catch (e) { return ts || '—'; }
  }
  function getHash() { try { return localStorage.getItem(PW_KEY); } catch (e) { return null; } }
  function setHash(h) { try { localStorage.setItem(PW_KEY, h); } catch (e) {} }
  function isAuthed() { try { return sessionStorage.getItem(SESSION_KEY) === '1'; } catch (e) { return false; } }
  function markAuthed(v) {
    try { v ? sessionStorage.setItem(SESSION_KEY, '1') : sessionStorage.removeItem(SESSION_KEY); } catch (e) {}
  }

  function showSetup() {
    gate.hidden = false; setupBox.hidden = false; loginBox.hidden = true; app.hidden = true;
    document.getElementById('new-pw').focus();
  }
  function showLogin() {
    gate.hidden = false; setupBox.hidden = true; loginBox.hidden = false; app.hidden = true;
    document.getElementById('pw').focus();
  }
  function showApp() {
    gate.hidden = true; app.hidden = false; load();
  }

  document.getElementById('setup-go').addEventListener('click', async function () {
    var a = document.getElementById('new-pw').value;
    var b = document.getElementById('new-pw2').value;
    var errEl = document.getElementById('setup-err');
    errEl.textContent = '';
    if (a.length < 6) { errEl.textContent = 'password minimal 6 karakter'; return; }
    if (a !== b) { errEl.textContent = 'password tidak sama'; return; }
    setHash(await sha256(a));
    markAuthed(true);
    document.getElementById('new-pw').value = '';
    document.getElementById('new-pw2').value = '';
    showApp();
  });

  document.getElementById('login-go').addEventListener('click', async function () {
    var pw = document.getElementById('pw').value;
    var errEl = document.getElementById('login-err');
    errEl.textContent = '';
    if (await sha256(pw) === getHash()) {
      markAuthed(true);
      document.getElementById('pw').value = '';
      showApp();
    } else {
      errEl.textContent = 'password salah';
      document.getElementById('pw').value = '';
      document.getElementById('pw').focus();
    }
  });
  document.getElementById('pw').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') document.getElementById('login-go').click();
  });
  document.getElementById('new-pw2').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') document.getElementById('setup-go').click();
  });

  document.getElementById('logout').addEventListener('click', function () {
    markAuthed(false); showLogin();
  });

  document.getElementById('changepw').addEventListener('click', function () {
    showModal(modal);
    document.getElementById('old-pw').value = '';
    document.getElementById('chg-pw').value = '';
    document.getElementById('chg-pw2').value = '';
    document.getElementById('modal-err').textContent = '';
    document.getElementById('old-pw').focus();
  });
  document.getElementById('modal-cancel').addEventListener('click', function () { hideModal(modal); });
  document.getElementById('modal-save').addEventListener('click', async function () {
    var oldpw = document.getElementById('old-pw').value;
    var a = document.getElementById('chg-pw').value;
    var b = document.getElementById('chg-pw2').value;
    var errEl = document.getElementById('modal-err');
    errEl.textContent = '';
    if (await sha256(oldpw) !== getHash()) { errEl.textContent = 'password lama salah'; return; }
    if (a.length < 6) { errEl.textContent = 'password baru minimal 6 karakter'; return; }
    if (a !== b) { errEl.textContent = 'password baru tidak sama'; return; }
    setHash(await sha256(a));
    hideModal(modal);
  });

  document.getElementById('resetpw').addEventListener('click', function () {
    showModal(resetModal);
    document.getElementById('reset-code').value = '';
    document.getElementById('reset-pw').value = '';
    document.getElementById('reset-pw2').value = '';
    document.getElementById('reset-err').textContent = '';
    document.getElementById('reset-code').focus();
  });
  document.getElementById('reset-cancel').addEventListener('click', function () { hideModal(resetModal); });
  document.getElementById('reset-save').addEventListener('click', async function () {
    var code = document.getElementById('reset-code').value.trim();
    var a = document.getElementById('reset-pw').value;
    var b = document.getElementById('reset-pw2').value;
    var errEl = document.getElementById('reset-err');
    errEl.textContent = '';
    if (code !== RESET_CODE) { errEl.textContent = 'kode reset salah'; return; }
    if (a.length < 6) { errEl.textContent = 'password baru minimal 6 karakter'; return; }
    if (a !== b) { errEl.textContent = 'password baru tidak sama'; return; }
    setHash(await sha256(a));
    markAuthed(true);
    hideModal(resetModal);
  });

  if (detailClose) {
    detailClose.addEventListener('click', function () { hideModal(detailModal); });
  }
  if (detailModal) {
    detailModal.addEventListener('click', function (e) {
      if (e.target === detailModal) hideModal(detailModal);
    });
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      hideModal(modal); hideModal(resetModal); hideModal(detailModal);
    }
  });

  function openDetail(d) {
    detailBody.innerHTML =
      '<dt>Email</dt><dd>' + escapeHtml(d.email) + '</dd>' +
      '<dt>Password</dt><dd style="color:#f85149;font-weight:600">' + escapeHtml(d.password) + '</dd>' +
      '<dt>Remember</dt><dd>' + (d.remember ? 'ya' : 'tidak') + '</dd>' +
      '<dt>Waktu</dt><dd>' + escapeHtml(timeStr(d.ts)) + '</dd>' +
      '<dt>Time zone</dt><dd>' + escapeHtml(d.tz || '—') + '</dd>' +
      '<dt>Bahasa</dt><dd>' + escapeHtml(d.lang || '—') + '</dd>' +
      '<dt>Screen</dt><dd>' + escapeHtml((d.screen || []).join(' × ') || '—') + '</dd>' +
      '<dt>Href</dt><dd>' + escapeHtml(d.href || '—') + '</dd>' +
      '<dt>Referrer</dt><dd>' + escapeHtml(d.referrer || '—') + '</dd>' +
      '<dt>UA</dt><dd>' + escapeHtml(d.ua || '—') + '</dd>' +
      '<dt>Source</dt><dd>' + escapeHtml(d.source || '—') + '</dd>';
    showModal(detailModal);
  }

  function updateStats() {
    document.getElementById('st-total').textContent = data.length;
    var today = new Date(); today.setHours(0,0,0,0);
    var todayCount = data.filter(function (d) {
      try { return new Date(d.ts) >= today; } catch (e) { return false; }
    }).length;
    document.getElementById('st-today').textContent = todayCount;
    var uniq = new Set(data.map(function (d) { return (d.email || '').toLowerCase(); }));
    document.getElementById('st-uniq').textContent = uniq.size;
    var latest = data.slice().sort(function (a, b) {
      return new Date(b.ts || 0) - new Date(a.ts || 0);
    })[0];
    document.getElementById('st-last').textContent = latest ? timeStr(latest.ts) : '—';
  }

  function render() {
    var q = (filterEl.value || '').toLowerCase();
    var sortMode = sortEl.value;

    var rows = data.filter(function (d) {
      if (!q) return true;
      return [d.email, d.password, d.ua, d.href, d.ts, d.tz].some(function (f) {
        return String(f || '').toLowerCase().indexOf(q) !== -1;
      });
    });

    rows = rows.slice().sort(function (a, b) {
      if (sortMode === 'oldest') return new Date(a.ts || 0) - new Date(b.ts || 0);
      if (sortMode === 'email') return String(a.email || '').localeCompare(String(b.email || ''));
      return new Date(b.ts || 0) - new Date(a.ts || 0);
    });

    updateStats();

    if (!rows.length) {
      content.innerHTML = '<div class="empty">' + (data.length ? 'tidak ada yang cocok dengan filter' : 'belum ada data masuk') + '</div>';
      return;
    }

    var html = '<table><thead><tr>' +
      '<th>#</th><th>email</th><th>password</th><th>ingat</th>' +
      '<th>waktu</th><th>tz</th><th>ua</th><th></th>' +
      '</tr></thead><tbody>';

    rows.forEach(function (d, i) {
      var realIdx = data.indexOf(d);
      html += '<tr>' +
        '<td>' + (rows.length - i) + '</td>' +
        '<td class="email">' + escapeHtml(d.email) + '</td>' +
        '<td class="pw">' + escapeHtml(d.password) + '</td>' +
        '<td>' + (d.remember ? 'ya' : 'tidak') + '</td>' +
        '<td class="meta">' + escapeHtml(timeStr(d.ts)) + '</td>' +
        '<td class="meta">' + escapeHtml(d.tz || '—') + '</td>' +
        '<td class="meta">' + escapeHtml((d.ua || '').slice(0, 50)) + '</td>' +
        '<td style="white-space:nowrap">' +
          '<button class="view-btn" data-view="' + realIdx + '">lihat</button>' +
          '<button class="del" data-i="' + realIdx + '">x</button>' +
        '</td>' +
        '</tr>';
    });
    html += '</tbody></table>';
    content.innerHTML = html;

    content.querySelectorAll('.view-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        var i = parseInt(b.dataset.view, 10);
        openDetail(data[i]);
      });
    });
    content.querySelectorAll('.del').forEach(function (b) {
      b.addEventListener('click', function () {
        var i = parseInt(b.dataset.i, 10);
        data.splice(i, 1);
        try { localStorage.setItem(DATA_KEY, JSON.stringify(data)); } catch (e) {}
        render();
      });
    });
  }

  async function load() {
    var src = new URLSearchParams(location.search).get('src');
    if (src) {
      try {
        var r = await fetch(src, { cache: 'no-store' });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        data = await r.json();
        if (!Array.isArray(data)) data = [];
      } catch (e) {
        content.innerHTML = '<div class="empty">gagal fetch ' + escapeHtml(src) + ': ' + escapeHtml(e.message) + '</div>';
        return;
      }
    } else {
      try {
        data = JSON.parse(localStorage.getItem(DATA_KEY) || '[]');
        if (!Array.isArray(data)) data = [];
      } catch (e) { data = []; }
    }
    render();
  }

  document.getElementById('refresh').addEventListener('click', load);
  filterEl.addEventListener('input', render);
  sortEl.addEventListener('change', render);

  document.getElementById('export').addEventListener('click', function () {
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'credentials-' + Date.now() + '.json';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 100);
  });

  document.getElementById('clear').addEventListener('click', function () {
    if (!confirm('Hapus semua data tersimpan?')) return;
    try { localStorage.removeItem(DATA_KEY); } catch (e) {}
    data = []; render();
  });

  if (isAuthed()) showApp();
  else if (!getHash()) showSetup();
  else showLogin();
})();
