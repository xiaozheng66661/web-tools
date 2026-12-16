/* ============================================================
 * app.js — 外壳：注册表、路由、通用 UI 助手、Excel 读写封装
 * ============================================================ */

window.TOOL_DEFS = [];
function registerTool(def) { window.TOOL_DEFS.push(def); }

/* ---------- DOM 助手 ---------- */
function $(sel, root) { return (root || document).querySelector(sel); }
function $$(sel, root) { return Array.from((root || document).querySelectorAll(sel)); }
function el(html) {
  const t = document.createElement('template');
  t.innerHTML = String(html).trim();
  return t.content.firstElementChild;
}
function esc(s) {
  return String(s).replace(/&/g, '&').replace(/</g, '<').replace(/>/g, '>').replace(/"/g, '"');
}

/* ---------- Toast ---------- */
function toast(msg, type = 'ok') {
  let box = $('#toast-box');
  if (!box) {
    box = el('<div id="toast-box"></div>');
    document.body.appendChild(box);
  }
  const item = el(`<div class="toast toast-${type}">${esc(msg)}</div>`);
  box.appendChild(item);
  setTimeout(() => {
    item.classList.add('toast-out');
    setTimeout(() => item.remove(), 300);
  }, 2400);
}

/* ---------- 复制 / 下载 ---------- */
async function copyText(text) {
  const s = String(text);
  try {
    await navigator.clipboard.writeText(s);
    toast('已复制到剪贴板');
  } catch (e) {
    // file:// 等场景的兜底
    const ta = document.createElement('textarea');
    ta.value = s;
    ta.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); toast('已复制到剪贴板'); }
    catch { toast('复制失败，请手动选择', 'err'); }
    ta.remove();
  }
}

function downloadBlob(filename, blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function downloadText(filename, text, mime = 'text/plain;charset=utf-8') {
  downloadBlob(filename, new Blob([text], { type: mime }));
}

/* ---------- 文件读取 ---------- */
function readFilesAsText(inputEl) {
  return Promise.all(Array.from(inputEl.files).map(f =>
    f.text().then(t => ({ name: f.name, text: t, file: f }))));
}

/* ---------- Excel/CSV 读写封装（SheetJS + JSZip） ---------- */
function xlsxReadFile(file) {
  return new Promise((res, rej) => {
    const reader = new FileReader();
    reader.onload = e => {
      try {
        const wb = XLSX.read(new Uint8Array(e.target.result), { type: 'array' });
        res({ name: file.name, wb });
      } catch (err) { rej(new Error(`${file.name}: ${err.message}`)); }
    };
    reader.onerror = () => rej(new Error('读取失败: ' + file.name));
    reader.readAsArrayBuffer(file);
  });
}

function sheetToRows(wb, name) {
  const ws = wb.Sheets[name || wb.SheetNames[0]];
  return XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '' });
}

function rowsToWb(rows, sheetName) {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), String(sheetName || 'Sheet1').slice(0, 31));
  return wb;
}

function saveWb(wb, filename) {
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  downloadBlob(filename, new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  }));
}

async function zipBlobs(files) {
  const zip = new JSZip();
  for (const f of files) {
    const bytes = new Uint8Array(await f.blob.arrayBuffer());
    zip.file(f.name, bytes);
  }
  const out = await zip.generateAsync({ type: 'uint8array' });
  return new Blob([out], { type: 'application/zip' });
}

function wbToXlsxBlob(wb) {
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  return new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

/* ---------- 图标（内联 SVG） ---------- */
const ICONS = {
  json: '<path d="M8 3H7a2 2 0 0 0-2 2v4a2 2 0 0 1-2 2 2 2 0 0 1 2 2v4a2 2 0 0 0 2 2h1"/><path d="M16 3h1a2 2 0 0 1 2 2v4a2 2 0 0 0 2 2 2 2 0 0 0-2 2v4a2 2 0 0 1-2 2h-1"/>',
  cron: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  regex: '<path d="M5 19 19 5"/><circle cx="7.5" cy="7.5" r="2.5"/><circle cx="16.5" cy="16.5" r="2.5"/><path d="M14 4h4v4"/><path d="M6 20h4v-4"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m10.85 12.15 6.15-6.15"/><path d="m15 8 2 2"/><path d="m17 6 2 2"/>',
  db: '<ellipse cx="12" cy="5.5" rx="8" ry="3"/><path d="M4 5.5v13c0 1.66 3.58 3 8 3s8-1.34 8-3v-13"/><path d="M4 12c0 1.66 3.58 3 8 3s8-1.34 8-3"/>',
  diff: '<path d="M12 3v18"/><path d="M6 8H3l3-3 3 3H6v3l-3-3 3-3" /><circle cx="6" cy="8" r="0"/><path d="M5 7 2 10l3 3"/><path d="M19 7l3 3-3 3"/><path d="M3 10h5"/><path d="M21 10h-5"/>',
  doc: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6"/><path d="M9 17h6"/>',
  wand: '<path d="M15 4V2"/><path d="M15 16v-2"/><path d="M8 9h2"/><path d="M20 9h2"/><path d="M17.8 11.8 19 13"/><path d="M15 9h0"/><path d="M17.8 6.2 19 5"/><path d="m3 21 9-9"/><path d="M12.2 6.2 11 5"/>',
  split: '<path d="M4 4h6v6H4z"/><path d="M14 4h6v6h-6z"/><path d="M4 14h6v6H4z"/><path d="M14 14h6v6h-6z"/><path d="M12 4v16"/>',
  merge: '<path d="M4 4h6v6H4z"/><path d="M14 14h6v6h-6z"/><path d="M7 10v4a3 3 0 0 0 3 3h4"/><path d="M17 14v-4a3 3 0 0 0-3-3h-4"/>',
  table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18"/><path d="M9 4v16"/><path d="M15 4v16"/>',
  swap: '<path d="M7 4 3 8l4 4"/><path d="M3 8h13"/><path d="m17 12 4 4-4 4"/><path d="M21 16H8"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/><circle cx="12" cy="16" r="1.5"/>',
  qr: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3z"/><path d="M19 19h2v2h-2z"/><path d="M14 21h1"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4"/><path d="M16 3v4"/><path d="M3 11h18"/><path d="M8 15h2"/><path d="M14 15h2"/>',
  hash: '<path d="M4 9h16"/><path d="M4 15h16"/><path d="M10 3 8 21"/><path d="M16 3l-2 18"/>',
  wallet: '<path d="M20 7H5a2 2 0 0 1 0-4h13v4"/><path d="M3 5v14a2 2 0 0 0 2 2h15V7H5"/><circle cx="16" cy="14" r="1.5"/>',
  yen: '<path d="m6 4 6 8 6-8"/><path d="M12 12v8"/><path d="M8 13h8"/><path d="M8 17h8"/>',
  chart: '<path d="M3 3v18h18"/><rect x="7" y="12" width="3" height="6"/><rect x="12" y="8" width="3" height="10"/><rect x="17" y="5" width="3" height="13"/>',
  terminal: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m7 9 3 3-3 3"/><path d="M13 15h4"/>'
};

function iconSvg(name, size = 22) {
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.doc}</svg>`;
}

/* ---------- 路由 ---------- */
const CATEGORY_ORDER = ['开发', 'Excel', '文本', '效率', '财会', '教育', '脚本'];

function renderHome() {
  const app = $('#app');
  const cats = CATEGORY_ORDER.filter(c => window.TOOL_DEFS.some(t => t.cat === c));
  app.innerHTML = `
    <section class="hero">
      <h1 class="hero-title">Tool<span class="hero-accent">Box</span></h1>
      <p class="hero-sub">20 个即开即用的在线工具 · 纯浏览器本地运行，数据不上传</p>
      <div class="search-wrap">
        <input id="home-search" class="input search-input" type="search"
               placeholder="搜索工具：JSON、Excel、个税、Cron…（支持拼音首字母）" autocomplete="off">
      </div>
      <div class="chips" id="home-chips">
        <button class="chip chip-active" data-cat="all">全部</button>
        ${cats.map(c => `<button class="chip" data-cat="${c}">${c}</button>`).join('')}
      </div>
    </section>
    <section class="tool-grid" id="tool-grid"></section>
    <p class="empty-tip" id="grid-empty" hidden>没有匹配的工具，换个关键词试试</p>
  `;
  let activeCat = 'all';
  const draw = () => {
    const q = ($('#home-search').value || '').trim().toLowerCase();
    const list = window.TOOL_DEFS.filter(t => {
      if (activeCat !== 'all' && t.cat !== activeCat) return false;
      if (!q) return true;
      return (t.name + t.desc + t.cat + (t.tags || []).join('') + (t.pinyin || '')).toLowerCase().includes(q);
    });
    $('#tool-grid').innerHTML = list.map(t => `
      <a class="tool-card" href="#/tool/${t.id}">
        <div class="tool-card-icon">${iconSvg(t.icon)}</div>
        <div class="tool-card-body">
          <h3>${esc(t.name)}</h3>
          <p>${esc(t.desc)}</p>
          <span class="tag">${esc(t.cat)}</span>
        </div>
      </a>`).join('');
    $('#grid-empty').hidden = list.length > 0;
  };
  $('#home-search').addEventListener('input', draw);
  $('#home-chips').addEventListener('click', e => {
    const btn = e.target.closest('.chip');
    if (!btn) return;
    $$('.chip', $('#home-chips')).forEach(c => c.classList.remove('chip-active'));
    btn.classList.add('chip-active');
    activeCat = btn.dataset.cat;
    draw();
  });
  draw();
}

function renderTool(id) {
  const def = window.TOOL_DEFS.find(t => t.id === id);
  const app = $('#app');
  if (!def) {
    app.innerHTML = `<section class="panel"><h2>工具不存在</h2><a class="btn" href="#/">返回首页</a></section>`;
    return;
  }
  document.title = def.name + ' · ToolBox';
  app.innerHTML = `
    <section class="tool-head">
      <a class="back-link" href="#/">← 全部工具</a>
      <div class="tool-head-row">
        <div class="tool-head-icon">${iconSvg(def.icon, 26)}</div>
        <div>
          <h1>${esc(def.name)}</h1>
          <p>${esc(def.desc)}</p>
        </div>
        <span class="tag tag-lg">${esc(def.cat)}</span>
      </div>
    </section>
    <section class="panel tool-body" id="tool-body">${def.html}</section>
    ${def.tips ? `<section class="tips">${def.tips}</section>` : ''}
  `;
  try {
    def.init($('#tool-body'));
  } catch (e) {
    console.error(e);
    toast('工具初始化失败: ' + e.message, 'err');
  }
}

function route() {
  const hash = location.hash || '#/';
  const m = hash.match(/^#\/tool\/([\w-]+)$/);
  if (m) renderTool(m[1]);
  else {
    document.title = 'ToolBox · 实用在线工具箱';
    renderHome();
  }
  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', route);
document.addEventListener('DOMContentLoaded', route);
