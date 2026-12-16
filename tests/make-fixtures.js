/* 生成 Excel 工具测试夹具：node tests/make-fixtures.js */
const XLSX = require('../vendor/xlsx.full.min.js');
const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, 'fixtures');
fs.mkdirSync(dir, { recursive: true });

// a.csv / b.csv：用于拆分、合并、行列工具
fs.writeFileSync(path.join(dir, 'a.csv'),
  '\ufeff部门,姓名,工资\n研发,张三,12000\n研发,李四,13500\n市场,王五,9000\n研发,张三,12000\n', 'utf8');
fs.writeFileSync(path.join(dir, 'b.csv'),
  '\ufeff部门,姓名,工资\n市场,赵六,9500\n财务,孙七,8800\n,空值行,1\n', 'utf8');

// c.xlsx：两个 sheet，测试 sheet 选择与 Excel→JSON
const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([
  ['姓名', '年龄', '城市'], ['张三', 18, '银川'], ['李四', 20, '兰州']
]), '员工');
XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([
  ['产品', '销量'], ['A 产品', 300], ['B 产品', 250]
]), '销售');
const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'buffer' });
fs.writeFileSync(path.join(dir, 'c.xlsx'), Buffer.from(buf));

console.log('fixtures ready:', fs.readdirSync(dir).join(', '));
