/* ============================================================
 * tools-c.js — 效率/财会/教育/脚本（14-20）
 * ============================================================ */

/* 14. 二维码生成器 */
registerTool({
  id: 'qrcode', name: '二维码生成器', icon: 'qr', cat: '效率',
  pinyin: 'erweima', tags: ['营销', '办公'],
  desc: '文本 / 链接 / WiFi 一键生成，SVG 与 PNG 双格式下载',
  html: `
    <div class="chips" id="qr-tabs">
      <button class="chip chip-active" data-mode="text">文本 / 链接</button>
      <button class="chip" data-mode="wifi">WiFi 扫码连网</button>
    </div>
    <div class="row gap-sm wrap" id="qr-text-wrap">
      <label class="inline-label grow">内容
        <input id="qr-text" class="input" value="https://example.com" placeholder="网址或任意文本">
      </label>
    </div>
    <div class="row gap-sm wrap" id="qr-wifi-wrap" hidden>
      <label class="inline-label grow">WiFi 名称（SSID）
        <input id="qr-ssid" class="input" placeholder="WiFi 名称">
      </label>
      <label class="inline-label grow">密码
        <input id="qr-pass" class="input" placeholder="WiFi 密码">
      </label>
      <label class="inline-label">加密方式
        <select id="qr-enc" class="input select">
          <option>WPA</option><option>WEP</option><option>nopass</option>
        </select>
      </label>
    </div>
    <div class="row gap-sm wrap">
      <label class="inline-label">纠错等级
        <select id="qr-ecc" class="input select">
          <option value="L">L（7%）</option><option value="M" selected>M（15%）</option>
          <option value="Q">Q（25%）</option><option value="H">H（30%）</option>
        </select>
      </label>
      <label class="inline-label">尺寸
        <select id="qr-size" class="input select">
          <option value="8">小</option><option value="12" selected>中</option><option value="18">大</option>
        </select>
      </label>
    </div>
    <div class="qr-stage" id="qr-stage"></div>
    <div class="row gap-sm wrap">
      <button class="btn btn-primary" id="qr-png">下载 PNG</button>
      <button class="btn" id="qr-svg">下载 SVG</button>
      <span class="status-line" id="qr-info"></span>
    </div>`,
  init(root) {
    const stage = $('#qr-stage', root), info = $('#qr-info', root);
    let currentSvg = '';

    const payload = () => {
      const mode = $('#qr-tabs .chip-active', root).dataset.mode;
      if (mode === 'wifi') {
        const ssid = $('#qr-ssid', root).value.trim();
        const pass = $('#qr-pass', root).value;
        const enc = $('#qr-enc', root).value;
        if (!ssid) return '';
        return `WIFI:T:${enc};S:${ssid.replace(/([\\;,:"])/g, '\\$1')};P:${pass.replace(/([\\;,:"])/g, '\\$1')};;`;
      }
      return $('#qr-text', root).value.trim();
    };

    const render = () => {
      const data = payload();
      if (!data) {
        stage.innerHTML = '<p class="muted">输入内容后生成二维码</p>';
        currentSvg = '';
        return;
      }
      try {
        const qr = qrcode(0, $('#qr-ecc', root).value);
        qr.addData(data);
        qr.make();
        const cell = +$('#qr-size', root).value;
        currentSvg = qr.createSvgTag(cell, 2);
        stage.innerHTML = currentSvg;
        info.className = 'status-line status-ok';
        info.textContent = `✓ ${qr.getModuleCount()} × ${qr.getModuleCount()} 模块 · ${fmtBytes(new Blob([data]).size)} 内容`;
      } catch (e) {
        stage.innerHTML = `<p class="status-err">生成失败：${esc(e.message)}</p>`;
        currentSvg = '';
      }
    };

    $('#qr-tabs', root).addEventListener('click', e => {
      const btn = e.target.closest('.chip');
      if (!btn) return;
      $$('.chip', $('#qr-tabs', root)).forEach(c => c.classList.remove('chip-active'));
      btn.classList.add('chip-active');
      $('#qr-text-wrap', root).hidden = btn.dataset.mode !== 'text';
      $('#qr-wifi-wrap', root).hidden = btn.dataset.mode !== 'wifi';
      render();
    });
    root.addEventListener('input', render);
    root.addEventListener('change', render);

    $('#qr-png', root).addEventListener('click', () => {
      const data = payload();
      if (!data) { toast('请输入内容', 'err'); return; }
      const qr = qrcode(0, $('#qr-ecc', root).value);
      qr.addData(data);
      qr.make();
      const a = document.createElement('a');
      a.href = qr.createDataURL(12, 2);
      a.download = 'qrcode.png';
      a.click();
    });
    $('#qr-svg', root).addEventListener('click', () => {
      if (!currentSvg) { toast('请先生成二维码', 'err'); return; }
      downloadText('qrcode.svg', currentSvg, 'image/svg+xml;charset=utf-8');
    });
    render();
  }
});

/* 15. 日期与工作日计算器 */
registerTool({
  id: 'date-calc', name: '日期与工作日计算器', icon: 'calendar', cat: '效率',
  pinyin: 'riqi gongzuori', tags: ['项目管理', 'HR'],
  desc: '日期差（含工作日）、N 天 / N 个工作日后是哪天，支持节假日',
  html: `
    <h3 class="sub-title">日期差</h3>
    <div class="row gap-sm wrap">
      <label class="inline-label">开始日期
        <input type="date" id="dc-start" class="input">
      </label>
      <label class="inline-label">结束日期
        <input type="date" id="dc-end" class="input">
      </label>
    </div>
    <label class="inline-label grow">节假日 / 调休上班除外日（每行一个 YYYY-MM-DD，可空）
      <textarea id="dc-holidays" class="input code-area" rows="3" placeholder="2026-12-25
2027-01-01"></textarea>
    </label>
    <div class="kv-grid" id="dc-result"></div>
    <h3 class="sub-title">日期推算</h3>
    <div class="row gap-sm wrap">
      <label class="inline-label">起始日期
        <input type="date" id="dc-base" class="input">
      </label>
      <label class="inline-label">偏移量
        <input type="number" id="dc-n" class="input num" value="30">
      </label>
      <label class="inline-label">单位
        <select id="dc-unit" class="input select">
          <option value="days">自然日</option>
          <option value="workdays">工作日</option>
        </select>
      </label>
      <button class="btn btn-primary" id="dc-go">推算</button>
    </div>
    <div class="kv-grid" id="dc-shift"></div>`,
  init(root) {
    const today = new Date();
    const iso = d => localIso(d);
    $('#dc-start', root).value = iso(today);
    const plus30 = new Date(today); plus30.setDate(plus30.getDate() + 30);
    $('#dc-end', root).value = iso(plus30);
    $('#dc-base', root).value = iso(today);

    const holidays = () => $('#dc-holidays', root).value.split('\n')
      .map(s => s.trim()).filter(s => /^\d{4}-\d{2}-\d{2}$/.test(s));

    const calc = () => {
      try {
        const d = dateDiff($('#dc-start', root).value, $('#dc-end', root).value);
        const wd = workdaysBetween($('#dc-start', root).value, $('#dc-end', root).value, holidays());
        $('#dc-result', root).innerHTML = `
          <div class="kv"><span class="kv-k">自然日</span><span class="kv-v mono">${d.days} 天（${d.weeks} 周 ${d.remDays} 天）</span></div>
          <div class="kv"><span class="kv-k">小时</span><span class="kv-v mono">${d.hours} 小时</span></div>
          <div class="kv"><span class="kv-k">工作日</span><span class="kv-v mono">${wd} 天（排除周末与上方除外日）</span></div>`;
      } catch (e) {
        $('#dc-result', root).innerHTML = `<div class="status-err">${esc(e.message)}</div>`;
      }
    };
    const shift = () => {
      try {
        const n = +$('#dc-n', root).value || 0;
        const base = $('#dc-base', root).value;
        const d = $('#dc-unit', root).value === 'workdays'
          ? addWorkdays(base, n, holidays())
          : addDays(base, n);
        $('#dc-shift', root).innerHTML = `
          <div class="kv"><span class="kv-k">结果</span>
          <span class="kv-v mono">${fmtDate(d, false)}（${['周日', '周一', '周二', '周三', '周四', '周五', '周六'][d.getDay()]}）</span></div>`;
      } catch (e) {
        $('#dc-shift', root).innerHTML = `<div class="status-err">${esc(e.message)}</div>`;
      }
    };
    ['dc-start', 'dc-end', 'dc-holidays'].forEach(id => $('#' + id, root).addEventListener('input', calc));
    $('#dc-go', root).addEventListener('click', shift);
    calc(); shift();
  }
});

/* 16. 编码与哈希工具箱 */
registerTool({
  id: 'codec', name: '编码与哈希工具箱', icon: 'hash', cat: '开发',
  pinyin: 'bianma hash md5 sha', tags: ['开发', '运维'],
  desc: 'Base64 / URL / HTML 编解码，MD5 / SHA / CRC32 / HMAC 摘要',
  html: `
    <textarea id="cd-input" class="input code-area" rows="6" placeholder="输入待处理文本…">你好，ToolBox！</textarea>
    <div class="row gap-sm wrap" id="cd-actions">
      <button class="btn" data-op="b64e">Base64 编码</button>
      <button class="btn" data-op="b64d">Base64 解码</button>
      <button class="btn" data-op="urle">URL 编码</button>
      <button class="btn" data-op="urld">URL 解码</button>
      <button class="btn" data-op="htmle">HTML 转义</button>
      <button class="btn" data-op="htmld">HTML 反转义</button>
    </div>
    <div class="row gap-sm wrap">
      <button class="btn btn-primary" data-op="md5">MD5</button>
      <button class="btn" data-op="sha1">SHA-1</button>
      <button class="btn" data-op="sha256">SHA-256</button>
      <button class="btn" data-op="sha384">SHA-384</button>
      <button class="btn" data-op="sha512">SHA-512</button>
      <button class="btn" data-op="crc32">CRC32</button>
      <label class="inline-label grow">HMAC 密钥
        <input id="cd-hmac-key" class="input mono" placeholder="HMAC-SHA256 密钥">
      </label>
      <button class="btn" data-op="hmac">HMAC-SHA256</button>
    </div>
    <textarea id="cd-output" class="input code-area mono" rows="5" readonly placeholder="结果输出区"></textarea>
    <div class="row gap-sm wrap">
      <button class="btn" data-op="copy">复制结果</button>
    </div>
    <h3 class="sub-title">时间戳转换</h3>
    <div class="row gap-sm wrap">
      <button class="btn" id="ts-now">当前时间戳</button>
      <label class="inline-label grow">时间戳
        <input id="ts-input" class="input mono" placeholder="1718000000 或 1718000000000">
      </label>
      <button class="btn" id="ts-to-date">→ 日期</button>
    </div>
    <div class="row gap-sm wrap">
      <label class="inline-label grow">日期
        <input id="ts-date" class="input mono" placeholder="2026-12-16 12:00:00">
      </label>
      <button class="btn" id="ts-to-ts">→ 时间戳（秒）</button>
      <button class="btn" id="ts-to-ts-ms">→ 时间戳（毫秒）</button>
    </div>
    <div class="status-line" id="ts-result"></div>`,
  init(root) {
    const input = $('#cd-input', root), output = $('#cd-output', root);
    const htmlEsc = s => s.replace(/&/g, '&').replace(/</g, '<').replace(/>/g, '>').replace(/"/g, '"');
    const htmlUn = s => s.replace(/</g, '<').replace(/>/g, '>').replace(/"/g, '"').replace(/&/g, '&');
    const OPS = {
      b64e: () => output.value = base64Encode(input.value),
      b64d: () => run(() => output.value = base64Decode(input.value.trim()), 'Base64 解码失败'),
      urle: () => output.value = urlEncode(input.value),
      urld: () => run(() => output.value = urlDecode(input.value.trim()), 'URL 解码失败（可能含有未转义的 %）'),
      htmle: () => output.value = htmlEsc(input.value),
      htmld: () => output.value = htmlUn(input.value),
      md5: () => output.value = md5(input.value),
      crc32: () => output.value = crc32(input.value),
      sha1: () => asyncOp('1'), sha256: () => asyncOp('256'),
      sha384: () => asyncOp('384'), sha512: () => asyncOp('512'),
      hmac: async () => {
        const key = $('#cd-hmac-key', root).value;
        if (!key) { toast('请填写 HMAC 密钥', 'err'); return; }
        output.value = await hmacHex('256', key, input.value);
      },
      copy: () => copyText(output.value)
    };
    const run = (fn, errMsg) => {
      try { fn(); toast('完成'); }
      catch (e) { toast(`${errMsg}：${e.message}`, 'err'); }
    };
    const asyncOp = async alg => {
      try {
        output.value = await shaHex(alg, input.value);
        toast('完成');
      } catch (e) { toast('摘要失败：' + e.message, 'err'); }
    };
    $('#cd-actions', root).addEventListener('click', async e => {
      const op = e.target.dataset && e.target.dataset.op;
      if (op && OPS[op]) await OPS[op]();
    });
    root.addEventListener('click', async e => {
      const op = e.target.dataset && e.target.dataset.op;
      if (op && op !== 'copy' && !$('#cd-actions', root).contains(e.target) && OPS[op]) await OPS[op]();
      if (op === 'copy') copyText(output.value);
    });

    const tsResult = $('#ts-result', root);
    $('#ts-now', root).addEventListener('click', () => {
      const now = Math.floor(Date.now() / 1000);
      $('#ts-input', root).value = now;
      $('#ts-date', root).value = fmtDate(new Date());
      tsResult.className = 'status-line status-ok';
      tsResult.textContent = `当前秒级时间戳 ${now} · 毫秒 ${Date.now()}`;
    });
    $('#ts-to-date', root).addEventListener('click', () => {
      const v = +$('#ts-input', root).value.trim();
      if (!isFinite(v) || !v) { toast('时间戳非法', 'err'); return; }
      const d = new Date(v < 1e11 ? v * 1000 : v);
      $('#ts-date', root).value = fmtDate(d);
      tsResult.className = 'status-line status-ok';
      tsResult.textContent = `→ ${fmtDate(d)}（自动识别秒/毫秒）`;
    });
    const toTs = (ms) => {
      const d = new Date($('#ts-date', root).value.trim().replace(/-/g, '/'));
      if (isNaN(d)) { toast('日期格式非法（示例：2026-12-16 12:00:00）', 'err'); return; }
      tsResult.className = 'status-line status-ok';
      tsResult.textContent = `→ ${ms ? d.getTime() : Math.floor(d.getTime() / 1000)}`;
    };
    $('#ts-to-ts', root).addEventListener('click', () => toTs(false));
    $('#ts-to-ts-ms', root).addEventListener('click', () => toTs(true));
    output.value = md5(input.value);
  }
});

/* 17. 工资个税计算器 */
registerTool({
  id: 'salary', name: '工资个税计算器（累计预扣）', icon: 'wallet', cat: '财会',
  pinyin: 'gongzi gongzi shui geishui', tags: ['HR', '财务', '职场'],
  desc: '五险一金 + 专项附加扣除，全年逐月到手测算，含年终奖计税',
  html: `
    <div class="row gap-sm wrap">
      <label class="inline-label">税前月薪（元）
        <input id="sl-gross" class="input num" type="number" value="15000" min="0" step="100">
      </label>
      <label class="inline-label">五险一金个人比例（%）
        <input id="sl-ins" class="input num" type="number" value="22.5" min="0" max="50" step="0.5">
      </label>
      <label class="inline-label">专项附加扣除（元/月）
        <input id="sl-special" class="input num" type="number" value="0" min="0" step="100">
      </label>
      <button class="btn btn-primary" id="sl-run">计算全年</button>
    </div>
    <p class="muted">默认比例参考：养老 8% + 医疗 2% + 失业 0.5% + 公积金 12% = 22.5%（各地比例不同，请按实际调整）。专项附加扣除包含子女教育、赡养老人、住房贷款利息等合计。</p>
    <div class="table-wrap"><table class="table" id="sl-table"></table></div>
    <h3 class="sub-title">年终奖（单独计税）</h3>
    <div class="row gap-sm wrap">
      <label class="inline-label">年终奖金额（元）
        <input id="sl-bonus" class="input num" type="number" value="36000" min="0" step="1000">
      </label>
      <button class="btn" id="sl-bonus-run">测算</button>
    </div>
    <div class="kv-grid" id="sl-bonus-result"></div>`,
  tips: '<strong>算法说明：</strong>采用累计预扣预缴法（国家税务总局公告 2018 年第 61 号），年初税率低、年末可能跳档；年终奖按「全年一次性奖金单独计税」政策测算。测算结果仅供参考，以实际申报为准。',
  init(root) {
    const run = () => {
      const gross = +$('#sl-gross', root).value || 0;
      const rate = (+$('#sl-ins', root).value || 0) / 100;
      const special = +$('#sl-special', root).value || 0;
      const rows = salaryTaxYear(gross, rate, special, 0);
      const total = rows.reduce((a, r) => ({
        tax: a.tax + r.tax, net: a.net + r.net, ins: a.ins + r.ins
      }), { tax: 0, net: 0, ins: 0 });
      $('#sl-table', root).innerHTML = `
        <thead><tr><th>月份</th><th>税前</th><th>五险一金</th><th>累计应纳税所得额</th><th>当月个税</th><th>当月到手</th></tr></thead>
        <tbody>${rows.map(r => `<tr>
          <td>${r.month} 月</td>
          <td class="mono">${r.gross.toFixed(2)}</td>
          <td class="mono">${r.insurance.toFixed(2)}</td>
          <td class="mono">${r.taxable.toFixed(2)}</td>
          <td class="mono">${r.tax.toFixed(2)}</td>
          <td class="mono strong">${r.net.toFixed(2)}</td>
        </tr>`).join('')}</tbody>
        <tfoot><tr>
          <td><strong>合计</strong></td>
          <td class="mono">${(gross * 12).toFixed(2)}</td>
          <td class="mono">${total.ins.toFixed(2)}</td>
          <td>—</td>
          <td class="mono">${total.tax.toFixed(2)}</td>
          <td class="mono strong">${total.net.toFixed(2)}</td>
        </tr></tfoot>`;
    };
    const bonus = () => {
      const b = +$('#sl-bonus', root).value || 0;
      const r = bonusTax(b);
      $('#sl-bonus-result', root).innerHTML = `
        <div class="kv"><span class="kv-k">适用税率</span><span class="kv-v mono">${(r.rate * 100).toFixed(0)}%</span></div>
        <div class="kv"><span class="kv-k">应缴个税</span><span class="kv-v mono">${r.tax.toFixed(2)} 元</span></div>
        <div class="kv"><span class="kv-k">税后到手</span><span class="kv-v mono strong">${r.net.toFixed(2)} 元</span></div>`;
    };
    $('#sl-run', root).addEventListener('click', run);
    $('#sl-bonus-run', root).addEventListener('click', bonus);
    run(); bonus();
  }
});

/* 18. 人民币大写转换 */
registerTool({
  id: 'rmb', name: '人民币大写转换', icon: 'yen', cat: '财会',
  pinyin: 'renminbi daxie jine', tags: ['财务', '报销', '合同'],
  desc: '金额数字转财务大写，发票 / 报销单 / 合同必备',
  html: `
    <div class="row gap-sm wrap">
      <label class="inline-label grow">金额（元，支持两位小数）
        <input id="rb-num" class="input num mono" value="1002.03" placeholder="例如 12345.67">
      </label>
      <button class="btn btn-primary" id="rb-run">转换</button>
      <button class="btn" id="rb-copy">复制</button>
    </div>
    <div class="chips" id="rb-samples">
      <button class="chip" data-v="0.07">0.07</button>
      <button class="chip" data-v="1002.03">1002.03</button>
      <button class="chip" data-v="50000">50000</button>
      <button class="chip" data-v="100010001.5">100010001.5</button>
      <button class="chip" data-v="-3.2">-3.2</button>
    </div>
    <div class="result-big mono" id="rb-out">壹仟零贰元零叁分</div>`,
  tips: '<strong>书写规范：</strong>金额到「元」为止的要在末尾加「整」；到「角」的可不加，有「分」的不加「整」。',
  init(root) {
    const num = $('#rb-num', root), out = $('#rb-out', root);
    const run = () => {
      try {
        out.textContent = '人民币' + rmbToUpper(num.value);
        out.classList.remove('status-err');
      } catch (e) {
        out.textContent = e.message;
        out.classList.add('status-err');
      }
    };
    num.addEventListener('input', run);
    $('#rb-run', root).addEventListener('click', run);
    $('#rb-copy', root).addEventListener('click', () => copyText(out.textContent));
    $('#rb-samples', root).addEventListener('click', e => {
      const btn = e.target.closest('.chip');
      if (!btn) return;
      num.value = btn.dataset.v;
      run();
    });
    run();
  }
});

/* 19. 成绩统计分析 */
registerTool({
  id: 'grades', name: '成绩统计分析', icon: 'chart', cat: '教育',
  pinyin: 'chengji tongji fenxi', tags: ['教师', '教务'],
  desc: '平均分 / 中位数 / 标准差 / 及格率 / 分数段分布 / 排名表',
  html: `
    <textarea id="gd-input" class="input code-area" rows="6" placeholder="粘贴成绩，支持空格 / 逗号 / 换行分隔">92 78 85 67 73 88 95 54 81 79 66 90 84 71 62 100 58 77 89 83</textarea>
    <div class="row gap-sm wrap">
      <button class="btn btn-primary" id="gd-run">统计</button>
      <button class="btn" id="gd-export">导出排名 CSV</button>
      <span class="muted">及格线 60 分，优秀线 90 分</span>
    </div>
    <div class="kv-grid" id="gd-stats"></div>
    <h3 class="sub-title">分数段分布</h3>
    <div class="bar-chart" id="gd-bands"></div>
    <h3 class="sub-title">排名（前 50 名）</h3>
    <div class="table-wrap"><table class="table" id="gd-rank"></table></div>`,
  init(root) {
    let lastScores = [];
    const run = () => {
      const raw = $('#gd-input', root).value
        .split(/[\s,，;；\n]+/).map(x => Number(x)).filter(x => isFinite(x));
      if (!raw.length) { toast('没有有效成绩', 'err'); return; }
      lastScores = [...raw].sort((a, b) => b - a);
      const s = gradeStats(raw);
      $('#gd-stats', root).innerHTML = `
        <div class="kv"><span class="kv-k">人数 / 总分</span><span class="kv-v mono">${s.n} 人 / ${s.sum}</span></div>
        <div class="kv"><span class="kv-k">平均分</span><span class="kv-v mono strong">${s.avg}</span></div>
        <div class="kv"><span class="kv-k">中位数</span><span class="kv-v mono">${s.median}</span></div>
        <div class="kv"><span class="kv-k">标准差</span><span class="kv-v mono">${s.stddev}</span></div>
        <div class="kv"><span class="kv-k">最高 / 最低</span><span class="kv-v mono">${s.max} / ${s.min}</span></div>
        <div class="kv"><span class="kv-k">及格率（≥60）</span><span class="kv-v mono">${s.passRate}%</span></div>
        <div class="kv"><span class="kv-k">优秀率（≥90）</span><span class="kv-v mono">${s.excellentRate}%</span></div>`;
      const max = Math.max(...Object.values(s.bands), 1);
      $('#gd-bands', root).innerHTML = Object.entries(s.bands).map(([k, v]) => `
        <div class="bar-row">
          <span class="bar-label">${k}</span>
          <div class="bar-track"><div class="bar-fill" style="width:${(v / max * 100).toFixed(1)}%"></div></div>
          <span class="bar-value mono">${v} 人</span>
        </div>`).join('');
      $('#gd-rank', root).innerHTML = `
        <thead><tr><th>名次</th><th>成绩</th></tr></thead>
        <tbody>${lastScores.slice(0, 50).map((v, i) => `
          <tr><td>${i + 1}</td><td class="mono">${v}</td></tr>`).join('')}</tbody>`;
    };
    $('#gd-run', root).addEventListener('click', run);
    $('#gd-export', root).addEventListener('click', () => {
      if (!lastScores.length) { toast('请先统计', 'err'); return; }
      const csv = csvStringify([['名次', '成绩'], ...lastScores.map((v, i) => [i + 1, v])]);
      downloadText('成绩排名.csv', '\ufeff' + csv, 'text/csv;charset=utf-8');
    });
    run();
  }
});

/* 20. 常用小脚本库 */
const SCRIPT_SNIPPETS = [
  {
    cat: 'Windows', title: '批量重命名文件（前缀 + 序号）',
    desc: '给目录下所有图片按序号重命名，保留扩展名',
    code: `# PowerShell：把 D:\\photos 下的文件重命名为 photo_001、photo_002…
$dir = 'D:\\photos'
$i = 1
Get-ChildItem $dir -File | ForEach-Object {
  $new = 'photo_{0:D3}{1}' -f $i, $_.Extension
  Rename-Item $_.FullName -NewName $new
  $i++
}`
  },
  {
    cat: 'Windows', title: '查找目录下最大的 20 个文件',
    desc: '磁盘满了先找大文件，支持任意深度',
    code: `# PowerShell：找出 C:\\Users 下最大的 20 个文件（GB/MB 显示）
Get-ChildItem C:\\Users -Recurse -File -ErrorAction SilentlyContinue |
  Sort-Object Length -Descending |
  Select-Object -First 20 @{n='SizeMB';e={[math]::Round($_.Length/1MB,2)}}, FullName`
  },
  {
    cat: 'Windows', title: '定时关机 / 取消关机',
    desc: '60 分钟后自动关机，反悔随时取消',
    code: `# 60 分钟后关机（-s 关机，-t 秒数）
shutdown /s /t 3600
# 取消已计划的关机
shutdown /a`
  },
  {
    cat: 'Windows', title: '文件夹增量备份（robocopy）',
    desc: '只复制有变化的文件，适合每日备份资料盘',
    code: `# /MIR 镜像同步，/Z 断点续传，/LOG 写日志
robocopy D:\\work E:\\backup\\work /MIR /Z /R:3 /W:5 /LOG:D:\\backup\\backup.log
# 提示：/MIR 会删除目标里源目录没有的文件，谨慎用于单向备份`
  },
  {
    cat: 'Windows', title: '批量替换文件里的文本',
    desc: '把一个目录下所有 .sql 文件里的库名替换掉',
    code: `# PowerShell：批量替换 .sql 文件中的 old_db → new_db
Get-ChildItem D:\\sql -Filter *.sql | ForEach-Object {
  (Get-Content $_.FullName -Raw) -replace 'old_db', 'new_db' |
    Set-Content $_.FullName
}`
  },
  {
    cat: 'Python', title: '批量压缩图片',
    desc: '把文件夹里的图片压到指定宽度，体积大幅下降',
    code: `# pip install Pillow
from pathlib import Path
from PIL import Image

src, dst, max_w = Path('in'), Path('out'), 1600
dst.mkdir(exist_ok=True)
for f in src.iterdir():
    if f.suffix.lower() not in {'.jpg', '.jpeg', '.png', '.webp'}:
        continue
    img = Image.open(f)
    if img.width > max_w:
        img = img.resize((max_w, int(img.height * max_w / img.width)))
    img.convert('RGB').save(dst / f.name, quality=80, optimize=True)
    print(f.name, '->', (dst / f.name).stat().st_size // 1024, 'KB')`
  },
  {
    cat: 'Python', title: '合并多个 PDF',
    desc: '把目录下所有 PDF 按文件名顺序合成一个',
    code: `# pip install pypdf
from pathlib import Path
from pypdf import PdfWriter

w = PdfWriter()
for f in sorted(Path('.').glob('*.pdf')):
    w.append(str(f))
    print('加入', f.name)
w.write('merged.pdf')
print('完成 → merged.pdf')`
  },
  {
    cat: 'Python', title: 'Excel 按列值拆分多文件',
    desc: '按「部门」列把大表拆成每个部门一个 Excel',
    code: `# pip install pandas openpyxl
import pandas as pd

df = pd.read_excel('花名册.xlsx')
for dept, part in df.groupby('部门'):
    part.to_excel(f'花名册_{dept}.xlsx', index=False)
    print(dept, len(part), '行')`
  },
  {
    cat: 'Bash', title: '清理 N 天前的日志',
    desc: '定时任务里常用的日志瘦身一行命令',
    code: `# 删除 /var/log/app 下 30 天前的 .log 文件
find /var/log/app -name '*.log' -mtime +30 -delete

# 先看看会删什么（安全起见先 -print 预览）
find /var/log/app -name '*.log' -mtime +30 -print`
  },
  {
    cat: 'Bash', title: '批量下载 URL 列表',
    desc: 'urls.txt 每行一个链接，全部抓到本地',
    code: `# 并发下载 urls.txt 里的文件
cat urls.txt | xargs -n1 -P4 curl -sL -O

# 带原文件名保存
while read -r url; do curl -sLO "$url"; done < urls.txt`
  },
  {
    cat: 'Node', title: 'JSON 批量转 CSV',
    desc: '命令行里快速把数据.json 转成 Excel 能打开的 CSV',
    code: `// node json2csv.js data.json
const fs = require('fs');
const arr = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const cols = [...new Set(arr.flatMap(Object.keys))];
const esc = v => /[",\\n]/.test(v) ? '"' + String(v).replace(/"/g, '""') + '"' : v;
const csv = [cols.join(','), ...arr.map(o => cols.map(c => esc(o[c] ?? '')).join(','))].join('\\n');
fs.writeFileSync(process.argv[2].replace(/\\.json$/, '.csv'), '\\ufeff' + csv);
console.log('完成，共', arr.length, '行');`
  },
  {
    cat: '办公', title: 'ffmpeg 视频转 GIF / 压缩',
    desc: '演示动图、压缩视频体积的两条高频命令',
    code: `# 转 GIF（10fps、宽 480）
ffmpeg -i input.mp4 -vf "fps=10,scale=48:-1" output.gif

# 压缩视频（CRF 越大越小，23 是常用平衡点）
ffmpeg -i input.mp4 -vcodec libx264 -crf 23 -preset medium output.mp4`
  },
  {
    cat: '办公', title: 'Windows 上批量转 PDF（Word/Excel）',
    desc: '用已装的 Office 把整个文件夹的文档转成 PDF',
    code: `# PowerShell + Word COM：把 D:\\docs 的 .docx 全部转 PDF
$word = New-Object -ComObject Word.Application
$word.Visible = $false
Get-ChildItem D:\\docs -Filter *.docx | ForEach-Object {
  $doc = $word.Documents.Open($_.FullName)
  $pdf = $_.FullName -replace '\\.docx$', '.pdf'
  $doc.SaveAs([ref]$pdf, [ref]17)  # 17 = wdFormatPDF
  $doc.Close()
}
$word.Quit()`
  }
];

registerTool({
  id: 'scripts', name: '常用小脚本库', icon: 'terminal', cat: '脚本',
  pinyin: 'jiaoben script paoshu', tags: ['运维', '办公', '开发'],
  desc: 'PowerShell / Python / Bash / ffmpeg 现成脚本，复制即用',
  html: `
    <div class="chips" id="sc-cats">
      <button class="chip chip-active" data-cat="all">全部</button>
      <button class="chip" data-cat="Windows">Windows / PowerShell</button>
      <button class="chip" data-cat="Python">Python</button>
      <button class="chip" data-cat="Bash">Bash</button>
      <button class="chip" data-cat="Node">Node</button>
      <button class="chip" data-cat="办公">办公效率</button>
    </div>
    <div id="sc-list" class="script-list"></div>`,
  init(root) {
    const list = $('#sc-list', root);
    const draw = cat => {
      const items = SCRIPT_SNIPPETS.map((s, i) => ({ ...s, idx: i }))
        .filter(s => cat === 'all' || s.cat === cat);
      list.innerHTML = items.map(s => `
        <article class="script-card">
          <div class="script-head">
            <div>
              <span class="tag">${esc(s.cat)}</span>
              <h3>${esc(s.title)}</h3>
              <p class="muted">${esc(s.desc)}</p>
            </div>
            <button class="btn" data-copy="${s.idx}">复制代码</button>
          </div>
          <pre class="result-box mono"><code>${esc(s.code)}</code></pre>
        </article>`).join('');
    };
    $('#sc-cats', root).addEventListener('click', e => {
      const btn = e.target.closest('.chip');
      if (!btn) return;
      $$('.chip', $('#sc-cats', root)).forEach(c => c.classList.remove('chip-active'));
      btn.classList.add('chip-active');
      draw(btn.dataset.cat);
    });
    list.addEventListener('click', e => {
      const btn = e.target.closest('button[data-copy]');
      if (btn) copyText(SCRIPT_SNIPPETS[+btn.dataset.copy].code);
    });
    draw('all');
  }
});
