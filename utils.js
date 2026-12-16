/* ============================================================
 * utils.js — 纯逻辑层（无 DOM 依赖，可在 node 中直接单测）
 * ============================================================ */

/* ---------- 哈希 / 编码 ---------- */

// MD5 (RFC 1321)。入参 string(UTF-8) 或 Uint8Array，返回 32 位 hex
function md5(input) {
  const bytes = (input instanceof Uint8Array) ? input : new TextEncoder().encode(String(input));
  const len = bytes.length;
  const bitLen = len * 8;
  const padded = new Uint8Array((((len + 8) >> 6) + 1) * 64);
  padded.set(bytes);
  padded[len] = 0x80;
  const dv = new DataView(padded.buffer);
  dv.setUint32(padded.length - 8, bitLen >>> 0, true);
  dv.setUint32(padded.length - 4, Math.floor(bitLen / 4294967296), true);

  const K = new Array(64);
  for (let i = 0; i < 64; i++) K[i] = (Math.abs(Math.sin(i + 1)) * 4294967296) | 0;
  const S = [7,12,17,22,7,12,17,22,7,12,17,22,7,12,17,22,
             5, 9,14,20,5, 9,14,20,5, 9,14,20,5, 9,14,20,
             4,11,16,23,4,11,16,23,4,11,16,23,4,11,16,23,
             6,10,15,21,6,10,15,21,6,10,15,21,6,10,15,21];

  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  for (let off = 0; off < padded.length; off += 64) {
    const M = new Array(16);
    for (let i = 0; i < 16; i++) M[i] = dv.getUint32(off + i * 4, true);
    let A = a0, B = b0, C = c0, D = d0;
    for (let i = 0; i < 64; i++) {
      let F, g;
      if (i < 16)      { F = (B & C) | (~B & D);        g = i; }
      else if (i < 32) { F = (D & B) | (~D & C);        g = (5 * i + 1) % 16; }
      else if (i < 48) { F = B ^ C ^ D;                 g = (3 * i + 5) % 16; }
      else             { F = C ^ (B | ~D);              g = (7 * i) % 16; }
      F = (F + A + K[i] + M[g]) | 0;
      A = D; D = C; C = B;
      B = (B + ((F << S[i]) | (F >>> (32 - S[i])))) | 0;
    }
    a0 = (a0 + A) | 0; b0 = (b0 + B) | 0; c0 = (c0 + C) | 0; d0 = (d0 + D) | 0;
  }
  const out = new Uint8Array(16);
  const odv = new DataView(out.buffer);
  odv.setUint32(0, a0, true); odv.setUint32(4, b0, true);
  odv.setUint32(8, c0, true); odv.setUint32(12, d0, true);
  return Array.from(out, b => b.toString(16).padStart(2, '0')).join('');
}

// CRC32
const _crcTable = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(input) {
  const bytes = (input instanceof Uint8Array) ? input : new TextEncoder().encode(String(input));
  let c = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i++) c = _crcTable[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
  return ((c ^ 0xFFFFFFFF) >>> 0).toString(16).padStart(8, '0');
}

// WebCrypto 异步摘要（SHA-1/256/384/512）
async function shaHex(alg, text) {
  const name = 'SHA-' + String(alg).replace(/^SHA-?/i, '');
  const buf = await crypto.subtle.digest(name, new TextEncoder().encode(String(text)));
  return Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');
}

// HMAC（JWT 验签用）：key、msg 均为字符串
async function hmacHex(alg, key, msg) {
  const name = 'SHA-' + String(alg).replace(/^SHA-?/i, '');
  const k = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(String(key)),
    { name: 'HMAC', hash: name }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(String(msg)));
  return Array.from(new Uint8Array(sig), b => b.toString(16).padStart(2, '0')).join('');
}

function base64Encode(text) {
  const bytes = new TextEncoder().encode(String(text));
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function base64Decode(b64) {
  const bin = atob(String(b64).replace(/\s+/g, ''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

function base64urlEncode(text) {
  return base64Encode(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64urlDecode(s) {
  return new TextDecoder().decode(base64urlToBytes(s));
}

// Base64URL → 原始字节（签名等二进制数据必须走这里，不能过 TextDecoder）
function base64urlToBytes(s) {
  let t = String(s).replace(/-/g, '+').replace(/_/g, '/');
  while (t.length % 4) t += '=';
  const bin = atob(t);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function urlEncode(text) { return encodeURIComponent(String(text)); }
function urlDecode(text) { return decodeURIComponent(String(text)); }

// hex 字符串 → Base64URL（JWT 签名拼装用）
function hexToBase64url(hex) {
  const clean = String(hex).replace(/\s+/g, '');
  let bin = '';
  for (let i = 0; i < clean.length; i += 2) bin += String.fromCharCode(parseInt(clean.slice(i, i + 2), 16));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/* ---------- Cron 表达式解析 ---------- */

const CRON_MONTH_NAMES = { JAN:1, FEB:2, MAR:3, APR:4, MAY:5, JUN:6, JUL:7, AUG:8, SEP:9, OCT:10, NOV:11, DEC:12 };
const CRON_DOW_NAMES   = { SUN:0, MON:1, TUE:2, WED:3, THU:4, FRI:5, SAT:6 };

function _cronFieldToSet(field, min, max, names) {
  // 返回 Set<number>，非法字段抛错
  const set = new Set();
  const norm = String(field).toUpperCase().replace(/[A-Z]+/g, m => {
    if (names && m in names) return String(names[m]);
    throw new Error('无法识别的名字: ' + m);
  });
  for (const part of norm.split(',')) {
    if (!part) throw new Error('存在空的字段项');
    const [rangePart, stepPart] = part.split('/');
    const step = stepPart === undefined ? 1 : parseInt(stepPart, 10);
    if (!Number.isInteger(step) || step <= 0) throw new Error('步长非法: ' + part);
    let lo, hi;
    if (rangePart === '*') { lo = min; hi = max; }
    else if (rangePart.includes('-')) {
      const [a, b] = rangePart.split('-').map(x => parseInt(x, 10));
      lo = a; hi = b;
    } else {
      lo = parseInt(rangePart, 10);
      hi = stepPart === undefined ? lo : max; // "5/10" = 从 5 到 max 每 10
    }
    if (!Number.isInteger(lo) || !Number.isInteger(hi)) throw new Error('无法解析: ' + part);
    if (lo < min || hi > max || lo > hi) throw new Error(`超出范围 [${min}-${max}]: ${part}`);
    for (let v = lo; v <= hi; v += step) set.add(v);
  }
  return set;
}

function parseCron(expr) {
  const fields = String(expr).trim().split(/\s+/);
  if (fields.length === 6) fields.shift(); // 容忍带秒的 6 段式，取后 5 段
  if (fields.length !== 5) throw new Error('Cron 需要 5 个字段: 分 时 日 月 周');
  const [mi, ho, dm, mo, dw] = fields;
  const minute = _cronFieldToSet(mi, 0, 59);
  const hour   = _cronFieldToSet(ho, 0, 23);
  const dom    = _cronFieldToSet(dm, 1, 31);
  const month  = _cronFieldToSet(mo, 1, 12, CRON_MONTH_NAMES);
  const dow    = _cronFieldToSet(dw, 0, 7, CRON_DOW_NAMES);
  for (const v of [...dow]) if (v === 7) { dow.delete(7); dow.add(0); } // 7 = 周日
  return {
    minute, hour, dom, month, dow,
    domRestricted: dm !== '*',
    dowRestricted: dw !== '*',
    raw: fields.join(' ')
  };
}

function cronMatches(parsed, date) {
  if (!parsed.minute.has(date.getMinutes())) return false;
  if (!parsed.hour.has(date.getHours())) return false;
  if (!parsed.month.has(date.getMonth() + 1)) return false;
  const domOk = parsed.dom.has(date.getDate());
  const dowOk = parsed.dow.has(date.getDay());
  // Vixie 语义：日与周都受限时取“或”，否则取“与”
  if (parsed.domRestricted && parsed.dowRestricted) return domOk || dowOk;
  return domOk && dowOk;
}

function cronNextRuns(expr, count = 5, from = new Date()) {
  const parsed = parseCron(expr);
  const runs = [];
  const t = new Date(from.getTime());
  t.setSeconds(0, 0);
  t.setMinutes(t.getMinutes() + 1);
  const limit = 2 * 366 * 24 * 60; // 最多向前看 2 年（分钟数）
  for (let i = 0; i < limit && runs.length < count; i++) {
    if (cronMatches(parsed, t)) runs.push(new Date(t.getTime()));
    t.setMinutes(t.getMinutes() + 1);
  }
  return runs;
}

/* ---------- 文本 Diff（逐行 LCS） ---------- */

function diffLines(textA, textB, maxCells = 4000000) {
  const a = String(textA).split('\n');
  const b = String(textB).split('\n');
  if (a.length * b.length > maxCells) throw new Error('文本过长，请缩短后重试（超过对比上限）');
  const n = a.length, m = b.length;
  const dp = new Uint32Array((n + 1) * (m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i * (m + 1) + j] = (a[i] === b[j])
        ? dp[(i + 1) * (m + 1) + j + 1] + 1
        : Math.max(dp[(i + 1) * (m + 1) + j], dp[i * (m + 1) + j + 1]);
    }
  }
  const out = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) { out.push({ type: 'same', text: a[i], aNo: i + 1, bNo: j + 1 }); i++; j++; }
    else if (dp[(i + 1) * (m + 1) + j] >= dp[i * (m + 1) + j + 1]) {
      out.push({ type: 'del', text: a[i], aNo: i + 1, bNo: null }); i++;
    } else {
      out.push({ type: 'add', text: b[j], aNo: null, bNo: j + 1 }); j++;
    }
  }
  while (i < n) { out.push({ type: 'del', text: a[i], aNo: i + 1, bNo: null }); i++; }
  while (j < m) { out.push({ type: 'add', text: b[j], aNo: null, bNo: j + 1 }); j++; }
  return out;
}

/* ---------- SQL 格式化 ---------- */

const SQL_KEYWORDS = [
  'SELECT','FROM','WHERE','GROUP BY','ORDER BY','HAVING','LIMIT','OFFSET','VALUES','SET',
  'UNION ALL','UNION','EXCEPT','INTERSECT',
  'LEFT JOIN','RIGHT JOIN','INNER JOIN','FULL JOIN','FULL OUTER JOIN','CROSS JOIN','JOIN',
  'ON','AND','OR','NOT','IN','IS','NULL','LIKE','BETWEEN','EXISTS','CASE','WHEN','THEN','ELSE','END',
  'INSERT INTO','INSERT','UPDATE','DELETE FROM','DELETE','CREATE TABLE','ALTER TABLE','DROP TABLE',
  'DISTINCT','AS','ASC','DESC','WITH'
];

function sqlFormat(sql) {
  let s = String(sql).replace(/\r\n/g, '\n').trim();
  if (!s) return '';
  // 保护字符串字面量与注释
  const slots = [];
  s = s.replace(/'(?:[^']|'')*'|"(?:[^"]|"")*"|--[^\n]*|\/\*[\s\S]*?\*\//g, m => {
    slots.push(m);
    return `\u0000${slots.length - 1}\u0000`;
  });
  s = s.replace(/\s+/g, ' ');
  // 关键字换行（长词优先）
  const kws = [...SQL_KEYWORDS].sort((x, y) => y.length - x.length);
  const kwRe = new RegExp('\\b(' + kws.map(k => k.replace(/ /g, '\\s+')).join('|') + ')\\b', 'gi');
  s = ' ' + s.replace(kwRe, m => '\n' + m.toUpperCase().replace(/\s+/g, ' ') + ' ');
  const lines = s.split('\n').map(l => l.trim()).filter(Boolean);
  const out = [];
  let depth = 0;
  for (let line of lines) {
    // 逗号后换行（顶层 SELECT 列表）
    if (/^SELECT\b/i.test(line) && line.length > 80) {
      const parts = [];
      let buf = '', d = 0;
      for (const ch of line) {
        if (ch === '(') d++;
        if (ch === ')') d--;
        if (ch === ',' && d === 0) { parts.push(buf.trim()); buf = ''; }
        else buf += ch;
      }
      parts.push(buf.trim());
      if (parts.length > 1) {
        out.push(parts[0]);
        for (let k = 1; k < parts.length; k++) out.push('  ' + parts[k] + (k < parts.length - 1 ? ',' : ''));
        continue;
      }
    }
    const opens = (line.match(/\(/g) || []).length;
    const closes = (line.match(/\)/g) || []).length;
    if (closes > opens) depth = Math.max(0, depth - (closes - opens));
    out.push('  '.repeat(depth) + line.replace(/\s*,\s*$/, ','));
    if (opens > closes) depth += (opens - closes);
  }
  return out.join('\n')
    .replace(/\u0000(\d+)\u0000/g, (_, i) => slots[+i]);
}

/* ---------- JWT ---------- */

function jwtDecode(token) {
  const parts = String(token).trim().split('.');
  if (parts.length !== 3) throw new Error('JWT 必须由 3 段组成（用 . 分隔）');
  let header, payload;
  try { header = JSON.parse(base64urlDecode(parts[0])); }
  catch { throw new Error('Header 不是合法的 Base64URL JSON'); }
  try { payload = JSON.parse(base64urlDecode(parts[1])); }
  catch { throw new Error('Payload 不是合法的 Base64URL JSON'); }
  let sigBytes;
  try { sigBytes = base64urlToBytes(parts[2]); }
  catch { throw new Error('签名段不是合法的 Base64URL'); }
  return {
    header, payload,
    signatureHex: Array.from(sigBytes, b => b.toString(16).padStart(2, '0')).join(''),
    parts
  };
}

async function jwtVerify(token, secretOrPem) {
  const { header, parts } = jwtDecode(token);
  const alg = header.alg || '';
  const data = parts[0] + '.' + parts[1];
  if (alg.startsWith('HS')) {
    const expected = await hmacHex(alg.slice(2), secretOrPem, data);
    const actual = Array.from(base64urlToBytes(parts[2]), b => b.toString(16).padStart(2, '0')).join('');
    return expected === actual;
  }
  if (alg.startsWith('RS') || alg.startsWith('PS')) {
    const hash = 'SHA-' + alg.slice(2);
    const pem = String(secretOrPem).includes('-----BEGIN')
      ? secretOrPem
      : '-----BEGIN PUBLIC KEY-----\n' + secretOrPem + '\n-----END PUBLIC KEY-----';
    const key = await crypto.subtle.importKey(
      'spki', pemToDer(pem), { name: 'RSASSA-PKCS1-v1_5', hash }, false, ['verify']);
    return crypto.subtle.verify('RSASSA-PKCS1-v1_5', key,
      base64urlToBytes(parts[2]),
      new TextEncoder().encode(data));
  }
  throw new Error('暂不支持的算法: ' + alg);
}

function pemToDer(pem) {
  const b64 = pem.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const bin = atob(b64);
  const der = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) der[i] = bin.charCodeAt(i);
  return der;
}

/* ---------- Markdown ---------- */

function escapeHtml(s) {
  return String(s).replace(/&/g, '&').replace(/</g, '<')
    .replace(/>/g, '>').replace(/"/g, '"');
}

function markdownToHtml(md) {
  const src = String(md).replace(/\r\n/g, '\n');
  const blocks = [];
  // fenced code 先摘出
  let s = src.replace(/```([\w-]*)\n([\s\S]*?)```/g, (_, lang, code) => {
    blocks.push(`<pre class="md-code" data-lang="${escapeHtml(lang)}"><code>${escapeHtml(code.replace(/\n$/, ''))}</code></pre>`);
    return `\u0001${blocks.length - 1}\u0001`;
  });
  const inline = (t) => escapeHtml(t)
    .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '<img alt="$1" src="$2">')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*\*([^*]+)\*\*\*/g, '<strong><em>$1</em></strong>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/~~([^~]+)~~/g, '<del>$1</del>');

  const lines = s.split('\n');
  const out = [];
  let listType = null; // 'ul' | 'ol'
  let quoteBuf = null;
  const closeList = () => { if (listType) { out.push(`</${listType}>`); listType = null; } };
  const closeQuote = () => {
    if (quoteBuf !== null) {
      out.push('<blockquote>' + quoteBuf.map(inline).join('<br>') + '</blockquote>');
      quoteBuf = null;
    }
  };
  for (const line of lines) {
    const t = line.trim();
    if (/^\u0001\d+\u0001$/.test(t)) { closeList(); closeQuote(); out.push(t); continue; }
    if (!t) { closeList(); closeQuote(); continue; }
    if (/^>\s?/.test(t)) { closeList(); (quoteBuf ??= []).push(t.replace(/^>\s?/, '')); continue; }
    closeQuote();
    const h = t.match(/^(#{1,6})\s+(.*)$/);
    if (h) { closeList(); out.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`); continue; }
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(t)) { closeList(); out.push('<hr>'); continue; }
    const ul = t.match(/^[-*+]\s+(.*)$/);
    if (ul) {
      if (listType !== 'ul') { closeList(); out.push('<ul>'); listType = 'ul'; }
      out.push(`<li>${inline(ul[1])}</li>`); continue;
    }
    const ol = t.match(/^\d+[.)]\s+(.*)$/);
    if (ol) {
      if (listType !== 'ol') { closeList(); out.push('<ol>'); listType = 'ol'; }
      out.push(`<li>${inline(ol[1])}</li>`); continue;
    }
    closeList();
    out.push(`<p>${inline(t)}</p>`);
  }
  closeList(); closeQuote();
  return out.join('\n').replace(/\u0001(\d+)\u0001/g, (_, i) => blocks[+i]);
}

/* ---------- 身份证校验 ---------- */

const ID_WEIGHTS = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];
const ID_CHECK_CODES = '10X98765432';

function idCardValidate(id) {
  const s = String(id).trim().toUpperCase();
  if (!/^\d{17}[\dX]$/.test(s)) return { valid: false, reason: '格式错误：应为 18 位（17 位数字 + 校验码）' };
  let sum = 0;
  for (let i = 0; i < 17; i++) sum += (+s[i]) * ID_WEIGHTS[i];
  const expect = ID_CHECK_CODES[sum % 11];
  if (expect !== s[17]) return { valid: false, reason: `校验码错误：应为 ${expect}` };
  const y = +s.slice(6, 10), mo = +s.slice(10, 12), d = +s.slice(12, 14);
  const birth = new Date(y, mo - 1, d);
  if (birth.getFullYear() !== y || birth.getMonth() !== mo - 1 || birth.getDate() !== d)
    return { valid: false, reason: '出生日期非法' };
  const seq = +s.slice(14, 17);
  return {
    valid: true,
    birth: `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
    gender: seq % 2 === 1 ? '男' : '女',
    region: s.slice(0, 6),
    checkCode: s[17]
  };
}

/* ---------- 人民币大写 ---------- */

function rmbToUpper(num) {
  const neg = Number(num) < 0;
  let n = Math.abs(Number(num));
  if (!isFinite(n)) throw new Error('金额非法');
  n = Math.round(n * 100) / 100; // 到分
  const CN_NUM = '零壹贰叁肆伍陆柒捌玖';
  const CN_UNIT = ['', '拾', '佰', '仟'];
  const CN_SEC = ['', '万', '亿', '万亿'];

  if (n === 0) return (neg ? '负' : '') + '零元整';

  let intPart = Math.floor(n);
  const jiao = Math.floor((n * 10) % 10);
  const fen = Math.floor((n * 100) % 10);

  // 按 4 位一节拆分（个/万/亿/万亿）
  const sections = [];
  let sec = 0;
  while (intPart > 0) {
    sections.push({ val: intPart % 10000, sec });
    intPart = Math.floor(intPart / 10000);
    sec++;
  }
  let intStr = '';
  for (let i = sections.length - 1; i >= 0; i--) {
    const { val, sec: s } = sections[i];
    if (val === 0) continue;
    let partStr = '';
    let zero = false;
    let p = val, unitIdx = 0;
    while (p > 0) {
      const digit = p % 10;
      if (digit === 0) { if (partStr) zero = true; }
      else {
        partStr = CN_NUM[digit] + CN_UNIT[unitIdx] + (zero ? '零' : '') + partStr;
        zero = false;
      }
      p = Math.floor(p / 10);
      unitIdx++;
    }
    if (intStr && val < 1000) intStr += '零'; // 高位节存在且本节不足 1000 → 补一个零
    intStr += partStr + CN_SEC[s];
  }
  intStr += '元';
  if (n < 1) intStr = ''; // 只有小数
  let decStr = '';
  if (jiao === 0 && fen === 0) decStr = '整';
  else {
    if (jiao > 0) decStr += CN_NUM[jiao] + '角';
    else if (intStr) decStr += '零';
    if (fen > 0) decStr += CN_NUM[fen] + '分';
    else if (jiao > 0) decStr += '整';
  }
  let result = (neg ? '负' : '') + (intStr || '') + decStr;
  if (!intStr && !decStr) result = '零元整';
  return result;
}

/* ---------- 工资个税（累计预扣法） ---------- */

const TAX_BRACKETS = [ // 累计应纳税所得额 → [税率, 速算扣除]
  [36000, 0.03, 0], [144000, 0.10, 2520], [300000, 0.20, 16920],
  [420000, 0.25, 31920], [660000, 0.30, 52920], [960000, 0.35, 85920],
  [Infinity, 0.45, 181920]
];

const BONUS_BRACKETS = [ // 年终奖单独计税（月度税率表）
  [3000, 0.03, 0], [12000, 0.10, 210], [25000, 0.20, 1410],
  [35000, 0.25, 2660], [55000, 0.30, 4410], [80000, 0.35, 7160],
  [Infinity, 0.45, 15160]
];

function _bracketTax(taxable, table) {
  for (const [cap, rate, quick] of table) {
    if (taxable <= cap) return Math.max(0, taxable * rate - quick);
  }
  return 0;
}

/**
 * 全年逐月工资个税（累计预扣法）
 * @param {number} monthlyGross  税前月薪
 * @param {number} insuranceRate 五险一金个人比例（0-1）
 * @param {number} specialDeduct 专项附加扣除合计/月
 * @param {number} otherDeduct   其他扣除/月
 * @returns 12 个月明细
 */
function salaryTaxYear(monthlyGross, insuranceRate, specialDeduct = 0, otherDeduct = 0) {
  const rows = [];
  let cumGross = 0, cumInsurance = 0, cumSpecial = 0, cumOther = 0, cumTax = 0;
  for (let m = 1; m <= 12; m++) {
    const insurance = Math.round(monthlyGross * insuranceRate * 100) / 100;
    cumGross += monthlyGross;
    cumInsurance += insurance;
    cumSpecial += specialDeduct;
    cumOther += otherDeduct;
    const cumTaxable = Math.max(0,
      cumGross - 5000 * m - cumInsurance - cumSpecial - cumOther);
    const cumTaxNow = _bracketTax(cumTaxable, TAX_BRACKETS);
    const monthTax = Math.max(0, Math.round((cumTaxNow - cumTax) * 100) / 100);
    cumTax += monthTax;
    rows.push({
      month: m,
      gross: monthlyGross,
      insurance: Math.round(insurance * 100) / 100,
      taxable: Math.round(cumTaxable * 100) / 100,
      tax: monthTax,
      net: Math.round((monthlyGross - insurance - monthTax) * 100) / 100
    });
  }
  return rows;
}

/** 年终奖单独计税 */
function bonusTax(bonus) {
  const monthly = bonus / 12;
  const tax = _bracketTax(monthly, BONUS_BRACKETS) * 12;
  // 标准算法：按月均找税率，对全额征税
  let rate = 0.03, quick = 0;
  for (const [cap, r, q] of BONUS_BRACKETS) {
    if (monthly <= cap) { rate = r; quick = q; break; }
  }
  const t = Math.max(0, bonus * rate - quick);
  return { bonus, rate, tax: Math.round(t * 100) / 100, net: Math.round((bonus - t) * 100) / 100 };
}

/* ---------- 日期与工作日 ---------- */

function dateDiff(start, end) {
  const a = new Date(start), b = new Date(end);
  if (isNaN(a) || isNaN(b)) throw new Error('日期非法');
  const ms = b - a;
  const days = Math.round(ms / 86400000);
  return {
    days,
    weeks: Math.floor(Math.abs(days) / 7),
    remDays: Math.abs(days) % 7,
    hours: Math.round(ms / 3600000)
  };
}

function workdaysBetween(start, end, holidays = []) {
  const a = new Date(start), b = new Date(end);
  const [from, to] = a <= b ? [a, b] : [b, a];
  const holiSet = new Set(holidays);
  let count = 0;
  const t = new Date(from);
  t.setHours(0, 0, 0, 0);
  while (t <= to) {
    const dow = t.getDay();
    if (dow !== 0 && dow !== 6 && !holiSet.has(localIso(t))) count++;
    t.setDate(t.getDate() + 1);
  }
  return a <= b ? count : -count;
}

// 本地日期 → 'YYYY-MM-DD'（toISOString 会转 UTC，国内时区会差一天）
function localIso(d) {
  const p = x => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function addDays(dateStr, n) {
  const d = new Date(dateStr);
  if (isNaN(d)) throw new Error('日期非法');
  d.setDate(d.getDate() + n);
  return d;
}

function addWorkdays(dateStr, n, holidays = []) {
  const d = new Date(dateStr);
  const holiSet = new Set(holidays);
  const step = n >= 0 ? 1 : -1;
  let left = Math.abs(n);
  while (left > 0) {
    d.setDate(d.getDate() + step);
    const dow = d.getDay();
    if (dow !== 0 && dow !== 6 && !holiSet.has(localIso(d))) left--;
  }
  return d;
}

/* ---------- 密码强度 ---------- */

function passwordStrength(pw) {
  const s = String(pw);
  let pool = 0;
  if (/[a-z]/.test(s)) pool += 26;
  if (/[A-Z]/.test(s)) pool += 26;
  if (/\d/.test(s)) pool += 10;
  if (/[^a-zA-Z0-9]/.test(s)) pool += 33;
  if (/[\u4e00-\u9fa5]/.test(s)) pool += 3000;
  const entropy = s.length && pool ? s.length * Math.log2(pool) : 0;
  let level, color;
  if (entropy < 36) { level = '弱'; color = 'danger'; }
  else if (entropy < 60) { level = '中'; color = 'warn'; }
  else if (entropy < 80) { level = '强'; color = 'ok'; }
  else { level = '极强'; color = 'ok'; }
  const guessesPerSec = 1e11;
  const seconds = Math.pow(2, entropy) / 2 / guessesPerSec;
  return { entropy: Math.round(entropy * 10) / 10, level, color, crackTime: humanizeSeconds(seconds) };
}

function humanizeSeconds(sec) {
  if (sec < 1) return '瞬间';
  const units = [['年', 31536000], ['天', 86400], ['小时', 3600], ['分钟', 60], ['秒', 1]];
  for (const [name, size] of units) {
    if (sec >= size) return (sec / size).toFixed(sec / size >= 100 ? 0 : 1) + ' ' + name;
  }
  return '瞬间';
}

/* ---------- 颜色 ---------- */

function hexToRgb(hex) {
  let h = String(hex).replace('#', '').trim();
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
  return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16) };
}

function rgbToHex(r, g, b) {
  return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
}

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0));
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h /= 6;
  }
  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

function hslToRgb(h, s, l) {
  h = ((h % 360) + 360) % 360 / 360; s /= 100; l /= 100;
  const f = (p, q, t) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  let r, g, b;
  if (s === 0) { r = g = b = l; }
  else {
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = f(p, q, h + 1 / 3); g = f(p, q, h); b = f(p, q, h - 1 / 3);
  }
  return { r: Math.round(r * 255), g: Math.round(g * 255), b: Math.round(b * 255) };
}

function relLuminance(r, g, b) {
  const f = v => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

function contrastRatio(rgb1, rgb2) {
  const l1 = relLuminance(rgb1.r, rgb1.g, rgb1.b);
  const l2 = relLuminance(rgb2.r, rgb2.g, rgb2.b);
  const [hi, lo] = l1 >= l2 ? [l1, l2] : [l2, l1];
  return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
}

/* ---------- CSV / JSON ---------- */

function csvParse(text) {
  const s = String(text).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const rows = [];
  let row = [], cell = '', inQuotes = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inQuotes) {
      if (ch === '"') {
        if (s[i + 1] === '"') { cell += '"'; i++; }
        else inQuotes = false;
      } else cell += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

function csvStringify(rows, delim = ',') {
  return rows.map(row => row.map(cell => {
    const v = cell === null || cell === undefined ? '' : String(cell);
    return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  }).join(delim)).join('\n');
}

function jsonToCsv(json) {
  const arr = typeof json === 'string' ? JSON.parse(json) : json;
  if (!Array.isArray(arr) || !arr.length) throw new Error('需要非空的 JSON 数组');
  const cols = [...new Set(arr.flatMap(o => Object.keys(o || {})))];
  const rows = [cols, ...arr.map(o => cols.map(c => (o && o[c] !== undefined && o[c] !== null && typeof o[c] === 'object') ? JSON.stringify(o[c]) : (o ? o[c] : '')))];
  return csvStringify(rows);
}

function csvToJson(text) {
  const rows = csvParse(text);
  if (rows.length < 2) throw new Error('至少需要表头 + 1 行数据');
  const header = rows[0].map(h => h.trim());
  return rows.slice(1).filter(r => r.some(c => c !== '')).map(r => {
    const o = {};
    header.forEach((h, i) => { o[h] = r[i] !== undefined ? r[i] : ''; });
    return o;
  });
}

/* ---------- 成绩统计 ---------- */

function gradeStats(raw) {
  const scores = (Array.isArray(raw) ? raw : String(raw).split(/[\s,，;；\n]+/))
    .map(x => Number(x)).filter(x => isFinite(x));
  if (!scores.length) throw new Error('没有有效分数');
  const n = scores.length;
  const sorted = [...scores].sort((a, b) => a - b);
  const sum = scores.reduce((a, b) => a + b, 0);
  const avg = sum / n;
  const median = n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
  const variance = scores.reduce((a, b) => a + (b - avg) ** 2, 0) / n;
  const bands = { '<60': 0, '60-69': 0, '70-79': 0, '80-89': 0, '90-100': 0, '>100': 0 };
  for (const s of scores) {
    if (s < 60) bands['<60']++;
    else if (s < 70) bands['60-69']++;
    else if (s < 80) bands['70-79']++;
    else if (s < 90) bands['80-89']++;
    else if (s <= 100) bands['90-100']++;
    else bands['>100']++;
  }
  return {
    n,
    sum: Math.round(sum * 100) / 100,
    avg: Math.round(avg * 100) / 100,
    median,
    stddev: Math.round(Math.sqrt(variance) * 100) / 100,
    max: sorted[n - 1],
    min: sorted[0],
    passRate: Math.round(scores.filter(s => s >= 60).length / n * 10000) / 100,
    excellentRate: Math.round(scores.filter(s => s >= 90).length / n * 10000) / 100,
    bands
  };
}

/* ---------- 健康（BMI / BSA / BMR） ---------- */

function bmiCalc(heightCm, weightKg) {
  const h = Number(heightCm) / 100, w = Number(weightKg);
  if (!(h > 0 && w > 0)) throw new Error('身高体重非法');
  const bmi = Math.round((w / (h * h)) * 10) / 10;
  let cat;
  if (bmi < 18.5) cat = '偏瘦';
  else if (bmi < 24) cat = '正常（中国标准）';
  else if (bmi < 28) cat = '超重';
  else cat = '肥胖';
  const bsa = Math.round(Math.sqrt(Number(heightCm) * w / 3600) * 100) / 100; // Mosteller
  return { bmi, cat, bsa };
}

/* ---------- 工具函数 ---------- */

function fmtBytes(n) {
  if (n < 1024) return n + ' B';
  const units = ['KB', 'MB', 'GB'];
  let u = -1;
  do { n /= 1024; u++; } while (n >= 1024 && u < units.length - 1);
  return n.toFixed(2) + ' ' + units[u];
}

function fmtDate(d, withTime = true) {
  const p = x => String(x).padStart(2, '0');
  const s = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  return withTime ? `${s} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}` : s;
}

function genPassword(opts) {
  const { length = 16, lower = true, upper = true, digits = true, symbols = true, excludeAmbiguous = false } = opts || {};
  let pool = '';
  if (lower) pool += 'abcdefghijklmnopqrstuvwxyz';
  if (upper) pool += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  if (digits) pool += '0123456789';
  if (symbols) pool += '!@#$%^&*()-_=+[]{};:,.?';
  if (excludeAmbiguous) pool = pool.replace(/[0OoIl1|`'"]/g, '');
  if (!pool) throw new Error('至少选择一种字符集');
  const rnd = new Uint32Array(length);
  crypto.getRandomValues(rnd);
  return Array.from(rnd, v => pool[v % pool.length]).join('');
}

function uuidV4() {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

// node 环境导出（浏览器里是 no-op）
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    md5, crc32, shaHex, hmacHex, base64Encode, base64Decode, base64urlEncode, base64urlDecode,
    hexToBase64url,
    urlEncode, urlDecode, parseCron, cronNextRuns, cronMatches, diffLines, sqlFormat,
    jwtDecode, jwtVerify, markdownToHtml, idCardValidate, rmbToUpper,
    salaryTaxYear, bonusTax, dateDiff, workdaysBetween, addDays, addWorkdays,
    passwordStrength, hexToRgb, rgbToHex, rgbToHsl, hslToRgb, contrastRatio,
    csvParse, csvStringify, jsonToCsv, csvToJson, gradeStats, bmiCalc,
    fmtBytes, fmtDate, genPassword, uuidV4
  };
}
