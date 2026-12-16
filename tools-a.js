/* ============================================================
 * tools-a.js — 开发/文本工具（1-8）
 * ============================================================ */

/* 1. JSON 格式化与校验 */
registerTool({
  id: 'json-fmt', name: 'JSON 格式化与校验', icon: 'json', cat: '开发',
  pinyin: 'json geshihua', tags: ['后端', '接口'],
  desc: '格式化 / 压缩 / 校验 / 转义 JSON，错误定位到行列',
  html: `
    <div class="row wrap gap-sm">
      <button class="btn btn-primary" data-act="fmt">格式化</button>
      <button class="btn" data-act="min">压缩</button>
      <button class="btn" data-act="validate">校验</button>
      <button class="btn" data-act="escape">转义为字符串</button>
      <button class="btn" data-act="unescape">反转义</button>
      <span class="spacer"></span>
      <label class="inline-label">缩进
        <select id="jf-indent" class="input select">
          <option value="2">2 空格</option><option value="4">4 空格</option><option value="tab">Tab</option>
        </select>
      </label>
      <button class="btn" data-act="copy">复制结果</button>
      <button class="btn btn-ghost" data-act="clear">清空</button>
    </div>
    <textarea id="jf-input" class="input code-area" rows="10" placeholder="粘贴 JSON…"></textarea>
    <div id="jf-status" class="status-line"></div>
    <textarea id="jf-output" class="input code-area" rows="12" readonly placeholder="结果输出区"></textarea>`,
  tips: '<strong>提示：</strong>校验失败时会给出出错的行、列位置；「转义为字符串」用于把 JSON 塞进另一个字符串字段里。',
  init(root) {
    const input = $('#jf-input', root), output = $('#jf-output', root), status = $('#jf-status', root);
    const sample = '{"name":"张三","age":18,"skills":["Java","Vue"],"address":{"city":"银川","zip":"750000"},"active":true}';
    input.value = sample;
    const setStatus = (msg, ok) => {
      status.className = 'status-line ' + (ok === true ? 'status-ok' : ok === false ? 'status-err' : '');
      status.textContent = msg || '';
    };
    const parse = () => {
      try { return { data: JSON.parse(input.value) }; }
      catch (e) {
        let where = '';
        const m = /position (\d+)/.exec(e.message);
        if (m) {
          const pos = +m[1], before = input.value.slice(0, pos);
          where = `（第 ${before.split('\n').length} 行，第 ${pos - before.lastIndexOf('\n')} 列）`;
        }
        setStatus('JSON 格式错误' + where + '：' + e.message, false);
        return null;
      }
    };
    root.addEventListener('click', async e => {
      const act = e.target.dataset && e.target.dataset.act;
      if (!act) return;
      if (act === 'fmt') {
        const r = parse(); if (!r) return;
        const ind = $('#jf-indent', root).value;
        output.value = JSON.stringify(r.data, null, ind === 'tab' ? '\t' : +ind);
        setStatus(`✓ 合法 JSON · 格式化完成 · ${fmtBytes(new Blob([output.value]).size)}`, true);
      } else if (act === 'min') {
        const r = parse(); if (!r) return;
        output.value = JSON.stringify(r.data);
        setStatus(`✓ 合法 JSON · 压缩后 ${fmtBytes(new Blob([output.value]).size)}`, true);
      } else if (act === 'validate') {
        const r = parse(); if (!r) return;
        const count = (input.value.match(/[{\[]/g) || []).length;
        setStatus(`✓ 合法 JSON · 包含约 ${count} 个对象/数组 · 原始大小 ${fmtBytes(new Blob([input.value]).size)}`, true);
      } else if (act === 'escape') {
        output.value = JSON.stringify(input.value);
        setStatus('已转义为 JSON 字符串字面量', true);
      } else if (act === 'unescape') {
        try {
          output.value = JSON.parse(input.value);
          setStatus('已反转义', true);
        } catch { setStatus('反转义失败：输入必须是带引号的 JSON 字符串', false); }
      } else if (act === 'copy') {
        copyText(output.value);
      } else if (act === 'clear') {
        input.value = output.value = ''; setStatus('');
      }
    });
  }
});

/* 2. Cron 表达式解析 */
registerTool({
  id: 'cron', name: 'Cron 表达式解析', icon: 'cron', cat: '开发',
  pinyin: 'cron jiedu dingrenwu', tags: ['运维', '定时任务'],
  desc: '解释每个字段含义，预览未来 N 次触发时间',
  html: `
    <div class="row gap-sm wrap">
      <label class="inline-label grow">表达式
        <input id="cr-expr" class="input mono" value="*/5 9-18 * * 1-5" placeholder="分 时 日 月 周">
      </label>
      <label class="inline-label">常用模板
        <select id="cr-preset" class="input select">
          <option value="">-- 选择 --</option>
          <option>每分钟|* * * * *</option>
          <option>每 5 分钟|*/5 * * * *</option>
          <option>每小时整点|0 * * * *</option>
          <option>每天 0 点|0 0 * * *</option>
          <option>工作时间每小时|0 9-18 * * 1-5</option>
          <option>每周一 9 点|0 9 * * 1</option>
          <option>每月 1 号 0 点|0 0 1 * *</option>
          <option>每季度首日 0 点|0 0 1 1,4,7,10 *</option>
        </select>
      </label>
      <label class="inline-label">显示次数
        <input id="cr-count" class="input num" type="number" value="10" min="1" max="50">
      </label>
    </div>
    <div id="cr-explain" class="kv-grid"></div>
    <h3 class="sub-title">未来触发时间</h3>
    <ol id="cr-runs" class="run-list"></ol>`,
  tips: '<strong>语义说明：</strong>「日」和「周」同时受限时按 <em>或</em> 匹配（Vixie cron 标准），例如 <code>0 0 13 * 5</code> 表示 13 号或周五；支持 MON/JAN 等名字写法。',
  init(root) {
    const expr = $('#cr-expr', root), runs = $('#cr-runs', root), explain = $('#cr-explain', root);
    const FIELD_META = [
      ['分钟', 0, 59], ['小时', 0, 23], ['日', 1, 31], ['月', 1, 12], ['周', 0, 6]
    ];
    const run = () => {
      try {
        const parsed = parseCron(expr.value);
        const count = Math.max(1, Math.min(50, +$('#cr-count', root).value || 10));
        const sets = [parsed.minute, parsed.hour, parsed.dom, parsed.month, parsed.dow];
        explain.innerHTML = FIELD_META.map(([label, min, max], i) => {
          const vals = [...sets[i]].sort((a, b) => a - b);
          const all = vals.length === max - min + 1;
          const shown = all ? `全部（${min}-${max}）` :
            vals.length > 12 ? vals.slice(0, 12).join(', ') + ` … 共 ${vals.length} 个值` : vals.join(', ');
          return `<div class="kv"><span class="kv-k">${label}</span><span class="kv-v mono">${shown}</span></div>`;
        }).join('');
        const list = cronNextRuns(expr.value, count);
        runs.innerHTML = list.map((d, i) => {
          const delta = d - new Date();
          const h = Math.floor(delta / 3600000), mm = Math.floor(delta % 3600000 / 60000);
          const rel = delta < 0 ? '' : `还有 ${h >= 24 ? Math.floor(h / 24) + ' 天 ' : ''}${h % 24} 小时 ${mm} 分`;
          return `<li><span class="mono">${fmtDate(d)}</span><span class="muted">（第 ${i + 1} 次，${rel}）</span></li>`;
        }).join('');
      } catch (e) {
        explain.innerHTML = '';
        runs.innerHTML = `<li class="status-err">解析失败：${esc(e.message)}</li>`;
      }
    };
    expr.addEventListener('input', run);
    $('#cr-count', root).addEventListener('input', run);
    $('#cr-preset', root).addEventListener('change', e => {
      const v = e.target.value; if (!v) return;
      expr.value = v.split('|')[1];
      run();
    });
    run();
  }
});

/* 3. 正则表达式测试器 */
registerTool({
  id: 'regex', name: '正则表达式测试器', icon: 'regex', cat: '开发',
  pinyin: 'zhengze regex', tags: ['前端', '后端', '数据清洗'],
  desc: '实时高亮匹配、分组捕获，内置常用中文场景模板',
  html: `
    <div class="row gap-sm wrap">
      <label class="inline-label grow">表达式
        <input id="rx-pat" class="input mono" value="1[3-9]\\d{9}" placeholder="正则表达式">
      </label>
      <label class="inline-label">标志
        <input id="rx-flags" class="input num mono" value="g" size="4" placeholder="gimsu">
      </label>
    </div>
    <div class="chips" id="rx-tpl">
      <button class="chip" data-pat="1[3-9]\\d{9}">手机号</button>
      <button class="chip" data-pat="[\\w.+-]+@[\\w-]+\\.[\\w.]+">邮箱</button>
      <button class="chip" data-pat="\\d{17}[\\dXx]">身份证号</button>
      <button class="chip" data-pat="https?://\\S+">URL</button>
      <button class="chip" data-pat="\\d{4}-\\d{2}-\\d{2}">日期</button>
      <button class="chip" data-pat="[\\u4e00-\\u9fa5]+">中文字符</button>
      <button class="chip" data-pat="^(-?\\d+)(\\d{3})(,|\\.|$)">千分位拆分</button>
    </div>
    <textarea id="rx-text" class="input code-area" rows="6">联系电话：13812345678、13900001111
邮箱：zhangsan@example.com，lisi@test.cn
身份证：11010519491231002X
网址：https://example.com/path?a=1</textarea>
    <div id="rx-status" class="status-line"></div>
    <div id="rx-hl" class="hl-box"></div>
    <h3 class="sub-title">匹配明细</h3>
    <div class="table-wrap"><table class="table" id="rx-table"></table></div>`,
  init(root) {
    const pat = $('#rx-pat', root), flags = $('#rx-flags', root),
      text = $('#rx-text', root), hl = $('#rx-hl', root),
      table = $('#rx-table', root), status = $('#rx-status', root);
    const run = () => {
      const src = pat.value;
      if (!src) {
        hl.textContent = text.value;
        table.innerHTML = ''; status.textContent = '';
        return;
      }
      let re;
      try {
        let f = flags.value.replace(/[^gimsuyd]/g, '');
        if (!f.includes('g')) f += 'g';
        re = new RegExp(src, f);
      } catch (e) {
        status.className = 'status-line status-err';
        status.textContent = '正则语法错误：' + e.message;
        hl.textContent = text.value;
        table.innerHTML = '';
        return;
      }
      const s = text.value;
      const matches = [];
      try {
        for (const m of s.matchAll(re)) matches.push(m);
      } catch (e) {
        status.className = 'status-line status-err';
        status.textContent = '执行出错：' + e.message;
        return;
      }
      // 高亮
      let html = '', last = 0;
      matches.forEach(m => {
        const i = m.index;
        html += esc(s.slice(last, i)) + '<mark>' + esc(m[0]) + '</mark>';
        last = i + m[0].length;
        if (m[0] === '') last = i + 1;
      });
      html += esc(s.slice(last));
      hl.innerHTML = html || '<span class="muted">（空）</span>';
      status.className = 'status-line ' + (matches.length ? 'status-ok' : '');
      status.textContent = matches.length ? `共 ${matches.length} 处匹配` : '没有匹配';
      table.innerHTML = `
        <thead><tr><th>#</th><th>位置</th><th>匹配内容</th><th>捕获组</th></tr></thead>
        <tbody>${matches.slice(0, 200).map((m, i) => `
          <tr><td>${i + 1}</td><td class="mono">${m.index}</td>
          <td class="mono">${esc(m[0])}</td>
          <td class="mono">${m.slice(1).map((g, j) => `$${j + 1}=${g === undefined ? '—' : esc(g)}`).join('  ') || '—'}</td></tr>`).join('')}
        </tbody>`;
    };
    [pat, flags, text].forEach(x => x.addEventListener('input', run));
    $('#rx-tpl', root).addEventListener('click', e => {
      const btn = e.target.closest('.chip');
      if (!btn) return;
      pat.value = btn.dataset.pat.replace(/"/g, '"');
      run();
    });
    run();
  }
});

/* 4. JWT 解析与验签 */
registerTool({
  id: 'jwt', name: 'JWT 解析与验签', icon: 'key', cat: '开发',
  pinyin: 'jwt token', tags: ['安全', '登录'],
  desc: '解码 Header/Payload，检查过期时间，支持 HS/RS 验签',
  html: `
    <textarea id="jwt-input" class="input code-area" rows="4" placeholder="粘贴 JWT（eyJhbGciOi…）"></textarea>
    <div class="row gap-sm wrap">
      <button class="btn" id="jwt-sample">填入示例 Token</button>
      <button class="btn" data-act="copy-header">复制 Header</button>
      <button class="btn" data-act="copy-payload">复制 Payload</button>
    </div>
    <div class="grid-2">
      <div><h3 class="sub-title">Header</h3><pre class="result-box mono" id="jwt-header"></pre></div>
      <div><h3 class="sub-title">Payload</h3><pre class="result-box mono" id="jwt-payload"></pre></div>
    </div>
    <h3 class="sub-title">声明速览</h3>
    <div class="kv-grid" id="jwt-claims"></div>
    <h3 class="sub-title">验签（可选）</h3>
    <div class="row gap-sm wrap">
      <label class="inline-label grow">密钥 / 公钥 PEM（HS* 填密钥，RS* 填公钥）
        <input id="jwt-secret" class="input mono" placeholder="secret 或 -----BEGIN PUBLIC KEY-----…">
      </label>
      <button class="btn btn-primary" id="jwt-verify">验签</button>
    </div>
    <div id="jwt-verify-result" class="status-line"></div>
    <h3 class="sub-title">签名（Hex）</h3>
    <pre class="result-box mono" id="jwt-sig"></pre>`,
  tips: '<strong>安全提醒：</strong>本页所有解析都在浏览器本地完成，Token 不会发送到任何服务器。',
  init(root) {
    const input = $('#jwt-input', root);
    const claimsOf = payload => {
      const rows = [];
      const timeClaims = { exp: '过期时间', nbf: '生效时间', iat: '签发时间' };
      for (const [k, v] of Object.entries(payload)) {
        if (timeClaims[k]) {
          const d = new Date(v * 1000);
          const expired = k === 'exp' && d < new Date();
          rows.push(`<div class="kv"><span class="kv-k">${timeClaims[k]}（${k}）</span>
            <span class="kv-v mono">${fmtDate(d)} ${expired ? '<span class="badge badge-err">已过期</span>' : ''}</span></div>`);
        } else {
          rows.push(`<div class="kv"><span class="kv-k">${esc(k)}</span>
            <span class="kv-v mono">${esc(typeof v === 'object' ? JSON.stringify(v) : v)}</span></div>`);
        }
      }
      return rows.join('') || '<div class="muted">（无声明）</div>';
    };
    const decode = () => {
      const t = input.value.trim();
      if (!t) {
        ['#jwt-header', '#jwt-payload', '#jwt-sig'].forEach(id => $(id, root).textContent = '');
        $('#jwt-claims', root).innerHTML = '';
        return;
      }
      try {
        const d = jwtDecode(t);
        $('#jwt-header', root).textContent = JSON.stringify(d.header, null, 2);
        $('#jwt-payload', root).textContent = JSON.stringify(d.payload, null, 2);
        $('#jwt-claims', root).innerHTML = claimsOf(d.payload);
        $('#jwt-sig', root).textContent = d.signatureHex || '（空签名）';
      } catch (e) {
        $('#jwt-header', root).textContent = '解析失败：' + e.message;
        $('#jwt-payload', root).textContent = '';
        $('#jwt-claims', root).innerHTML = '';
        $('#jwt-sig', root).textContent = '';
      }
    };
    input.addEventListener('input', decode);
    root.addEventListener('click', async e => {
      const act = e.target.dataset && e.target.dataset.act;
      if (act === 'copy-header') copyText($('#jwt-header', root).textContent);
      if (act === 'copy-payload') copyText($('#jwt-payload', root).textContent);
    });
    $('#jwt-sample', root).addEventListener('click', async () => {
      const header = base64urlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
      const payload = base64urlEncode(JSON.stringify({
        sub: '10086', name: '张三', role: 'admin',
        iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 86400
      }));
      const sig = await hmacHex('256', 'demo-secret', header + '.' + payload);
      input.value = header + '.' + payload + '.' + hexToBase64url(sig);
      $('#jwt-secret', root).value = 'demo-secret';
      decode();
    });
    $('#jwt-verify', root).addEventListener('click', async () => {
      const box = $('#jwt-verify-result', root);
      const secret = $('#jwt-secret', root).value;
      if (!input.value.trim() || !secret) {
        box.className = 'status-line status-err';
        box.textContent = '请填写 Token 和密钥/公钥';
        return;
      }
      box.className = 'status-line';
      box.textContent = '验签中…';
      try {
        const ok = await jwtVerify(input.value.trim(), secret);
        box.className = 'status-line ' + (ok ? 'status-ok' : 'status-err');
        box.textContent = ok ? '✓ 签名有效，Token 未被篡改' : '✗ 签名不匹配，Token 已被篡改或密钥不对';
      } catch (e) {
        box.className = 'status-line status-err';
        box.textContent = '验签失败：' + e.message;
      }
    });
  }
});

/* 5. SQL 格式化器 */
registerTool({
  id: 'sql-fmt', name: 'SQL 格式化器', icon: 'db', cat: '开发',
  pinyin: 'sql geshihua', tags: ['数据库', '后端'],
  desc: '关键字大写、智能换行缩进，字符串常量安全处理',
  html: `
    <div class="row gap-sm wrap">
      <button class="btn btn-primary" id="sql-run">格式化</button>
      <button class="btn" id="sql-copy">复制结果</button>
      <button class="btn btn-ghost" id="sql-clear">清空</button>
      <button class="btn btn-ghost" id="sql-sample">填入示例</button>
    </div>
    <textarea id="sql-input" class="input code-area" rows="8" placeholder="粘贴 SQL…"></textarea>
    <textarea id="sql-output" class="input code-area mono" rows="12" readonly placeholder="格式化结果"></textarea>`,
  tips: '<strong>适用：</strong>SELECT / JOIN / 子查询的可读性整理；字符串常量与注释内的关键字不会被误伤。',
  init(root) {
    const input = $('#sql-input', root), output = $('#sql-output', root);
    input.value = "select u.id,u.name,o.amount from users u left join orders o on u.id=o.user_id where u.status='active' and o.amount>100 and u.name not in ('from where','select') order by o.amount desc limit 20";
    const run = () => {
      if (!input.value.trim()) { output.value = ''; return; }
      output.value = sqlFormat(input.value);
    };
    $('#sql-run', root).addEventListener('click', run);
    $('#sql-copy', root).addEventListener('click', () => copyText(output.value));
    $('#sql-clear', root).addEventListener('click', () => { input.value = ''; output.value = ''; });
    $('#sql-sample', root).addEventListener('click', () => {
      input.value = "select u.id,u.name,o.amount from users u left join orders o on u.id=o.user_id where u.status='active' and o.amount>100 order by o.amount desc limit 20";
      run();
    });
    run();
  }
});

/* 6. 文本 Diff 对比 */
registerTool({
  id: 'diff', name: '文本 Diff 对比', icon: 'diff', cat: '文本',
  pinyin: 'diff duibi wenben', tags: ['通用', '代码评审'],
  desc: '逐行 LCS 对比，快速找出两段文本的增删改',
  html: `
    <div class="grid-2">
      <div>
        <h3 class="sub-title">原始文本 A</h3>
        <textarea id="df-a" class="input code-area" rows="10">服务器配置清单：
CPU：8 核
内存：16GB
磁盘：500GB SSD
带宽：10 Mbps
操作系统：CentOS 7</textarea>
      </div>
      <div>
        <h3 class="sub-title">修改后文本 B</h3>
        <textarea id="df-b" class="input code-area" rows="10">服务器配置清单：
CPU：16 核
内存：32GB
磁盘：500GB SSD
带宽：20 Mbps
操作系统：Ubuntu 22.04
备份策略：每日快照</textarea>
      </div>
    </div>
    <div class="row gap-sm wrap">
      <button class="btn btn-primary" id="df-run">对比</button>
      <label class="check-label"><input type="checkbox" id="df-trim"> 忽略行首尾空白</label>
      <label class="check-label"><input type="checkbox" id="df-case"> 忽略大小写</label>
      <span class="spacer"></span>
      <span class="status-line" id="df-summary"></span>
    </div>
    <div class="diff-view" id="df-out"></div>`,
  init(root) {
    const a = $('#df-a', root), b = $('#df-b', root), out = $('#df-out', root), summary = $('#df-summary', root);
    const norm = (s) => s.split('\n').map(line => {
      let t = line;
      if ($('#df-trim', root).checked) t = t.trim();
      if ($('#df-case', root).checked) t = t.toLowerCase();
      return t;
    }).join('\n');
    const run = () => {
      try {
        const res = diffLines(norm(a.value), norm(b.value));
        let add = 0, del = 0, same = 0;
        out.innerHTML = res.map(r => {
          if (r.type === 'add') add++;
          else if (r.type === 'del') del++;
          else same++;
          const cls = r.type === 'add' ? 'diff-add' : r.type === 'del' ? 'diff-del' : 'diff-same';
          const sign = r.type === 'add' ? '+' : r.type === 'del' ? '-' : ' ';
          return `<div class="diff-row ${cls}">
            <span class="diff-no">${r.aNo ?? ''}</span>
            <span class="diff-no">${r.bNo ?? ''}</span>
            <span class="diff-sign">${sign}</span>
            <span class="diff-text">${esc(r.text) || ' '}</span>
          </div>`;
        }).join('');
        summary.className = 'status-line status-ok';
        summary.textContent = `新增 ${add} 行 · 删除 ${del} 行 · 相同 ${same} 行`;
      } catch (e) {
        out.innerHTML = '';
        summary.className = 'status-line status-err';
        summary.textContent = e.message;
      }
    };
    $('#df-run', root).addEventListener('click', run);
    $('#df-trim', root).addEventListener('change', run);
    $('#df-case', root).addEventListener('change', run);
    run();
  }
});

/* 7. Markdown 编辑器 */
registerTool({
  id: 'markdown', name: 'Markdown 编辑器', icon: 'doc', cat: '文本',
  pinyin: 'markdown bianjiqi', tags: ['写作', '文档'],
  desc: '实时预览，一键导出 HTML，支持表格之外的常用语法',
  html: `
    <div class="row gap-sm wrap md-toolbar" id="md-toolbar">
      <button class="btn btn-ghost" data-tpl="# 标题">H1</button>
      <button class="btn btn-ghost" data-tpl="## 标题">H2</button>
      <button class="btn btn-ghost" data-tpl="### 标题">H3</button>
      <button class="btn btn-ghost" data-tpl="**粗体**">B</button>
      <button class="btn btn-ghost" data-tpl="*斜体*">I</button>
      <button class="btn btn-ghost" data-tpl="\`代码\`">&lt;/&gt;</button>
      <button class="btn btn-ghost" data-tpl="\`\`\`js\n// 代码块\n\`\`\`">代码块</button>
      <button class="btn btn-ghost" data-tpl="- 列表项">列表</button>
      <button class="btn btn-ghost" data-tpl="> 引用">引用</button>
      <button class="btn btn-ghost" data-tpl="[链接文字](https://example.com)">链接</button>
      <span class="spacer"></span>
      <button class="btn" id="md-copy">复制 HTML</button>
      <button class="btn" id="md-export">下载 .html</button>
    </div>
    <div class="grid-2">
      <textarea id="md-input" class="input code-area" rows="16"># 项目周报（示例）

## 本周进展
- 完成 **接口联调**，覆盖 12 个核心接口
- 修复 \`NPE\` 空指针缺陷 3 处

## 风险
> 第三方支付回调偶发超时，已加监控

## 下周计划
1. 推进压测
2. 输出部署文档

[参考链接](https://example.com)</textarea>
      <div id="md-preview" class="md-preview"></div>
    </div>`,
  init(root) {
    const input = $('#md-input', root), preview = $('#md-preview', root);
    const render = () => { preview.innerHTML = markdownToHtml(input.value); };
    input.addEventListener('input', render);
    $('#md-toolbar', root).addEventListener('click', e => {
      const tpl = e.target.dataset && e.target.dataset.tpl;
      if (!tpl) return;
      const s = input.selectionStart, en = input.selectionEnd;
      input.value = input.value.slice(0, s) + tpl + input.value.slice(en);
      input.focus();
      input.selectionStart = input.selectionEnd = s + tpl.length;
      render();
    });
    $('#md-copy', root).addEventListener('click', () => copyText(preview.innerHTML));
    $('#md-export', root).addEventListener('click', () => {
      const page = `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8"><title>Markdown 导出</title>
<style>body{max-width:820px;margin:40px auto;padding:0 20px;font:16px/1.8 system-ui;color:#222}
pre{background:#f6f8fa;padding:12px;border-radius:8px;overflow:auto}code{background:#f0f1f3;padding:2px 6px;border-radius:4px}
blockquote{border-left:4px solid #d0d7de;margin:0;padding:4px 16px;color:#57606a}</style></head>
<body>${preview.innerHTML}</body></html>`;
      downloadText('markdown-export.html', page, 'text/html;charset=utf-8');
    });
    render();
  }
});

/* 8. 文本清洗工作台 */
registerTool({
  id: 'text-clean', name: '文本清洗工作台', icon: 'wand', cat: '文本',
  pinyin: 'wenben qingxi quzhong paixu', tags: ['行政', '数据清洗', 'HR'],
  desc: '去重 / 排序 / 提取邮箱手机号 / 身份证校验 / 批量替换',
  html: `
    <textarea id="tc-input" class="input code-area" rows="8" placeholder="粘贴待处理文本，每行一条…">张三 13812345678 zhangsan@corp.com
李四 13900001111 lisi@corp.com
  
王五 13711112222 zhangsan@corp.com
张三 13812345678 zhangsan@corp.com
赵六 13655556666</textarea>
    <div class="op-grid" id="tc-ops">
      <button class="btn" data-op="trim">每行去首尾空白</button>
      <button class="btn" data-op="drop-empty">删除空行</button>
      <button class="btn" data-op="dedupe">行去重</button>
      <button class="btn" data-op="sort">字典排序</button>
      <button class="btn" data-op="sort-len">按长度排序</button>
      <button class="btn" data-op="reverse">行倒序</button>
      <button class="btn" data-op="full2half">全角 → 半角</button>
      <button class="btn" data-op="punct-en">中文标点 → 英文</button>
      <button class="btn" data-op="punct-cn">英文标点 → 中文</button>
      <button class="btn" data-op="upper">转大写</button>
      <button class="btn" data-op="lower">转小写</button>
      <button class="btn" data-op="email">提取邮箱</button>
      <button class="btn" data-op="phone">提取手机号</button>
      <button class="btn" data-op="idcard">提取身份证</button>
      <button class="btn" data-op="idcheck">身份证逐行校验</button>
    </div>
    <div class="row gap-sm wrap">
      <label class="inline-label grow">查找
        <input id="tc-find" class="input mono" placeholder="支持正则（勾选右侧）">
      </label>
      <label class="inline-label grow">替换为
        <input id="tc-repl" class="input mono" placeholder="$1 可引用捕获组">
      </label>
      <label class="check-label"><input type="checkbox" id="tc-regex"> 正则</label>
      <button class="btn btn-primary" id="tc-replace">替换</button>
    </div>
    <div class="row gap-sm wrap">
      <button class="btn" data-op="apply">用结果覆盖输入</button>
      <button class="btn" data-op="copy">复制结果</button>
      <span class="spacer"></span>
      <span class="status-line" id="tc-stat"></span>
    </div>
    <textarea id="tc-output" class="input code-area" rows="10" readonly placeholder="处理结果"></textarea>`,
  init(root) {
    const input = $('#tc-input', root), output = $('#tc-output', root), stat = $('#tc-stat', root);
    const lines = () => input.value.split('\n');
    const setOut = (arr, note) => {
      output.value = Array.isArray(arr) ? arr.join('\n') : arr;
      const n = output.value ? output.value.split('\n').length : 0;
      stat.className = 'status-line status-ok';
      stat.textContent = (note || '处理完成') + ` · 输出 ${n} 行 / ${output.value.length} 字符`;
    };
    const OPS = {
      trim: () => setOut(lines().map(l => l.trim())),
      'drop-empty': () => setOut(lines().filter(l => l.trim() !== '')),
      dedupe: () => {
        const seen = new Set(), out = [];
        for (const l of lines()) {
          const k = l.trim();
          if (!seen.has(k)) { seen.add(k); out.push(l); }
        }
        setOut(out, `去除了 ${lines().length - out.length} 行重复`);
      },
      sort: () => setOut([...lines()].sort((a, b) => a.localeCompare(b, 'zh-Hans-CN'))),
      'sort-len': () => setOut([...lines()].sort((a, b) => a.length - b.length)),
      reverse: () => setOut([...lines()].reverse()),
      'full2half': () => setOut(lines().map(l => l.replace(/[\uFF01-\uFF5E]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/\u3000/g, ' '))),
      'punct-en': () => setOut(lines().map(l => l.replace(/[，。！？；：“”‘’（）【】]/g, c => ({
        '，': ',', '。': '.', '！': '!', '？': '?', '；': ';', '：': ':',
        '“': '"', '”': '"', '‘': "'", '’': "'", '（': '(', '）': ')', '【': '[', '】': ']'
      })[c]))),
      'punct-cn': () => setOut(lines().map(l => l.replace(/[,.!?;:"'()\[\]]/g, c => ({
        ',': '，', '.': '。', '!': '！', '?': '？', ';': '；', ':': '：',
        '"': '“', "'": '‘', '(': '（', ')': '）', '[': '【', ']': '】'
      })[c] || c))),
      upper: () => setOut(lines().map(l => l.toUpperCase())),
      lower: () => setOut(lines().map(l => l.toLowerCase())),
      email: () => setOut(input.value.match(/[\w.+-]+@[\w-]+\.[\w.]+/g) || [], '提取邮箱'),
      phone: () => setOut(input.value.match(/(?<!\d)1[3-9]\d{9}(?!\d)/g) || [], '提取手机号'),
      idcard: () => setOut(input.value.match(/(?<!\d)\d{17}[\dXx](?!\d)/g) || [], '提取身份证'),
      idcheck: () => {
        const arr = input.value.split(/[\s,，;；]+/).map(s => s.trim()).filter(Boolean);
        const report = arr.map((s, i) => {
          const r = idCardValidate(s);
          return r.valid
            ? `第 ${i + 1} 条 ${s} → ✓ 有效 · 出生 ${r.birth} · ${r.gender}`
            : `第 ${i + 1} 条 ${s} → ✗ ${r.reason}`;
        });
        setOut(report, `校验 ${arr.length} 条`);
      },
      apply: () => { input.value = output.value; toast('已覆盖输入框'); },
      copy: () => copyText(output.value)
    };
    $('#tc-ops', root).addEventListener('click', e => {
      const op = e.target.dataset && e.target.dataset.op;
      if (op && OPS[op]) OPS[op]();
    });
    $('#tc-replace', root).addEventListener('click', () => {
      const find = $('#tc-find', root).value, repl = $('#tc-repl', root).value;
      if (!find) { toast('请填写查找内容', 'err'); return; }
      try {
        const re = $('#tc-regex', root).checked ? new RegExp(find, 'g') : new RegExp(find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
        const before = input.value;
        setOut(before.replace(re, repl), '替换完成');
      } catch (e) { toast('正则错误：' + e.message, 'err'); }
    });
    setOut(lines(), '就绪');
  }
});