/* jsdom 集成测试：真实加载 index.html，渲染并交互 20 个工具 + Excel 文件链路
 * 运行：node tests/dom.test.js
 */
const { JSDOM } = require('jsdom');
const path = require('path');
const fs = require('fs');
const nodeCrypto = require('crypto');
const JSZip = require('../vendor/jszip.min.js');

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ ' + name + (extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); }
}

(async () => {
  const dom = await JSDOM.fromFile(path.join(__dirname, '..', 'index.html'), {
    runScripts: 'dangerously',
    resources: 'usable',
    pretendToBeVisual: true,
    beforeParse(window) {
      // jsdom 缺的浏览器 API 补齐
      Object.defineProperty(window, 'crypto', { value: nodeCrypto.webcrypto, configurable: true });
      window.TextEncoder = TextEncoder;
      window.TextDecoder = TextDecoder;
      // jszip/readable-stream 的 immediate polyfill 依赖 window.postMessage 的 source 语义，jsdom 不忠实实现；
      // 提供 setImmediate 让它走定时器通道（真实浏览器两者皆可）
      window.setImmediate = (fn, ...a) => window.setTimeout(fn, 0, ...a);
      window.clearImmediate = window.clearTimeout;
      window.__blobs = [];
      window.__downloads = [];
      window.URL.createObjectURL = (blob) => {
        window.__blobs.push(blob);
        return 'blob:stub-' + window.__blobs.length;
      };
      window.URL.revokeObjectURL = () => {};
      window.HTMLAnchorElement.prototype.click = function () {
        if (this.download) window.__downloads.push(this.download);
      };
    }
  });
  const { window } = dom;
  const doc = window.document;
  await new Promise(res => {
    if (doc.readyState === 'complete') res();
    else window.addEventListener('load', res);
  });

  const $ = sel => doc.querySelector(sel);
  const $$ = sel => Array.from(doc.querySelectorAll(sel));
  const click = sel => {
    const e = $(sel);
    if (!e) throw new Error('元素不存在: ' + sel);
    e.click();
  };
  const setFiles = (sel, files) => {
    const input = $(sel);
    Object.defineProperty(input, 'files', { value: files, configurable: true });
    input.dispatchEvent(new window.Event('change', { bubbles: true }));
  };
  const mkFile = (name, buf) => new window.File([new Uint8Array(buf)], name);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const fixture = f => fs.readFileSync(path.join(__dirname, 'fixtures', f));

  console.log('== 注册与渲染 ==');
  t('注册了 20 个工具', window.TOOL_DEFS.length === 20, window.TOOL_DEFS.length);
  const renderErrors = [];
  for (const tool of window.TOOL_DEFS) {
    try {
      window.renderTool(tool.id);
      const body = $('#tool-body');
      if (!body || !body.children.length) renderErrors.push(tool.id + ': 空面板');
    } catch (e) { renderErrors.push(tool.id + ': ' + e.message); }
  }
  t('20 个工具全部渲染无错', renderErrors.length === 0, renderErrors);

  console.log('== 首页 ==');
  window.renderHome();
  t('首页卡片 20 张', $$('.tool-card').length === 20, $$('.tool-card').length);
  const search = $('#home-search');
  search.value = 'excel';
  search.dispatchEvent(new window.Event('input', { bubbles: true }));
  t('搜索 “excel” 有结果且 ≤6', $$('.tool-card').length > 0 && $$('.tool-card').length <= 6, $$('.tool-card').length);
  search.value = 'gongzi';
  search.dispatchEvent(new window.Event('input', { bubbles: true }));
  t('拼音搜索 gongzi 命中个税工具', $$('.tool-card').length === 1 && $('.tool-card h3').textContent.includes('个税'));

  console.log('== JSON 工具 ==');
  window.renderTool('json-fmt');
  $('#jf-input').value = '{"bad": ';
  click('#tool-body button[data-act="validate"]');
  t('非法 JSON 报错', $('#jf-status').textContent.includes('JSON 格式错误'), $('#jf-status').textContent);
  $('#jf-input').value = '{"a":1,"b":[1,2]}';
  click('#tool-body button[data-act="fmt"]');
  t('格式化输出可解析', JSON.parse($('#jf-output').value).b[1] === 2);
  click('#tool-body button[data-act="min"]');
  t('压缩输出无换行', $('#jf-output').value === '{"a":1,"b":[1,2]}');

  console.log('== Cron 工具 ==');
  window.renderTool('cron');
  t('默认表达式解析出 10 次触发', $$('#cr-runs li').length === 10, $$('#cr-runs li').length);
  $('#cr-expr').value = '0 0 13 * 5';
  $('#cr-expr').dispatchEvent(new window.Event('input', { bubbles: true }));
  const runTexts = $$('#cr-runs li').map(li => li.textContent);
  const dateOk = s => {
    const m = s.match(/(\d{4})-(\d{2})-(\d{2})/);
    const d = new Date(+m[1], +m[2] - 1, +m[3]);
    return d.getDate() === 13 || d.getDay() === 5;
  };
  t('或语义：13 号或周五', runTexts.length === 10 && runTexts.every(dateOk), runTexts.slice(0, 2));
  $('#cr-expr').value = 'bad cron';
  $('#cr-expr').dispatchEvent(new window.Event('input', { bubbles: true }));
  t('非法表达式显示错误', $('#cr-runs').textContent.includes('解析失败'));

  console.log('== 正则工具 ==');
  window.renderTool('regex');
  t('默认正则匹配手机号', $$('#rx-table tbody tr').length >= 2, $$('#rx-table tbody tr').length);
  t('高亮 mark 存在', !!$('#rx-hl mark'));

  console.log('== JWT 工具 ==');
  window.renderTool('jwt');
  click('#jwt-sample');
  await wait(120); // hmacHex 是异步的
  t('示例 Token 自动解码', $('#jwt-header').textContent.includes('HS256'), $('#jwt-header').textContent.slice(0, 60));
  t('声明含过期时间', $('#jwt-claims').textContent.includes('过期时间'));
  click('#jwt-verify');
  await wait(150);
  t('验签通过', $('#jwt-verify-result').textContent.includes('签名有效'), $('#jwt-verify-result').textContent);
  $('#jwt-secret').value = 'wrong-secret';
  click('#jwt-verify');
  await wait(150);
  t('错误密钥被拒绝', $('#jwt-verify-result').textContent.includes('篡改'), $('#jwt-verify-result').textContent);

  console.log('== SQL / Diff / Markdown ==');
  window.renderTool('sql-fmt');
  click('#sql-run');
  t('SQL 关键字换行', $('#sql-output').value.includes('\nFROM') && $('#sql-output').value.includes('\nWHERE'));
  window.renderTool('diff');
  click('#df-run');
  t('Diff 有增删行', !!$('.diff-add') && !!$('.diff-del') && $$('.diff-row').length > 0, $$('.diff-row').length);
  window.renderTool('markdown');
  t('Markdown 标题/列表渲染', $('#md-preview').innerHTML.includes('<h1>') && !!$('#md-preview ol li'));

  console.log('== 文本清洗 ==');
  window.renderTool('text-clean');
  $('#tc-input').value = 'a\na\nb\n\n c ';
  click('#tc-ops button[data-op="dedupe"]');
  t('去重输出', $('#tc-output').value === 'a\nb\n\n c ', $('#tc-output').value);
  $('#tc-input').value = '11010519491231002X\n110105194912310021';
  click('#tc-ops button[data-op="idcheck"]');
  t('身份证校验逐行报告', $('#tc-output').value.includes('✓ 有效') && $('#tc-output').value.includes('✗'), $('#tc-output').value);

  console.log('== 密码 / 二维码 / 日期 / 编码 ==');
  window.renderTool('password');
  t('生成 5 个密码', $$('.pw-row').length === 5, $$('.pw-row').length);
  t('强度显示熵值', $('#pw-strength').textContent.includes('bit'));
  window.renderTool('qrcode');
  t('二维码 SVG 生成', !!$('#qr-stage svg'));
  $('#qr-text').value = 'https://example.com/long-path?with=params';
  $('#qr-text').dispatchEvent(new window.Event('input', { bubbles: true }));
  t('长内容二维码生成', !!$('#qr-stage svg') && $('#qr-info').textContent.includes('模块'), $('#qr-info').textContent);
  window.renderTool('date-calc');
  t('日期差含工作日', $('#dc-result').textContent.includes('工作日'));
  $('#dc-n').value = '5';
  click('#dc-go');
  t('日期推算有结果', $('#dc-shift').textContent.includes('结果'));
  window.renderTool('codec');
  click('#tool-body button[data-op="md5"]');
  t('MD5 32 位', /^[0-9a-f]{32}$/.test($('#cd-output').value), $('#cd-output').value);
  click('#tool-body button[data-op="crc32"]');
  t('CRC32 8 位', /^[0-9a-f]{8}$/.test($('#cd-output').value));
  click('#cd-actions button[data-op="b64e"]');
  const b64v = $('#cd-output').value;
  $('#cd-input').value = b64v;
  click('#cd-actions button[data-op="b64d"]');
  t('Base64 往返', $('#cd-output').value === '你好，ToolBox！', $('#cd-output').value);

  console.log('== 个税 / 人民币 / 成绩 / 脚本 ==');
  window.renderTool('salary');
  t('个税表 12 个月', $$('#sl-table tbody tr').length === 12, $$('#sl-table tbody tr').length);
  const tax1 = $('#sl-table tbody tr td:nth-child(5)').textContent;
  t('首月个税 198.75（15000×22.5%）', tax1 === '198.75', tax1);
  window.renderTool('rmb');
  t('人民币大写', $('#rb-out').textContent === '人民币壹仟零贰元零叁分', $('#rb-out').textContent);
  window.renderTool('grades');
  t('成绩统计含平均分/排名', $('#gd-stats').textContent.includes('平均分') && $$('#gd-rank tbody tr').length === 20);
  window.renderTool('scripts');
  t('脚本库 13 个脚本', $$('.script-card').length === 13, $$('.script-card').length);

  console.log('== Excel 专区（真实文件上传链路） ==');
  // 拆分
  window.renderTool('excel-split');
  setFiles('#xs-file', [mkFile('a.csv', fixture('a.csv'))]);
  await wait(120);
  t('拆分：文件加载成功', $('#xs-info').textContent.includes('已加载') && $('#xs-info').textContent.includes('4 行'), $('#xs-info').textContent);
  t('拆分：预览渲染', $$('#xs-preview tbody tr').length > 0);
  window.__blobs.length = 0;
  click('#xs-run');
  await wait(300);
  const zipBlob = window.__blobs[window.__blobs.length - 1];
  t('拆分：按行数生成 ZIP', !!zipBlob && window.__downloads.includes('a_拆分结果.zip'), window.__downloads);
  if (zipBlob) {
    const zip = await JSZip.loadAsync(Buffer.from(await zipBlob.arrayBuffer()));
    t('拆分：ZIP 内文件数 = 4 数据行 / 每份 500 行 → 1 个文件', Object.keys(zip.files).length === 1, Object.keys(zip.files));
  }
  // 按列分组拆分
  $('#xs-mode').value = 'group';
  $('#xs-mode').dispatchEvent(new window.Event('change', { bubbles: true }));
  $('#xs-col').value = '0';
  window.__blobs.length = 0;
  click('#xs-run');
  await wait(300);
  const zip2 = window.__blobs[window.__blobs.length - 1];
  if (zip2) {
    const z = await JSZip.loadAsync(Buffer.from(await zip2.arrayBuffer()));
    t('拆分：按部门分组 = 2 个文件（研发/市场）', Object.keys(z.files).length === 2, Object.keys(z.files));
  }

  // 合并
  window.renderTool('excel-merge');
  setFiles('#xm-files', [mkFile('a.csv', fixture('a.csv')), mkFile('b.csv', fixture('b.csv'))]);
  await wait(150);
  t('合并：2 文件 7 行', $('#xm-info').textContent.includes('7 行'), $('#xm-info').textContent);
  t('合并：预览表头', $('#xm-preview thead').textContent.trim() === '部门姓名工资', $('#xm-preview thead').textContent);
  $('#xm-dedupe').checked = true;
  $('#xm-dedupe').dispatchEvent(new window.Event('change', { bubbles: true }));
  t('合并：去重后 6 行', $('#xm-info').textContent.includes('6 行'), $('#xm-info').textContent);
  window.__blobs.length = 0;
  click('#xm-run');
  await wait(300);
  t('合并：生成 xlsx 下载', window.__downloads.includes('合并结果.xlsx') && window.__blobs.length > 0);

  // 行列工具
  window.renderTool('excel-cols');
  setFiles('#xc-file', [mkFile('c.xlsx', fixture('c.xlsx'))]);
  await wait(150);
  t('行列：识别 3 列', $$('#xc-cols input').length === 3, $$('#xc-cols input').length);
  $$('#xc-cols input').forEach((c, i) => { c.checked = i < 2; });
  $('#xc-cols').dispatchEvent(new window.Event('change', { bubbles: true }));
  t('行列：保留 2 列预览', $('#xc-preview thead').textContent.replace(/\s/g, '') === '姓名年龄', $('#xc-preview thead').textContent);
  t('行列：输出 2 行', $('#xc-info').textContent.includes('2 行'), $('#xc-info').textContent);

  // Excel ↔ JSON
  window.renderTool('excel-json');
  setFiles('#xj-file', [mkFile('c.xlsx', fixture('c.xlsx'))]);
  await wait(150);
  const jsonOut = JSON.parse($('#xj-json-out').value);
  t('Excel→JSON：2 行对象', Array.isArray(jsonOut) && jsonOut.length === 2 && jsonOut[0]['姓名'] === '张三', jsonOut.slice(0, 1));
  $('#xj-json-in').value = '[{"x":1,"y":"中"},{"x":2,"y":"文"}]';
  window.__blobs.length = 0;
  click('#xj-run-j2e');
  await wait(300);
  t('JSON→Excel：生成 xlsx', window.__downloads.includes('json转excel.xlsx') && window.__blobs.length > 0);
  if (window.__blobs.length) {
    const wbBytes = Buffer.from(await window.__blobs[window.__blobs.length - 1].arrayBuffer());
    const XLSX = require('../vendor/xlsx.full.min.js');
    const wb = XLSX.read(wbBytes, { type: 'buffer' });
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1 });
    t('JSON→Excel 内容正确', rows[1][1] === '中' && rows.length === 3, rows);
  }

  console.log(`\n结果: ${pass} 通过, ${fail} 失败`);
  process.exit(fail ? 1 : 0);
})().catch(e => {
  console.error('测试崩溃:', e);
  process.exit(1);
});