// BB10 Store - render catalog.json. Viết ES5 để chạy được trên trình duyệt cũ.
(function () {
  var catalog = null;
  var appsEl = document.getElementById('apps');
  var barEl = document.getElementById('bar');
  var statusEl = document.getElementById('status');
  var searchEl = document.getElementById('search');

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function fmtSize(bytes) {
    if (!bytes) return '';
    if (bytes >= 1048576) return (bytes / 1048576).toFixed(1) + ' MB';
    return Math.max(1, Math.round(bytes / 1024)) + ' KB';
  }

  function card(item, isBar) {
    var c = el('article', 'card');
    var head = el('div', 'card-head');
    var name = item.name || item.id;
    head.appendChild(el('div', 'icon', name.charAt(0).toUpperCase()));
    var meta = el('div', 'meta');
    meta.appendChild(el('h3', null, name));
    meta.appendChild(el('div', 'pkg', item.id));
    head.appendChild(meta);
    c.appendChild(head);
    if (item.description) c.appendChild(el('p', 'desc', item.description));
    c.appendChild(el('div', 'info', 'Phiên bản ' + item.versionName + ' (' + item.versionCode + ') · ' + fmtSize(item.size)));
    var a = el('a', 'btn', isBar ? 'Tải Store Bar (.apk)' : 'Tải APK');
    a.href = item.url;
    c.appendChild(a);
    c.appendChild(el('div', 'sha', 'SHA-256: ' + item.sha256));
    return c;
  }

  function render() {
    var q = (searchEl.value || '').toLowerCase();
    appsEl.innerHTML = '';
    var list = (catalog && catalog.apps) || [];
    var shown = 0;
    for (var i = 0; i < list.length; i++) {
      var it = list[i];
      var hay = ((it.name || '') + ' ' + it.id + ' ' + (it.description || '')).toLowerCase();
      if (q && hay.indexOf(q) === -1) continue;
      appsEl.appendChild(card(it, false));
      shown++;
    }
    if (!list.length) statusEl.textContent = 'Chưa có ứng dụng nào trong store.';
    else if (!shown) statusEl.textContent = 'Không tìm thấy ứng dụng phù hợp.';
    else statusEl.textContent = shown + ' ứng dụng';
  }

  function renderBar() {
    barEl.innerHTML = '';
    if (catalog && catalog.bar) barEl.appendChild(card(catalog.bar, true));
    else barEl.appendChild(el('p', 'status', 'Store Bar chưa được phát hành.'));
  }

  var xhr = new XMLHttpRequest();
  xhr.open('GET', 'catalog.json', true);
  xhr.onreadystatechange = function () {
    if (xhr.readyState !== 4) return;
    if (xhr.status === 200) {
      try {
        catalog = JSON.parse(xhr.responseText);
      } catch (e) {
        statusEl.textContent = 'catalog.json không hợp lệ.';
        return;
      }
      renderBar();
      render();
    } else {
      statusEl.textContent = 'Không tải được catalog.json (HTTP ' + xhr.status + ').';
    }
  };
  xhr.send();

  searchEl.addEventListener('input', render);
})();
