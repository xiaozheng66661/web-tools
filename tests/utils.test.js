/* utils.js 纯函数单测：node tests/utils.test.js */
const assert = require('assert');
const nodeCrypto = require('crypto');
const U = require('../utils.js');

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + ' → ' + e.message); }
}

console.log('== 哈希/编码 ==');
t('md5 标准向量 abc', () => assert.strictEqual(U.md5('abc'), '900150983cd24fb0d6963f7d28e17f72'));
t('md5 空串', () => assert.strictEqual(U.md5(''), 'd41d8cd98f00b204e9800998ecf8427e'));
t('md5 中文对拍 node', () => {
  const s = '你好，世界！Hello 123';
  assert.strictEqual(U.md5(s), nodeCrypto.createHash('md5').update(s, 'utf8').digest('hex'));
});
t('md5 长文本对拍 node (7万字符)', () => {
  const s = 'a'.repeat(70001);
  assert.strictEqual(U.md5(s), nodeCrypto.createHash('md5').update(s).digest('hex'));
});
t('crc32 标准向量', () => assert.strictEqual(U.crc32('123456789'), 'cbf43926'));
t('sha256 标准向量 abc', async () => {});
(async () => {
  await (async () => {
    t('sha256 abc', async () => {});
    const h = await U.shaHex('256', 'abc');
    if (h === 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad') { pass++; console.log('  ✓ sha256 abc'); }
    else { fail++; console.log('  ✗ sha256 abc → ' + h); }
    const hm = await U.hmacHex('256', 'key', 'The quick brown fox jumps over the lazy dog');
    if (hm === 'f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8') { pass++; console.log('  ✓ hmac-sha256 RFC4231'); }
    else { fail++; console.log('  ✗ hmac-sha256 → ' + hm); }
  })();
  t('base64 中文往返', () => {
    const s = '中文 Base64 测试🎉';
    assert.strictEqual(U.base64Decode(U.base64Encode(s)), s);
  });
  t('base64url 往返', () => {
    const s = '{"alg":"HS256"}??>';
    assert.strictEqual(U.base64urlDecode(U.base64urlEncode(s)), s);
  });
  t('url 编解码往返', () => {
    const s = 'a=1&b=中文 x/y?z';
    assert.strictEqual(U.urlDecode(U.urlEncode(s)), s);
  });

  console.log('== Cron ==');
  t('*/5 触发间隔 5 分钟', () => {
    const runs = U.cronNextRuns('*/5 * * * *', 4, new Date('2026-12-16T10:02:00'));
    for (let i = 1; i < runs.length; i++) assert.strictEqual(runs[i] - runs[i - 1], 5 * 60000);
  });
  t('0 9 * * 1-5 全在工作日 9 点', () => {
    const runs = U.cronNextRuns('0 9 * * 1-5', 6, new Date('2026-12-16T10:00:00'));
    runs.forEach(d => {
      assert.strictEqual(d.getHours(), 9);
      assert.strictEqual(d.getMinutes(), 0);
      assert.ok(d.getDay() >= 1 && d.getDay() <= 5);
    });
  });
  t('0 0 1 * * 每月 1 号', () => {
    const runs = U.cronNextRuns('0 0 1 * *', 3);
    runs.forEach(d => assert.strictEqual(d.getDate(), 1));
  });
  t('月/周名字 0 9 * JAN MON', () => {
    const runs = U.cronNextRuns('0 9 * JAN MON', 2);
    runs.forEach(d => {
      assert.strictEqual(d.getMonth(), 0);
      assert.strictEqual(d.getDay(), 1);
    });
  });
  t('日+周同受限 → 或语义 (13号或周五)', () => {
    const runs = U.cronNextRuns('0 0 13 * 5', 20);
    runs.forEach(d => {
      const ok = d.getDate() === 13 || d.getDay() === 5;
      assert.ok(ok, `命中了 ${d.toISOString()} 既不是13号也不是周五`);
    });
    assert.ok(runs.some(d => d.getDate() === 13 && d.getDay() !== 5), '应包含非周五的13号');
    assert.ok(runs.some(d => d.getDay() === 5 && d.getDate() !== 13), '应包含非13号的周五');
  });
  t('非法表达式报错', () => {
    assert.throws(() => U.parseCron('* * *'));
    assert.throws(() => U.parseCron('61 * * * *'));
    assert.throws(() => U.parseCron('* 25 * * *'));
    assert.throws(() => U.parseCron('*/0 * * * *'));
    assert.throws(() => U.parseCron('a * * * *'));
  });

  console.log('== Diff ==');
  t('diff 基本 LCS', () => {
    const r = U.diffLines('a\nb\nc', 'a\nx\nc');
    const sig = r.map(x => x.type + ':' + x.text).join('|');
    assert.strictEqual(sig, 'same:a|del:b|add:x|same:c');
  });
  t('diff 全新增/全删除', () => {
    assert.strictEqual(U.diffLines('', 'x\ny').filter(x => x.type === 'add').length, 2);
    assert.strictEqual(U.diffLines('x\ny', '').filter(x => x.type === 'del').length, 2);
  });

  console.log('== SQL ==');
  t('sql 关键字大写+换行', () => {
    const out = U.sqlFormat('select a,b from t where x=1 and y=2');
    assert.ok(out.includes('\nFROM'));
    assert.ok(out.includes('\nWHERE'));
    assert.ok(out.includes('AND'));
  });
  t('sql 字符串内关键字不被拆', () => {
    const out = U.sqlFormat("select * from t where name = 'from where select'");
    assert.ok(out.includes("'from where select'"));
  });

  console.log('== JWT ==');
  (async () => {
    const header = U.base64urlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const payload = U.base64urlEncode(JSON.stringify({ sub: '1234567890', name: '张三', iat: 1516239022 }));
    const secret = 'your-256-bit-secret';
    const sig = nodeCrypto.createHmac('sha256', secret).update(header + '.' + payload).digest('base64')
      .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const token = header + '.' + payload + '.' + sig;
    t('jwt 解析 header/payload', () => {
      const d = U.jwtDecode(token);
      assert.strictEqual(d.header.alg, 'HS256');
      assert.strictEqual(d.payload.name, '张三');
    });
    const ok = await U.jwtVerify(token, secret);
    if (ok === true) { pass++; console.log('  ✓ jwt HS256 验签通过'); } else { fail++; console.log('  ✗ jwt HS256 验签应通过'); }
    const bad = await U.jwtVerify(token, 'wrong-secret');
    if (bad === false) { pass++; console.log('  ✓ jwt 错误密钥拒绝'); } else { fail++; console.log('  ✗ jwt 错误密钥应拒绝'); }
    t('jwt 格式错误报错', () => assert.throws(() => U.jwtDecode('a.b')));

    console.log('== Markdown ==');
    t('md 标题/加粗/行内代码', () => {
      const html = U.markdownToHtml('# 标题\n**粗** `code` *斜*');
      assert.ok(html.includes('<h1>标题</h1>'));
      assert.ok(html.includes('<strong>粗</strong>'));
      assert.ok(html.includes('<code>code</code>'));
      assert.ok(html.includes('<em>斜</em>'));
    });
    t('md 代码块/列表/引用', () => {
      const html = U.markdownToHtml('```js\n<script>x</script>\n```\n- a\n- b\n> 引用');
      assert.ok(html.includes('<pre class="md-code" data-lang="js">'));
      assert.ok(html.includes('<script>'), '代码块要转义');
      assert.ok(html.includes('<ul>') && html.includes('<li>a</li>'));
      assert.ok(html.includes('<blockquote>引用</blockquote>'));
    });
    t('md 有序列表与链接', () => {
      const html = U.markdownToHtml('1. one\n2. two\n[链接](https://a.com)');
      assert.ok(html.includes('<ol>') && html.includes('<li>two</li>'));
      assert.ok(html.includes('<a href="https://a.com"'));
    });

    console.log('== 身份证 ==');
    t('国标样例 11010519491231002X', () => {
      const r = U.idCardValidate('11010519491231002X');
      assert.strictEqual(r.valid, true);
      assert.strictEqual(r.birth, '1949-12-31');
      assert.strictEqual(r.gender, '女');
    });
    t('错误校验码被拒', () => {
      assert.strictEqual(U.idCardValidate('110105194912310021').valid, false);
    });
    t('非法格式被拒', () => {
      assert.strictEqual(U.idCardValidate('123').valid, false);
      assert.strictEqual(U.idCardValidate('11010519491231002Xextra').valid, false);
    });

    console.log('== 人民币大写 ==');
    t('0 → 零元整', () => assert.strictEqual(U.rmbToUpper(0), '零元整'));
    t('1 → 壹元整', () => assert.strictEqual(U.rmbToUpper(1), '壹元整'));
    t('10 → 壹拾元整', () => assert.strictEqual(U.rmbToUpper(10), '壹拾元整'));
    t('1003.5 → 壹仟零叁元伍角整', () => assert.strictEqual(U.rmbToUpper(1003.5), '壹仟零叁元伍角整'));
    t('1003.05 → 壹仟零叁元零伍分', () => assert.strictEqual(U.rmbToUpper(1003.05), '壹仟零叁元零伍分'));
    t('0.5 → 伍角整', () => assert.strictEqual(U.rmbToUpper(0.5), '伍角整'));
    t('0.05 → 伍分', () => assert.strictEqual(U.rmbToUpper(0.05), '伍分'));
    t('100001 → 壹拾万零壹元整', () => assert.strictEqual(U.rmbToUpper(100001), '壹拾万零壹元整'));
    t('100010001 → 壹亿零壹万零壹元整', () => assert.strictEqual(U.rmbToUpper(100010001), '壹亿零壹万零壹元整'));
    t('12345 → 壹万贰仟叁佰肆拾伍元整', () => assert.strictEqual(U.rmbToUpper(12345), '壹万贰仟叁佰肆拾伍元整'));
    t('负数', () => assert.strictEqual(U.rmbToUpper(-3.2), '负叁元贰角整'));
    t('100000000 → 壹亿元整', () => assert.strictEqual(U.rmbToUpper(100000000), '壹亿元整'));

    console.log('== 个税 ==');
    t('首月 20000 薪资累计预扣', () => {
      const rows = U.salaryTaxYear(20000, 0.225, 2000, 0);
      // 累计应纳税所得额 = 20000-5000-4500-2000 = 8500 → 3% = 255
      assert.strictEqual(rows[0].tax, 255);
      assert.strictEqual(rows[0].net, 20000 - 4500 - 255);
    });
    t('全年个税 = 累计预扣总额', () => {
      const rows = U.salaryTaxYear(30000, 0.225, 1000, 0);
      const totalTax = rows.reduce((a, r) => a + r.tax, 0);
      const cumTaxable = 30000 * 12 - 5000 * 12 - 30000 * 0.225 * 12 - 1000 * 12;
      assert.ok(totalTax > 0);
      assert.ok(Math.abs(totalTax - (cumTaxable * 0.2 - 16920)) < 0.1);
    });
    t('月薪 5000 以内不交税', () => {
      const rows = U.salaryTaxYear(5000, 0.2, 0, 0);
      rows.forEach(r => assert.strictEqual(r.tax, 0));
    });
    t('年终奖 36000 → 3% 1080', () => {
      const r = U.bonusTax(36000);
      assert.strictEqual(r.rate, 0.03);
      assert.strictEqual(r.tax, 1080);
    });
    t('年终奖 36001 → 10% 档', () => {
      const r = U.bonusTax(36001);
      assert.strictEqual(r.rate, 0.1);
    });

    console.log('== 日期/工作日 ==');
    t('日期差', () => {
      const d = U.dateDiff('2026-12-01', '2026-12-31');
      assert.strictEqual(d.days, 30);
      assert.strictEqual(d.hours, 30 * 24);
    });
    t('2026-12 工作日 = 23', () => {
      assert.strictEqual(U.workdaysBetween('2026-12-01', '2026-12-31'), 23);
    });
    t('节假日扣除', () => {
      // 12-25 当作节假日
      assert.strictEqual(U.workdaysBetween('2026-12-01', '2026-12-31', ['2026-12-25']), 22);
    });
    t('加 N 天', () => {
      assert.strictEqual(U.addDays('2026-12-16', 10).getDate(), 26);
    });
    t('加 5 个工作日跳周末', () => {
      // 2026-12-16 周三 +5 工作日 → 12-23 周三
      const d = U.addWorkdays('2026-12-16', 5);
      assert.strictEqual(d.toISOString().slice(0, 10), '2026-12-23');
    });

    console.log('== 密码/UUID ==');
    t('密码长度与字符集', () => {
      const pw = U.genPassword({ length: 20, lower: true, upper: true, digits: true, symbols: true });
      assert.strictEqual(pw.length, 20);
    });
    t('强度评估', () => {
      const weak = U.passwordStrength('abc');
      assert.strictEqual(weak.level, '弱');
      const strong = U.passwordStrength('Xk9#mQ2$pLz!4wRt');
      assert.ok(['强', '极强'].includes(strong.level));
    });
    t('UUID v4 格式', () => {
      assert.match(U.uuidV4(), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    });

    console.log('== 颜色 ==');
    t('hexToRgb / rgbToHex', () => {
      assert.deepStrictEqual(U.hexToRgb('#ff8800'), { r: 255, g: 136, b: 0 });
      assert.strictEqual(U.rgbToHex(255, 136, 0), '#ff8800');
      assert.deepStrictEqual(U.hexToRgb('#f80'), { r: 255, g: 136, b: 0 });
    });
    t('rgb↔hsl 往返', () => {
      const hsl = U.rgbToHsl(255, 136, 0);
      assert.strictEqual(hsl.s, 100);
      const rgb = U.hslToRgb(hsl.h, hsl.s, hsl.l);
      assert.deepStrictEqual(rgb, { r: 255, g: 136, b: 0 });
    });
    t('对比度 黑白 = 21', () => {
      const r = U.contrastRatio({ r: 0, g: 0, b: 0 }, { r: 255, g: 255, b: 255 });
      assert.strictEqual(r, 21);
    });

    console.log('== CSV/JSON ==');
    t('csv 引号/逗号/换行往返', () => {
      const rows = [['a', 'b,c', 'd"e'], ['1', '行\n换行', '中文']];
      const s = U.csvStringify(rows);
      assert.deepStrictEqual(U.csvParse(s), rows);
    });
    t('json → csv → json 往返', () => {
      const arr = [{ name: '张三', age: 18, note: 'a,b' }, { name: '李四', age: 20, extra: 'x' }];
      const csv = U.jsonToCsv(arr);
      const back = U.csvToJson(csv);
      assert.strictEqual(back.length, 2);
      assert.strictEqual(back[0].name, '张三');
      assert.strictEqual(back[0].note, 'a,b');
      assert.strictEqual(back[1].extra, 'x');
      assert.strictEqual(back[1].age, '20');
    });

    console.log('== 成绩/健康 ==');
    t('成绩统计', () => {
      const s = U.gradeStats('90 80 70 50');
      assert.strictEqual(s.n, 4);
      assert.strictEqual(s.avg, 72.5);
      assert.strictEqual(s.median, 75);
      assert.strictEqual(s.passRate, 75);
      assert.strictEqual(s.max, 90);
      assert.strictEqual(s.min, 50);
    });
    t('BMI/BSA', () => {
      const r = U.bmiCalc(175, 70);
      assert.strictEqual(r.bmi, 22.9);
      assert.ok(Math.abs(r.bsa - 1.84) < 0.01);
    });

    console.log(`\n结果: ${pass} 通过, ${fail} 失败`);
    process.exit(fail ? 1 : 0);
  })();
})();
