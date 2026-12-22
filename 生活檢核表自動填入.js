// 生活檢核表自動填入（高雄市國小校務系統 esas.kh.edu.tw）
// 用於：C00成績管理 → 01單科成績編修 → 生活檢核表（B1006S）
// 流程：讀取每位學生的期末評語 → 產生提示詞給 AI 判斷各項等級與具體建議 → 貼回 AI 結果 → 填入（可半自動或全自動存檔）
// 這支是可讀版原始碼；書籤碼請用 build.py 產生。
(function () {
  var $ = window.jQuery;
  if (!$) { alert('請在校務系統頁面使用這個書籤。'); return; }

  // ---- 找生活檢核表 ----
  var panelEl = Array.prototype.filter.call(document.querySelectorAll('[id^="funtabs-B1006S"]'), function (p) { return p.offsetParent !== null; })[0];
  var form = panelEl && panelEl.querySelector('form[id^="tab01Form_B1006S_"]');
  var grid = panelEl && panelEl.querySelector('table.ui-jqgrid-btable[id^="std_grid_B1006S_"]');
  if (!form || !grid) {
    alert('找不到「生活檢核表」。\n請先打開 C00成績管理 → 01單科成績編修 → 生活檢核表，看到學生名單後再按這個書籤。');
    return;
  }
  var suffix = form.id.replace('tab01Form_', '');
  var saveBtn = document.getElementById('tab01FormSubmit_' + suffix);
  var chkNext = document.getElementById('chkNext_' + suffix);
  var semeIdEl = form.querySelector('[name="stdSemeId"]');

  // 類別與項目（從頁面讀，不寫死）
  var cats = Array.prototype.map.call(form.querySelectorAll('textarea[name$="具體建議"]'), function (t) {
    var cat = t.name.replace(/具體建議$/, '');
    var items = [];
    for (var i = 1; i <= 9; i++) {
      var r = form.querySelector('input[type=radio][name="_' + cat + i + '"]');
      if (!r) break;
      var tr = r.closest('tr');
      var txt = Array.prototype.map.call(tr.children, function (td) { return td.textContent.trim(); })
        .filter(function (s) { return /^\d+[.．]/.test(s); })[0] || ('第' + i + '項');
      items.push(txt);
    }
    return { name: cat, items: items, box: t };
  });
  if (!cats.length) { alert('讀不到生活檢核表的項目。'); return; }

  function cellText(tr, col) {
    var td = tr.querySelector('td[aria-describedby$="_' + col + '"]');
    return td ? (td.getAttribute('title') || td.textContent || '').trim() : '';
  }
  function students() {
    return Array.prototype.map.call(grid.querySelectorAll('tr.jqgrow'), function (tr) {
      return { id: tr.id, seat: parseInt(cellText(tr, 'vo.seat'), 10), name: cellText(tr, 'vo.stdCname') };
    });
  }
  var stus = students();

  // ---- 讀取評語：優先從已開啟的「文字描述總評」分頁 ----
  function commentsFromTab() {
    var g = document.querySelector('table.ui-jqgrid-btable[id^="grid_B1004S1_"], table.ui-jqgrid-btable[id^="grid_B1004S_"]');
    if (!g) return null;
    var map = {};
    Array.prototype.forEach.call(g.querySelectorAll('tr.jqgrow'), function (tr) {
      var box = tr.querySelector('textarea[name="tcomm"]');
      var v = box ? box.value : cellText(tr, 'tcomm');
      if (v && v.trim()) map[tr.id] = v.trim();
    });
    return map;
  }

  // ---- 面板 ----
  var old = document.getElementById('life-fill-panel');
  if (old) old.remove();
  var P = document.createElement('div');
  P.id = 'life-fill-panel';
  P.style.cssText = 'position:fixed;top:50px;right:16px;z-index:999999;background:#fff;border:2px solid #0f766e;border-radius:12px;padding:14px;width:460px;max-height:88vh;overflow:auto;box-shadow:0 8px 30px rgba(0,0,0,.25);font-family:sans-serif;font-size:14px;color:#243036;line-height:1.55';
  var btn = 'border:0;border-radius:8px;padding:8px 10px;font-size:14px;cursor:pointer;';
  P.innerHTML =
    '<div id="lf-head" style="display:flex;justify-content:space-between;align-items:center;cursor:move;gap:6px"><b style="font-size:17px;flex:1">生活檢核表自動填入 v__VERSION__</b>' +
    '<button id="lf-fold" style="' + btn + 'background:#eee;padding:4px 10px">收合</button>' +
    '<button id="lf-close" style="' + btn + 'background:#eee;padding:4px 10px">關閉</button></div>' +
    '<div id="lf-body">' +
    '<div id="lf-info" style="margin:6px 0;color:#475569"></div>' +
    '<div style="border-top:1px solid #e2e8f0;margin-top:8px;padding-top:8px"><b>① 產生提示詞給 AI</b>' +
    '<div id="lf-cbox" style="display:none;margin-top:4px">沒讀到評語，請貼上「座號：評語」一行一位：' +
    '<textarea id="lf-comments" style="width:100%;height:90px;box-sizing:border-box;font-size:13px"></textarea></div>' +
    '<div style="font-size:12px;color:#64748b;margin-top:4px">每個類別都會產生一則具體建議，填入前後都可以再修改或刪除。</div>' +
    '<button id="lf-prompt" style="' + btn + 'background:#0f766e;color:#fff;width:100%;margin-top:6px">複製提示詞</button></div>' +
    '<div style="border-top:1px solid #e2e8f0;margin-top:10px;padding-top:8px"><b>② 貼上 AI 的回覆</b>' +
    '<textarea id="lf-ai" style="width:100%;height:110px;box-sizing:border-box;font-size:13px" placeholder="3|12122|22222|22222|21232|22222|建議…|建議…|建議…|建議…|建議…"></textarea>' +
    '<button id="lf-check" style="' + btn + 'background:#e2e8f0;width:100%">檢查內容</button>' +
    '<div id="lf-preview" style="margin-top:6px"></div></div>' +
    '<div id="lf-step3" style="display:none;border-top:1px solid #e2e8f0;margin-top:10px;padding-top:8px"><b>③ 填入</b>' +
    '<label style="display:block"><input type="checkbox" id="lf-over"> 已經填過的學生也覆蓋</label>' +
    '<div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap">' +
    '<button id="lf-one" style="' + btn + 'background:#ccfbf1;color:#0f766e;flex:1">只填目前這位</button>' +
    '<button id="lf-semi" style="' + btn + 'background:#0f766e;color:#fff;flex:1">半自動（推薦）</button>' +
    '<button id="lf-auto" style="' + btn + 'background:#b45309;color:#fff;flex:1">全自動存檔全班</button></div>' +
    '<div style="font-size:12px;color:#64748b;margin-top:4px">半自動：填好目前這位，你檢查後按系統的「存檔」，跳到下一位時會自動填好。<br>全自動：自動一位一位填入並存檔，跑完再一起檢查。</div>' +
    '<button id="lf-stop" style="' + btn + 'background:#fee2e2;color:#b91c1c;width:100%;margin-top:6px;display:none">停止</button></div>' +
    '</div><div id="lf-msg" style="margin-top:8px"></div>';
  document.body.appendChild(P);
  function el(id) { return document.getElementById(id); }
  // 收合（只留標題和訊息，方便看底下的表單）與拖曳
  el('lf-fold').onclick = function () {
    var b = el('lf-body'), hide = b.style.display !== 'none';
    b.style.display = hide ? 'none' : 'block';
    this.textContent = hide ? '展開' : '收合';
    P.style.width = hide ? '320px' : '460px';
  };
  el('lf-head').onmousedown = function (e) {
    if (e.target.tagName === 'BUTTON') return;
    var r = P.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
    function mv(ev) { P.style.left = Math.max(0, ev.clientX - dx) + 'px'; P.style.top = Math.max(0, ev.clientY - dy) + 'px'; P.style.right = 'auto'; }
    function up() { document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up); }
    document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up);
    e.preventDefault();
  };
  function msg(h, color) { el('lf-msg').style.color = color || '#243036'; el('lf-msg').innerHTML = h; }

  var comments = commentsFromTab();
  var nC = comments ? Object.keys(comments).length : 0;
  el('lf-info').innerHTML = '偵測到 <b>' + stus.length + '</b> 位學生、' + cats.length + ' 個類別。' +
    (nC ? '已從「文字描述總評」分頁讀到 <b>' + nC + '</b> 位的評語。' : '沒有開啟「文字描述總評」分頁（或評語是空的）。');
  if (!nC) el('lf-cbox').style.display = 'block';

  // ---- 提示詞 ----
  var bySeat = {}, byId = {};
  stus.forEach(function (s) { bySeat[s.seat] = s; byId[s.id] = s; });
  function scrub(t) {
    stus.slice().sort(function (a, b) { return b.name.length - a.name.length; }).forEach(function (s) {
      if (s.name && s.name.length >= 2) t = t.split(s.name).join('這位學生');
    });
    return t.replace(/[\r\n]+/g, ' ').replace(/\|/g, '／');
  }
  function commentLines() {
    var lines = [];
    if (nC) {
      stus.forEach(function (s) { lines.push(s.seat + '：' + (comments[s.id] ? scrub(comments[s.id]) : '（無評語）')); });
    } else {
      var got = {};
      el('lf-comments').value.split(/\r?\n/).forEach(function (ln) {
        ln = ln.replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); });
        var m = ln.match(/^\s*0*(\d{1,2})\s*號?\s*[\t,，、:：|]\s*(.+)$/);
        if (m && bySeat[+m[1]]) got[+m[1]] = m[2].trim();
      });
      stus.forEach(function (s) { lines.push(s.seat + '：' + (got[s.seat] ? scrub(got[s.seat]) : '（無評語）')); });
    }
    return lines;
  }
  function buildPrompt() {
    var header = ['座號'].concat(cats.map(function (c) { return c.name; }), cats.map(function (c) { return c.name + '建議'; }));
    var exCodes = ['12122', '22222', '22222', '21232', '22222'];
    var exSugg = ['孩子樂於幫助同學，也懂得體諒別人，請繼續保持這份溫暖。',
      '可以陪孩子在睡前一起整理書包，養成物歸原位的好習慣。',
      '大多能遵守班級常規，排隊與用餐時可以再多留意秩序。',
      '孩子很有禮貌，若能在別人發言時更專心聆聽會更好，在家可多練習。',
      '可以和孩子一起做垃圾分類，並鼓勵自備餐具、愛惜資源。'];
    var ex = ['3'].concat(cats.map(function (c, k) { return exCodes[k] || '22222'; }), cats.map(function (c, k) { return exSugg[k] || '請繼續保持良好表現。'; }));
    return [
      '你是一位資深的台灣國小導師。我已經寫好每位學生的期末評語，請依照評語內容，判斷學校「生活檢核表」每一個項目的表現等級，並撰寫具體建議。',
      '',
      '【生活檢核表項目】'
    ].concat(cats.map(function (c) { return c.name + '：' + c.items.join(' '); }), [
      '',
      '【等級代碼】1＝完全做到　2＝大部份做到　3＝待改進',
      '',
      '【判斷規則】',
      '1. 只根據評語內容判斷。評語沒有提到的項目一律填 2（大部份做到）。',
      '2. 評語明確稱讚、而且和該項目直接相關的行為，該項目填 1。',
      '3. 只有評語明確指出需要改進的行為，相關項目才填 3；不要過度推論，也不要因為評語沒有提到就給 3。',
      '4. 一句評語只對應到最相關的 1～2 個項目，不要一次影響整個類別。',
      '5. 具體建議：每位學生的每個類別都要寫一則（每人 ' + cats.length + ' 則），寫給家長看，語氣正向、具體，每則 20～60 字，不要出現學生姓名，同一位學生的各則建議不要重複。' +
        '類別中有 3 的，要針對待改進的項目提出在家或在校可以配合的具體做法；沒有 3 的，肯定已經做到的部分，並提出可以持續或更進步的方向。',
      '6. 沒有評語的學生，等級全部填 2，具體建議寫通用、正向的鼓勵。',
      '',
      '【輸出格式】（非常重要，程式會自動讀取）',
      '- 全部放在同一個程式碼區塊（```）裡，區塊外面不要寫任何說明文字，不要標題列。',
      '- 一位學生一行，欄位用半形直線「|」分隔，共 ' + header.length + ' 欄，順序為：' + header.join('|'),
      '- 每個類別欄是 ' + cats[0].items.length + ' 位數字，依該類別項目 1、2、3… 的順序填等級代碼，例如 21222 代表第 2 項完全做到、其他大部份做到。',
      '- 每個建議欄都要有內容；建議內容不可以出現「|」或換行。',
      '- 依座號由小到大，每個座號都要輸出（共 ' + stus.length + ' 位）。',
      '',
      '輸出範例：',
      ex.join('|'),
      '',
      '【學生評語】（座號：評語）'
    ], commentLines()).join('\n');
  }
  function copy(t, done) {
    function fb() {
      var ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select();
      var ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
      ta.remove(); if (ok) done(); else window.prompt('請按 Ctrl+C 複製：', t);
    }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t).then(done, fb); else fb();
  }
  el('lf-prompt').onclick = function () {
    var b = this;
    copy(buildPrompt(), function () { b.textContent = '已複製 ✓ 去貼給 AI，再把回覆貼到下面'; });
  };

  // ---- 解析 AI 回覆 ----
  var plan = null; // { [stdSemeId]: {codes:[ '11111',...], sugg:[...], warn:[]} }
  function normDigits(s) { return s.replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); }); }
  function parseAI(raw) {
    var res = {}, bad = [], dup = [], noStu = [];
    raw.split(/\r?\n/).forEach(function (ln) {
      ln = ln.replace(/\*\*/g, '').replace(/｜/g, '|').trim();
      if (!ln || /^`{3}/.test(ln) || /^[\s|:\-]+$/.test(ln)) return;
      ln = ln.replace(/^\|/, '');
      var f = ln.split('|').map(function (x) { return x.trim(); });
      var sm = normDigits(f[0]).match(/^0*(\d{1,2})號?$/);
      if (!sm) { if (!/座號/.test(f[0])) bad.push(ln.slice(0, 15)); return; }
      var seat = +sm[1], s = bySeat[seat];
      if (!s) { noStu.push(seat); return; }
      if (res[s.id]) { dup.push(seat); return; }
      var codes = [], ok = true;
      for (var k = 0; k < cats.length; k++) {
        var c = normDigits((f[1 + k] || '').replace(/\s/g, ''));
        var re = new RegExp('^[123]{' + cats[k].items.length + '}$');
        if (!re.test(c)) { ok = false; break; }
        codes.push(c);
      }
      if (!ok) { bad.push(seat + '號（等級代碼格式不對）'); return; }
      var sugg = cats.map(function (c, k) { return (f[1 + cats.length + k] || '').trim(); });
      var warn = [];
      cats.forEach(function (c, k) {
        if (codes[k].indexOf('3') >= 0 && !sugg[k]) warn.push(c.name + '有待改進但沒有建議');
        if (sugg[k].length > 100) warn.push(c.name + '建議超過 100 字');
      });
      res[s.id] = { seat: seat, codes: codes, sugg: sugg, warn: warn };
    });
    return { res: res, bad: bad, dup: dup, noStu: noStu };
  }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  el('lf-check').onclick = function () {
    var r = parseAI(el('lf-ai').value);
    var ids = Object.keys(r.res);
    if (!ids.length) { el('lf-preview').innerHTML = '<span style="color:#b91c1c">看不懂貼上的內容，請確認是 AI 在程式碼框裡的回覆。</span>'; el('lf-step3').style.display = 'none'; return; }
    plan = r.res;
    var rows = stus.map(function (s) {
      var p = plan[s.id];
      if (!p) return '<tr style="color:#94a3b8"><td>' + s.seat + '</td><td>' + esc(s.name) + '</td><td colspan="2">（AI 沒有給）</td></tr>';
      var two = 0, three = [];
      p.codes.forEach(function (c, k) { for (var i = 0; i < c.length; i++) { if (c[i] === '2') two++; if (c[i] === '3') three.push(cats[k].name + (i + 1)); } });
      var sug = p.sugg.map(function (t, k) { return t ? '<div><b>' + cats[k].name + '</b>：' + esc(t) + '</div>' : ''; }).join('');
      return '<tr' + (p.warn.length ? ' style="background:#fee2e2"' : '') + '><td>' + s.seat + '</td><td>' + esc(s.name) + '</td>' +
        '<td style="white-space:nowrap">' + (two ? '大部份 ' + two : '') + (three.length ? '<br><span style="color:#b91c1c">待改進 ' + three.join('、') + '</span>' : '') + (!two && !three.length ? '全部完全做到' : '') + '</td>' +
        '<td>' + sug + (p.warn.length ? '<div style="color:#b91c1c">⚠ ' + p.warn.join('；') + '</div>' : '') + '</td></tr>';
    }).join('');
    var t = '讀到 <b>' + ids.length + '</b> 位。';
    if (r.bad.length) t += '<br><span style="color:#b91c1c">看不懂的行：' + esc(r.bad.join('、')) + '</span>';
    if (r.dup.length) t += '<br>座號重複（只用第一筆）：' + r.dup.join('、');
    if (r.noStu.length) t += '<br>名單裡沒有的座號：' + r.noStu.join('、');
    el('lf-preview').innerHTML = t + '<div style="max-height:260px;overflow:auto;margin-top:4px;border:1px solid #e2e8f0"><table style="border-collapse:collapse;width:100%;font-size:12px">' +
      '<tr style="background:#f1f5f9"><th>座號</th><th>姓名</th><th>等級</th><th>具體建議</th></tr>' + rows + '</table></div>' +
      '<div style="font-size:12px;color:#64748b">建議不滿意可以直接改上面貼的文字，再按一次「檢查內容」。</div>';
    el('lf-step3').style.display = 'block';
  };

  // ---- 填入 ----
  var marks = [];
  function clearMarks() { marks.forEach(function (td) { td.style.background = ''; }); marks = []; }
  function hasData() {
    return form.querySelector('input[type=radio]:checked') || cats.some(function (c) { return c.box.value.trim(); });
  }
  function fillCurrent() {
    var id = semeIdEl && semeIdEl.value;
    var p = plan && plan[id];
    if (!p) return 'none';
    clearMarks();
    cats.forEach(function (c, k) {
      for (var i = 0; i < c.items.length; i++) {
        var v = p.codes[k][i];
        var r = form.querySelector('input[type=radio][value="' + c.name + (i + 1) + v + '"]');
        if (r) {
          r.checked = true;
          var td = r.closest('td');
          if (v !== '1') { td.style.background = v === '3' ? '#fecaca' : '#fef08a'; marks.push(td); }
        }
      }
      c.box.value = p.sugg[k];
      c.box.style.background = p.sugg[k] ? '#ccfbf1' : '';
      marks.push(c.box);
    });
    return p.warn.length ? 'warn' : 'ok';
  }
  function validate() {
    for (var k = 0; k < cats.length; k++) {
      var c = cats[k];
      for (var i = 1; i <= c.items.length; i++) if (!form.querySelector('input[name="_' + c.name + i + '"]:checked')) return c.name + '第' + i + '項沒有勾';
      if (form.querySelector('input[name^="_' + c.name + '"][value$="3"]:checked') && !c.box.value.trim()) return c.name + '有待改進但沒有具體建議';
    }
    return '';
  }
  function curSeat() { var s = byId[semeIdEl.value]; return s ? s.seat + '號 ' + s.name : '目前學生'; }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  async function idle(timeout) {
    var t0 = Date.now(), quiet = 0;
    while (Date.now() - t0 < (timeout || 20000)) {
      await sleep(120);
      if (!$.active) { if (++quiet >= 3) return true; } else quiet = 0;
    }
    return false;
  }

  el('lf-one').onclick = function () {
    if (!el('lf-over').checked && hasData() && !confirm(curSeat() + ' 已經有填過資料，要覆蓋嗎？')) return;
    var r = fillCurrent();
    if (r === 'none') { msg('AI 的回覆裡沒有 ' + curSeat() + '。', '#b91c1c'); return; }
    msg('已填入 <b>' + curSeat() + '</b>（黃色＝大部份做到、紅色＝待改進）。' + (r === 'warn' ? '<br><span style="color:#b91c1c">⚠ 有待改進的類別沒有建議，存檔前請補上。</span>' : '') + '<br>請檢查後按系統的「存檔」。');
  };

  // 半自動：每換一位學生就自動填
  var semiTimer = null, lastId = null, running = false;
  function stopAll(text) {
    if (semiTimer) { clearInterval(semiTimer); semiTimer = null; }
    running = false;
    el('lf-stop').style.display = 'none';
    el('lf-semi').disabled = el('lf-auto').disabled = el('lf-one').disabled = false;
    if (text) msg(text);
  }
  el('lf-stop').onclick = function () { stopAll('已停止。'); };
  el('lf-semi').onclick = function () {
    if (chkNext) chkNext.checked = true;
    el('lf-semi').disabled = el('lf-auto').disabled = el('lf-one').disabled = true;
    el('lf-stop').style.display = 'block';
    lastId = null;
    var busy = false;
    semiTimer = setInterval(async function () {
      if (busy || $.active || !semeIdEl.value || semeIdEl.value === lastId) return;
      busy = true;
      await idle(5000);
      lastId = semeIdEl.value;
      if (hasData() && !el('lf-over').checked) {
        msg('<b>' + curSeat() + '</b> 已經有資料，沒有覆蓋（要覆蓋請勾選上方選項）。<br>半自動進行中：按「存檔」或點下一位學生繼續。');
      } else {
        var r = fillCurrent();
        msg(r === 'none' ? 'AI 的回覆裡沒有 <b>' + curSeat() + '</b>，請手動填寫。'
          : '已自動填入 <b>' + curSeat() + '</b>。' + (r === 'warn' ? '<span style="color:#b91c1c">⚠ 有待改進的類別沒有建議，請補上。</span>' : '') +
            '<br>檢查後按系統的「<b>存檔</b>」，會自動跳到下一位並填好。');
      }
      busy = false;
    }, 300);
  };

  // 全自動
  el('lf-auto').onclick = async function () {
    var targets = stus.filter(function (s) { return plan[s.id]; });
    if (!confirm('將會自動填入並「存檔」' + targets.length + ' 位學生的生活檢核表。\n' + (el('lf-over').checked ? '已經填過的學生也會被覆蓋。' : '已經填過的學生會跳過。') + '\n\n確定開始嗎？')) return;
    running = true;
    el('lf-semi').disabled = el('lf-auto').disabled = el('lf-one').disabled = true;
    el('lf-stop').style.display = 'block';
    var nextWas = chkNext ? chkNext.checked : false;
    if (chkNext) chkNext.checked = false; // 由書籤自己切換學生
    var lastSave = null;
    $(document).on('ajaxComplete.lifefill', function (e, xhr, opt) {
      if (opt && /DailyActs_save/.test(opt.url || '')) lastSave = { status: xhr.status, text: (xhr.responseText || '').slice(0, 300) };
    });
    var done = [], skipped = [], failed = [];
    for (var n = 0; n < targets.length && running; n++) {
      var s = targets[n];
      msg('處理中 ' + (n + 1) + ' / ' + targets.length + '：' + s.seat + '號 ' + esc(s.name) + '……');
      $(grid).jqGrid('setSelection', s.id, true);
      await sleep(150);
      await idle();
      if (semeIdEl.value !== s.id) { failed.push(s.seat + '（切換學生失敗）'); continue; }
      if (hasData() && !el('lf-over').checked) { skipped.push(s.seat); continue; }
      fillCurrent();
      var v = validate();
      if (v) { failed.push(s.seat + '（' + v + '）'); continue; }
      lastSave = null;
      saveBtn.click();
      await sleep(200);
      await idle();
      if (!lastSave) { failed.push(s.seat + '（沒有送出，可能被系統擋下）'); continue; }
      if (lastSave.status !== 200) { failed.push(s.seat + '（存檔失敗 ' + lastSave.status + '）'); running = false; break; }
      done.push(s.seat);
    }
    $(document).off('ajaxComplete.lifefill');
    if (chkNext) chkNext.checked = nextWas;
    var t = '<b>已存檔 ' + done.length + ' 位</b>。';
    if (skipped.length) t += '<br>已有資料、跳過：' + skipped.join('、');
    if (failed.length) t += '<br><span style="color:#b91c1c">沒有存檔：' + esc(failed.join('、')) + '</span>';
    t += '<br>請點左邊學生名單抽查幾位，確認內容正確。';
    stopAll(t);
  };

  el('lf-close').onclick = function () { stopAll(); clearMarks(); P.remove(); };
})();
