// 期末評語自動填入（高雄市國小校務系統 esas.kh.edu.tw）
// 用於：C00成績管理 → 01單科成績編修 → 文字描述總評（B1004S1）
// 用法：先在系統按「帶出」叫出全班名單，再點書籤。貼上評語 → 開始填入 → 檢查後自己按系統的「存檔」。
// 這支是可讀版原始碼；書籤碼請用 build.py 產生（會輸出 評語自動填入_書籤.txt 與 安裝頁.html）。
(function () {
  var MAX = 300; // 系統存檔時的字數上限

  // ---- 找評語表格（id 後面的數字每次開頁都不同）----
  var grids = Array.prototype.filter.call(
    document.querySelectorAll('table.ui-jqgrid-btable[id^="grid_B1004S1_"], table.ui-jqgrid-btable[id^="grid_B1004S_"]'),
    function (t) { return t.offsetParent !== null && t.querySelector('textarea[name="tcomm"]'); }
  );
  if (!grids.length) {
    alert('找不到「文字描述總評」的學生表格。\n請先打開「文字描述總評」，選好班級按「帶出」，看到全班名單後再按這個書籤。');
    return;
  }
  var grid = grids[grids.length - 1];

  function cellText(tr, col) {
    var td = tr.querySelector('td[aria-describedby$="_' + col + '"]');
    return td ? (td.getAttribute('title') || td.textContent || '').trim() : '';
  }
  var students = Array.prototype.map.call(grid.querySelectorAll('tr.jqgrow'), function (tr) {
    return {
      tr: tr,
      seat: parseInt(cellText(tr, 'seat'), 10),
      name: cellText(tr, 'stdCname'),
      box: tr.querySelector('textarea[name="tcomm"]')
    };
  }).filter(function (s) { return s.box; });
  if (!students.length) { alert('表格裡沒有可以填的評語欄位。'); return; }

  // ---- 面板 ----
  var old = document.getElementById('comment-fill-panel');
  if (old) old.remove();
  var panel = document.createElement('div');
  panel.id = 'comment-fill-panel';
  panel.style.cssText = 'position:fixed;top:60px;right:20px;z-index:999999;background:#fff;border:2px solid #7c3aed;border-radius:12px;padding:16px;width:420px;max-height:85vh;overflow:auto;box-shadow:0 8px 30px rgba(0,0,0,.25);font-family:sans-serif;font-size:15px;color:#243036;line-height:1.5';
  panel.innerHTML =
    '<div id="comment-fill-head" style="display:flex;align-items:center;gap:6px;cursor:move;margin-bottom:6px">' +
    '<b style="font-size:17px;flex:1">期末評語自動填入 v__VERSION__</b>' +
    '<button id="comment-fill-fold" style="background:#eee;border:0;border-radius:8px;padding:4px 10px;font-size:14px;cursor:pointer">收合</button>' +
    '<button id="comment-fill-close" style="background:#eee;border:0;border-radius:8px;padding:4px 10px;font-size:14px;cursor:pointer">關閉</button></div>' +
    '<div id="comment-fill-body">' +
    '<div style="margin-bottom:6px;font-size:14px">偵測到 <b>' + students.length + '</b> 位學生。三種貼法都可以：<br>' +
    '①「座號 評語」一行一位（從 Excel 複製兩欄最方便）<br>' +
    '②「座號 姓名 評語」（會核對姓名，對不上就不填）<br>' +
    '③ 只有評語、一行一則（照座號順序從第 1 位往下填，空行＝跳過該生）</div>' +
    '<textarea id="comment-fill-text" style="width:100%;height:180px;font-size:14px;box-sizing:border-box" placeholder="1&#9;上課專心，樂於助人……&#10;2&#9;個性活潑，……&#10;或&#10;1,王小明,上課專心……&#10;或只有評語，一行一則"></textarea>' +
    '<label style="display:block;margin-top:6px;font-size:14px"><input type="checkbox" id="comment-fill-keep"> 已經有評語的學生不要覆蓋</label>' +
    '<div style="margin-top:10px;display:flex;gap:8px">' +
    '<button id="comment-fill-go" style="flex:1;background:#7c3aed;color:#fff;border:0;border-radius:8px;padding:10px;font-size:16px;cursor:pointer">開始填入</button>' +
    '<button id="comment-fill-cancel" style="flex:1;background:#eee;border:0;border-radius:8px;padding:10px;font-size:16px;cursor:pointer">取消</button></div>' +
    '<button id="comment-fill-roster" style="margin-top:8px;width:100%;background:#fff;color:#7c3aed;border:1px solid #7c3aed;border-radius:8px;padding:6px;font-size:14px;cursor:pointer">複製全班座號名單（貼到評語提示詞產生器）</button>' +
    '</div><div id="comment-fill-msg" style="margin-top:10px"></div>';
  document.body.appendChild(panel);
  var cancelBtn = document.getElementById('comment-fill-cancel');
  cancelBtn.onclick = function () { panel.remove(); };
  document.getElementById('comment-fill-close').onclick = function () { panel.remove(); };
  // 收合（只留標題和結果訊息，方便看底下的表格）與拖曳
  document.getElementById('comment-fill-fold').onclick = function () {
    var b = document.getElementById('comment-fill-body'), hide = b.style.display !== 'none';
    b.style.display = hide ? 'none' : 'block';
    this.textContent = hide ? '展開' : '收合';
    panel.style.width = hide ? '320px' : '420px';
  };
  document.getElementById('comment-fill-head').onmousedown = function (e) {
    if (e.target.tagName === 'BUTTON') return;
    var r = panel.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
    function mv(ev) { panel.style.left = Math.max(0, ev.clientX - dx) + 'px'; panel.style.top = Math.max(0, ev.clientY - dy) + 'px'; panel.style.right = 'auto'; }
    function up() { document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up); }
    document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up);
    e.preventDefault();
  };
  document.getElementById('comment-fill-text').focus();
  document.getElementById('comment-fill-roster').onclick = function () {
    var txt = students.map(function (s) { return s.seat + '\t' + s.name; }).join('\n');
    var btn = this;
    function done() { btn.textContent = '已複製 ' + students.length + ' 位學生名單 ✓'; }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(done, function () { window.prompt('請按 Ctrl+C 複製：', txt); });
    } else { window.prompt('請按 Ctrl+C 複製：', txt); }
  };

  // ---- 解析 ----
  function normDigits(s) {
    return s.replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); });
  }
  // 依 Excel 規則切行：用引號包起來的儲存格裡可以有換行
  function splitRecords(raw) {
    var recs = [], cur = '', inQ = false;
    for (var i = 0; i < raw.length; i++) {
      var c = raw[i];
      if (c === '"') {
        if (inQ && raw[i + 1] === '"') { cur += '"'; i++; continue; }
        if (inQ || cur === '' || /\t$/.test(cur)) { inQ = !inQ; continue; }
      }
      if (!inQ && (c === '\n' || c === '\r')) {
        if (c === '\r' && raw[i + 1] === '\n') i++;
        recs.push(cur); cur = ''; continue;
      }
      cur += c;
    }
    recs.push(cur);
    return recs;
  }
  var SEAT_RE = /^\s*\|?\s*(?:\d{1,3}-)?0*(\d{1,2})\s*(?:號)?\s*(?:\t|[,，、.．:：|]|\s)\s*/;
  var nameSet = {};
  students.forEach(function (s) { if (s.name) nameSet[s.name] = true; });

  function parseLine(ln) {
    // AI 常見的多餘符號：程式碼框、粗體、項目符號
    if (/^\s*`{3}/.test(ln)) return { skip: true };
    ln = ln.replace(/\*\*/g, '').replace(/^\s*[-*•]\s+/, '');
    if (!ln.trim()) return { skip: true };
    // markdown 表格
    var md = /^\s*\|/.test(ln);
    if (md) {
      if (/^[\s|:\-]+$/.test(ln)) return { skip: true };
      var cells = ln.replace(/^\s*\|/, '').replace(/\|\s*$/, '').split('|').map(function (x) { return x.trim(); });
      if (/座號|姓名|評語/.test(cells.join('')) && !/^\d/.test(normDigits(cells[0]))) return { skip: true };
      var mm = normDigits(cells[0]).match(/^(?:\d{1,3}-)?0*(\d{1,2})號?$/);
      if (mm) {
        var rest = cells.slice(1);
        var nm = rest.length > 1 && nameSet[rest[0]] ? rest.shift() : (rest.length > 1 && rest[0].length <= 4 && /^[\u4e00-\u9fa5]{2,4}$/.test(rest[0]) ? rest.shift() : null);
        return { seat: parseInt(mm[1], 10), name: nm, text: rest.join(' ').trim() };
      }
      return { text: cells.join(' ').trim() };
    }
    if (/^\s*(座號|座 號)\s*[\t,，]/.test(ln) || /^\s*座號\s*$/.test(ln)) return { skip: true }; // 標題列
    var m = normDigits(ln).match(SEAT_RE);
    if (m) {
      var body = ln.slice(m[0].length);
      var nm2 = null;
      var nmMatch = body.match(/^([\u4e00-\u9fa5‧·]{2,5})\s*(?:\t|[,，、:：]|\s)\s*/);
      if (nmMatch && (nameSet[nmMatch[1]] || /\t/.test(nmMatch[0]))) { nm2 = nmMatch[1]; body = body.slice(nmMatch[0].length); }
      return { seat: parseInt(m[1], 10), name: nm2, text: body.trim() };
    }
    return { text: ln.trim() };
  }

  function setVal(box, v) {
    box.value = v;
    box.dispatchEvent(new Event('input', { bubbles: true }));
    box.dispatchEvent(new Event('change', { bubbles: true }));
    box.style.background = v.length > MAX ? '#fde2e2' : '#ede9fe';
  }

  document.getElementById('comment-fill-go').onclick = function () {
    var msg = document.getElementById('comment-fill-msg');
    var keep = document.getElementById('comment-fill-keep').checked;
    var raw = document.getElementById('comment-fill-text').value.replace(/^\uFEFF/, '');
    var recs = splitRecords(raw).map(function (s) { return s.replace(/\s+$/, ''); });
    while (recs.length && recs[recs.length - 1] === '') recs.pop();
    if (!recs.length) { msg.textContent = '請先貼上評語。'; return; }

    var parsed = recs.map(function (r) { return r === '' ? { blank: true } : parseLine(r); })
                     .filter(function (p) { return !p.skip; });
    var nonBlank = parsed.filter(function (p) { return !p.blank; });
    var withSeat = nonBlank.filter(function (p) { return p.seat !== undefined; }).length;
    var seatMode = nonBlank.length > 0 && withSeat / nonBlank.length >= 0.6;

    var plan = []; // {stu, text}
    var problems = { dup: [], noStu: [], nameBad: [], empty: [], noSeat: [], extra: 0 };
    if (seatMode) {
      var bySeat = {};
      students.forEach(function (s) { bySeat[s.seat] = s; });
      var used = {};
      parsed.forEach(function (p) {
        if (p.blank) return;
        if (p.seat === undefined) { problems.noSeat.push(p.text.slice(0, 12)); return; }
        var s = bySeat[p.seat];
        if (!s) { problems.noStu.push(p.seat); return; }
        if (used[p.seat]) { problems.dup.push(p.seat); return; }
        used[p.seat] = true;
        if (p.name && s.name && p.name !== s.name) { problems.nameBad.push(p.seat + '號（貼的是' + p.name + '，表格是' + s.name + '）'); return; }
        if (!p.text) { problems.empty.push(p.seat); return; }
        plan.push({ stu: s, text: p.text });
      });
    } else {
      parsed.forEach(function (p, i) {
        if (i >= students.length) { if (!p.blank) problems.extra++; return; }
        if (p.blank || !p.text) return;
        plan.push({ stu: students[i], text: p.text });
      });
    }
    if (!plan.length) { msg.style.color = '#b91c1c'; msg.textContent = '看不懂貼上的內容，或沒有可以填的評語，請檢查格式。'; return; }

    var filled = 0, kept = [], tooLong = [];
    plan.forEach(function (x) {
      if (keep && x.stu.box.value.trim()) { kept.push(x.stu.seat); return; }
      setVal(x.stu.box, x.text);
      filled++;
      if (x.text.length > MAX) tooLong.push(x.stu.seat + '號（' + x.text.length + '字）');
    });
    var got = {};
    plan.forEach(function (x) { got[x.stu.seat] = true; });
    var notGiven = students.filter(function (s) { return !got[s.seat]; }).map(function (s) { return s.seat; });

    var t = '<b>已填入 ' + filled + ' 位</b>（紫色格子）。' + (seatMode ? '模式：照座號' : '模式：照順序');
    if (tooLong.length) t += '<br><span style="color:#b91c1c">超過 ' + MAX + ' 字，系統會拒絕存檔（紅色格子）：' + tooLong.join('、') + '</span>';
    if (problems.nameBad.length) t += '<br><span style="color:#b91c1c">姓名對不上、沒有填：' + problems.nameBad.join('、') + '</span>';
    if (problems.noStu.length) t += '<br>表格裡沒有這些座號：' + problems.noStu.join('、');
    if (problems.dup.length) t += '<br>座號重複（只用第一筆）：' + problems.dup.join('、');
    if (problems.empty.length) t += '<br>有座號但沒有評語：' + problems.empty.join('、');
    if (problems.noSeat.length) t += '<br>沒有座號、看不懂的行：' + problems.noSeat.join('、');
    if (problems.extra) t += '<br>評語比學生多 ' + problems.extra + ' 則，多的沒填。';
    if (kept.length) t += '<br>已有評語、沒有覆蓋：' + kept.join('、');
    if (notGiven.length) t += '<br>這次沒有給評語的座號：' + notGiven.join('、');
    t += '<br><br>⚠ 還沒存檔！請檢查後按表格下方的「<b>存檔</b>」。';
    msg.style.color = '#243036';
    msg.innerHTML = t;
    cancelBtn.textContent = '完成';
    cancelBtn.style.background = '#7c3aed';
    cancelBtn.style.color = '#fff';
  };
})();
