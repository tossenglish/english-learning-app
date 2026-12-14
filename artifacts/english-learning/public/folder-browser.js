/* TOSS BOOKS와 단어 연습장이 함께 쓰는 4단계 폴더 화면 */
(function () {
  var LEVELS = ['최상위 폴더', '상위 폴더', '하위 폴더', '최하위 폴더'];

  var style = document.createElement('style');
  style.textContent = [
    '.fb-crumbs,.fb-folders,.fb-admin{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:12px}',
    '.fb-btn{font:inherit;font-size:14px;cursor:pointer;background:transparent;color:inherit;border:1px solid rgba(128,140,180,.55);border-radius:10px;padding:8px 13px}',
    '.fb-btn:hover{border-color:currentColor}',
    '.fb-btn[aria-current="true"]{font-weight:700;border-color:currentColor}',
    '.fb-admin .fb-btn{font-size:12px;padding:5px 10px;border-style:dashed}',
    '.fb-empty{font-size:13px;opacity:.7;margin:0 0 12px}',
    '.fb-modal{position:fixed;inset:0;background:rgba(7,11,24,.6);z-index:2000;display:flex;align-items:center;justify-content:center;padding:16px}',
    '.fb-box{background:#fff;color:#1b2440;border-radius:14px;padding:18px;width:100%;max-width:420px;max-height:85vh;display:flex;flex-direction:column;gap:12px}',
    '.fb-box h3{margin:0;font-size:17px}',
    '.fb-list{overflow:auto;display:flex;flex-direction:column;gap:6px;font-size:14px}',
    '.fb-box select{font:inherit;font-size:14px;padding:9px;border-radius:8px;width:100%}',
    '.fb-foot{display:flex;justify-content:flex-end;gap:8px}'
  ].join('');
  document.head.appendChild(style);

  async function request(method, url, body) {
    var headers = { 'Content-Type': 'application/json' };
    try {
      // 사이트 안(iframe)에서 열렸으면 부모 화면의 로그인 정보를 함께 보냄
      var clerk = (window.parent !== window && window.parent.Clerk) || window.Clerk;
      var token = clerk && clerk.session ? await clerk.session.getToken() : null;
      if (token) headers.Authorization = 'Bearer ' + token;
    } catch (e) {}
    var res = await fetch(url, {
      method: method, headers: headers, credentials: 'include', cache: 'no-store',
      body: body ? JSON.stringify(body) : undefined
    });
    var data = await res.json().catch(function () { return {}; });
    if (!res.ok) {
      throw new Error(data.error || (res.status === 413 ? '자료가 너무 커서 저장할 수 없어요.' : '서버 오류 (' + res.status + ')'));
    }
    return data;
  }

  function el(tag, props, children) {
    var node = document.createElement(tag);
    Object.assign(node, props || {});
    (children || []).forEach(function (c) { if (c) node.appendChild(c); });
    return node;
  }
  function button(label, onClick) {
    return el('button', { type: 'button', className: 'fb-btn', textContent: label, onclick: onClick });
  }

  /* options: section, nav(폴더 영역), onRender(현재 폴더의 자료, 현재 폴더) */
  window.FolderBrowser = function (options) {
    var base = '/api/library/' + options.section;
    var state = { folders: [], items: [], canEdit: false, current: null, loaded: false };

    var byId = function (id) { return state.folders.find(function (f) { return f.id === id; }); };
    var childrenOf = function (id) {
      return state.folders.filter(function (f) { return f.parentId === id; });
    };
    function pathOf(id) {
      var out = [];
      for (var f = byId(id); f; f = byId(f.parentId)) out.unshift(f);
      return out;
    }
    var pathName = function (id) { return pathOf(id).map(function (f) { return f.name; }).join(' > '); };
    function itemsUnder(id) {
      return state.items.filter(function (i) {
        return pathOf(i.folderId).some(function (f) { return f.id === id; });
      });
    }
    var leaves = function () {
      return state.folders.filter(function (f) { return f.depth >= 3; })
        .sort(function (a, b) { return pathName(a.id).localeCompare(pathName(b.id), 'ko', { numeric: true }); });
    };

    async function reload() {
      var data = await request('GET', base);
      state.folders = data.folders;
      state.items = data.items;
      state.canEdit = !!data.canEdit;
      state.loaded = true;
      if (state.current !== null && !byId(state.current)) state.current = null;
      render();
    }

    // 관리자 작업: 실패하면 이유를 알려주고, 끝나면 목록을 새로 받음
    async function change(method, path, body) {
      var ok = true;
      try { await request(method, base + path, body); }
      catch (e) { ok = false; alert(e.message); }
      try { await reload(); } catch (e) {}
      return ok;
    }

    function dialog(title, content, confirmLabel, onConfirm) {
      var wrap = el('div', { className: 'fb-modal' });
      var close = function () { wrap.remove(); };
      wrap.appendChild(el('div', { className: 'fb-box' }, [
        el('h3', { textContent: title }),
        el('div', { className: 'fb-list' }, content),
        el('div', { className: 'fb-foot' }, [
          button('취소', close),
          button(confirmLabel, async function () { if ((await onConfirm()) !== false) close(); })
        ])
      ]));
      document.body.appendChild(wrap);
    }

    function select(list, label) {
      return el('select', {}, list.map(function (f) {
        return el('option', { value: f.id, textContent: label(f) });
      }));
    }

    function moveItems(preselected) {
      var targets = leaves();
      if (!targets.length) return alert('먼저 하위 폴더(3단계)를 만들어 주세요.');
      var here = state.items.filter(function (i) { return i.folderId === state.current; });
      var picked = preselected ? state.items.filter(function (i) { return preselected.indexOf(i.id) >= 0; }) : here;
      var checks = picked.map(function (i) {
        var box = el('input', { type: 'checkbox', value: i.id, checked: !!preselected });
        return el('label', {}, [box, document.createTextNode(' ' + i.title)]);
      });
      var target = select(targets, function (f) { return pathName(f.id); });
      dialog('자료 옮기기', checks.concat([el('strong', { textContent: '옮길 폴더' }), target]), '옮기기', function () {
        var ids = checks.filter(function (c) { return c.firstChild.checked; }).map(function (c) { return c.firstChild.value; });
        if (!ids.length) { alert('옮길 자료를 선택해 주세요.'); return false; }
        return change('POST', '/move', { ids: ids, folderId: Number(target.value) });
      });
    }

    function moveFolder(folder) {
      var targets = state.folders.filter(function (f) { return f.depth === folder.depth - 1 && f.id !== folder.parentId; });
      if (!targets.length) return alert('옮길 수 있는 다른 ' + LEVELS[folder.depth - 2] + '가 없어요.');
      var target = select(targets, function (f) { return pathName(f.id); });
      dialog('"' + folder.name + '" 폴더 옮기기', [target], '옮기기', function () {
        return change('PATCH', '/folders/' + folder.id, { parentId: Number(target.value) });
      });
    }

    function adminBar(current) {
      var bar = el('div', { className: 'fb-admin' });
      var depth = current ? current.depth : 0;
      if (depth < 4) {
        bar.appendChild(button('+ ' + LEVELS[depth] + ' 만들기', function () {
          var name = prompt('새 ' + LEVELS[depth] + ' 이름');
          if (name && name.trim()) change('POST', '/folders', { name: name, parentId: state.current });
        }));
      }
      if (current) {
        var url = '/folders/' + current.id;
        bar.appendChild(button('이름 변경', function () {
          var name = prompt('새 폴더 이름', current.name);
          if (name && name.trim() && name.trim() !== current.name) change('PATCH', url, { name: name });
        }));
        bar.appendChild(button('◀ 앞으로', function () { change('PATCH', url, { direction: 'up' }); }));
        bar.appendChild(button('뒤로 ▶', function () { change('PATCH', url, { direction: 'down' }); }));
        if (current.depth > 1) bar.appendChild(button('다른 폴더로 이동', function () { moveFolder(current); }));
        bar.appendChild(button('폴더 삭제', async function () {
          if (!confirm('"' + current.name + '" 폴더를 삭제할까요?\n비어 있는 폴더만 삭제돼요.')) return;
          var parentId = current.parentId;
          if (await change('DELETE', url)) { state.current = parentId; render(); }
        }));
        if (current.depth >= 3 && state.items.some(function (i) { return i.folderId === current.id; })) {
          bar.appendChild(button('여러 개 옮기기', function () { moveItems(); }));
        }
      }
      return bar;
    }

    function open(id) { state.current = id; render(); }

    function render() {
      var nav = options.nav;
      nav.innerHTML = '';
      if (!state.loaded) return;
      var current = state.current === null ? null : byId(state.current);

      if (current) {
        var crumbs = el('div', { className: 'fb-crumbs' }, [button('처음', function () { open(null); })]);
        pathOf(current.id).forEach(function (f) {
          crumbs.appendChild(el('span', { textContent: '›' }));
          var b = button(f.name, function () { open(f.id); });
          if (f.id === current.id) b.setAttribute('aria-current', 'true');
          crumbs.appendChild(b);
        });
        nav.appendChild(crumbs);
      }

      var kids = childrenOf(state.current);
      if (kids.length) {
        nav.appendChild(el('div', { className: 'fb-folders' }, kids.map(function (f) {
          return button('📁 ' + f.name + ' (' + itemsUnder(f.id).length + ')', function () { open(f.id); });
        })));
      }
      var here = state.items.filter(function (i) { return i.folderId === state.current; });
      if (!kids.length && !here.length) {
        nav.appendChild(el('p', { className: 'fb-empty', textContent: current ? '이 폴더는 비어 있어요.' : '아직 폴더가 없어요.' }));
      }
      if (state.canEdit) nav.appendChild(adminBar(current));
      options.onRender(here, current);
    }

    return {
      state: state,
      reload: reload,
      render: render,
      open: open,
      leaves: leaves,
      pathName: pathName,
      moveItems: moveItems,
      getItem: function (id) { return request('GET', base + '/items/' + encodeURIComponent(id)); },
      saveItem: function (id, body) { return request('PUT', base + '/items/' + encodeURIComponent(id), body); },
      deleteItem: function (id) { return change('DELETE', '/items/' + encodeURIComponent(id)); }
    };
  };
})();
