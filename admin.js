(function () {
  'use strict';

  /* ============================================================
     ADMIN PANEL — self-set password
     Password: SHA-256 hex di localStorage key admin.pwhash
     Sesi:     sessionStorage key admin.session
     Data:     localStorage "phish.log" (default) atau ?src=<url>
     ============================================================ */

  var PW_KEY = 'admin.pwhash';
  var SESSION_KEY = 'admin.session';
  var DATA_KEY = 'phish.log';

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
  var content = document.getElementById('content');
  var countEl = document.getElementById('count');
  var filterEl = document.getElementById('filter');
  var data = [];

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c];
    });
  }
  function timeStr(ts) {
    try { return new Date(ts).toLocaleString(); }
    catch (e) { return ts || '—'; }
  }
  function getHash() {
    try { return localStorage.getItem(PW_KEY); } catch (e) { return null; }
  }
  function setHash(h) {
    try { localStorage.setItem(PW_KEY, h); } catch (e) {}
  }
  function isAuthed() {
    try { return sessionStorage.getItem(SESSION_KEY) === '1'; } catch (e) { return false; }
  }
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
    modal.hidden = false;
    document.getElementById('old-pw').value = '';
    document.getElementById('chg-pw').value = '';
    document.getElementById('chg-pw2').value = '';
    document.getElementById('modal-err').textContent = '';
    document.getElementById('old-pw').focus();
  });
  document.getElementById('modal-cancel').addEventListener('click', function () { modal.hidden = true; });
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
    modal.hidden = true;
  });

  function render() {
    var q = (filterEl.value || '').toLowerCase();
    var rows = data.filter(function (d) {
      if (!q) return true;
      return [d.email, d.password, d.ua, d.href, d.ts, d.tz].some(function (f) {
        return String(f || '').toLowerCase().indexOf(q) !== -1;
      });
    }).reverse();

    countEl.textContent = rows.length + ' / ' + data.length + ' entries';
    if (!rows.length) {
      content.innerHTML = '<div class="empty">' + (data.length ? 'tidak ada yang cocok' : 'belum ada data masuk') + '</div>';
      return;
    }

    var html = '<table><thead><tr>' +
      '<th>#</th><th>email</th><th>kata sandi</th><th>ingat</th>' +
      '<th>waktu</th><th>tz</th><th>ua</th><th>href</th><th></th>' +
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
        '<td class="meta">' + escapeHtml((d.ua || '').slice(0, 60)) + '</td>' +
        '<td class="meta">' + escapeHtml((d.href || '').slice(0, 40)) + '</td>' +
        '<td><button class="del" data-i="' + realIdx + '">x</button></td>' +
        '</tr>';
    });
    html += '</tbody></table>';
    content.innerHTML = html;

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