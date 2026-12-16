/* ============================================================
 * tools-b.js — Excel 专区（9-12）+ 密码生成器（13）
 * ============================================================ */

/* 9. Excel/CSV 拆分 */
registerTool({
  id: 'excel-split', name: 'Excel / CSV 拆分', icon: 'split', cat: 'Excel',
  pinyin: 'excel chaifen', tags: ['办公', '数据'],
  desc: '按行数或按某列的值分组拆分，打包 ZIP 下载',
  html: `
    <div class="row gap-sm wrap">
      <label class="inline-label grow">选择文件（.xlsx / .xls / .csv）
        <input type="file" id="xs-file" class="input" accept=".xlsx,.xls,.csv">
      </label>
      <label class="inline-label">工作表
        <select id="xs-sheet" class="input select" disabled><option>—</option></select>
      </label>
    </div>
    <div class="row gap-sm wrap">
      <label class="inline-label">拆分方式
        <select id="xs-mode" class="input select">
          <option value="rows">按行数拆分</option>
          <option value="group">按某列的值分组拆分</option>
        </select>
      </label>
      <label class="inline-label" id="xs-rows-wrap">每份行数（不含表头）
        <input id="xs-rows" class="input num" type="number" value="500" min="1">
      </label>
      <label class="inline-label" id="xs-col-wrap" hidden>分组列
        <select id="xs-col" class="input select"></select>
      </label>
      <label class="check-label"><input type="checkbox" id="xs-header" checked> 每份保留表头</label>
    </div>
    <div id="xs-info" class="status-line">请先选择文件</div>
    <h3 class="sub-title">数据预览（前 10 行）</h3>
    <div class="table-wrap"><table class="table" id="xs-preview"></table></div>
    <div class="row gap-sm wrap">
      <button class="btn btn-primary" id="xs-run">拆分并下载 ZIP</button>
    </div>`,
  tips: '<strong>典型场景：</strong>按部门/班级列拆成多份分发；按行数把大表切成小表；CSV 与 Excel 通吃。',
  init(root) {
    let book = null;
    const file = $('#xs-file', root), sheetSel = $('#xs-sheet', root),
      mode = $('#xs-mode', root), info = $('#xs-info', root);
    const currentRows = () => sheetToRows(book.wb, sheetSel.value);

    file.addEventListener('change', async () => {
      if (!file.files.length) return;
      try {
        book = await xlsxReadFile(file.files[0]);
        sheetSel.disabled = false;
        sheetSel.innerHTML = book.wb.SheetNames.map(n => `<option>${esc(n)}</option>`).join('');
        refresh();
      } catch (e) {
        info.className = 'status-line status-err';
        info.textContent = e.message;
      }
    });
    sheetSel.addEventListener('change', refresh);
    mode.addEventListener('change', () => {
      $('#xs-rows-wrap', root).hidden = mode.value !== 'rows';
      $('#xs-col-wrap', root).hidden = mode.value !== 'group';
      refresh();
    });

    function refresh() {
      if (!book) return;
      const rows = currentRows();
      const header = rows[0] || [];
      const data = rows.slice(1).filter(r => r.some(c => String(c).trim() !== ''));
      $('#xs-col', root).innerHTML = header.map((h, i) =>
        `<option value="${i}">${esc(h || '第 ' + (i + 1) + ' 列')}</option>`).join('');
      $('#xs-preview', root).innerHTML = rows.length ? `
        <thead><tr>${header.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead>
        <tbody>${rows.slice(1, 11).map(r => `<tr>${header.map((_, i) => `<td>${esc(r[i] ?? '')}</td>`).join('')}</tr>`).join('')}</tbody>` : '';
      info.className = 'status-line status-ok';
      info.textContent = `✓ 已加载「${book.name}」· 工作表「${sheetSel.value}」· ${data.length} 行数据 / ${header.length} 列`;
    }

    $('#xs-run', root).addEventListener('click', async () => {
      if (!book) { toast('请先选择文件', 'err'); return; }
      const rows = currentRows();
      const header = rows[0] || [];
      const data = rows.slice(1).filter(r => r.some(c => String(c).trim() !== ''));
      const keepHeader = $('#xs-header', root).checked;
      const parts = [];
      const base = book.name.replace(/\.(xlsx|xls|csv)$/i, '');
      const safe = s => String(s).replace(/[\\/:*?"<>|]/g, '_').slice(0, 40);

      if (mode.value === 'rows') {
        const n = Math.max(1, +$('#xs-rows', root).value || 500);
        for (let i = 0; i < data.length; i += n) {
          const chunk = data.slice(i, i + n);
          parts.push({
            name: `${safe(base)}_第${parts.length + 1}部分.xlsx`,
            rows: keepHeader ? [header, ...chunk] : chunk
          });
        }
      } else {
        const col = +$('#xs-col', root).value;
        const groups = new Map();
        for (const r of data) {
          const key = String(r[col] ?? '').trim() || '（空值）';
          if (!groups.has(key)) groups.set(key, []);
          groups.get(key).push(r);
        }
        for (const [key, rs] of groups) {
          parts.push({ name: `${safe(base)}_${safe(key)}.xlsx`, rows: keepHeader ? [header, ...rs] : rs });
        }
      }
      if (!parts.length) { toast('没有可拆分的数据', 'err'); return; }
      info.className = 'status-line';
      info.textContent = `正在生成 ${parts.length} 个文件…`;
      const blobs = parts.map(p => ({ name: p.name, blob: wbToXlsxBlob(rowsToWb(p.rows, '数据')) }));
      const zip = await zipBlobs(blobs);
      downloadBlob(`${safe(base)}_拆分结果.zip`, zip);
      info.className = 'status-line status-ok';
      info.textContent = `✓ 已生成 ${parts.length} 个文件，打包下载完成`;
    });
  }
});

/* 10. Excel/CSV 合并 */
registerTool({
  id: 'excel-merge', name: 'Excel / CSV 合并', icon: 'merge', cat: 'Excel',
  pinyin: 'excel hebing', tags: ['办公', '数据'],
  desc: '多表纵向拼接（列按表头自动对齐），支持去重与来源标注',
  html: `
    <div class="row gap-sm wrap">
      <label class="inline-label grow">选择多个文件（可多选）
        <input type="file" id="xm-files" class="input" accept=".xlsx,.xls,.csv" multiple>
      </label>
    </div>
    <div class="row gap-sm wrap">
      <label class="inline-label">合并方式
        <select id="xm-mode" class="input select">
          <option value="rows">纵向拼接（列按表头对齐）</option>
          <option value="sheets">每文件一个工作表</option>
        </select>
      </label>
      <label class="check-label"><input type="checkbox" id="xm-dedupe"> 合并后行去重</label>
      <label class="check-label"><input type="checkbox" id="xm-noempty" checked> 去除全空行</label>
      <label class="check-label"><input type="checkbox" id="xm-source"> 添加「来源文件」列</label>
    </div>
    <div id="xm-info" class="status-line">请先选择文件</div>
    <h3 class="sub-title">合并预览（前 10 行）</h3>
    <div class="table-wrap"><table class="table" id="xm-preview"></table></div>
    <div class="row gap-sm wrap">
      <button class="btn btn-primary" id="xm-run">合并并下载 .xlsx</button>
    </div>`,
  tips: '<strong>列对齐规则：</strong>以第一个文件的列顺序为准，后续文件新出现的列追加到末尾；缺失的单元格留空。',
  init(root) {
    const files = $('#xm-files', root), info = $('#xm-info', root);
    let loaded = []; // [{name, rows, header}]

    async function load() {
      loaded = [];
      for (const f of Array.from(files.files)) {
        try {
          const { wb } = await xlsxReadFile(f);
          const rows = sheetToRows(wb, wb.SheetNames[0]);
          loaded.push({ name: f.name, rows });
        } catch (e) { toast(e.message, 'err'); }
      }
      refreshInfo();
    }

    function mergedRows() {
      const withSource = $('#xm-source', root).checked;
      const noempty = $('#xm-noempty', root).checked;
      const union = [];
      const index = new Map();
      for (const f of loaded) {
        (f.rows[0] || []).forEach(h => {
          const key = String(h).trim();
          if (!index.has(key)) { index.set(key, union.length); union.push(key); }
        });
      }
      const header = withSource ? ['来源文件', ...union] : union.slice();
      const out = [];
      const seen = new Set();
      for (const f of loaded) {
        const fh = (f.rows[0] || []).map(h => String(h).trim());
        for (const r of f.rows.slice(1)) {
          const line = new Array(union.length).fill('');
          fh.forEach((h, i) => {
            const idx = index.get(h);
            if (idx !== undefined) line[idx] = r[i] ?? '';
          });
          if (noempty && !line.some(c => String(c).trim() !== '')) continue;
          const full = withSource ? [f.name, ...line] : line;
          const key = full.join('\u0000');
          if ($('#xm-dedupe', root).checked && seen.has(key)) continue;
          seen.add(key);
          out.push(full);
        }
      }
      return [header, ...out];
    }

    function refreshInfo() {
      if (!loaded.length) {
        info.className = 'status-line';
        info.textContent = '请先选择文件';
        $('#xm-preview', root).innerHTML = '';
        return;
      }
      const rows = mergedRows();
      info.className = 'status-line status-ok';
      info.textContent = `✓ 已加载 ${loaded.length} 个文件（${loaded.map(f => f.name + ' ' + Math.max(0, f.rows.length - 1) + ' 行').join('，')}）· 合并后 ${rows.length - 1} 行`;
      $('#xm-preview', root).innerHTML = `
        <thead><tr>${rows[0].map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead>
        <tbody>${rows.slice(1, 11).map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody>`;
    }

    files.addEventListener('change', load);
    ['xm-mode', 'xm-dedupe', 'xm-noempty', 'xm-source'].forEach(id =>
      $('#' + id, root).addEventListener('change', refreshInfo));

    $('#xm-run', root).addEventListener('click', () => {
      if (!loaded.length) { toast('请先选择文件', 'err'); return; }
      if ($('#xm-mode', root).value === 'sheets') {
        const wb = XLSX.utils.book_new();
        loaded.forEach(f => {
          const name = f.name.replace(/\.(xlsx|xls|csv)$/i, '').slice(0, 31) || 'Sheet';
          XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(f.rows), name);
        });
        saveWb(wb, '合并结果.xlsx');
      } else {
        saveWb(rowsToWb(mergedRows(), '合并结果'), '合并结果.xlsx');
      }
      toast('✓ 合并完成，已开始下载');
    });
  }
});

/* 11. Excel 行列工具 */
registerTool({
  id: 'excel-cols', name: 'Excel 行列工具', icon: 'table', cat: 'Excel',
  pinyin: 'excel hanglie', tags: ['办公', '数据清洗'],
  desc: '列提取 / 删列 / 重排顺序，行去重、去空行、去空白',
  html: `
    <div class="row gap-sm wrap">
      <label class="inline-label grow">选择文件
        <input type="file" id="xc-file" class="input" accept=".xlsx,.xls,.csv">
      </label>
      <label class="inline-label">工作表
        <select id="xc-sheet" class="input select" disabled><option>—</option></select>
      </label>
    </div>
    <h3 class="sub-title">选择列（勾选顺序即输出顺序）</h3>
    <div class="row gap-sm wrap">
      <button class="btn btn-ghost" id="xc-all">全选</button>
      <button class="btn btn-ghost" id="xc-none">全不选</button>
    </div>
    <div class="col-list" id="xc-cols"></div>
    <h3 class="sub-title">处理选项</h3>
    <div class="row gap-sm wrap">
      <label class="inline-label">列模式
        <select id="xc-mode" class="input select">
          <option value="keep">仅保留选中列（按勾选顺序）</option>
          <option value="drop">删除选中列</option>
        </select>
      </label>
      <label class="check-label"><input type="checkbox" id="xc-dedupe"> 行去重</label>
      <label class="check-label"><input type="checkbox" id="xc-noempty" checked> 去除全空行</label>
      <label class="check-label"><input type="checkbox" id="xc-trim" checked> 单元格去首尾空白</label>
    </div>
    <div id="xc-info" class="status-line">请先选择文件</div>
    <h3 class="sub-title">结果预览（前 10 行）</h3>
    <div class="table-wrap"><table class="table" id="xc-preview"></table></div>
    <div class="row gap-sm wrap">
      <button class="btn btn-primary" id="xc-xlsx">下载 .xlsx</button>
      <button class="btn" id="xc-csv">下载 .csv</button>
    </div>`,
  init(root) {
    let book = null, header = [];
    const info = $('#xc-info', root);

    const checkedIdx = () => $$('#xc-cols input', root).filter(c => c.checked).map(c => +c.value);

    function resultRows() {
      const rows = sheetToRows(book.wb, $('#xc-sheet', root).value);
      const h = rows[0] || [];
      const keep = checkedIdx();
      const mode = $('#xc-mode', root).value;
      const cols = mode === 'keep' ? keep
        : h.map((_, i) => i).filter(i => !keep.includes(i));
      const trim = $('#xc-trim', root).checked;
      const out = [cols.map(i => h[i] ?? '')];
      const seen = new Set();
      for (const r of rows.slice(1)) {
        let line = cols.map(i => (r[i] ?? '').toString());
        if (trim) line = line.map(c => c.trim());
        if ($('#xc-noempty', root).checked && !line.some(c => c !== '')) continue;
        const key = line.join('\u0000');
        if ($('#xc-dedupe', root).checked && seen.has(key)) continue;
        seen.add(key);
        out.push(line);
      }
      return out;
    }

    function refresh() {
      if (!book) return;
      const out = resultRows();
      info.className = 'status-line status-ok';
      info.textContent = `✓ 输出 ${out.length - 1} 行 / ${out[0].length} 列`;
      $('#xc-preview', root).innerHTML = `
        <thead><tr>${out[0].map(x => `<th>${esc(x)}</th>`).join('')}</tr></thead>
        <tbody>${out.slice(1, 11).map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody>`;
    }

    $('#xc-file', root).addEventListener('change', async e => {
      if (!e.target.files.length) return;
      try {
        book = await xlsxReadFile(e.target.files[0]);
        const sheetSel = $('#xc-sheet', root);
        sheetSel.disabled = false;
        sheetSel.innerHTML = book.wb.SheetNames.map(n => `<option>${esc(n)}</option>`).join('');
        header = sheetToRows(book.wb)[0] || [];
        $('#xc-cols', root).innerHTML = header.map((h, i) => `
          <label class="check-label col-item">
            <input type="checkbox" value="${i}" checked data-h="${esc(h)}"> ${esc(h || '第 ' + (i + 1) + ' 列')}
          </label>`).join('');
        refresh();
      } catch (err) { toast(err.message, 'err'); }
    });
    $('#xc-sheet', root).addEventListener('change', () => {
      header = sheetToRows(book.wb, $('#xc-sheet', root).value)[0] || [];
      refresh();
    });
    $('#xc-all', root).addEventListener('click', () => {
      $$('#xc-cols input', root).forEach(c => c.checked = true); refresh();
    });
    $('#xc-none', root).addEventListener('click', () => {
      $$('#xc-cols input', root).forEach(c => c.checked = false); refresh();
    });
    $('#xc-cols', root).addEventListener('change', refresh);
    ['xc-mode', 'xc-dedupe', 'xc-noempty', 'xc-trim'].forEach(id =>
      $('#' + id, root).addEventListener('change', refresh));

    $('#xc-xlsx', root).addEventListener('click', () => {
      if (!book) { toast('请先选择文件', 'err'); return; }
      saveWb(rowsToWb(resultRows(), '处理结果'), '行列处理结果.xlsx');
    });
    $('#xc-csv', root).addEventListener('click', () => {
      if (!book) { toast('请先选择文件', 'err'); return; }
      downloadText('行列处理结果.csv', '\ufeff' + csvStringify(resultRows()), 'text/csv;charset=utf-8');
    });
  }
});

/* 12. Excel ↔ JSON */
registerTool({
  id: 'excel-json', name: 'Excel ↔ JSON 互转', icon: 'swap', cat: 'Excel',
  pinyin: 'excel json zhuanhuan', tags: ['开发', '办公'],
  desc: '表格转 JSON 给程序用，JSON 转表格给业务用',
  html: `
    <div class="chips" id="xj-tabs">
      <button class="chip chip-active" data-mode="e2j">Excel / CSV → JSON</button>
      <button class="chip" data-mode="j2e">JSON → Excel</button>
    </div>
    <div id="xj-e2j">
      <div class="row gap-sm wrap">
        <label class="inline-label grow">选择文件
          <input type="file" id="xj-file" class="input" accept=".xlsx,.xls,.csv">
        </label>
        <label class="inline-label">工作表
          <select id="xj-sheet" class="input select" disabled><option>—</option></select>
        </label>
        <label class="check-label"><input type="checkbox" id="xj-header" checked> 第一行为表头</label>
        <label class="check-label"><input type="checkbox" id="xj-pretty" checked> 格式化输出</label>
      </div>
      <div id="xj-info" class="status-line">请先选择文件</div>
      <textarea id="xj-json-out" class="input code-area" rows="12" readonly placeholder="JSON 输出"></textarea>
      <div class="row gap-sm wrap">
        <button class="btn" id="xj-copy">复制 JSON</button>
        <button class="btn" id="xj-dl-json">下载 .json</button>
      </div>
    </div>
    <div id="xj-j2e" hidden>
      <textarea id="xj-json-in" class="input code-area" rows="12" placeholder='粘贴 JSON 数组，例如 [{"name":"张三","age":18},{"name":"李四","age":20}]'>[
  {"部门": "研发", "姓名": "张三", "工资": 12000},
  {"部门": "研发", "姓名": "李四", "工资": 13500},
  {"部门": "市场", "姓名": "王五", "工资": 9000}
]</textarea>
      <div class="row gap-sm wrap">
        <button class="btn btn-primary" id="xj-run-j2e">生成 Excel</button>
        <span class="status-line" id="xj-j2e-info"></span>
      </div>
      <h3 class="sub-title">结果预览</h3>
      <div class="table-wrap"><table class="table" id="xj-j2e-preview"></table></div>
    </div>`,
  tips: '<strong>字段名即表头：</strong>JSON → Excel 时以所有对象的键并集作为列；数组里的嵌套对象会被序列化为 JSON 字符串。',
  init(root) {
    let book = null;
    const e2j = $('#xj-e2j', root), j2e = $('#xj-j2e', root);

    $('#xj-tabs', root).addEventListener('click', e => {
      const btn = e.target.closest('.chip');
      if (!btn) return;
      $$('.chip', $('#xj-tabs', root)).forEach(c => c.classList.remove('chip-active'));
      btn.classList.add('chip-active');
      e2j.hidden = btn.dataset.mode !== 'e2j';
      j2e.hidden = btn.dataset.mode !== 'j2e';
    });

    $('#xj-file', root).addEventListener('change', async e => {
      if (!e.target.files.length) return;
      try {
        book = await xlsxReadFile(e.target.files[0]);
        const sheetSel = $('#xj-sheet', root);
        sheetSel.disabled = false;
        sheetSel.innerHTML = book.wb.SheetNames.map(n => `<option>${esc(n)}</option>`).join('');
        convert();
      } catch (err) { toast(err.message, 'err'); }
    });
    $('#xj-sheet', root).addEventListener('change', convert);
    $('#xj-header', root).addEventListener('change', convert);
    $('#xj-pretty', root).addEventListener('change', convert);

    function convert() {
      if (!book) return;
      const rows = sheetToRows(book.wb, $('#xj-sheet', root).value);
      const useHeader = $('#xj-header', root).checked;
      let arr;
      if (useHeader) {
        const header = rows[0] || [];
        arr = rows.slice(1).filter(r => r.some(c => String(c).trim() !== '')).map(r => {
          const o = {};
          header.forEach((h, i) => { o[String(h || '列' + (i + 1))] = r[i] ?? ''; });
          return o;
        });
      } else {
        arr = rows.map(r => r.map(c => c ?? ''));
      }
      const out = JSON.stringify(arr, null, $('#xj-pretty', root).checked ? 2 : 0);
      $('#xj-json-out', root).value = out;
      $('#xj-info', root).className = 'status-line status-ok';
      $('#xj-info', root).textContent = `✓ ${arr.length} 行已转为 JSON · ${fmtBytes(new Blob([out]).size)}`;
    }

    $('#xj-copy', root).addEventListener('click', () => copyText($('#xj-json-out', root).value));
    $('#xj-dl-json', root).addEventListener('click', () => {
      if (!$('#xj-json-out', root).value) { toast('请先选择文件', 'err'); return; }
      downloadText('export.json', $('#xj-json-out', root).value, 'application/json;charset=utf-8');
    });

    $('#xj-run-j2e', root).addEventListener('click', () => {
      const infoEl = $('#xj-j2e-info', root);
      let arr;
      try { arr = JSON.parse($('#xj-json-in', root).value); }
      catch (e) { infoEl.className = 'status-line status-err'; infoEl.textContent = 'JSON 解析失败：' + e.message; return; }
      if (!Array.isArray(arr)) { infoEl.className = 'status-line status-err'; infoEl.textContent = '需要 JSON 数组'; return; }
      const cols = [...new Set(arr.flatMap(o => Array.isArray(o) ? o.map((_, i) => '列' + (i + 1)) : Object.keys(o || {})))];
      const rows = [cols, ...arr.map(o => cols.map(c => {
        const v = Array.isArray(o) ? o[cols.indexOf(c)] : (o || {})[c];
        return (v !== null && typeof v === 'object') ? JSON.stringify(v) : (v ?? '');
      }))];
      saveWb(rowsToWb(rows, 'JSON数据'), 'json转excel.xlsx');
      $('#xj-j2e-preview', root).innerHTML = `
        <thead><tr>${cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead>
        <tbody>${rows.slice(1, 11).map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody>`;
      infoEl.className = 'status-line status-ok';
      infoEl.textContent = `✓ ${arr.length} 行已生成 Excel 并开始下载`;
    });
  }
});

/* 13. 密码生成器与强度评估 */
registerTool({
  id: 'password', name: '密码生成器与强度评估', icon: 'lock', cat: '效率',
  pinyin: 'mima qiangdu', tags: ['安全', '账号'],
  desc: '加密级随机源生成，熵值与暴力破解时间估算',
  html: `
    <div class="row gap-sm wrap">
      <label class="inline-label grow">长度：<span id="pw-len-val">16</span>
        <input type="range" id="pw-len" min="6" max="64" value="16" class="slider">
      </label>
      <label class="inline-label">生成数量
        <input id="pw-count" class="input num" type="number" value="5" min="1" max="20">
      </label>
    </div>
    <div class="row gap-sm wrap">
      <label class="check-label"><input type="checkbox" id="pw-lower" checked> 小写 a-z</label>
      <label class="check-label"><input type="checkbox" id="pw-upper" checked> 大写 A-Z</label>
      <label class="check-label"><input type="checkbox" id="pw-digits" checked> 数字 0-9</label>
      <label class="check-label"><input type="checkbox" id="pw-symbols" checked> 符号 !@#$…</label>
      <label class="check-label"><input type="checkbox" id="pw-noamb"> 排除易混淆字符（0OoIl1）</label>
    </div>
    <div class="row gap-sm wrap">
      <button class="btn btn-primary" id="pw-gen">生成密码</button>
    </div>
    <div class="kv-grid" id="pw-strength"></div>
    <div id="pw-list" class="pw-list"></div>`,
  init(root) {
    const len = $('#pw-len', root);
    len.addEventListener('input', () => { $('#pw-len-val', root).textContent = len.value; });

    const gen = () => {
      const opts = {
        length: +len.value,
        lower: $('#pw-lower', root).checked,
        upper: $('#pw-upper', root).checked,
        digits: $('#pw-digits', root).checked,
        symbols: $('#pw-symbols', root).checked,
        excludeAmbiguous: $('#pw-noamb', root).checked
      };
      let list;
      try {
        list = Array.from({ length: Math.max(1, Math.min(20, +$('#pw-count', root).value || 5)) },
          () => genPassword(opts));
      } catch (e) { toast(e.message, 'err'); return; }
      const s = passwordStrength(list[0]);
      $('#pw-strength', root).innerHTML = `
        <div class="kv"><span class="kv-k">熵值</span><span class="kv-v mono">${s.entropy} bit</span></div>
        <div class="kv"><span class="kv-k">强度</span><span class="kv-v"><span class="badge badge-${s.color}">${s.level}</span></span></div>
        <div class="kv"><span class="kv-k">暴力破解耗时</span><span class="kv-v mono">${s.crackTime}</span></div>`;
      $('#pw-list', root).innerHTML = list.map(p => `
        <div class="pw-row">
          <code class="mono">${esc(p)}</code>
          <button class="btn btn-ghost" data-pw="${esc(p)}">复制</button>
        </div>`).join('');
    };
    $('#pw-gen', root).addEventListener('click', gen);
    $('#pw-list', root).addEventListener('click', e => {
      const b = e.target.closest('button[data-pw]');
      if (b) copyText(b.dataset.pw);
    });
    gen();
  }
});
