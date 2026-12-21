/* 素材工作台 · 交互层 */
(function () {
  'use strict';

  var LS_KEY = 'material-workbench-v2';

  var DEFAULT = {
    tab: 'shot',
    shot: {
      ratio: '3:4',
      layout: 'single',
      titleEnabled: false,
      titleText: '本周学员反馈',
      compareLeft: '前',
      compareRight: '后',
      gap: 16,
      frame: 'round',
      radius: 24,
      borderW: 0,
      shadow: true,
      shadowBlur: 48,
      padding: 48,
      bgType: 'gradient',
      bgColor1: '#f5f7fa',
      bgColor2: '#e4ecf8',
      veil: 0,
      bgImage: '',
      maskType: 'mosaic',
      images: []
    },
    chat: {
      ratio: 'p375',
      bgType: 'solid',
      bgColor1: '#f2f2f2',
      bgColor2: '#ededed',
      statusBarEnabled: true,
      statusTime: '9:41',
      navEnabled: true,
      title: '粉丝留言',
      inputBarEnabled: true,
      inputPlaceholder: '可按住 转文字',
      sendEnabled: false,
      tailEnabled: true,
      avatarShape: 'square',
      leftName: '粉丝',
      rightName: '我',
      leftAvatar: '',
      rightAvatar: '',
      leftBubble: '#ffffff',
      leftText: '#1a1a1a',
      rightBubble: '#95ec69',
      rightText: '#111111',
      showName: false,
      radius: 16,
      fontSize: 30,
      lineHeight: 1.5,
      maxWidth: 92,
      footerEnabled: true,
      footerText: '留言来自真实粉丝反馈',
      watermark: '示例内容 · DEMO',
      messages: [
        { id: 'm1', side: 'left', type: 'text', text: '跟着练了两周，腰真的不疼了，谢谢老师！', highlight: false, seconds: 6, image: '' },
        { id: 'm2', side: 'right', type: 'text', text: '坚持得很好，记得每天十分钟。', highlight: false, seconds: 6, image: '' }
      ]
    },
    data: {
      ratio: '1:1',
      layout: 'hero',
      bgType: 'gradient',
      bgColor1: '#f8fafd',
      bgColor2: '#e7eef9',
      accent: '#3b6cf6',
      title: '本月服务数据',
      subtitle: '',
      mainValue: '200',
      mainUnit: '+',
      mainLabel: '累计服务客户',
      subs: [
        { v: '38', l: '成交单数' },
        { v: '96', l: '好评率 %' },
        { v: '12', l: '平均天数' },
        { v: '4.9', l: '综合评分' }
      ],
      chart: 'none',
      ringValue: 76,
      ringTarget: 100,
      sparkRaw: '12,28,20,36,48',
      date: '统计截至 2026-12-31',
      source: '数据来源：后台订单记录',
      brand: '你的品牌',
      logo: ''
    },
    video: {
      ratio: 'p375',
      cover: '',
      avatar: '',
      name: '你的昵称',
      caption: '每天十分钟，解决久坐腰痛｜完整跟练版',
      likes: '12.6万',
      statComments: '2.3万',
      favorites: '5.1万',
      shares: '8632',
      statusBarEnabled: true,
      statusTime: '9:41',
      railEnabled: true,
      progressEnabled: true,
      progress: 62,
      commentsEnabled: false,
      inputPlaceholder: '说点什么…',
      watermark: '示例内容 · DEMO',
      comments: [
        { id: 'vc1', name: '小满', text: '跟着练了两周，腰真的不疼了', time: '2小时前', likes: '126', avatar: '' },
        { id: 'vc2', name: '阿泽', text: '求个详细教程！', time: '3小时前', likes: '38', avatar: '' },
        { id: 'vc3', name: '木木', text: '收藏了，明天开始跟着做', time: '5小时前', likes: '12', avatar: '' }
      ]
    },
    post: {
      ratio: 'p375',
      bgColor: '#ffffff',
      accent: '#3b6cf6',
      avatar: '',
      name: '你的昵称',
      time: '编辑于 3 天前',
      followEnabled: true,
      cover: '',
      images: [],
      current: 0,
      mode: 'image',
      showCounter: true,
      backArrow: true,
      title: '久坐腰痛的三个自救动作',
      body: '每天十分钟，坚持两周就能感觉到变化。动作分解和注意事项都写在下面了。',
      tags: '#健身 #自律 #久坐自救',
      likes: '1.2万',
      favorites: '8634',
      statComments: '286',
      commentsEnabled: true,
      bottomBarEnabled: true,
      inputPlaceholder: '说点什么…',
      watermark: '示例内容 · DEMO',
      comments: [
        { id: 'pc1', name: '小满', text: '第三个动作我做了两周，效果很明显', time: '1天前', likes: '86', avatar: '' },
        { id: 'pc2', name: '阿泽', text: '有视频版吗？', time: '2天前', likes: '24', avatar: '' }
      ]
    }
  };

  var canvas = document.getElementById('preview');
  var wrapEl = document.getElementById('canvasWrap');
  var zoomEl = document.getElementById('zoom');
  var sizeLabel = document.getElementById('sizeLabel');
  var toastEl = document.getElementById('toast');

  var state = loadState();
  var hitRects = [];
  var activeIndex = 0;
  var maskMode = false;
  var dragging = null;
  var renderQueued = false;

  /* ---------------- 工具 ---------------- */
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function isObj(v) { return v && typeof v === 'object' && !Array.isArray(v); }

  function deepFill(base, src) {
    var out = clone(base);
    if (!isObj(src)) return out;
    Object.keys(src).forEach(function (k) {
      if (k in out && isObj(out[k]) && isObj(src[k])) out[k] = deepFill(out[k], src[k]);
      else out[k] = clone(src[k]);
    });
    return out;
  }

  function getPath(obj, path) {
    return path.split('.').reduce(function (o, k) { return (o == null ? undefined : o[k]); }, obj);
  }

  function setPath(obj, path, val) {
    var ks = path.split('.');
    var last = ks.pop();
    var t = ks.reduce(function (o, k) { return o[k]; }, obj);
    if (t) t[last] = val;
  }

  function fmtNum(v) {
    if (typeof v !== 'number' || !isFinite(v)) return v;
    if (Number.isInteger(v)) return v;
    return String(Math.round(v * 100) / 100);
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  var toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-on'); }, 1900);
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(LS_KEY);
      if (!raw) return clone(DEFAULT);
      var parsed = JSON.parse(raw);
      var legacy = !(parsed.chat && parsed.chat.typoVer);
      var st = deepFill(DEFAULT, parsed);
      // 旧草稿迁移：把气泡排版升级成参考图的度量（一行 16 字）
      if (legacy && st.chat) {
        st.chat.fontSize = 30;
        st.chat.lineHeight = 1.5;
        st.chat.maxWidth = 92;
        st.chat.radius = 16;
      }
      st.chat.typoVer = 1;
      return st;
    } catch (e) {
      return clone(DEFAULT);
    }
  }

  var saveTimer = null;
  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try {
        localStorage.setItem(LS_KEY, JSON.stringify(state));
      } catch (e) {
        toast('草稿太大，本地保存失败，请用「存工程」导出备份');
      }
    }, 700);
  }

  /* ---------------- 撤销 / 重做 ---------------- */
  var history = [JSON.stringify(state)];
  var hIdx = 0;
  var commitTimer = null;

  function commit() {
    clearTimeout(commitTimer);
    commitTimer = setTimeout(function () {
      var s = JSON.stringify(state);
      if (s === history[hIdx]) return;
      history = history.slice(0, hIdx + 1);
      history.push(s);
      if (history.length > 25) history.shift();
      hIdx = history.length - 1;
      syncHistoryButtons();
    }, 450);
  }

  function syncHistoryButtons() {
    document.getElementById('undoBtn').disabled = hIdx <= 0;
    document.getElementById('redoBtn').disabled = hIdx >= history.length - 1;
  }

  function applyHistory() {
    state = JSON.parse(history[hIdx]);
    syncInputs();
    syncSubFields();
    renderMsgList();
    renderThumbs();
    renderComments('video');
    renderComments('post');
    renderPostThumbs();
    setTab(state.tab, true);
    renderAll();
    scheduleSave();
    syncHistoryButtons();
  }

  /* ---------------- 渲染 ---------------- */
  function fitCanvas(w) {
    var avail = Math.max(220, wrapEl.clientWidth - 40);
    var zoom = Number(zoomEl.value) / 100;
    var target = w * zoom;
    if (target > avail) target = avail;
    canvas.style.width = Math.round(target) + 'px';
    canvas.style.height = 'auto';
  }

  function renderAll() {
    var info = Render.draw(canvas, state, 1);
    hitRects = info.hitRects || [];
    fitCanvas(info.w);
    sizeLabel.textContent = info.w + ' × ' + info.h + ' px';
  }

  function queueRender() {
    if (renderQueued) return;
    renderQueued = true;
    requestAnimationFrame(function () {
      renderQueued = false;
      renderAll();
    });
  }

  Render.setImageHook(queueRender);

  /* ---------------- 表单绑定 ---------------- */
  function onField(e) {
    var el = e.target;
    var path = el.getAttribute('data-bind');
    if (!path) return;
    var v;
    if (el.type === 'checkbox') v = el.checked;
    else if (el.type === 'range' || el.type === 'number') v = el.value === '' ? '' : Number(el.value);
    else v = el.value;

    setPath(state, path, v);
    syncOutputs();
    renderAll();
    scheduleSave();
    commit();
  }

  document.querySelectorAll('[data-bind]').forEach(function (el) {
    el.addEventListener('input', onField);
    el.addEventListener('change', onField);
  });

  function syncInputs() {
    document.querySelectorAll('[data-bind]').forEach(function (el) {
      var v = getPath(state, el.getAttribute('data-bind'));
      if (el.type === 'checkbox') el.checked = !!v;
      else if (v !== undefined && v !== null) el.value = v;
    });
    syncOutputs();
  }

  function syncOutputs() {
    document.querySelectorAll('[data-out]').forEach(function (el) {
      var v = fmtNum(getPath(state, el.getAttribute('data-out')));
      el.textContent = (v === '' || v == null) ? '—' : v + (el.getAttribute('data-suffix') || '');
    });
  }

  /* ---------------- 副指标 ---------------- */
  function buildSubFields() {
    var box = document.getElementById('subFields');
    for (var i = 0; i < 4; i++) {
      var row = document.createElement('div');
      row.className = 'sub-row';
      row.innerHTML =
        '<input class="v" type="text" placeholder="数值" data-si="' + i + '" data-sf="v">' +
        '<input class="l" type="text" placeholder="标签" data-si="' + i + '" data-sf="l">';
      box.appendChild(row);
    }
    box.addEventListener('input', function (e) {
      var t = e.target;
      if (!t.hasAttribute('data-si')) return;
      var i = Number(t.getAttribute('data-si'));
      if (!state.data.subs[i]) state.data.subs[i] = { v: '', l: '' };
      state.data.subs[i][t.getAttribute('data-sf')] = t.value;
      renderAll();
      scheduleSave();
      commit();
    });
  }

  function syncSubFields() {
    document.querySelectorAll('[data-si]').forEach(function (el) {
      var i = Number(el.getAttribute('data-si'));
      var s = state.data.subs[i];
      if (!s) return;
      el.value = s[el.getAttribute('data-sf')] || '';
    });
  }

  /* ---------------- 消息列表 ---------------- */
  function renderMsgList() {
    var ul = document.getElementById('msgList');
    var msgs = state.chat.messages;

    ul.innerHTML = msgs.map(function (m, i) {
      var right = m.side === 'right';
      var body = '';
      if (m.type === 'image') {
        body = '<button class="btn ghost wide" data-act="pick">' + (m.image ? '已选择图片，点击更换' : '选择图片') + '</button>';
      } else if (m.type === 'voice') {
        body = '<input type="number" min="1" max="60" value="' + (m.seconds || 5) + '" data-field="seconds" style="width:100%;height:32px;padding:0 8px;border:1px solid #e5e8ee;border-radius:8px">';
      } else if (m.type === 'emoji') {
        body = '<input class="full" type="text" data-field="text" placeholder="😀" value="' + esc(m.text) + '">' +
          '<div class="row2">' +
          ['😀', '😂', '🥰', '👍', '🎉', '🔥', '🙏', '💪', '🤔', '😭'].map(function (e) {
            return '<button class="chip" data-act="emoji" data-emoji="' + e + '" style="flex:0 0 auto">' + e + '</button>';
          }).join('') +
          '</div>';
      } else if (m.type === 'redpacket') {
        body = '<input class="full" type="text" data-field="text" placeholder="祝福语：恭喜发财，大吉大利" value="' + esc(m.text) + '">' +
          '<div class="row2"><select data-field="status">' +
          ['待领取', '已领取'].map(function (s) {
            return '<option value="' + s + '"' + ((m.status || '待领取') === s ? ' selected' : '') + '>' + s + '</option>';
          }).join('') +
          '</select></div>';
      } else if (m.type === 'transfer') {
        body = '<div class="row2">' +
          '<input type="text" data-field="amount" placeholder="金额 139.00" value="' + esc(m.amount) + '">' +
          '<select data-field="status">' +
          ['你发起了一笔转账', '已被接收', '已收款', '请收款'].map(function (s) {
            return '<option value="' + s + '"' + ((m.status || '你发起了一笔转账') === s ? ' selected' : '') + '>' + s + '</option>';
          }).join('') +
          '</select></div>';
      } else if (m.type === 'system') {
        body = '<input class="full" type="text" data-field="text" placeholder="你领取了 12.15 二年级 的" value="' + esc(m.text) + '">' +
          '<div class="row2"><input type="text" data-field="link" placeholder="橙色关键词：红包" value="' + esc(m.link) + '"></div>';
      } else {
        body = '<textarea data-field="text" placeholder="输入这条消息的文字">' + esc(m.text) + '</textarea>';
      }
      return '' +
        '<li class="msg' + (m.highlight ? ' is-hl' : '') + '" data-id="' + m.id + '">' +
        '  <div class="msg-top">' +
        '    <button class="chip' + (right ? ' right' : '') + '" data-act="side">' + (right ? '右侧' : '左侧') + '</button>' +
        '    <select data-field="type">' +
        '      <option value="text"' + (m.type === 'text' ? ' selected' : '') + '>文字</option>' +
        '      <option value="voice"' + (m.type === 'voice' ? ' selected' : '') + '>语音</option>' +
        '      <option value="emoji"' + (m.type === 'emoji' ? ' selected' : '') + '>表情</option>' +
        '      <option value="redpacket"' + (m.type === 'redpacket' ? ' selected' : '') + '>红包</option>' +
        '      <option value="transfer"' + (m.type === 'transfer' ? ' selected' : '') + '>转账</option>' +
        '      <option value="system"' + (m.type === 'system' ? ' selected' : '') + '>系统消息</option>' +
        '      <option value="image"' + (m.type === 'image' ? ' selected' : '') + '>图片</option>' +
        '    </select>' +
        '    <label class="mini" style="color:#697080"><input type="checkbox" data-field="highlight"' + (m.highlight ? ' checked' : '') + '> 强调</label>' +
        '    <span class="spacer"></span>' +
        '    <button class="icon" data-act="up">↑</button>' +
        '    <button class="icon" data-act="down">↓</button>' +
        '    <button class="icon danger" data-act="del">✕</button>' +
        '  </div>' +
        body +
        '</li>';
    }).join('');
  }

  function msgById(id) {
    for (var i = 0; i < state.chat.messages.length; i++) {
      if (state.chat.messages[i].id === id) return i;
    }
    return -1;
  }

  function newId() {
    return 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  document.getElementById('msgList').addEventListener('click', function (e) {
    var btn = e.target.closest('[data-act]');
    if (!btn) return;
    var li = btn.closest('.msg');
    var id = li.getAttribute('data-id');
    var i = msgById(id);
    if (i < 0) return;
    var act = btn.getAttribute('data-act');
    var msgs = state.chat.messages;

    if (act === 'side') { msgs[i].side = msgs[i].side === 'right' ? 'left' : 'right'; }
    else if (act === 'up' && i > 0) { msgs.splice(i - 1, 0, msgs.splice(i, 1)[0]); }
    else if (act === 'down' && i < msgs.length - 1) { msgs.splice(i + 1, 0, msgs.splice(i, 1)[0]); }
    else if (act === 'del') { msgs.splice(i, 1); }
    else if (act === 'emoji') {
      msgs[i].text = btn.getAttribute('data-emoji') || '😀';
      var inp = li.querySelector('[data-field="text"]');
      if (inp) inp.value = msgs[i].text;
      renderAll();
      scheduleSave();
      commit();
      return;
    }
    else if (act === 'pick') {
      pickImage(function (url) {
        msgs[i].image = url;
        msgs[i].type = 'image';
        renderMsgList();
        renderAll();
        scheduleSave();
        commit();
      });
      return;
    }
    renderMsgList();
    renderAll();
    scheduleSave();
    commit();
  });

  document.getElementById('msgList').addEventListener('change', function (e) {
    var el = e.target;
    var field = el.getAttribute('data-field');
    if (!field) return;
    var li = el.closest('.msg');
    var i = msgById(li.getAttribute('data-id'));
    if (i < 0) return;
    var m = state.chat.messages[i];

    if (field === 'type') {
      m.type = el.value;
      renderMsgList();
    } else if (field === 'highlight') {
      m.highlight = el.checked;
      li.classList.toggle('is-hl', el.checked);
    } else if (field === 'seconds') {
      m.seconds = Number(el.value) || 5;
    } else if (field === 'status') {
      m.status = el.value;
    }
    renderAll();
    scheduleSave();
    commit();
  });

  document.getElementById('msgList').addEventListener('input', function (e) {
    var el = e.target;
    var f = el.getAttribute('data-field');
    if (!f || f === 'type' || f === 'seconds' || f === 'status') return;
    var li = el.closest('.msg');
    var i = msgById(li.getAttribute('data-id'));
    if (i < 0) return;
    state.chat.messages[i][f] = el.value;
    renderAll();
    scheduleSave();
    commit();
  });

  function addMsg(side) {
    state.chat.messages.push({
      id: newId(), side: side, type: 'text', text: '', highlight: false, seconds: 6, image: ''
    });
    renderMsgList();
    renderAll();
    scheduleSave();
    commit();
    var ul = document.getElementById('msgList');
    ul.scrollTop = ul.scrollHeight;
  }

  document.getElementById('addMsgLeft').addEventListener('click', function () { addMsg('left'); });
  document.getElementById('addMsgRight').addEventListener('click', function () { addMsg('right'); });

  document.getElementById('bulkImport').addEventListener('click', function () {
    var raw = document.getElementById('bulkText').value;
    if (!raw.trim()) { toast('先在文本框里粘贴内容'); return; }

    var body = raw.replace(/^\s*\n+/, '').replace(/\s+$/, '');
    var side = 'left';

    // 首行的「昵称: 」只用来判断发言方，其余换行原样保留
    var nl = body.indexOf('\n');
    var first = (nl < 0 ? body : body.slice(0, nl)).trim();
    var rest = nl < 0 ? '' : body.slice(nl);
    var m = /^([^:：\n]{1,12})[:：]\s*([\s\S]*)$/.exec(first);
    if (m) {
      var who = m[1].trim();
      side = (who === state.chat.rightName || /^(我|本人|商家|客服)$/.test(who)) ? 'right' : 'left';
      body = (m[2] + rest).replace(/^[ \t]+/, '').replace(/^\n+/, '');
    }
    if (!body.trim()) { toast('内容为空'); return; }

    state.chat.messages.push({
      id: newId(), side: side, type: 'text', text: body, highlight: false, seconds: 6, image: ''
    });
    document.getElementById('bulkText').value = '';
    renderMsgList();
    renderAll();
    scheduleSave();
    commit();
    toast('已导入为一个气泡，换行已保留');
  });

  // 一键套用示例配色（不动消息内容）
  var CHAT_PRESET = {
    bgType: 'solid', bgColor1: '#f2f2f2', bgColor2: '#ededed',
    leftBubble: '#ffffff', leftText: '#1a1a1a',
    rightBubble: '#95ec69', rightText: '#111111',
    radius: 16, tailEnabled: true, avatarShape: 'square',
    fontSize: 30, lineHeight: 1.5, maxWidth: 92,
    inputPlaceholder: '可按住 转文字'
  };
  var presetBtn = document.getElementById('chatStylePreset');
  if (presetBtn) {
    presetBtn.addEventListener('click', function () {
      Object.keys(CHAT_PRESET).forEach(function (k) { state.chat[k] = CHAT_PRESET[k]; });
      syncInputs();
      renderAll();
      scheduleSave();
      commit();
      toast('已套用示例配色');
    });
  }

  /* ---------------- 评论区编辑器（短视频 / 帖子共用） ---------------- */
  function renderComments(mod) {
    var ul = document.getElementById(mod + 'CommentList');
    if (!ul) return;
    var list = state[mod].comments || (state[mod].comments = []);
    ul.innerHTML = list.map(function (c) {
      return '<li class="cm" data-id="' + c.id + '">' +
        '<div class="cm-top">' +
        '  <button class="chip" data-act="avatar">头像</button>' +
        '  <input class="nm" type="text" data-field="name" placeholder="昵称" value="' + esc(c.name) + '">' +
        '  <span class="spacer"></span>' +
        '  <button class="icon" data-act="up">↑</button>' +
        '  <button class="icon" data-act="down">↓</button>' +
        '  <button class="icon danger" data-act="del">✕</button>' +
        '</div>' +
        '<textarea data-field="text" placeholder="评论内容">' + esc(c.text) + '</textarea>' +
        '<div class="cm-foot">' +
        '  <input type="text" data-field="time" placeholder="时间（如 2小时前）" value="' + esc(c.time) + '">' +
        '  <input type="text" data-field="likes" placeholder="点赞数" value="' + esc(c.likes) + '">' +
        '</div>' +
        '</li>';
    }).join('');
  }

  function commentIndex(mod, li) {
    var id = li.getAttribute('data-id');
    var arr = state[mod].comments || [];
    for (var i = 0; i < arr.length; i++) if (arr[i].id === id) return i;
    return -1;
  }

  function bindComments(mod) {
    var ul = document.getElementById(mod + 'CommentList');
    if (!ul) return;

    ul.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-act]');
      if (!btn) return;
      var li = btn.closest('.cm');
      var arr = state[mod].comments;
      var i = commentIndex(mod, li);
      if (i < 0) return;
      var act = btn.getAttribute('data-act');

      if (act === 'up' && i > 0) arr.splice(i - 1, 0, arr.splice(i, 1)[0]);
      else if (act === 'down' && i < arr.length - 1) arr.splice(i + 1, 0, arr.splice(i, 1)[0]);
      else if (act === 'del') arr.splice(i, 1);
      else if (act === 'avatar') {
        pickImage(function (url) {
          var j = commentIndex(mod, li);
          if (j >= 0) arr[j].avatar = url;
          renderComments(mod);
          renderAll();
          scheduleSave();
          commit();
        });
        return;
      }
      renderComments(mod);
      renderAll();
      scheduleSave();
      commit();
    });

    ul.addEventListener('input', function (e) {
      var f = e.target.getAttribute('data-field');
      if (!f) return;
      var li = e.target.closest('.cm');
      var i = commentIndex(mod, li);
      if (i < 0) return;
      state[mod].comments[i][f] = e.target.value;
      renderAll();
      scheduleSave();
      commit();
    });

    var addBtn = document.querySelector('[data-add-comment="' + mod + '"]');
    if (addBtn) {
      addBtn.addEventListener('click', function () {
        state[mod].comments.push({ id: newId(), name: '', text: '', time: '', likes: '', avatar: '' });
        renderComments(mod);
        renderAll();
        scheduleSave();
        commit();
      });
    }
  }

  /* ---------------- 帖子图文素材 ---------------- */
  function renderPostThumbs() {
    var ul = document.getElementById('postThumbs');
    if (!ul) return;
    var imgs = state.post.images || (state.post.images = []);
    if (state.post.current >= imgs.length) state.post.current = Math.max(0, imgs.length - 1);
    ul.innerHTML = imgs.map(function (im, i) {
      return '<li class="thumb' + (i === state.post.current ? ' is-active' : '') + '" data-pid="' + im.id + '">' +
        '<img src="' + im.src + '" alt="">' +
        '<span class="name">' + (i + 1) + '. ' + esc(im.name || '图片') + (i === state.post.current ? ' · 当前展示' : '') + '</span>' +
        '<button class="icon" data-act="up">↑</button>' +
        '<button class="icon" data-act="down">↓</button>' +
        '<button class="icon danger" data-act="del">✕</button>' +
        '</li>';
    }).join('');
  }

  (function bindPostThumbs() {
    var ul = document.getElementById('postThumbs');
    if (!ul) return;

    ul.addEventListener('click', function (e) {
      var li = e.target.closest('.thumb');
      if (!li) return;
      var imgs = state.post.images;
      var id = li.getAttribute('data-pid');
      var i = imgs.findIndex(function (x) { return x.id === id; });
      if (i < 0) return;

      var btn = e.target.closest('[data-act]');
      if (!btn) {
        state.post.current = i;
        renderPostThumbs();
        renderAll();
        scheduleSave();
        commit();
        return;
      }

      var act = btn.getAttribute('data-act');
      if (act === 'up' && i > 0) {
        imgs.splice(i - 1, 0, imgs.splice(i, 1)[0]);
        state.post.current = i - 1;
      } else if (act === 'down' && i < imgs.length - 1) {
        imgs.splice(i + 1, 0, imgs.splice(i, 1)[0]);
        state.post.current = i + 1;
      } else if (act === 'del') {
        imgs.splice(i, 1);
        if (state.post.current >= imgs.length) state.post.current = Math.max(0, imgs.length - 1);
      }
      renderPostThumbs();
      renderAll();
      scheduleSave();
      commit();
    });

    var addBtn = document.getElementById('postAddImg');
    if (addBtn) {
      addBtn.addEventListener('click', function () {
        var inp = document.createElement('input');
        inp.type = 'file';
        inp.accept = 'image/*';
        inp.multiple = true;
        inp.onchange = function () {
          var files = Array.prototype.slice.call(inp.files || []).filter(function (f) {
            return f && /^image\//.test(f.type);
          });
          if (!files.length) return;
          var left = files.length;
          files.forEach(function (f) {
            var fr = new FileReader();
            fr.onload = function () {
              state.post.images.push({
                id: 'pi' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
                name: f.name || '图片',
                src: fr.result
              });
              left--;
              if (left === 0) {
                renderPostThumbs();
                renderAll();
                scheduleSave();
                commit();
              }
            };
            fr.readAsDataURL(f);
          });
        };
        inp.click();
      });
    }
  })();

  /* ---------------- 截图素材 ---------------- */
  function pickImage(cb) {
    var inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/*';
    inp.onchange = function () {
      var f = inp.files && inp.files[0];
      if (!f) return;
      var fr = new FileReader();
      fr.onload = function () { cb(fr.result); };
      fr.readAsDataURL(f);
    };
    inp.click();
  }

  function addShotFiles(files) {
    var list = Array.prototype.slice.call(files || []).filter(function (f) {
      return f && /^image\//.test(f.type);
    });
    if (!list.length) return 0;
    var pending = list.length;
    list.forEach(function (f, i) {
      var fr = new FileReader();
      fr.onload = function () {
        state.shot.images.push({
          id: 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
          name: f.name || ('截图 ' + (state.shot.images.length + 1)),
          src: fr.result,
          masks: []
        });
        pending--;
        if (pending === 0) {
          renderThumbs();
          renderAll();
          scheduleSave();
          commit();
        }
      };
      fr.readAsDataURL(f);
    });
    return list.length;
  }

  function renderThumbs() {
    var ul = document.getElementById('shotThumbs');
    var imgs = state.shot.images;
    if (activeIndex >= imgs.length) activeIndex = Math.max(0, imgs.length - 1);

    ul.innerHTML = imgs.map(function (im, i) {
      return '<li class="thumb' + (i === activeIndex ? ' is-active' : '') + '" data-fid="' + im.id + '">' +
        '<img src="' + im.src + '" alt="">' +
        '<span class="name">' + (i + 1) + '. ' + esc(im.name) + ((im.masks || []).length ? ' · 打码 ' + im.masks.length : '') + '</span>' +
        '<button class="icon" data-act="up">↑</button>' +
        '<button class="icon" data-act="down">↓</button>' +
        '<button class="icon danger" data-act="del">✕</button>' +
        '</li>';
    }).join('');

    document.getElementById('maskTarget').textContent = imgs.length ? ('第 ' + (activeIndex + 1) + ' 张') : '暂无素材';
  }

  document.getElementById('shotThumbs').addEventListener('click', function (e) {
    var li = e.target.closest('.thumb');
    if (!li) return;
    var id = li.getAttribute('data-fid');
    var imgs = state.shot.images;
    var i = imgs.findIndex(function (x) { return x.id === id; });
    if (i < 0) return;

    var btn = e.target.closest('[data-act]');
    if (!btn) { activeIndex = i; renderThumbs(); return; }

    var act = btn.getAttribute('data-act');
    if (act === 'up' && i > 0) imgs.splice(i - 1, 0, imgs.splice(i, 1)[0]);
    else if (act === 'down' && i < imgs.length - 1) imgs.splice(i + 1, 0, imgs.splice(i, 1)[0]);
    else if (act === 'del') {
      imgs.splice(i, 1);
      if (activeIndex >= imgs.length) activeIndex = Math.max(0, imgs.length - 1);
    }
    renderThumbs();
    renderAll();
    scheduleSave();
    commit();
  });

  var drop = document.getElementById('shotDrop');
  var fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.accept = 'image/*';
  fileInput.multiple = true;
  fileInput.style.display = 'none';
  document.body.appendChild(fileInput);

  drop.addEventListener('click', function () { fileInput.click(); });
  fileInput.addEventListener('change', function () {
    addShotFiles(fileInput.files);
    fileInput.value = '';
  });

  ['dragenter', 'dragover'].forEach(function (t) {
    drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.add('is-over'); });
  });
  ['dragleave', 'drop'].forEach(function (t) {
    drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.remove('is-over'); });
  });
  drop.addEventListener('drop', function (e) { addShotFiles(e.dataTransfer.files); });

  wrapEl.addEventListener('dragover', function (e) { e.preventDefault(); });
  wrapEl.addEventListener('drop', function (e) {
    e.preventDefault();
    if (state.tab !== 'shot') { toast('切到「截图美化」再拖入图片'); return; }
    addShotFiles(e.dataTransfer.files);
  });

  document.addEventListener('paste', function (e) {
    var items = (e.clipboardData && e.clipboardData.items) || [];
    for (var i = 0; i < items.length; i++) {
      if (items[i].type && items[i].type.indexOf('image/') === 0) {
        var f = items[i].getAsFile();
        if (f) {
          if (state.tab !== 'shot') { toast('已切到「截图美化」并粘贴图片'); setTab('shot'); }
          addShotFiles([f]);
          e.preventDefault();
        }
        return;
      }
    }
  });

  document.getElementById('bgImageBtn').addEventListener('click', function () {
    pickImage(function (url) {
      state.shot.bgImage = url;
      state.shot.bgType = 'image';
      syncInputs();
      renderAll();
      scheduleSave();
      commit();
    });
  });

  document.querySelectorAll('[data-pick]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var path = btn.getAttribute('data-pick');
      pickImage(function (url) {
        setPath(state, path, url);
        renderAll();
        scheduleSave();
        commit();
      });
    });
  });

  /* ---------------- 打码交互 ---------------- */
  var maskBtn = document.getElementById('maskToggle');

  maskBtn.addEventListener('click', function () {
    maskMode = !maskMode;
    maskBtn.classList.toggle('is-on', maskMode);
    maskBtn.textContent = maskMode ? '停止框选打码' : '开启框选打码';
    canvas.classList.toggle('is-masking', maskMode);
    if (maskMode && state.tab !== 'shot') setTab('shot');
    if (maskMode) toast('在画布上按住拖动，框住要遮挡的区域');
  });

  document.getElementById('clearMasks').addEventListener('click', function () {
    var im = state.shot.images[activeIndex];
    if (!im) { toast('还没有素材'); return; }
    im.masks = [];
    renderThumbs();
    renderAll();
    scheduleSave();
    commit();
  });

  function toLogical(ev) {
    var r = canvas.getBoundingClientRect();
    var sx = canvas.width / r.width;
    var sy = canvas.height / r.height;
    return { x: (ev.clientX - r.left) * sx, y: (ev.clientY - r.top) * sy };
  }

  canvas.addEventListener('pointerdown', function (ev) {
    if (!maskMode || state.tab !== 'shot') return;
    var pt = toLogical(ev);
    var rect = hitRects.find(function (r) {
      return pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;
    });
    if (!rect) return;
    dragging = { rect: rect, start: pt };
    activeIndex = rect.index;
    canvas.setPointerCapture(ev.pointerId);
    ev.preventDefault();
  });

  var dragRAF = null;
  canvas.addEventListener('pointermove', function (ev) {
    if (!dragging) return;
    ev.preventDefault();
    dragging.cur = toLogical(ev);
    if (dragRAF) return;
    dragRAF = requestAnimationFrame(function () {
      dragRAF = null;
      if (!dragging) return;
      var pt = dragging.cur;
      var r = dragging.rect;
      var x1 = Math.max(r.x, Math.min(pt.x, dragging.start.x));
      var y1 = Math.max(r.y, Math.min(pt.y, dragging.start.y));
      var x2 = Math.min(r.x + r.w, Math.max(pt.x, dragging.start.x));
      var y2 = Math.min(r.y + r.h, Math.max(pt.y, dragging.start.y));

      var info = Render.draw(canvas, state, 1);
      hitRects = info.hitRects || [];
      var ctx = canvas.getContext('2d');
      ctx.save();
      ctx.setLineDash([12, 8]);
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#3b6cf6';
      ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);
      ctx.fillStyle = 'rgba(59,108,246,.16)';
      ctx.fillRect(x1, y1, x2 - x1, y2 - y1);
      ctx.restore();
    });
  });

  canvas.addEventListener('pointerup', function (ev) {
    if (!dragging) return;
    var pt = toLogical(ev);
    var r = dragging.rect;
    var sx = Math.max(r.x, Math.min(pt.x, dragging.start.x));
    var sy = Math.max(r.y, Math.min(pt.y, dragging.start.y));
    var ex = Math.min(r.x + r.w, Math.max(pt.x, dragging.start.x));
    var ey = Math.min(r.y + r.h, Math.max(pt.y, dragging.start.y));
    var dw = ex - sx, dh = ey - sy;
    dragging = null;

    if (dw < 8 || dh < 8) { renderAll(); return; }

    var im = state.shot.images[activeIndex];
    if (!im) { renderAll(); return; }
    im.masks.push({
      x: (sx - r.x) / r.w,
      y: (sy - r.y) / r.h,
      w: dw / r.w,
      h: dh / r.h,
      type: state.shot.maskType,
      color: '#1f2329'
    });
    renderThumbs();
    renderAll();
    scheduleSave();
    commit();
    toast('已添加遮挡区域');
  });

  canvas.addEventListener('pointercancel', function () {
    dragging = null;
    renderAll();
  });

  /* ---------------- 页签 ---------------- */
  function setTab(tab, silent) {
    state.tab = tab;
    document.querySelectorAll('.tab').forEach(function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-tab') === tab);
    });
    document.querySelectorAll('.pane').forEach(function (p) {
      p.hidden = p.getAttribute('data-pane') !== tab;
    });
    if (!silent) { renderAll(); scheduleSave(); commit(); }
  }

  document.getElementById('tabs').addEventListener('click', function (e) {
    var btn = e.target.closest('.tab');
    if (btn) setTab(btn.getAttribute('data-tab'));
  });

  /* ---------------- 缩放 ---------------- */
  zoomEl.addEventListener('input', function () {
    var size = Render.sizeOf(state);
    fitCanvas(size.w);
  });

  window.addEventListener('resize', function () {
    var size = Render.sizeOf(state);
    fitCanvas(size.w);
  });

  /* ---------------- 导出 ---------------- */
  var exportTries = 0;

  function exportPNG() {
    if (!Render.ready(state) && exportTries < 12) {
      exportTries++;
      toast('图片加载中…');
      setTimeout(exportPNG, 350);
      return;
    }
    exportTries = 0;
    var scale = Number(document.getElementById('exportScale').value) || 2;
    var c = document.createElement('canvas');
    var info = Render.draw(c, state, scale);

    var stamp = new Date();
    var pad = function (n) { return n < 10 ? '0' + n : '' + n; };
    var name = '素材-' + state.tab + '-' + stamp.getFullYear() + pad(stamp.getMonth() + 1) + pad(stamp.getDate()) + '-' + pad(stamp.getHours()) + pad(stamp.getMinutes()) + '.png';

    var done = function (blob) {
      if (!blob) { toast('导出失败，请重试'); return; }
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      toast('已导出 ' + info.w * scale + ' × ' + info.h * scale);
    };

    if (c.toBlob) c.toBlob(done, 'image/png');
    else {
      var data = c.toDataURL('image/png');
      var a2 = document.createElement('a');
      a2.href = data;
      a2.download = name;
      a2.click();
      toast('已导出');
    }
  }

  document.getElementById('exportBtn').addEventListener('click', exportPNG);

  /* ---------------- 工程文件 ---------------- */
  function downloadBlob(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  document.getElementById('saveProject').addEventListener('click', function () {
    var blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    downloadBlob(blob, '素材工作台工程-' + Date.now() + '.json');
    toast('工程已导出，可用于备份或换设备');
  });

  var projInput = document.createElement('input');
  projInput.type = 'file';
  projInput.accept = 'application/json,.json';

  document.getElementById('loadProject').addEventListener('click', function () { projInput.click(); });

  projInput.addEventListener('change', function () {
    var f = projInput.files && projInput.files[0];
    if (!f) return;
    var fr = new FileReader();
    fr.onload = function () {
      try {
        var data = JSON.parse(fr.result);
        state = deepFill(DEFAULT, data);
        activeIndex = 0;
        syncInputs();
        syncSubFields();
        renderMsgList();
        renderThumbs();
        renderComments('video');
        renderComments('post');
        renderPostThumbs();
        setTab(state.tab, true);
        renderAll();
        scheduleSave();
        commit();
        toast('工程已载入');
      } catch (e) {
        toast('文件格式不对，无法读取');
      }
    };
    fr.readAsText(f);
    projInput.value = '';
  });

  /* ---------------- 撤销按钮 ---------------- */
  document.getElementById('undoBtn').addEventListener('click', function () {
    clearTimeout(commitTimer);
    if (hIdx > 0) { hIdx--; applyHistory(); }
  });
  document.getElementById('redoBtn').addEventListener('click', function () {
    clearTimeout(commitTimer);
    if (hIdx < history.length - 1) { hIdx++; applyHistory(); }
  });

  document.addEventListener('keydown', function (e) {
    var meta = e.metaKey || e.ctrlKey;
    if (meta && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      document.getElementById(e.shiftKey ? 'redoBtn' : 'undoBtn').click();
    } else if (meta && e.key.toLowerCase() === 's') {
      e.preventDefault();
      document.getElementById('saveProject').click();
    }
  });

  /* ---------------- 启动 ---------------- */
  buildSubFields();
  syncInputs();
  syncSubFields();
  renderMsgList();
  renderThumbs();
  bindComments('video');
  bindComments('post');
  renderComments('video');
  renderComments('post');
  renderPostThumbs();
  setTab(state.tab || 'shot', true);
  renderAll();
  syncHistoryButtons();

  window.addEventListener('beforeunload', function () {
    try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) { }
  });
})();
