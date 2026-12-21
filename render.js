/* 素材工作台 · 绘制层
 * 所有图形都直接画在 Canvas 上，保证预览与导出完全一致。
 */
(function (global) {
  'use strict';

  var FONTS = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",system-ui,-apple-system,"Segoe UI",sans-serif';

  var RATIOS = {
    'p375': [750, 1624],
    'p390': [780, 1688],
    'p430': [860, 1864],
    'p360': [720, 1600],
    '1:1': [1080, 1080],
    '3:4': [1080, 1440],
    '9:16': [1080, 1920],
    '16:9': [1920, 1080]
  };

  /* ---------------- 图片缓存 ---------------- */
  var cache = new Map();
  var onReady = null;

  function imgOf(src) {
    if (!src) return null;
    var o = cache.get(src);
    if (o) return o.naturalWidth ? o : null;
    o = new Image();
    o.decoding = 'async';
    o.onload = function () { if (onReady) onReady(); };
    o.onerror = function () { if (onReady) onReady(); };
    o.src = src;
    cache.set(src, o);
    return null;
  }

  function allImages(st) {
    var list = [];
    if (st.shot) {
      (st.shot.images || []).forEach(function (i) { list.push(i.src); });
      if (st.shot.bgImage) list.push(st.shot.bgImage);
    }
    if (st.chat) {
      list.push(st.chat.avatar, st.chat.leftAvatar, st.chat.rightAvatar);
      (st.chat.messages || []).forEach(function (m) { if (m.image) list.push(m.image); });
    }
    if (st.data) list.push(st.data.logo);
    return list.filter(Boolean);
  }

  function ready(st) {
    var srcs = allImages(st);
    for (var i = 0; i < srcs.length; i++) {
      var o = cache.get(srcs[i]);
      if (!o || !o.naturalWidth) return false;
    }
    return true;
  }

  function setImageHook(fn) { onReady = fn; }

  /* ---------------- 基础工具 ---------------- */
  var measureCtx = null;
  function mctx() {
    if (!measureCtx) {
      var c = document.createElement('canvas');
      c.width = 8; c.height = 8;
      measureCtx = c.getContext('2d');
    }
    return measureCtx;
  }

  function rr(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, Math.min(w, h) / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function wrap(ctx, text, maxW) {
    var out = [];
    String(text == null ? '' : text).split('\n').forEach(function (par) {
      if (par === '') { out.push(''); return; }
      var line = '';
      for (var i = 0; i < par.length; i++) {
        var ch = par[i];
        var test = line + ch;
        if (ctx.measureText(test).width > maxW && line) {
          var sp = line.lastIndexOf(' ');
          if (sp > 0 && /[A-Za-z0-9]/.test(ch)) {
            out.push(line.slice(0, sp));
            line = line.slice(sp + 1) + ch;
          } else {
            out.push(line);
            line = ch;
          }
        } else {
          line = test;
        }
      }
      if (line) out.push(line);
    });
    return out;
  }

  function avatarBox(ctx, im, x, y, d, name, bg, fg, rad) {
    ctx.save();
    rr(ctx, x, y, d, d, rad == null ? Math.round(d * 0.12) : rad);
    ctx.clip();
    if (im) {
      cover(ctx, im, x, y, d, d);
    } else {
      ctx.fillStyle = bg || '#e6ebf5';
      ctx.fillRect(x, y, d, d);
      ctx.fillStyle = fg || '#8a919e';
      ctx.font = '600 ' + Math.round(d * 0.42) + 'px ' + FONTS;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(name || '·').slice(0, 1), x + d / 2, y + d / 2 + 1);
    }
    ctx.restore();
  }

  function cover(ctx, im, x, y, w, h) {
    var s = Math.max(w / im.naturalWidth, h / im.naturalHeight);
    var dw = im.naturalWidth * s, dh = im.naturalHeight * s;
    ctx.drawImage(im, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  }

  function hexA(hex, a) {
    var m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex || '');
    if (!m) return 'rgba(0,0,0,' + a + ')';
    return 'rgba(' + parseInt(m[1], 16) + ',' + parseInt(m[2], 16) + ',' + parseInt(m[3], 16) + ',' + a + ')';
  }

  function num(v) {
    var n = parseFloat(String(v == null ? '' : v).replace(/[^\d.\-]/g, ''));
    return isFinite(n) ? n : 0;
  }

  /* ---------------- 背景 ---------------- */
  function drawBg(ctx, type, c1, c2, W, H, imgSrc, veil) {
    ctx.fillStyle = c1 || '#ffffff';
    ctx.fillRect(0, 0, W, H);

    if (type === 'gradient') {
      var g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, c1 || '#ffffff');
      g.addColorStop(1, c2 || '#e8eef8');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    } else if (type === 'grid') {
      var step = Math.round(Math.min(W, H) / 16);
      ctx.strokeStyle = hexA(c2 || '#d7dee9', 0.75);
      ctx.lineWidth = Math.max(1, Math.round(W / 900));
      ctx.beginPath();
      for (var x = 0; x <= W; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
      for (var y = 0; y <= H; y += step) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
      ctx.stroke();
    } else if (type === 'blur' || type === 'image') {
      var im = imgOf(imgSrc);
      if (im) {
        if (type === 'blur') {
          var k = 12;
          var oc = document.createElement('canvas');
          oc.width = Math.max(8, Math.round(W / k));
          oc.height = Math.max(8, Math.round(H / k));
          var o = oc.getContext('2d');
          cover(o, im, 0, 0, oc.width, oc.height);
          ctx.save();
          if ('filter' in ctx) ctx.filter = 'blur(' + Math.round(W / 60) + 'px)';
          ctx.drawImage(oc, -W * 0.04, -H * 0.04, W * 1.08, H * 1.08);
          ctx.restore();
        } else {
          cover(ctx, im, 0, 0, W, H);
        }
      }
    }

    if (veil) {
      ctx.fillStyle = 'rgba(255,255,255,' + (veil / 100) + ')';
      ctx.fillRect(0, 0, W, H);
    }
  }

  function avatarCircle(ctx, im, x, y, d, name, bg, fg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x + d / 2, y + d / 2, d / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    if (im) {
      cover(ctx, im, x, y, d, d);
    } else {
      ctx.fillStyle = bg || '#e6ebf5';
      ctx.fillRect(x, y, d, d);
      ctx.fillStyle = fg || '#8a919e';
      ctx.font = '600 ' + Math.round(d * 0.42) + 'px ' + FONTS;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(name || '·').slice(0, 1), x + d / 2, y + d / 2 + 1);
    }
    ctx.restore();
  }

  /* ================= 模块 B：截图美化 ================= */
  function shotSlots(images, s, cx, cy, cw, ch) {
    var gap = s.gap || 0;
    var nodes = images.map(function (it) { return imgOf(it.src); });
    var slots = [];
    var i;

    if (images.length === 1 || s.layout === 'single') {
      var im0 = nodes[0];
      var r = { x: cx, y: cy, w: cw, h: ch, i: 0, contain: true };
      if (im0) {
        var sc = Math.min(cw / im0.naturalWidth, ch / im0.naturalHeight);
        var dw = im0.naturalWidth * sc, dh = im0.naturalHeight * sc;
        r.x = cx + (cw - dw) / 2;
        r.y = cy + (ch - dh) / 2;
        r.w = dw; r.h = dh;
      }
      slots.push(r);
    } else if (s.layout === 'compare') {
      var w2 = (cw - gap) / 2;
      for (i = 0; i < Math.min(2, images.length); i++) {
        slots.push({
          x: cx + i * (w2 + gap), y: cy, w: w2, h: ch, i: i,
          label: i === 0 ? (s.compareLeft || '') : (s.compareRight || '')
        });
      }
    } else if (s.layout === 'stack') {
      var aspects = nodes.map(function (im) { return im ? im.naturalHeight / im.naturalWidth : 0.62; });
      var total = aspects.reduce(function (a, b) { return a + b; }, 0) || 1;
      var gapTotal = gap * (images.length - 1);
      var w = cw;
      if (total * cw + gapTotal > ch) w = Math.max(60, (ch - gapTotal) / total);
      var blockH = total * w + gapTotal;
      var yy = cy + Math.max(0, (ch - blockH) / 2);
      var xx = cx + (cw - w) / 2;
      for (i = 0; i < images.length; i++) {
        var hh = aspects[i] * w;
        slots.push({ x: xx, y: yy, w: w, h: hh, i: i });
        yy += hh + gap;
      }
    } else {
      var n = images.length;
      var cols = n <= 1 ? 1 : (n <= 4 ? 2 : 3);
      var rows = Math.ceil(n / cols);
      var cellW = (cw - gap * (cols - 1)) / cols;
      var cellH = (ch - gap * (rows - 1)) / rows;
      for (i = 0; i < n; i++) {
        var r2 = Math.floor(i / cols), c2 = i % cols;
        slots.push({ x: cx + c2 * (cellW + gap), y: cy + r2 * (cellH + gap), w: cellW, h: cellH, i: i });
      }
    }
    return { slots: slots, nodes: nodes };
  }

  function applyMask(octx, im, mk, cw, ch, dw, dh, ox, oy) {
    var mx = mk.x * cw, my = mk.y * ch, mw = mk.w * cw, mh = mk.h * ch;
    if (mw < 3 || mh < 3) return;
    ox = ox || 0; oy = oy || 0;

    if (mk.type === 'solid') {
      octx.save();
      octx.fillStyle = mk.color || '#1f2329';
      octx.fillRect(mx, my, mw, mh);
      octx.restore();
      return;
    }

    if (mk.type === 'blur') {
      octx.save();
      octx.beginPath();
      octx.rect(mx, my, mw, mh);
      octx.clip();
      if ('filter' in octx) octx.filter = 'blur(' + Math.max(6, Math.round(Math.min(mw, mh) / 8)) + 'px)';
      octx.drawImage(im, ox, oy, dw, dh);
      octx.filter = 'none';
      octx.restore();
      return;
    }

    var sc = dw / im.naturalWidth;
    var block = Math.max(6, Math.round(Math.min(mw, mh) / 12));
    var tw = Math.max(1, Math.round(mw / block));
    var th = Math.max(1, Math.round(mh / block));
    var tmp = document.createElement('canvas');
    tmp.width = tw; tmp.height = th;
    var tctx = tmp.getContext('2d');
    var sx = (mx - ox) / sc, sy = (my - oy) / sc;
    var sw = mw / sc, sh = mh / sc;
    tctx.drawImage(im, sx, sy, sw, sh, 0, 0, tw, th);
    octx.save();
    octx.imageSmoothingEnabled = false;
    octx.drawImage(tmp, 0, 0, tw, th, mx, my, mw, mh);
    octx.imageSmoothingEnabled = true;
    octx.restore();
  }

  function drawSlot(ctx, src, slot, s, idx, scale, hitRects) {
    var im = imgOf(src);
    if (!im) {
      ctx.save();
      ctx.fillStyle = 'rgba(20,26,38,.06)';
      rr(ctx, slot.x, slot.y, slot.w, slot.h, 12);
      ctx.fill();
      ctx.restore();
      return;
    }

    var body = { x: slot.x, y: slot.y, w: slot.w, h: slot.h };
    var inset = 0, bar = 0, radius = s.frame === 'none' ? 0 : s.radius;

    if (s.frame === 'phone') { inset = Math.round(Math.min(body.w, body.h) * 0.028); radius = Math.min(body.w, body.h) * 0.09; }
    if (s.frame === 'browser') { bar = Math.round(Math.min(body.w * 0.09, 56)); radius = Math.min(radius, 20); }
    if (s.frame === 'round' || s.frame === 'none') { /* 直接用 slot 作为外框 */ }

    var content = {
      x: body.x + inset,
      y: body.y + inset + bar,
      w: body.w - inset * 2,
      h: body.h - inset * 2 - bar
    };
    if (content.w <= 2 || content.h <= 2) return;

    // 外框底色（手机 / 浏览器）
    if (s.frame === 'phone' || s.frame === 'browser') {
      ctx.save();
      if (s.shadow) {
        ctx.shadowColor = 'rgba(16,24,40,.28)';
        ctx.shadowBlur = s.shadowBlur * 0.7;
        ctx.shadowOffsetY = s.shadowBlur * 0.18;
      }
      ctx.fillStyle = s.frame === 'phone' ? '#1b1e24' : '#f3f5f8';
      rr(ctx, body.x, body.y, body.w, body.h, radius);
      ctx.fill();
      ctx.restore();
    } else if (s.shadow) {
      ctx.save();
      ctx.shadowColor = 'rgba(16,24,40,.22)';
      ctx.shadowBlur = s.shadowBlur;
      ctx.shadowOffsetY = s.shadowBlur * 0.22;
      ctx.fillStyle = '#ffffff';
      rr(ctx, body.x, body.y, body.w, body.h, radius);
      ctx.fill();
      ctx.restore();
    }

    if (s.frame === 'browser') {
      // 顶栏三个点
      var dotR = Math.max(3, bar * 0.12);
      var gapX = dotR * 2.9;
      var startX = body.x + Math.max(14, bar * 0.42);
      var cyy = body.y + inset + bar / 2;
      ['#ff5f57', '#febc2e', '#28c840'].forEach(function (col, i) {
        ctx.beginPath();
        ctx.fillStyle = col;
        ctx.arc(startX + i * gapX, cyy, dotR, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    if (s.frame === 'phone') {
      // 听筒
      ctx.fillStyle = '#0c0e11';
      var nw = Math.min(content.w * 0.18, 90), nh = Math.max(6, inset * 0.5);
      rr(ctx, body.x + body.w / 2 - nw / 2, body.y + inset * 0.5 - nh / 2, nw, nh, nh / 2);
      ctx.fill();
    }

    // 内容绘制到离屏画布（保证打码与圆角裁切干净）
    var cw = Math.max(1, Math.round(content.w * scale));
    var chh = Math.max(1, Math.round(content.h * scale));
    var off = document.createElement('canvas');
    off.width = cw; off.height = chh;
    var octx = off.getContext('2d');
    octx.scale(scale, scale);

    var sc2 = Math.max(content.w / im.naturalWidth, content.h / im.naturalHeight);
    var dw = im.naturalWidth * sc2, dh = im.naturalHeight * sc2;
    var ox = (content.w - dw) / 2, oy = (content.h - dh) / 2;
    octx.drawImage(im, ox, oy, dw, dh);

    var masks = (s.images[idx] && s.images[idx].masks) || [];
    masks.forEach(function (mk) { applyMask(octx, im, mk, content.w, content.h, dw, dh, ox, oy); });

    // 合成到主画布
    ctx.save();
    rr(ctx, content.x, content.y, content.w, content.h, Math.min(radius, content.w / 2, content.h / 2));
    ctx.clip();
    ctx.drawImage(off, content.x, content.y, content.w, content.h);
    ctx.restore();

    // 描边
    if (s.borderW > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,.85)';
      ctx.lineWidth = s.borderW;
      rr(ctx, content.x, content.y, content.w, content.h, Math.min(radius, content.w / 2, content.h / 2));
      ctx.stroke();
      ctx.restore();
    }

    if (slot.label) {
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,.94)';
      rr(ctx, slot.x + 16, slot.y + 16, Math.max(52, slot.label.length * 22 + 28), 44, 22);
      ctx.fill();
      ctx.fillStyle = '#2f4f9e';
      ctx.font = '600 22px ' + FONTS;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(slot.label, slot.x + 16 + Math.max(52, slot.label.length * 22 + 28) / 2, slot.y + 39);
      ctx.restore();
    }

    hitRects.push({ x: content.x, y: content.y, w: content.w, h: content.h, index: idx });
  }

  function drawShot(ctx, st, W, H, hitRects) {
    var s = st.shot;
    var firstSrc = s.images[0] ? s.images[0].src : '';
    drawBg(ctx, s.bgType, s.bgColor1, s.bgColor2, W, H, s.bgImage || firstSrc, s.veil || 0);

    var p = s.padding;
    var cx = p, cy = p, cw = W - p * 2, ch = H - p * 2;

    if (s.titleEnabled) {
      var th = Math.round(Math.min(cw * 0.09, 92));
      ctx.save();
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#1f2329';
      ctx.font = '700 ' + Math.round(th * 0.46) + 'px ' + FONTS;
      ctx.fillText(s.titleText || '', cx, cy + th / 2);
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(20,26,38,.34)';
      ctx.font = Math.round(th * 0.28) + 'px ' + FONTS;
      ctx.fillText('共 ' + s.images.length + ' 张', cx + cw, cy + th / 2);
      ctx.restore();
      cy += th + Math.round(s.gap || 0) * 0.5;
      ch -= th + Math.round(s.gap || 0) * 0.5;
    }

    if (!s.images.length) {
      ctx.save();
      ctx.fillStyle = 'rgba(20,26,38,.30)';
      ctx.font = '28px ' + FONTS;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('在左侧添加截图后，这里会显示预览', W / 2, H / 2);
      ctx.restore();
      return;
    }

    var packed = shotSlots(s.images, s, cx, cy, cw, ch);
    packed.slots.forEach(function (slot) {
      drawSlot(ctx, s.images[slot.i].src, slot, s, slot.i, 1, hitRects);
    });
  }

  /* ================= 模块 A：对话卡片 ================= */
  var CHAT_ROWGAP = 0.034;

  function chatChrome(c, W) {
    return {
      status: c.statusBarEnabled ? Math.round(W * 0.092) : 0,
      nav: c.navEnabled ? Math.round(W * 0.125) : 0,
      input: c.inputBarEnabled ? Math.round(W * 0.145) : 0
    };
  }

  function lumHex(hex) {
    var m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex || '');
    if (!m) return 1;
    return (0.299 * parseInt(m[1], 16) + 0.587 * parseInt(m[2], 16) + 0.114 * parseInt(m[3], 16)) / 255;
  }

  function chatMetrics(c, W) {
    var mc = mctx();
    var P = Math.round(W * 0.052);
    var AV = Math.round(W * 0.102);
    var GAP = Math.round(W * 0.022);
    var PADH = Math.round(W * 0.030);
    var PADV = Math.round(W * 0.016);
    var ch = chatChrome(c, W);
    var items = [];
    var y = ch.status + ch.nav + Math.round(W * 0.034);

    var maxBubbleW = Math.max(160, (W - 2 * P - AV - GAP) * (c.maxWidth / 100));

    (c.messages || []).forEach(function (m) {
      mc.font = c.fontSize + 'px ' + FONTS;
      var bw = 0, bh = 0, lines = null;

      if (m.type === 'image') {
        var im = imgOf(m.image);
        var ratio = im ? im.naturalHeight / im.naturalWidth : 1.3;
        bw = Math.min(maxBubbleW, W * 0.52);
        bh = bw * ratio;
      } else if (m.type === 'voice') {
        bw = Math.min(maxBubbleW, Math.max(W * 0.26, W * 0.18 + (m.seconds || 5) * W * 0.024));
        bh = c.fontSize * 1.2 + PADV * 2 + 8;
      } else if (m.type === 'emoji') {
        mc.font = Math.round(c.fontSize * 1.9) + 'px ' + FONTS;
        bw = Math.min(maxBubbleW, Math.ceil(mc.measureText(m.text || '😀').width) + 8);
        bh = Math.round(c.fontSize * 1.9 * 1.2);
      } else if (m.type === 'redpacket' || m.type === 'transfer') {
        bw = Math.min(W - 2 * P - AV - GAP, Math.round(W * 0.66));
        bh = Math.round(W * 0.200);
      } else if (m.type === 'system') {
        bw = 0;
        bh = Math.round(c.fontSize * 1.35);
      } else {
        lines = wrap(mc, m.text || '', Math.max(80, maxBubbleW - PADH * 2));
        var mw = 0;
        lines.forEach(function (l) { mw = Math.max(mw, mc.measureText(l).width); });
        bw = Math.min(maxBubbleW, Math.max(W * 0.14, Math.ceil(mw) + PADH * 2));
        bh = lines.length * c.fontSize * c.lineHeight + PADV * 2;
      }

      var nameH = c.showName ? Math.round(W * 0.032) : 0;
      var rowH = m.type === 'system'
        ? bh + Math.round(W * 0.035)
        : Math.max(AV, bh + nameH);
      items.push({ m: m, y: y, bw: bw, bh: bh, nameH: nameH, rowH: rowH, lines: lines });
      y += rowH + Math.round(W * CHAT_ROWGAP);
    });

    var endY = y - Math.round(W * CHAT_ROWGAP) + Math.round(W * 0.01);
    var footH = c.footerEnabled ? Math.round(W * 0.09) : 0;
    var reserve = footH + ch.input + Math.round(W * 0.10);
    var base = RATIOS[c.ratio] || [750, 1624];
    var H = Math.max(base[1], Math.ceil(endY + reserve));

    return {
      W: W, H: H, items: items, endY: endY, footH: footH, maxBubbleW: maxBubbleW,
      P: P, AV: AV, GAP: GAP, PADH: PADH, PADV: PADV, chrome: ch
    };
  }

  /* ---- 手机外壳：状态栏 / 导航栏 / 输入栏 ---- */
  function drawSignal(ctx, x, cy, w, color) {
    var n = 4;
    var gap = w * 0.13;
    var bw = (w - gap * (n - 1)) / n;
    var bh = w * 0.62;
    var bottom = cy + bh / 2;
    ctx.save();
    ctx.fillStyle = color;
    for (var i = 0; i < n; i++) {
      var hh = bh * (0.46 + i * (0.54 / (n - 1)));
      rr(ctx, x + i * (bw + gap), bottom - hh, bw, hh, bw * 0.38);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawWifi(ctx, cx, cy, w, color) {
    var r = w * 0.48;
    var oy = cy + r * 0.52;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(1.6, w * 0.095);
    for (var i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(cx, oy, r * (0.34 + i * 0.31), -Math.PI * 0.76, -Math.PI * 0.24);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(cx, oy, Math.max(1.6, w * 0.075), 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }

  function drawBattery(ctx, x, y, w, h, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2, w * 0.045);
    rr(ctx, x, y, w, h, h * 0.32);
    ctx.globalAlpha = 0.55;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = color;
    rr(ctx, x + w * 0.08, y + h * 0.16, w * 0.66, h * 0.68, h * 0.22);
    ctx.fill();
    rr(ctx, x + w + h * 0.07, y + h * 0.32, h * 0.16, h * 0.36, h * 0.1);
    ctx.fill();
    ctx.restore();
  }

  function drawStatusBar(ctx, W, h, timeText, color) {
    var pad = Math.round(W * 0.055);
    var fs = Math.round(h * 0.40);
    var cy = h * 0.56;

    ctx.save();
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '600 ' + fs + 'px ' + FONTS;
    ctx.fillText(timeText, pad, cy);

    var iconGap = Math.round(W * 0.026);
    var battW = Math.round(W * 0.052), battH = Math.round(battW * 0.46);
    var bx = W - pad - battW - Math.round(W * 0.004);
    drawBattery(ctx, bx, cy - battH / 2, battW, battH, color);

    var wifiW = Math.round(W * 0.038);
    var wifiCx = bx - iconGap - wifiW / 2;
    drawWifi(ctx, wifiCx, cy, wifiW, color);

    var sw = Math.round(W * 0.042);
    drawSignal(ctx, wifiCx - wifiW / 2 - iconGap - sw, cy, sw, color);
    ctx.restore();
  }

  function drawNavBar(ctx, W, top, h, title, color) {
    var cy = top + h / 2;
    ctx.save();

    // 返回箭头
    var ax = Math.round(W * 0.062);
    var as = Math.round(h * 0.20);
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(3, Math.round(W * 0.0045));
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(ax + as * 0.55, cy - as);
    ctx.lineTo(ax - as * 0.35, cy);
    ctx.lineTo(ax + as * 0.55, cy + as);
    ctx.stroke();

    // 标题（单行，自动缩放不超宽）
    var fs = Math.round(h * 0.38);
    var maxW = W * 0.60;
    ctx.font = '600 ' + fs + 'px ' + FONTS;
    var tw = ctx.measureText(title).width;
    if (tw > maxW) {
      fs = Math.max(12, Math.round(fs * maxW / tw));
      ctx.font = '600 ' + fs + 'px ' + FONTS;
    }
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, W / 2, cy + 1);

    // 更多
    var dx = W - Math.round(W * 0.075);
    var dr = Math.max(3, Math.round(W * 0.0048));
    for (var i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.arc(dx + i * dr * 2.6, cy, dr, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = 'rgba(20,26,38,.08)';
    ctx.fillRect(0, top + h - 1, W, 1);
    ctx.restore();
  }

  /* 底部三个图标统一：同一中心、同一视觉高度(0.84s)、同一描边宽度 */
  function iconStroke(s) { return Math.max(2, Math.round(s * 0.090)); }

  function drawMic(ctx, cx, cy, s, color) {
    var r = s * 0.42;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = iconStroke(s);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    var bx = cx - r * 0.34;
    ctx.beginPath();
    ctx.moveTo(bx - r * 0.18, cy - r * 0.15);
    ctx.lineTo(bx - r * 0.02, cy - r * 0.15);
    ctx.lineTo(bx + r * 0.20, cy - r * 0.38);
    ctx.lineTo(bx + r * 0.20, cy + r * 0.38);
    ctx.lineTo(bx - r * 0.02, cy + r * 0.15);
    ctx.lineTo(bx - r * 0.18, cy + r * 0.15);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + r * 0.08, cy, r * 0.32, -Math.PI * 0.32, Math.PI * 0.32);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + r * 0.08, cy, r * 0.56, -Math.PI * 0.28, Math.PI * 0.28);
    ctx.stroke();
    ctx.restore();
  }

  function drawEmoji(ctx, cx, cy, s, color) {
    var r = s * 0.42;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = iconStroke(s);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy + r * 0.04, r * 0.52, Math.PI * 0.16, Math.PI * 0.84);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx - r * 0.35, cy - r * 0.33, Math.max(1.5, s * 0.052), 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + r * 0.35, cy - r * 0.33, Math.max(1.5, s * 0.052), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPlusBtn(ctx, cx, cy, s, color) {
    var r = s * 0.42;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = iconStroke(s);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.45, cy);
    ctx.lineTo(cx + r * 0.45, cy);
    ctx.moveTo(cx, cy - r * 0.45);
    ctx.lineTo(cx, cy + r * 0.45);
    ctx.stroke();
    ctx.restore();
  }

  function drawInputBar(ctx, W, H, h, c, fg) {
    var y0 = H - h;
    ctx.save();
    ctx.fillStyle = '#f7f7f7';
    ctx.fillRect(0, y0, W, h);
    ctx.fillStyle = 'rgba(0,0,0,.07)';
    ctx.fillRect(0, y0, W, 1);

    var pad = Math.round(W * 0.030);
    var icon = Math.round(h * 0.44);
    var gap = Math.round(W * 0.022);
    var fh = Math.round(h * 0.56);
    var cy = y0 + h / 2;
    var ink = '#1f2329';
    var sendOn = !!c.sendEnabled;
    var sendW = sendOn ? Math.round(W * 0.125) : 0;

    var x = pad;
    drawMic(ctx, x + icon / 2, cy, icon, ink);
    x += icon + gap;

    var fieldW = W - pad * 2 - icon * 3 - gap * (sendOn ? 4 : 3) - sendW;

    rr(ctx, x, cy - fh / 2, fieldW, fh, fh * 0.20);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    ctx.save();
    rr(ctx, x, cy - fh / 2, fieldW, fh, fh * 0.20);
    ctx.clip();
    ctx.fillStyle = '#b6bcc6';
    ctx.font = Math.round(fh * 0.40) + 'px ' + FONTS;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(c.inputPlaceholder || '可按住 转文字', x + fieldW / 2, cy + 1);
    ctx.restore();

    x += fieldW + gap;

    drawEmoji(ctx, x + icon / 2, cy, icon, ink);
    x += icon + gap;
    drawPlusBtn(ctx, x + icon / 2, cy, icon, ink);
    x += icon + gap;

    if (sendOn) {
      rr(ctx, x, cy - fh / 2, sendW, fh, fh * 0.24);
      ctx.fillStyle = c.rightBubble || '#95ec69';
      ctx.fill();
      ctx.fillStyle = c.rightText || '#111111';
      ctx.font = '600 ' + Math.round(fh * 0.36) + 'px ' + FONTS;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('发送', x + sendW / 2, cy + 1);
    }

    // 底部home指示条
    var hbW = Math.round(W * 0.34);
    var hbH = Math.max(3, Math.round(W * 0.0072));
    rr(ctx, (W - hbW) / 2, H - hbH - Math.round(h * 0.095), hbW, hbH, hbH / 2);
    ctx.fillStyle = 'rgba(0,0,0,.28)';
    ctx.fill();
    ctx.restore();
  }

  function drawCardBubble(ctx, kind, m, bx, by, bw, bh, isRight) {
    var done = /已/.test(m.status || '');
    var pad = Math.round(bh * 0.165);
    var fill = done ? '#F9CB93' : '#F3A23C';

    ctx.save();
    ctx.fillStyle = fill;

    // 中间位置的小尾巴
    var tw = Math.round(bh * 0.095);
    var cy0 = by + bh * 0.5;
    ctx.beginPath();
    if (isRight) {
      ctx.moveTo(bx + bw - 2, cy0 - bh * 0.075);
      ctx.lineTo(bx + bw + tw, cy0);
      ctx.lineTo(bx + bw - 2, cy0 + bh * 0.075);
    } else {
      ctx.moveTo(bx + 2, cy0 - bh * 0.075);
      ctx.lineTo(bx - tw, cy0);
      ctx.lineTo(bx + 2, cy0 + bh * 0.075);
    }
    ctx.closePath();
    ctx.fill();

    rr(ctx, bx, by, bw, bh, Math.round(bh * 0.075));
    ctx.fill();

    // 左侧图标
    var d = Math.round(bh * 0.42);
    var ix = bx + pad + Math.round(bh * 0.02);
    var iy = by + Math.round(bh * 0.235);
    var cx = ix + d / 2;
    var cy = iy + d / 2;
    var lw = Math.max(2, d * 0.055);

    if (kind === 'transfer') {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = lw;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.arc(cx, cy, d / 2 - lw / 2, 0, Math.PI * 2);
      ctx.stroke();
      if (done) {
        ctx.beginPath();
        ctx.moveTo(cx - d * 0.17, cy + d * 0.01);
        ctx.lineTo(cx - d * 0.04, cy + d * 0.14);
        ctx.lineTo(cx + d * 0.19, cy - d * 0.13);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(cx - d * 0.16, cy - d * 0.11);
        ctx.lineTo(cx + d * 0.16, cy - d * 0.11);
        ctx.moveTo(cx + d * 0.16, cy - d * 0.11);
        ctx.lineTo(cx + d * 0.05, cy - d * 0.22);
        ctx.moveTo(cx + d * 0.16, cy + d * 0.11);
        ctx.lineTo(cx - d * 0.16, cy + d * 0.11);
        ctx.moveTo(cx - d * 0.16, cy + d * 0.11);
        ctx.lineTo(cx - d * 0.05, cy + d * 0.22);
        ctx.stroke();
      }
    } else {
      var ew = d * 0.70, eh = d * 0.84;
      var ex = cx - ew / 2, ey = cy - eh / 2;
      ctx.fillStyle = '#E2524A';
      rr(ctx, ex, ey, ew, eh, ew * 0.10);
      ctx.fill();
      ctx.save();
      rr(ctx, ex, ey, ew, eh, ew * 0.10);
      ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,.24)';
      ctx.beginPath();
      ctx.arc(cx, ey + eh * 0.02, ew * 0.66, Math.PI * 1.02, Math.PI * 1.98);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#F7C948';
      ctx.beginPath();
      ctx.arc(cx, ey + eh * 0.52, ew * 0.17, 0, Math.PI * 2);
      ctx.fill();
    }

    // 文案
    var tx = ix + d + Math.round(bh * 0.13);
    var avail = bx + bw - pad - tx;

    var title = kind === 'redpacket'
      ? (m.text || '恭喜发财，大吉大利')
      : ('¥' + (m.amount || '0.00'));
    var sub = m.status || (kind === 'redpacket' ? '待领取' : '你发起了一笔转账');
    var label = kind === 'redpacket' ? '微信红包' : '转账';

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 ' + Math.round(bh * 0.205) + 'px ' + FONTS;
    var t = title;
    while (ctx.measureText(t).width > avail && t.length > 1) t = t.slice(0, -1);
    if (t !== title) t = t.slice(0, -1) + '…';
    ctx.fillText(t, tx, by + Math.round(bh * 0.375));

    ctx.fillStyle = 'rgba(255,255,255,.94)';
    ctx.font = Math.round(bh * 0.150) + 'px ' + FONTS;
    var s2 = sub;
    while (ctx.measureText(s2).width > avail && s2.length > 1) s2 = s2.slice(0, -1);
    if (s2 !== sub) s2 = s2.slice(0, -1) + '…';
    ctx.fillText(s2, tx, by + Math.round(bh * 0.625));

    ctx.fillStyle = 'rgba(255,255,255,.62)';
    ctx.font = Math.round(bh * 0.125) + 'px ' + FONTS;
    ctx.fillText(label, bx + pad, by + bh - Math.round(bh * 0.16));

    ctx.restore();
  }

  // 系统消息（居中灰字 + 小图标 + 橙色关键词）
  function drawSystemMsg(ctx, W, y, m) {
    var fs = Math.round(W * 0.030);
    var t1 = m.text || '你领取了';
    var t2 = m.link || '';
    var iconS = Math.round(W * 0.034);
    var gap = Math.round(W * 0.012);

    ctx.save();
    ctx.font = fs + 'px ' + FONTS;
    var w1 = ctx.measureText(t1).width;
    var w2 = t2 ? ctx.measureText(t2).width : 0;
    var total = iconS + gap + w1 + w2;
    var x = (W - total) / 2;
    var cy = y + fs * 0.68;

    ctx.fillStyle = '#E2524A';
    rr(ctx, x, cy - iconS * 0.50, iconS, iconS * 0.90, iconS * 0.22);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,214,140,.95)';
    ctx.beginPath();
    ctx.arc(x + iconS * 0.5, cy - iconS * 0.02, iconS * 0.16, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    x += iconS + gap;
    ctx.fillStyle = '#9c9fa5';
    ctx.fillText(t1, x, cy);
    if (t2) {
      ctx.fillStyle = '#e8873c';
      ctx.fillText(t2, x + w1, cy);
    }
    ctx.restore();
  }

  function drawChat(ctx, st, W, hitRects) {
    var c = st.chat;
    var L = chatMetrics(c, W);
    var H = L.H;
    var P = L.P;
    var fg = lumHex(c.bgColor1) < 0.55 ? '#ffffff' : '#1f2329';

    drawBg(ctx, c.bgType, c.bgColor1, c.bgColor2, W, H, null, 0);

    if (L.chrome.status) drawStatusBar(ctx, W, L.chrome.status, c.statusTime || '9:41', fg);
    if (L.chrome.nav) drawNavBar(ctx, W, L.chrome.status, L.chrome.nav, c.title || '消息', fg);

    L.items.forEach(function (it) {
      var m = it.m;
      if (m.type === 'system') {
        drawSystemMsg(ctx, W, it.y, m);
        return;
      }
      var isRight = m.side === 'right';
      var avX = isRight ? W - P - L.AV : P;
      var avSrc = isRight ? c.rightAvatar : c.leftAvatar;
      var nm = (isRight ? c.rightName : c.leftName) || '';
      var avBg = isRight ? '#dbe5ff' : '#e9edf5';
      var avFg = isRight ? '#3b6cf6' : '#8a919e';
      if (c.avatarShape === 'circle') {
        avatarCircle(ctx, imgOf(avSrc), avX, it.y, L.AV, nm, avBg, avFg);
      } else {
        avatarBox(ctx, imgOf(avSrc), avX, it.y, L.AV, nm, avBg, avFg, Math.round(L.AV * 0.14));
      }

      var bx = isRight ? (W - P - L.AV - L.GAP - it.bw) : (P + L.AV + L.GAP);
      var by = it.y + it.nameH;

      if (it.nameH) {
        ctx.textAlign = isRight ? 'right' : 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillStyle = '#98a0ae';
        ctx.font = '22px ' + FONTS;
        ctx.fillText(nm, isRight ? bx + it.bw : bx, it.y + 24);
      }

      var bFill = isRight ? c.rightBubble : c.leftBubble;
      var bText = isRight ? c.rightText : c.leftText;
      var rad = c.radius;

      // 气泡本体（表情 / 红包 / 转账 用自己的样式）
      if (m.type !== 'emoji' && m.type !== 'redpacket' && m.type !== 'transfer') {
        ctx.save();
        ctx.fillStyle = bFill;

        rr(ctx, bx, by, it.bw, it.bh, rad);
        ctx.fill();

        // 小尾巴：位于上边缘偏下，尖端朝头像
        if (c.tailEnabled && (m.type === 'text' || m.type === 'voice')) {
          var tw = Math.round(c.fontSize * 0.34);
          var th = Math.round(c.fontSize * 0.62);
          var ty = by + Math.round(c.fontSize * 0.95);
          ctx.beginPath();
          if (isRight) {
            ctx.moveTo(bx + it.bw - 1, ty);
            ctx.lineTo(bx + it.bw + tw, ty + th * 0.5);
            ctx.lineTo(bx + it.bw - 1, ty + th);
          } else {
            ctx.moveTo(bx + 1, ty);
            ctx.lineTo(bx - tw, ty + th * 0.5);
            ctx.lineTo(bx + 1, ty + th);
          }
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      if (m.highlight && m.type !== 'emoji') {
        ctx.save();
        ctx.strokeStyle = '#e8a33d';
        ctx.lineWidth = 5;
        rr(ctx, bx, by, it.bw, it.bh, rad);
        ctx.stroke();
        ctx.restore();
      }

      if (m.type === 'image') {
        var im = imgOf(m.image);
        ctx.save();
        rr(ctx, bx, by, it.bw, it.bh, rad);
        ctx.clip();
        if (im) cover(ctx, im, bx, by, it.bw, it.bh);
        else { ctx.fillStyle = 'rgba(20,26,38,.10)'; ctx.fillRect(bx, by, it.bw, it.bh); }
        ctx.restore();
      } else if (m.type === 'voice') {
        var iconX = bx + L.PADH + 6;
        var midY = by + it.bh / 2;
        ctx.save();
        ctx.strokeStyle = bText;
        ctx.fillStyle = bText;
        ctx.globalAlpha = 0.85;
        // 声波
        for (var bi = 0; bi < 4; bi++) {
          var hh2 = (it.bh * 0.16) * (1 + (bi % 2 === 0 ? 0.9 : 0.35));
          rr(ctx, iconX + bi * 13, midY - hh2, 6, hh2 * 2, 3);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.font = '26px ' + FONTS;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText((m.seconds || 5) + '″', iconX + 4 * 13 + 14, midY + 1);
        ctx.restore();
      } else if (m.type === 'redpacket' || m.type === 'transfer') {
        drawCardBubble(ctx, m.type, m, bx, by, it.bw, it.bh, isRight);
      } else if (m.type === 'emoji') {
        var efs = Math.round(c.fontSize * 1.9);
        ctx.save();
        ctx.font = efs + 'px ' + FONTS;
        ctx.textAlign = isRight ? 'right' : 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillStyle = '#1f2329';
        ctx.fillText(m.text || '😀', isRight ? bx + it.bw - 6 : bx + 6, by + efs);
        ctx.restore();
      } else {
        var lh = c.fontSize * c.lineHeight;
        ctx.fillStyle = bText;
        ctx.font = c.fontSize + 'px ' + FONTS;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        var ty = by + L.PADV;
        (it.lines || []).forEach(function (line) {
          ctx.fillText(line, bx + L.PADH, ty);
          ty += lh;
        });
      }
    });

    if (c.footerEnabled) {
      var fy = Math.max(L.endY + 6, H - L.chrome.input - Math.round(W * 0.13));
      ctx.fillStyle = 'rgba(20,26,38,.10)';
      ctx.fillRect(W / 2 - 60, fy, 120, 2);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#98a0ae';
      ctx.font = '24px ' + FONTS;
      ctx.fillText(c.footerText || '', W / 2, fy + 30);
    }

    // 底部输入栏
    if (L.chrome.input) drawInputBar(ctx, W, H, L.chrome.input, c, fg);

    // 固定示例标注（不可关闭）
    ctx.save();
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = 'rgba(18,26,40,.36)';
    ctx.font = '24px ' + FONTS;
    ctx.fillText(c.watermark || '示例内容 · DEMO', W - P, H - L.chrome.input - Math.round(W * 0.022));
    ctx.restore();
  }

  /* ================= 模块 C：数据卡片 ================= */
  function drawRing(ctx, cx, cy, r, pct, accent) {
    pct = Math.max(0, Math.min(1, pct));
    ctx.save();
    ctx.lineWidth = Math.max(10, r * 0.2);
    ctx.strokeStyle = 'rgba(20,26,38,.10)';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = accent;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
    ctx.stroke();
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#1f2329';
    ctx.font = '700 ' + Math.round(r * 0.5) + 'px ' + FONTS;
    ctx.fillText(Math.round(pct * 100) + '%', cx, cy + r * 0.02);
  }

  function drawBars(ctx, x, y, w, h, subs, accent) {
    var list = subs.filter(function (s) { return s.v || s.l; }).slice(0, 4);
    if (!list.length) return;
    var max = Math.max.apply(null, list.map(function (s) { return Math.abs(num(s.v)) || 1; }));
    var rowH = Math.min(h / list.length, 92);
    var gap = (h - rowH * list.length) / Math.max(1, list.length - 1);

    list.forEach(function (s, i) {
      var ry = y + i * (rowH + (isFinite(gap) ? gap : 0));
      var labelW = Math.round(w * 0.28);
      var pct = Math.max(0.03, Math.abs(num(s.v)) / max);

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#697080';
      ctx.font = '24px ' + FONTS;
      ctx.fillText(s.l || '', x, ry + rowH / 2);

      var barX = x + labelW;
      var barW = w - labelW - 90;
      ctx.fillStyle = 'rgba(20,26,38,.07)';
      rr(ctx, barX, ry + rowH / 2 - 12, barW, 24, 12);
      ctx.fill();

      ctx.fillStyle = accent;
      rr(ctx, barX, ry + rowH / 2 - 12, Math.max(24, barW * pct), 24, 12);
      ctx.fill();

      ctx.textAlign = 'right';
      ctx.fillStyle = '#1f2329';
      ctx.font = '600 26px ' + FONTS;
      ctx.fillText(String(s.v || ''), x + w, ry + rowH / 2);
    });
  }

  function drawSpark(ctx, x, y, w, h, raw, accent) {
    var pts = String(raw || '').split(/[,，\s]+/).map(num).filter(function (n) { return isFinite(n); });
    if (pts.length < 2) pts = [0, 0];
    var max = Math.max.apply(null, pts), min = Math.min.apply(null, pts);
    if (max === min) { max = min + 1; }

    var px = function (i) { return x + (w * i) / (pts.length - 1); };
    var py = function (v) { return y + h - ((v - min) / (max - min)) * h * 0.86 - h * 0.07; };

    ctx.save();
    var g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, hexA(accent, 0.28));
    g.addColorStop(1, hexA(accent, 0.02));
    ctx.beginPath();
    ctx.moveTo(px(0), y + h);
    pts.forEach(function (v, i) { ctx.lineTo(px(i), py(v)); });
    ctx.lineTo(px(pts.length - 1), y + h);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();

    ctx.beginPath();
    pts.forEach(function (v, i) {
      if (i === 0) ctx.moveTo(px(i), py(v)); else ctx.lineTo(px(i), py(v));
    });
    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(4, w * 0.006);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();

    pts.forEach(function (v, i) {
      ctx.beginPath();
      ctx.fillStyle = '#fff';
      ctx.arc(px(i), py(v), Math.max(5, w * 0.008), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = Math.max(3, w * 0.004);
      ctx.stroke();
    });
    ctx.restore();
  }

  function drawData(ctx, st, W, H) {
    var d = st.data;
    var P = Math.round(W * 0.078);
    drawBg(ctx, d.bgType, d.bgColor1, d.bgColor2, W, H, null, 0);

    var topY = P + Math.round(W * 0.05);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    if (d.title) {
      var tfs = Math.round(W * 0.048);
      ctx.fillStyle = '#1f2329';
      ctx.font = '700 ' + tfs + 'px ' + FONTS;
      ctx.fillText(d.title, P, topY);
      topY += tfs + Math.round(W * 0.026);
    }
    if (d.subtitle) {
      var sfs = Math.round(W * 0.026);
      ctx.fillStyle = '#8a919e';
      ctx.font = sfs + 'px ' + FONTS;
      ctx.fillText(d.subtitle, P, topY);
      topY += sfs + Math.round(W * 0.02);
    }

    var subs = (d.subs || []).filter(function (s) { return s.v || s.l; }).slice(0, 4);
    var footerY = H - P;

    if (d.layout === 'grid') {
      var cells = [{ v: d.mainValue, u: d.mainUnit, l: d.mainLabel, main: true }].concat(
        subs.map(function (s) { return { v: s.v, u: '', l: s.l }; })
      );
      var cols = cells.length > 4 ? 2 : 2;
      var rows = Math.ceil(cells.length / cols);
      var areaTop = topY + Math.round(W * 0.02);
      var areaH = footerY - 70 - areaTop;
      var gapC = Math.round(W * 0.024);
      var cellW = (W - P * 2 - gapC * (cols - 1)) / cols;
      var cellH = (areaH - gapC * (rows - 1)) / rows;

      cells.forEach(function (cell, i) {
        var r = Math.floor(i / cols), c2 = i % cols;
        var x = P + c2 * (cellW + gapC);
        var y = areaTop + r * (cellH + gapC);
        ctx.save();
        ctx.fillStyle = 'rgba(255,255,255,.86)';
        ctx.shadowColor = 'rgba(16,24,40,.06)';
        ctx.shadowBlur = 20;
        ctx.shadowOffsetY = 6;
        rr(ctx, x, y, cellW, cellH, Math.round(W * 0.018));
        ctx.fill();
        ctx.restore();

        ctx.textAlign = 'left';
        ctx.fillStyle = cell.main ? d.accent : '#1f2329';
        var vfs = Math.round(Math.min(cellW * 0.30, cellH * 0.42));
        ctx.font = '800 ' + vfs + 'px ' + FONTS;
        var val = String(cell.v || '0');
        var uw = 0;
        if (cell.u) {
          ctx.font = '700 ' + Math.round(vfs * 0.4) + 'px ' + FONTS;
          uw = ctx.measureText(cell.u).width + 8;
          ctx.font = '800 ' + vfs + 'px ' + FONTS;
        }
        var vw = ctx.measureText(val).width;
        var scaleD = Math.min(1, (cellW - 56 - uw) / Math.max(1, vw));
        vfs = Math.round(vfs * scaleD);

        var baseY = y + cellH * 0.56;
        ctx.fillStyle = cell.main ? d.accent : '#1f2329';
        ctx.font = '800 ' + vfs + 'px ' + FONTS;
        var vw2 = ctx.measureText(val).width;
        ctx.fillText(val, x + 28, baseY);
        if (cell.u) {
          ctx.font = '700 ' + Math.round(vfs * 0.42) + 'px ' + FONTS;
          ctx.fillText(cell.u, x + 28 + vw2 + 6, baseY - vfs * 0.12);
        }
        ctx.fillStyle = '#8a919e';
        ctx.font = Math.round(Math.min(W * 0.024, cellH * 0.14)) + 'px ' + FONTS;
        ctx.fillText(cell.l || '', x + 28, baseY + Math.round(W * 0.036));
      });

    } else if (d.layout === 'split') {
      var halfW = (W - P * 2 - Math.round(W * 0.06)) / 2;
      var cyMid = topY + (footerY - 60 - topY) / 2;
      var unit = d.mainUnit || '';
      var fs = Math.round(Math.min(W * 0.20, halfW * 0.5));
      ctx.font = '800 ' + fs + 'px ' + FONTS;
      var vwid = ctx.measureText(d.mainValue || '0').width;
      var uwid = 0;
      if (unit) {
        ctx.font = '700 ' + Math.round(fs * 0.4) + 'px ' + FONTS;
        uwid = ctx.measureText(unit).width + 8;
      }
      var total2 = vwid + uwid;
      var fit = Math.min(1, (halfW - 10) / Math.max(1, total2));
      fs = Math.round(fs * fit);

      ctx.textAlign = 'left';
      ctx.font = '800 ' + fs + 'px ' + FONTS;
      ctx.fillStyle = d.accent;
      var vw3 = ctx.measureText(d.mainValue || '0').width;
      ctx.fillText(d.mainValue || '0', P, cyMid);
      if (unit) {
        ctx.font = '700 ' + Math.round(fs * 0.42) + 'px ' + FONTS;
        ctx.fillText(unit, P + vw3 + 8, cyMid - fs * 0.12);
      }
      ctx.fillStyle = '#8a919e';
      ctx.font = Math.round(W * 0.03) + 'px ' + FONTS;
      ctx.fillText(d.mainLabel || '', P, cyMid + Math.round(W * 0.048));

      var chartX = P + halfW + Math.round(W * 0.06);
      var chartY = topY + Math.round(W * 0.02);
      var chartH = footerY - 70 - chartY;
      drawChartBlock(ctx, d, chartX, chartY, halfW, chartH, subs);

    } else {
      // hero
      var baseY2 = Math.round(H * 0.46);
      var unit2 = d.mainUnit || '';
      var fsz = Math.round(W * 0.30);
      ctx.font = '800 ' + fsz + 'px ' + FONTS;
      var w1 = ctx.measureText(d.mainValue || '0').width;
      var w2 = 0;
      if (unit2) {
        ctx.font = '700 ' + Math.round(fsz * 0.4) + 'px ' + FONTS;
        w2 = ctx.measureText(unit2).width + Math.round(fsz * 0.05);
      }
      var tot = w1 + w2;
      var k = Math.min(1, (W - P * 2) / Math.max(1, tot));
      fsz = Math.round(fsz * k);

      ctx.font = '800 ' + fsz + 'px ' + FONTS;
      var w1b = ctx.measureText(d.mainValue || '0').width;
      var w2b = 0;
      if (unit2) {
        ctx.font = '700 ' + Math.round(fsz * 0.4) + 'px ' + FONTS;
        w2b = k > 0 ? ctx.measureText(unit2).width + Math.round(fsz * 0.05) : 0;
      }
      var startX = W / 2 - (w1b + w2b) / 2;

      ctx.textAlign = 'left';
      ctx.fillStyle = d.accent;
      ctx.font = '800 ' + fsz + 'px ' + FONTS;
      ctx.fillText(d.mainValue || '0', startX, baseY2);
      if (unit2) {
        ctx.font = '700 ' + Math.round(fsz * 0.4) + 'px ' + FONTS;
        ctx.fillText(unit2, startX + w1b + Math.round(fsz * 0.05), baseY2 - fsz * 0.1);
      }

      ctx.textAlign = 'center';
      ctx.fillStyle = '#697080';
      ctx.font = Math.round(W * 0.03) + 'px ' + FONTS;
      ctx.fillText(d.mainLabel || '', W / 2, baseY2 + Math.round(W * 0.058));

      if (d.chart === 'ring') {
        drawRing(ctx, W / 2, baseY2 + Math.round(W * 0.20), Math.round(W * 0.09),
          num(d.ringValue) / Math.max(1, num(d.ringTarget) || 100), d.accent);
      } else if (d.chart === 'spark') {
        drawSpark(ctx, P, baseY2 + Math.round(W * 0.10), W - P * 2, Math.round(W * 0.16), d.sparkRaw, d.accent);
      } else if (d.chart === 'bar') {
        drawBars(ctx, P, baseY2 + Math.round(W * 0.09), W - P * 2, Math.round(W * 0.20), subs, d.accent);
      }

      if (subs.length && d.chart === 'none') {
        var rowY = footerY - Math.round(W * 0.075);
        var colW = (W - P * 2) / subs.length;
        subs.forEach(function (s, i) {
          var x = P + colW * i + colW / 2;
          ctx.textAlign = 'center';
          ctx.fillStyle = '#1f2329';
          ctx.font = '700 ' + Math.round(W * 0.05) + 'px ' + FONTS;
          ctx.fillText(String(s.v || ''), x, rowY);
          ctx.fillStyle = '#8a919e';
          ctx.font = Math.round(W * 0.023) + 'px ' + FONTS;
          ctx.fillText(s.l || '', x, rowY + Math.round(W * 0.034));
        });
      }
    }

    // 页脚
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#98a0ae';
    ctx.font = Math.round(W * 0.022) + 'px ' + FONTS;
    if (d.logo) {
      var logo = imgOf(d.logo);
      var ld = Math.round(W * 0.034);
      if (logo) {
        ctx.save();
        rr(ctx, P, footerY - ld + 2, ld, ld, ld / 2);
        ctx.clip();
        cover(ctx, logo, P, footerY - ld + 2, ld, ld);
        ctx.restore();
        ctx.fillText(d.brand || '', P + ld + 12, footerY);
      }
    } else if (d.brand) {
      ctx.fillText(d.brand, P, footerY);
    }
    if (d.date) {
      ctx.textAlign = 'right';
      ctx.fillText(d.date, W - P, footerY);
    }
    if (d.source) {
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(20,26,38,.32)';
      ctx.font = Math.round(W * 0.019) + 'px ' + FONTS;
      ctx.fillText(d.source, P, footerY - Math.round(W * 0.032));
    }
  }

  function drawChartBlock(ctx, d, x, y, w, h, subs) {
    if (d.chart === 'ring') {
      var r = Math.min(w, h) * 0.32;
      drawRing(ctx, x + w / 2, y + h / 2, r, num(d.ringValue) / Math.max(1, num(d.ringTarget) || 100), d.accent);
    } else if (d.chart === 'bar') {
      drawBars(ctx, x, y + h * 0.1, w, h * 0.8, subs, d.accent);
    } else if (d.chart === 'spark') {
      drawSpark(ctx, x, y + h * 0.2, w, h * 0.6, d.sparkRaw, d.accent);
    }
  }

  /* ================= 通用图标 ================= */
  function heartPath(ctx, cx, cy, s) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + s * 0.62);
    ctx.bezierCurveTo(cx - s * 1.52, cy - s * 0.34, cx - s * 0.62, cy - s * 1.18, cx, cy - s * 0.40);
    ctx.bezierCurveTo(cx + s * 0.62, cy - s * 1.18, cx + s * 1.52, cy - s * 0.34, cx, cy + s * 0.62);
    ctx.closePath();
  }

  function starPath(ctx, cx, cy, r) {
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var rr2 = i % 2 ? r * 0.46 : r;
      var a = -Math.PI / 2 + i * Math.PI / 5;
      var x = cx + Math.cos(a) * rr2;
      var y = cy + Math.sin(a) * rr2;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  function bubblePath(ctx, cx, cy, s) {
    rr(ctx, cx - s, cy - s * 0.80, s * 2, s * 1.48, s * 0.68);
  }

  function bubbleTail(ctx, cx, cy, s) {
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.42, cy + s * 0.60);
    ctx.lineTo(cx - s * 0.10, cy + s * 1.06);
    ctx.lineTo(cx + s * 0.20, cy + s * 0.62);
    ctx.closePath();
  }

  function sharePath(ctx, cx, cy, s) {
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.9, cy + s * 0.25);
    ctx.quadraticCurveTo(cx - s * 0.2, cy - s * 0.55, cx + s * 0.55, cy - s * 0.62);
    ctx.moveTo(cx + s * 0.18, cy - s * 1.0);
    ctx.lineTo(cx + s * 0.62, cy - s * 0.62);
    ctx.lineTo(cx + s * 0.20, cy - s * 0.22);
  }

  function drawCommentRow(ctx, c, x, y, w, W) {
    var m = commentMetrics(ctx, c, W, w);
    var av = Math.round(W * 0.062);
    avatarCircle(ctx, imgOf(c.avatar), x, y, av, c.name, '#eef1f6', '#8a919e');

    var tx = x + av + Math.round(W * 0.022);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#8a919e';
    ctx.font = Math.round(W * 0.026) + 'px ' + FONTS;
    ctx.fillText(c.name || '', tx, y + Math.round(W * 0.024));

    ctx.fillStyle = '#1f2329';
    ctx.font = Math.round(W * 0.030) + 'px ' + FONTS;
    var ly = y + Math.round(W * 0.024) + Math.round(W * 0.042);
    m.lines.forEach(function (l) {
      ctx.fillText(l, tx, ly);
      ly += m.lh;
    });

    ctx.fillStyle = '#b3b9c4';
    ctx.font = Math.round(W * 0.022) + 'px ' + FONTS;
    ctx.fillText(((c.time || '') + '   回复').trim(), tx, ly + Math.round(W * 0.008));

    var lx = x + w - Math.round(W * 0.028);
    ctx.strokeStyle = '#c6cbd4';
    ctx.lineWidth = Math.max(1.5, W * 0.0024);
    heartPath(ctx, lx, y + Math.round(W * 0.026), Math.round(W * 0.013));
    ctx.stroke();
    if (c.likes) {
      ctx.fillStyle = '#b3b9c4';
      ctx.font = Math.round(W * 0.021) + 'px ' + FONTS;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(c.likes, lx, y + Math.round(W * 0.042));
      ctx.textBaseline = 'alphabetic';
    }
    return m.h;
  }

  function commentMetrics(ctx, c, W, tw) {
    ctx.font = Math.round(W * 0.030) + 'px ' + FONTS;
    var lines = wrap(ctx, c.text || '', tw);
    var lh = Math.round(W * 0.030) * 1.5;
    var h = Math.round(W * 0.024) + Math.round(W * 0.042) + lines.length * lh + Math.round(W * 0.032);
    return { lines: lines, lh: lh, h: Math.max(Math.round(W * 0.066), h) };
  }

  /* ================= 模块 D：短视频 ================= */
  function videoAction(ctx, kind, cx, cy, W) {
    var s = Math.round(W * 0.036);
    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.fillStyle = '#ffffff';
    ctx.lineWidth = Math.max(2.5, W * 0.0045);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (kind === 'heart') {
      heartPath(ctx, cx, cy, s);
      ctx.fill();
    } else if (kind === 'comment') {
      bubblePath(ctx, cx, cy, s);
      ctx.fill();
      bubbleTail(ctx, cx, cy, s);
      ctx.fill();
    } else if (kind === 'star') {
      starPath(ctx, cx, cy, s * 1.1);
      ctx.stroke();
    } else {
      sharePath(ctx, cx, cy, s * 0.9);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawVideo(ctx, st, W, H) {
    var v = st.video;
    var im = imgOf(v.cover);

    if (im) {
      cover(ctx, im, 0, 0, W, H);
    } else {
      var g0 = ctx.createLinearGradient(0, 0, W, H);
      g0.addColorStop(0, '#33405a');
      g0.addColorStop(1, '#12161d');
      ctx.fillStyle = g0;
      ctx.fillRect(0, 0, W, H);
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,.16)';
      ctx.beginPath();
      ctx.moveTo(W / 2 - W * 0.05, H * 0.40 - W * 0.06);
      ctx.lineTo(W / 2 - W * 0.05, H * 0.40 + W * 0.06);
      ctx.lineTo(W / 2 + W * 0.065, H * 0.40);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 底部渐隐
    var g = ctx.createLinearGradient(0, H * 0.42, 0, H);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,.74)');
    ctx.fillStyle = g;
    ctx.fillRect(0, H * 0.42, W, H * 0.58);

    var statusH = v.statusBarEnabled ? Math.round(W * 0.092) : 0;
    if (statusH) drawStatusBar(ctx, W, statusH, v.statusTime || '9:41', '#ffffff');

    var P = Math.round(W * 0.045);
    var sheetH = v.commentsEnabled ? Math.round(H * 0.46) : 0;
    var sheetY = H - sheetH;
    var capBottom = sheetH ? sheetY - Math.round(W * 0.035) : H - Math.round(W * 0.10);

    // 文案
    var fs = Math.round(W * 0.036);
    var lh = fs * 1.42;
    ctx.font = fs + 'px ' + FONTS;
    var lines = wrap(ctx, v.caption || '', Math.round(W * 0.70)).slice(0, 6);

    var capTop = capBottom - lines.length * lh;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 ' + Math.round(W * 0.040) + 'px ' + FONTS;
    ctx.fillText('@' + (v.name || '昵称'), P, capTop - Math.round(W * 0.036));

    ctx.font = fs + 'px ' + FONTS;
    var ty = capTop + fs * 0.9;
    lines.forEach(function (l) {
      ctx.fillText(l, P, ty);
      ty += lh;
    });

    if (!sheetH) {
      ctx.fillStyle = 'rgba(255,255,255,.86)';
      ctx.font = Math.round(W * 0.028) + 'px ' + FONTS;
      ctx.fillText('♪ 原声 - ' + (v.name || '昵称'), P, H - Math.round(W * 0.048));
    }

    // 右侧操作栏
    if (v.railEnabled) {
      var actions = [
        { kind: 'heart', label: v.likes },
        { kind: 'comment', label: v.statComments },
        { kind: 'star', label: v.favorites },
        { kind: 'share', label: v.shares }
      ];
      var step = Math.round(W * 0.128);
      var railX = W - Math.round(W * 0.085);
      var baseY = capBottom - Math.round(W * 0.02);

      for (var i = actions.length - 1; i >= 0; i--) {
        var cy = baseY - (actions.length - 1 - i) * step;
        videoAction(ctx, actions[i].kind, railX, cy, W);
        if (actions[i].label) {
          ctx.fillStyle = '#ffffff';
          ctx.font = '600 ' + Math.round(W * 0.025) + 'px ' + FONTS;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.fillText(actions[i].label, railX, cy + Math.round(W * 0.050));
        }
      }

      // 头像
      var avD = Math.round(W * 0.108);
      var avY = baseY - actions.length * step - Math.round(W * 0.03);
      ctx.save();
      ctx.beginPath();
      ctx.arc(railX, avY, avD / 2 + Math.round(W * 0.006), 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.restore();
      avatarCircle(ctx, imgOf(v.avatar), railX - avD / 2, avY - avD / 2, avD, v.name, '#5a6b8c', '#ffffff');

      var badgeR = Math.round(avD * 0.24);
      ctx.beginPath();
      ctx.fillStyle = '#ff4d6a';
      ctx.arc(railX, avY + avD / 2 - badgeR * 0.4, badgeR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2, W * 0.003);
      ctx.beginPath();
      ctx.moveTo(railX - badgeR * 0.45, avY + avD / 2 - badgeR * 0.4);
      ctx.lineTo(railX + badgeR * 0.45, avY + avD / 2 - badgeR * 0.4);
      ctx.moveTo(railX, avY + avD / 2 - badgeR * 0.4 - badgeR * 0.45);
      ctx.lineTo(railX, avY + avD / 2 - badgeR * 0.4 + badgeR * 0.45);
      ctx.stroke();
    }

    // 进度条
    if (v.progressEnabled && !sheetH) {
      var pbH = Math.max(3, Math.round(W * 0.006));
      var pbY = H - pbH * 1.6;
      ctx.fillStyle = 'rgba(255,255,255,.30)';
      rr(ctx, P, pbY, W - P * 2, pbH, pbH / 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.95)';
      rr(ctx, P, pbY, (W - P * 2) * Math.max(0, Math.min(100, v.progress || 0)) / 100, pbH, pbH / 2);
      ctx.fill();
    }

    // 评论弹层
    if (v.commentsEnabled) drawVideoSheet(ctx, v, W, H, sheetY);

    // 示例标注
    var wmText = v.watermark || '示例内容 · DEMO';
    var wmFs = Math.round(W * 0.021);
    ctx.font = wmFs + 'px ' + FONTS;
    var wmW = ctx.measureText(wmText).width;
    var wmPadX = Math.round(W * 0.018);
    var wmPadY = Math.round(W * 0.011);
    var wmH = wmFs + wmPadY * 2;
    var wmX = W - P - wmW - wmPadX * 2;
    var wmY = statusH + Math.round(W * 0.018);
    rr(ctx, wmX, wmY, wmW + wmPadX * 2, wmH, wmH / 2);
    ctx.fillStyle = 'rgba(0,0,0,.26)';
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.92)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(wmText, wmX + wmPadX, wmY + wmH / 2 + 1);
  }

  function drawVideoSheet(ctx, v, W, H, shY) {
    var r = Math.round(W * 0.05);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, shY + r);
    ctx.quadraticCurveTo(0, shY, r, shY);
    ctx.lineTo(W - r, shY);
    ctx.quadraticCurveTo(W, shY, W, shY + r);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();

    // 顶部把手
    var handleW = Math.round(W * 0.10);
    ctx.fillStyle = 'rgba(20,26,38,.14)';
    rr(ctx, W / 2 - handleW / 2, shY + Math.round(W * 0.018), handleW, Math.round(W * 0.008), W * 0.004);
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#1f2329';
    ctx.font = '600 ' + Math.round(W * 0.032) + 'px ' + FONTS;
    ctx.fillText('共 ' + (v.statComments || '0') + ' 条评论', W / 2, shY + Math.round(W * 0.068));

    var P = Math.round(W * 0.045);
    var listTop = shY + Math.round(W * 0.10);
    var inputH = Math.round(W * 0.115);
    var limit = H - inputH - Math.round(W * 0.02);
    var y = listTop;

    (v.comments || []).forEach(function (c) {
      if (y > limit) return;
      var m = commentMetrics(ctx, c, W, W - P * 2 - Math.round(W * 0.084));
      if (y + m.h > limit) return;
      drawCommentRow(ctx, c, P, y, W - P * 2, W);
      y += m.h + Math.round(W * 0.028);
    });

    // 底部输入
    var iy = H - inputH + Math.round(W * 0.02);
    var fh = inputH - Math.round(W * 0.035);
    ctx.fillStyle = '#f4f6f9';
    rr(ctx, P, iy, W - P * 2 - Math.round(W * 0.08), fh, fh / 2);
    ctx.fill();
    ctx.fillStyle = '#9aa1ad';
    ctx.font = Math.round(fh * 0.40) + 'px ' + FONTS;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(v.inputPlaceholder || '说点什么…', P + fh * 0.55, iy + fh / 2 + 1);

    ctx.textBaseline = 'alphabetic';
    var ix = W - P - Math.round(W * 0.026);
    ctx.strokeStyle = '#4a515e';
    ctx.lineWidth = Math.max(2, W * 0.0032);
    heartPath(ctx, ix, iy + fh / 2, Math.round(W * 0.017));
    ctx.stroke();
  }

  /* ================= 模块 E：帖子 ================= */
  function postImages(p) {
    var arr = (p.images || []).filter(function (i) { return i && i.src; });
    if (!arr.length && p.cover) return [{ src: p.cover }];
    return arr;
  }

  function postLayout(p, W) {
    var mc = mctx();
    var P = Math.round(W * 0.045);
    var cw = W - P * 2;
    var y = Math.round(W * 0.055);
    var out = { P: P, cw: cw };

    var av = Math.round(W * 0.095);
    out.header = { y: y, av: av };
    y += av + Math.round(W * 0.05);

    var imgs = postImages(p);
    out.total = imgs.length;
    out.current = Math.min(Math.max(0, p.current || 0), Math.max(0, imgs.length - 1));
    var src = imgs[out.current] ? imgs[out.current].src : '';

    if (p.mode !== 'text' && src) {
      var im = imgOf(src);
      var chh = im
        ? Math.round(W * Math.min(1.30, Math.max(0.70, im.naturalHeight / im.naturalWidth)))
        : Math.round(W * 1.0);
      out.cover = { x: 0, y: y, w: W, h: chh };
      y += chh + Math.round(W * 0.045);
    } else {
      out.cover = null;
    }

    var tfs = Math.round(W * 0.046);
    mc.font = '700 ' + tfs + 'px ' + FONTS;
    var tlines = p.title ? wrap(mc, p.title, cw) : [];
    out.title = { y: y, fs: tfs, lines: tlines };
    y += tlines.length * tfs * 1.34 + (tlines.length ? Math.round(W * 0.022) : 0);

    var bfs = Math.round(W * 0.034);
    mc.font = bfs + 'px ' + FONTS;
    var blines = p.body ? wrap(mc, p.body, cw) : [];
    out.body = { y: y, fs: bfs, lines: blines };
    y += blines.length * bfs * 1.62 + (blines.length ? Math.round(W * 0.02) : 0);

    var gfs = Math.round(W * 0.031);
    out.tags = { y: y, fs: gfs, text: p.tags || '' };
    if (p.tags) y += gfs * 1.7;

    y += Math.round(W * 0.035);
    out.stats = { y: y };
    y += Math.round(W * 0.055);

    y += Math.round(W * 0.03);
    out.commentsHead = { y: y + Math.round(W * 0.048) };
    y += Math.round(W * 0.085);

    var rows = [];
    if (p.commentsEnabled) {
      (p.comments || []).forEach(function (c) {
        var m = commentMetrics(mc, c, W, cw - Math.round(W * 0.084));
        rows.push({ c: c, y: y, h: m.h });
        y += m.h + Math.round(W * 0.032);
      });
    }
    out.rows = rows;
    out.endY = y;

    var barH = p.bottomBarEnabled ? Math.round(W * 0.132) : 0;
    out.barH = barH;
    var base = RATIOS[p.ratio] || [750, 1624];
    out.H = Math.max(base[1], Math.ceil(out.endY + barH + Math.round(W * 0.06)));
    return out;
  }

  function drawPost(ctx, st, W, H) {
    var p = st.post;
    var L = postLayout(p, W);
    var P = L.P;

    ctx.fillStyle = p.bgColor || '#ffffff';
    ctx.fillRect(0, 0, W, H);

    // 头部
    var hd = L.header;
    var avX = P;
    if (p.backArrow) {
      var as = Math.round(hd.av * 0.30);
      var acy = hd.y + hd.av / 2;
      var ax0 = P + as * 0.1;
      ctx.strokeStyle = '#1f2329';
      ctx.lineWidth = Math.max(2.5, W * 0.0042);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(ax0 + as * 0.55, acy - as);
      ctx.lineTo(ax0 - as * 0.35, acy);
      ctx.lineTo(ax0 + as * 0.55, acy + as);
      ctx.stroke();
      avX = P + as * 2 + Math.round(W * 0.022);
    }
    avatarCircle(ctx, imgOf(p.avatar), avX, hd.y, hd.av, p.name, '#eef1f6', '#8a919e');
    var nx = avX + hd.av + Math.round(W * 0.022);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#1f2329';
    ctx.font = '600 ' + Math.round(W * 0.034) + 'px ' + FONTS;
    ctx.fillText(p.name || '昵称', nx, hd.y + Math.round(W * 0.042));
    ctx.fillStyle = '#9aa1ad';
    ctx.font = Math.round(W * 0.025) + 'px ' + FONTS;
    ctx.fillText(p.time || '', nx, hd.y + Math.round(W * 0.042) + Math.round(W * 0.042));

    if (p.followEnabled) {
      var bw = Math.round(W * 0.19), bh = Math.round(W * 0.058);
      var bx = W - P - bw, by = hd.y + hd.av / 2 - bh / 2;
      rr(ctx, bx, by, bw, bh, bh / 2);
      ctx.strokeStyle = p.accent || '#3b6cf6';
      ctx.lineWidth = Math.max(1.5, W * 0.0024);
      ctx.stroke();
      ctx.fillStyle = p.accent || '#3b6cf6';
      ctx.font = Math.round(W * 0.027) + 'px ' + FONTS;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('关注', bx + bw / 2, by + bh / 2 + 1);
      ctx.textBaseline = 'alphabetic';
    }

    // 图片（图文轮播）
    if (L.cover) {
      var imgs = postImages(p);
      var csrc = imgs[L.current] ? imgs[L.current].src : '';
      var cim = imgOf(csrc);
      if (cim) cover(ctx, cim, L.cover.x, L.cover.y, L.cover.w, L.cover.h);
      else {
        ctx.fillStyle = '#eef1f6';
        ctx.fillRect(L.cover.x, L.cover.y, L.cover.w, L.cover.h);
      }

      if (L.total > 1) {
        if (p.showCounter) {
          var ct = (L.current + 1) + '/' + L.total;
          var cfs = Math.round(W * 0.024);
          ctx.font = '600 ' + cfs + 'px ' + FONTS;
          var cwid = ctx.measureText(ct).width;
          var cpadX = Math.round(W * 0.020);
          var cpadY = Math.round(W * 0.008);
          var pw = cwid + cpadX * 2;
          var ph = cfs + cpadY * 2;
          var px2 = L.cover.x + L.cover.w - Math.round(W * 0.035) - pw;
          var py2 = L.cover.y + L.cover.h - Math.round(W * 0.035) - ph;
          rr(ctx, px2, py2, pw, ph, ph / 2);
          ctx.fillStyle = 'rgba(0,0,0,.38)';
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(ct, px2 + pw / 2, py2 + ph / 2 + 1);
          ctx.textBaseline = 'alphabetic';
        }

        var dn = Math.min(L.total, 9);
        var dr = Math.max(2.5, W * 0.0042);
        var gapd = dr * 2.8;
        var dx0 = L.cover.x + L.cover.w / 2 - (dn - 1) * gapd / 2;
        var dy0 = L.cover.y + L.cover.h - Math.round(W * 0.042);
        for (var di = 0; di < dn; di++) {
          ctx.beginPath();
          if (di === L.current) {
            ctx.fillStyle = 'rgba(255,255,255,.96)';
            rr(ctx, dx0 + di * gapd - dr * 1.5, dy0 - dr, dr * 3.0, dr * 2, dr);
          } else {
            ctx.fillStyle = 'rgba(255,255,255,.52)';
            ctx.arc(dx0 + di * gapd, dy0, dr, 0, Math.PI * 2);
          }
          ctx.fill();
        }
      }
    }

    // 标题
    ctx.textAlign = 'left';
    ctx.fillStyle = '#1f2329';
    ctx.font = '700 ' + L.title.fs + 'px ' + FONTS;
    var ty = L.title.y + L.title.fs;
    L.title.lines.forEach(function (l) {
      ctx.fillText(l, P, ty);
      ty += L.title.fs * 1.34;
    });

    // 正文
    if (L.body.lines.length) {
      ctx.fillStyle = '#3b414d';
      ctx.font = L.body.fs + 'px ' + FONTS;
      var by2 = L.body.y + L.body.fs;
      L.body.lines.forEach(function (l) {
        ctx.fillText(l, P, by2);
        by2 += L.body.fs * 1.62;
      });
    }

    // 话题
    if (L.tags.text) {
      ctx.fillStyle = p.accent || '#3b6cf6';
      ctx.font = L.tags.fs + 'px ' + FONTS;
      ctx.fillText(L.tags.text, P, L.tags.y + L.tags.fs);
    }

    // 数据行
    var sy = L.stats.y + Math.round(W * 0.024);
    ctx.fillStyle = '#8a919e';
    ctx.font = Math.round(W * 0.027) + 'px ' + FONTS;
    ctx.textAlign = 'left';
    var items = [
      { k: 'heart', v: p.likes },
      { k: 'star', v: p.favorites },
      { k: 'comment', v: p.statComments }
    ];
    var sx = P;
    items.forEach(function (it) {
      var t = (it.v || '0') + (it.k === 'heart' ? ' 赞' : it.k === 'star' ? ' 收藏' : ' 评论');
      if (it.k === 'heart') heartPath(ctx, sx + Math.round(W * 0.012), sy - Math.round(W * 0.008), Math.round(W * 0.012));
      else if (it.k === 'star') starPath(ctx, sx + Math.round(W * 0.012), sy - Math.round(W * 0.008), Math.round(W * 0.013));
      else bubblePath(ctx, sx + Math.round(W * 0.012), sy - Math.round(W * 0.009), Math.round(W * 0.011));
      ctx.strokeStyle = '#8a919e';
      ctx.lineWidth = Math.max(1.4, W * 0.0022);
      ctx.stroke();
      ctx.fillStyle = '#8a919e';
      ctx.fillText(t, sx + Math.round(W * 0.032), sy);
      sx += Math.round(W * 0.032) + ctx.measureText(t).width + Math.round(W * 0.045);
    });

    // 分隔线
    ctx.fillStyle = 'rgba(20,26,38,.07)';
    ctx.fillRect(P, L.stats.y + Math.round(W * 0.045), W - P * 2, 1);

    // 评论
    if (p.commentsEnabled) {
      ctx.fillStyle = '#1f2329';
      ctx.font = '600 ' + Math.round(W * 0.030) + 'px ' + FONTS;
      ctx.textAlign = 'left';
      ctx.fillText('共 ' + (p.statComments || (p.comments || []).length) + ' 条评论', P, L.commentsHead.y);

      L.rows.forEach(function (row) {
        drawCommentRow(ctx, row.c, P, row.y, W - P * 2, W);
      });
    }

    // 底部操作栏
    if (L.barH) {
      var barY = H - L.barH;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, barY, W, L.barH);
      ctx.fillStyle = 'rgba(20,26,38,.08)';
      ctx.fillRect(0, barY, W, 1);

      var fh2 = Math.round(L.barH * 0.52);
      var fw = W - P * 2 - Math.round(W * 0.34);
      rr(ctx, P, barY + (L.barH - fh2) / 2, fw, fh2, fh2 / 2);
      ctx.fillStyle = '#f4f6f9';
      ctx.fill();
      ctx.fillStyle = '#9aa1ad';
      ctx.font = Math.round(fh2 * 0.42) + 'px ' + FONTS;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.inputPlaceholder || '说点什么…', P + fh2 * 0.55, barY + L.barH / 2 + 1);

      var iy2 = barY + L.barH / 2;
      var icx = W - P - Math.round(W * 0.026);
      ctx.textAlign = 'center';
      ctx.font = Math.round(W * 0.022) + 'px ' + FONTS;
      ctx.fillStyle = '#697080';
      [['heart', p.likes], ['star', p.favorites], ['comment', p.statComments]].forEach(function (it, i) {
        var cx2 = icx - (2 - i) * Math.round(W * 0.085);
        ctx.strokeStyle = '#4a515e';
        ctx.lineWidth = Math.max(1.6, W * 0.0026);
        if (it[0] === 'heart') heartPath(ctx, cx2, iy2 - Math.round(W * 0.006), Math.round(W * 0.013));
        else if (it[0] === 'star') starPath(ctx, cx2, iy2 - Math.round(W * 0.006), Math.round(W * 0.014));
        else bubblePath(ctx, cx2, iy2 - Math.round(W * 0.007), Math.round(W * 0.012));
        ctx.stroke();
        if (it[1]) {
          ctx.textBaseline = 'top';
          ctx.fillText(it[1], cx2, iy2 + Math.round(W * 0.014));
        }
      });
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'left';
    }

    // 示例标注
    ctx.fillStyle = 'rgba(20,26,38,.32)';
    ctx.font = Math.round(W * 0.021) + 'px ' + FONTS;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(p.watermark || '示例内容 · DEMO', W - P, H - L.barH - Math.round(W * 0.022));
  }

  /* ================= 对外接口 ================= */
  function canvasSize(st) {
    var r, L;
    if (st.tab === 'chat') {
      r = RATIOS[st.chat.ratio] || [750, 1624];
      L = chatMetrics(st.chat, r[0]);
      return { w: r[0], h: L.H };
    }
    if (st.tab === 'post') {
      r = RATIOS[st.post.ratio] || [750, 1624];
      L = postLayout(st.post, r[0]);
      return { w: r[0], h: L.H };
    }
    if (st.tab === 'video') {
      r = RATIOS[st.video.ratio] || [750, 1624];
      return { w: r[0], h: r[1] };
    }
    r = RATIOS[(st.tab === 'shot' ? st.shot.ratio : st.data.ratio)] || [1080, 1440];
    return { w: r[0], h: r[1] };
  }

  function sizeOf(st) { return canvasSize(st); }

  function draw(canvas, st, scale) {
    scale = scale || 1;
    var size = canvasSize(st);

    canvas.width = Math.round(size.w * scale);
    canvas.height = Math.round(size.h * scale);
    var ctx = canvas.getContext('2d');
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, size.w, size.h);

    var hitRects = [];
    if (st.tab === 'shot') drawShot(ctx, st, size.w, size.h, hitRects);
    else if (st.tab === 'chat') drawChat(ctx, st, size.w, hitRects);
    else if (st.tab === 'video') drawVideo(ctx, st, size.w, size.h);
    else if (st.tab === 'post') drawPost(ctx, st, size.w, size.h);
    else drawData(ctx, st, size.w, size.h);

    return { w: size.w, h: size.h, hitRects: hitRects };
  }

  global.Render = {
    RATIOS: RATIOS,
    draw: draw,
    sizeOf: sizeOf,
    ready: ready,
    setImageHook: setImageHook,
    imgOf: imgOf
  };
})(window);
