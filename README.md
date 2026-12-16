# ToolBox · 实用在线工具箱

20 个即开即用的网页工具，覆盖 **开发 / Excel 办公 / 文本处理 / 财会 / 教育 / 运维脚本** 等职业场景。纯浏览器本地运行，数据不上传，双击 `index.html` 即可使用。

## 功能特性

### 开发 / 运维（6）
| 工具 | 说明 |
|---|---|
| JSON 格式化与校验 | 格式化 / 压缩 / 转义，错误定位到行列 |
| Cron 表达式解析 | 字段语义解释 + 未来 N 次触发时间（Vixie 或语义） |
| 正则表达式测试器 | 实时高亮、分组捕获、常用中文场景模板 |
| JWT 解析与验签 | Header/Payload 解码、过期检查、HS/RS 验签 |
| SQL 格式化器 | 关键字大写、智能换行缩进，字符串常量安全 |
| 编码与哈希工具箱 | Base64 / URL / HTML 编解码，MD5 / SHA / CRC32 / HMAC，时间戳转换 |

### Excel 专区（4）
| 工具 | 说明 |
|---|---|
| Excel / CSV 拆分 | 按行数或按某列值分组拆分，打包 ZIP 下载 |
| Excel / CSV 合并 | 多表纵向拼接、列按表头对齐、行去重、来源标注 |
| Excel 行列工具 | 列提取 / 删列 / 重排、行去重、去空行、去空白 |
| Excel ↔ JSON 互转 | 表格转 JSON 给程序用，JSON 转表格给业务用 |

### 文本（3）
| 工具 | 说明 |
|---|---|
| 文本 Diff 对比 | 逐行 LCS 对比，新增/删除/相同逐行标色 |
| Markdown 编辑器 | 实时预览、导出 HTML、工具栏快捷插入 |
| 文本清洗工作台 | 去重 / 排序 / 提取邮箱手机号 / 身份证校验（GB 11643） / 批量替换 |

### 效率 / 财会 / 教育（7）
| 工具 | 说明 |
|---|---|
| 密码生成器与强度评估 | crypto 随机源、熵值与暴力破解耗时估算 |
| 二维码生成器 | 文本 / 链接 / WiFi 二维码，SVG + PNG 下载 |
| 日期与工作日计算器 | 日期差（含工作日）、N 天 / N 工作日推算、节假日可配 |
| 工资个税计算器 | 累计预扣法逐月测算 + 年终奖单独计税 |
| 人民币大写转换 | 金额转财务大写（发票 / 报销 / 合同） |
| 成绩统计分析 | 平均分 / 中位数 / 标准差 / 及格率 / 分数段分布 / 排名导出 |
| 常用小脚本库 | PowerShell / Python / Bash / Node / ffmpeg 13 个现成脚本，一键复制 |

## 技术栈

- 原生 HTML / CSS / JavaScript（无构建步骤，零框架）
- [SheetJS (xlsx)](https://sheetjs.com/) — Excel / CSV 读写
- [JSZip](https://stuk.github.io/jszip/) — ZIP 打包
- [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) — 二维码生成
- jsdom（仅测试用）— DOM 集成测试

## 项目结构

```
web-tools/
├── index.html          # 入口（本地双击即可运行）
├── styles.css          # 赛博朋克深色主题
├── app.js              # 路由 / 通用 UI 助手 / Excel 读写封装
├── utils.js            # 纯算法层（可独立单测）
├── tools-a.js          # 工具 1-8（开发 / 文本）
├── tools-b.js          # 工具 9-13（Excel 专区 / 密码）
├── tools-c.js          # 工具 14-20（效率 / 财会 / 教育 / 脚本）
├── vendor/             # 本地第三方库（离线可用）
└── tests/              # 单测 + jsdom 集成测试
```

## 快速开始

```bash
# 直接双击 index.html，或起个静态服务
npx serve .            # 或 python -m http.server 8000
```

## 测试

```bash
npm install            # 仅测试需要 jsdom
npm run fixtures       # 生成 Excel 测试夹具
npm test               # 64 项算法单测 + 51 项 DOM 集成测试
```

## 配置 / 部署

纯静态站，无后端。可直接部署到 GitHub Pages / Cloudflare Pages / Nginx，或打包发给同事本地使用（`vendor/` 目录随包走，完全离线）。

## 更新日志

### 0.1.0（2026-12-16）
- 首个版本：20 个工具全部可用
- 算法层 64 项单测（MD5 / HMAC / Cron / 个税 / 人民币大写等与标准向量对拍）
- jsdom 集成测试 51 项，覆盖 20 个工具渲染与交互、Excel 真实文件上传链路
