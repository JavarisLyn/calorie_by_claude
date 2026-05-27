# 微信小程序拍照识别卡路里 - 实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 实现一个微信小程序，用户拍食物照片后通过通义千问 VL 识别卡路里和营养成分，保存到云数据库，支持查看今日汇总与历史。

**Architecture:** 微信小程序原生框架 + 微信云开发（云函数 + 云数据库 + 云存储）+ 阿里云 DashScope（qwen-vl-plus）。前端 4 个页面（拍照 / 今日 / 历史 / 详情），后端 1 个云函数（`recognize-food`）承担识别+限流+落库，查询由前端直接调用云数据库 SDK。每个用户用云开发自动注入的 `_openid` 隔离数据。

**Tech Stack:** 微信小程序原生 / 微信云开发 Node.js 16 / DashScope qwen-vl-plus / axios / Jest (单测)

**Spec:** [docs/superpowers/specs/2026-05-27-wechat-calorie-miniprogram-design.md](../specs/2026-05-27-wechat-calorie-miniprogram-design.md)

---

## 前置条件（开发者一次性准备）

工程师在开始前需手动完成这些步骤（不在编码 task 范围内）：

1. **下载安装微信开发者工具** ([dev.weixin.qq.com](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html))
2. **注册个人小程序账号** ([mp.weixin.qq.com](https://mp.weixin.qq.com))，拿到 AppID
3. **开通云开发**：在开发者工具里点"云开发"按钮，创建环境，记下"环境 ID"
4. **注册阿里云 DashScope**：[dashscope.aliyun.com](https://dashscope.aliyun.com)，实名认证 → 创建 API Key
5. **设置 DashScope 消费上限告警**（避免被刷爆，必做）
6. **Node.js 环境**：Node 16+，npm 已安装。如在国内：`npm config set registry https://registry.npmmirror.com`

---

## 项目文件结构

```
calorie/
├── package.json                              # 仓库根，jest devDep
├── jest.config.js                            # jest 配置
├── project.config.json                       # 微信开发者工具项目配置
├── miniprogram/                              # 小程序前端代码
│   ├── app.js                                # 入口，初始化云开发
│   ├── app.json                              # 全局配置 + tabBar
│   ├── app.wxss                              # 全局样式
│   ├── sitemap.json                          # 搜索配置
│   ├── pages/
│   │   ├── capture/{capture.js,wxml,wxss,json}     # Tab 1：拍照
│   │   ├── today/{today.js,wxml,wxss,json}         # Tab 2：今日
│   │   ├── history/{history.js,wxml,wxss,json}     # Tab 3：历史
│   │   └── detail/{detail.js,wxml,wxss,json}       # 详情页
│   ├── utils/
│   │   ├── date.js + date.test.js            # 本地日期工具
│   │   └── meal.js + meal.test.js            # 餐数据：求和、分组
│   └── images/                               # tabBar 图标（用户提供）
└── cloudfunctions/
    └── recognize-food/
        ├── index.js                          # 云函数入口（编排）
        ├── package.json                      # 云函数依赖
        ├── lib/
        │   ├── prompt.js                     # Prompt 模板
        │   ├── parser.js                     # JSON 解析容错
        │   ├── dashscope.js                  # API 调用客户端
        │   └── ratelimit.js                  # 每用户每日限流
        └── __tests__/
            ├── prompt.test.js
            ├── parser.test.js
            ├── dashscope.test.js
            └── ratelimit.test.js
```

**测试策略：**
- 云函数 `lib/` 下所有逻辑模块 + 小程序 `utils/` 用 Jest 单测覆盖
- 云函数 `index.js`（薄编排层）和小程序页面 UI 走人工验收（按 spec §12 清单跑）
- 依赖注入：`dashscope.js` 接受 httpClient 参数，`ratelimit.js` 接受 db 参数，避免测试时连真实服务

---

## Task 1：仓库基建 + Jest 环境

**Files:**
- Create: `package.json`
- Create: `jest.config.js`
- Create: `miniprogram/utils/.gitkeep`、`cloudfunctions/recognize-food/.gitkeep`（占位让目录入 git）

- [ ] **Step 1: 创建根 `package.json`**

```json
{
  "name": "calorie",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "test": "jest"
  },
  "devDependencies": {
    "jest": "^29.7.0"
  }
}
```

- [ ] **Step 2: 创建 `jest.config.js`**

```js
module.exports = {
  testEnvironment: 'node',
  testMatch: ['**/__tests__/**/*.test.js', '**/*.test.js'],
  collectCoverageFrom: [
    'miniprogram/utils/**/*.js',
    'cloudfunctions/**/lib/**/*.js',
    '!**/*.test.js'
  ]
};
```

- [ ] **Step 3: 安装依赖**

Run: `npm install`
Expected: 创建 `node_modules/` 和 `package-lock.json`，无错误

- [ ] **Step 4: 创建临时 smoke test 验证 Jest 工作**

Create `smoke.test.js`:
```js
test('jest is wired up', () => {
  expect(1 + 1).toBe(2);
});
```

- [ ] **Step 5: 运行测试**

Run: `npm test`
Expected: PASS, 1 test passed

- [ ] **Step 6: 删除 smoke test**

Run: `rm smoke.test.js`

- [ ] **Step 7: 创建目录占位**

```bash
mkdir -p miniprogram/utils miniprogram/pages cloudfunctions/recognize-food/lib cloudfunctions/recognize-food/__tests__
touch miniprogram/utils/.gitkeep cloudfunctions/recognize-food/.gitkeep
```

- [ ] **Step 8: 更新 `.gitignore`** 追加 node_modules 和 jest 临时文件

Edit `.gitignore` 追加：
```
# Jest
coverage/
```

（node_modules 已在初始 .gitignore 中）

- [ ] **Step 9: Commit**

```bash
git add package.json jest.config.js .gitignore miniprogram/utils/.gitkeep cloudfunctions/recognize-food/.gitkeep
git commit -m "chore: 搭建 Jest 测试环境与项目目录骨架"
```

---

## Task 2：日期工具 `utils/date.js`

**Files:**
- Create: `miniprogram/utils/date.js`
- Create: `miniprogram/utils/date.test.js`

实现：返回东八区本地的 `YYYY-MM-DD` 字符串。避免 UTC 跨天问题（凌晨吃夜宵被记到次日）。

- [ ] **Step 1: 写失败测试**

Create `miniprogram/utils/date.test.js`:
```js
const { getLocalDateString } = require('./date');

describe('getLocalDateString', () => {
  test('UTC 当天下午对应北京当天晚上', () => {
    // UTC 2026-05-27 15:30 = 北京 2026-05-27 23:30
    const d = new Date(Date.UTC(2026, 4, 27, 15, 30, 0));
    expect(getLocalDateString(d)).toBe('2026-05-27');
  });

  test('UTC 当天晚上对应北京次日凌晨', () => {
    // UTC 2026-05-27 17:00 = 北京 2026-05-28 01:00
    const d = new Date(Date.UTC(2026, 4, 27, 17, 0, 0));
    expect(getLocalDateString(d)).toBe('2026-05-28');
  });

  test('不传参时使用当前时间', () => {
    const result = getLocalDateString();
    expect(result).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  test('月份补零', () => {
    const d = new Date(Date.UTC(2026, 0, 5, 0, 0, 0)); // 北京 2026-01-05 08:00
    expect(getLocalDateString(d)).toBe('2026-01-05');
  });
});
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `npx jest miniprogram/utils/date.test.js`
Expected: FAIL with "Cannot find module './date'"

- [ ] **Step 3: 实现 `date.js`**

Create `miniprogram/utils/date.js`:
```js
function getLocalDateString(date = new Date()) {
  // 转东八区：UTC 时间 + 8h，然后取 ISO 字符串前 10 位
  const beijing = new Date(date.getTime() + 8 * 3600 * 1000);
  return beijing.toISOString().slice(0, 10);
}

module.exports = { getLocalDateString };
```

- [ ] **Step 4: 运行测试，确认通过**

Run: `npx jest miniprogram/utils/date.test.js`
Expected: PASS, 4 tests passed

- [ ] **Step 5: Commit**

```bash
git add miniprogram/utils/date.js miniprogram/utils/date.test.js
git commit -m "feat(utils): 添加本地日期工具 getLocalDateString"
```

---

## Task 3：餐数据工具 `utils/meal.js`

**Files:**
- Create: `miniprogram/utils/meal.js`
- Create: `miniprogram/utils/meal.test.js`

实现两个纯函数：
- `calculateTotal(items)` 对 items 数组求和，返回 `{ kcal, protein_g, fat_g, carbs_g }`
- `groupByDate(meals)` 按 `date` 字段把 meal 列表分组，返回有序数组

- [ ] **Step 1: 写失败测试**

Create `miniprogram/utils/meal.test.js`:
```js
const { calculateTotal, groupByDate } = require('./meal');

describe('calculateTotal', () => {
  test('空数组返回全 0', () => {
    expect(calculateTotal([])).toEqual({ kcal: 0, protein_g: 0, fat_g: 0, carbs_g: 0 });
  });

  test('多个 items 正确求和', () => {
    const items = [
      { name: '米饭', weight_g: 150, kcal: 174, protein_g: 3.6, fat_g: 0.4, carbs_g: 38 },
      { name: '鸡腿', weight_g: 100, kcal: 200, protein_g: 18, fat_g: 14, carbs_g: 0 }
    ];
    expect(calculateTotal(items)).toEqual({
      kcal: 374,
      protein_g: 21.6,
      fat_g: 14.4,
      carbs_g: 38
    });
  });

  test('结果保留 1 位小数', () => {
    const items = [
      { kcal: 100.123, protein_g: 1.111, fat_g: 2.222, carbs_g: 3.333 },
      { kcal: 200.456, protein_g: 1.111, fat_g: 2.222, carbs_g: 3.333 }
    ];
    const t = calculateTotal(items);
    expect(t.kcal).toBe(300.6);
    expect(t.protein_g).toBe(2.2);
  });
});

describe('groupByDate', () => {
  test('空数组返回空数组', () => {
    expect(groupByDate([])).toEqual([]);
  });

  test('按 date 字段分组并保持日期倒序', () => {
    const meals = [
      { _id: '1', date: '2026-05-27', createdAt: new Date('2026-05-27T10:00') },
      { _id: '2', date: '2026-05-26', createdAt: new Date('2026-05-26T12:00') },
      { _id: '3', date: '2026-05-27', createdAt: new Date('2026-05-27T18:00') }
    ];
    const result = groupByDate(meals);
    expect(result).toHaveLength(2);
    expect(result[0].date).toBe('2026-05-27');
    expect(result[0].meals).toHaveLength(2);
    expect(result[1].date).toBe('2026-05-26');
    expect(result[1].meals).toHaveLength(1);
  });
});
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `npx jest miniprogram/utils/meal.test.js`
Expected: FAIL with "Cannot find module './meal'"

- [ ] **Step 3: 实现 `meal.js`**

Create `miniprogram/utils/meal.js`:
```js
function round1(n) {
  return Math.round(n * 10) / 10;
}

function calculateTotal(items) {
  const init = { kcal: 0, protein_g: 0, fat_g: 0, carbs_g: 0 };
  const sum = items.reduce((acc, it) => ({
    kcal: acc.kcal + (it.kcal || 0),
    protein_g: acc.protein_g + (it.protein_g || 0),
    fat_g: acc.fat_g + (it.fat_g || 0),
    carbs_g: acc.carbs_g + (it.carbs_g || 0)
  }), init);
  return {
    kcal: round1(sum.kcal),
    protein_g: round1(sum.protein_g),
    fat_g: round1(sum.fat_g),
    carbs_g: round1(sum.carbs_g)
  };
}

function groupByDate(meals) {
  const map = new Map();
  for (const m of meals) {
    if (!map.has(m.date)) map.set(m.date, []);
    map.get(m.date).push(m);
  }
  // 日期字符串可直接 lexicographic 排序（YYYY-MM-DD）
  const dates = Array.from(map.keys()).sort().reverse();
  return dates.map(date => ({ date, meals: map.get(date) }));
}

module.exports = { calculateTotal, groupByDate };
```

- [ ] **Step 4: 运行测试，确认通过**

Run: `npx jest miniprogram/utils/meal.test.js`
Expected: PASS, 5 tests passed

- [ ] **Step 5: Commit**

```bash
git add miniprogram/utils/meal.js miniprogram/utils/meal.test.js
git commit -m "feat(utils): 添加餐数据工具 calculateTotal 与 groupByDate"
```

---

## Task 4：云函数 - Prompt 模板 `lib/prompt.js`

**Files:**
- Create: `cloudfunctions/recognize-food/lib/prompt.js`
- Create: `cloudfunctions/recognize-food/__tests__/prompt.test.js`

实现 `buildPrompt()` 返回固定字符串。独立成函数便于后续 prompt 调优时不动其他代码。

- [ ] **Step 1: 写失败测试**

Create `cloudfunctions/recognize-food/__tests__/prompt.test.js`:
```js
const { buildPrompt } = require('../lib/prompt');

describe('buildPrompt', () => {
  test('包含关键约束词', () => {
    const p = buildPrompt();
    expect(p).toContain('JSON');
    expect(p).toContain('weight_g');
    expect(p).toContain('kcal');
    expect(p).toContain('protein_g');
    expect(p).toContain('fat_g');
    expect(p).toContain('carbs_g');
    expect(p).toContain('name');
  });

  test('明确要求空数组场景', () => {
    expect(buildPrompt()).toMatch(/没有食物|空数组|\[\]/);
  });

  test('禁止 markdown 包裹', () => {
    expect(buildPrompt()).toMatch(/不要.*markdown|不要.*代码块|纯 JSON/i);
  });
});
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `npx jest cloudfunctions/recognize-food/__tests__/prompt.test.js`
Expected: FAIL with "Cannot find module '../lib/prompt'"

- [ ] **Step 3: 实现 `prompt.js`**

Create `cloudfunctions/recognize-food/lib/prompt.js`:
```js
const PROMPT = `识别图中所有食物，估算每种食物的克数和营养成分。

严格要求：
1. 只输出纯 JSON 数组，不要 markdown 代码块、不要任何解释文字
2. 数组每项包含字段：
   - name: 食物中文名（字符串）
   - weight_g: 估计克数（数字）
   - kcal: 卡路里（数字）
   - protein_g: 蛋白质克数（数字）
   - fat_g: 脂肪克数（数字）
   - carbs_g: 碳水化合物克数（数字）
3. 如果图中没有食物，返回空数组 []
4. 多个食物分多个项，不要合并`;

function buildPrompt() {
  return PROMPT;
}

module.exports = { buildPrompt };
```

- [ ] **Step 4: 运行测试，确认通过**

Run: `npx jest cloudfunctions/recognize-food/__tests__/prompt.test.js`
Expected: PASS, 3 tests passed

- [ ] **Step 5: Commit**

```bash
git add cloudfunctions/recognize-food/lib/prompt.js cloudfunctions/recognize-food/__tests__/prompt.test.js
git commit -m "feat(cloudfn): 添加识别 prompt 模板"
```

---

## Task 5：云函数 - JSON 解析容错 `lib/parser.js`

**Files:**
- Create: `cloudfunctions/recognize-food/lib/parser.js`
- Create: `cloudfunctions/recognize-food/__tests__/parser.test.js`

实现 `parseModelOutput(text)`：处理大模型实际输出的各种边界（直接 JSON / markdown 包裹 / 失败抛错）。

- [ ] **Step 1: 写失败测试**

Create `cloudfunctions/recognize-food/__tests__/parser.test.js`:
```js
const { parseModelOutput } = require('../lib/parser');

describe('parseModelOutput', () => {
  test('纯 JSON 数组直接解析', () => {
    const text = '[{"name":"米饭","weight_g":150,"kcal":174,"protein_g":3.6,"fat_g":0.4,"carbs_g":38}]';
    const result = parseModelOutput(text);
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe('米饭');
  });

  test('剥离 ```json 包裹', () => {
    const text = '```json\n[{"name":"鸡腿","weight_g":100,"kcal":200,"protein_g":18,"fat_g":14,"carbs_g":0}]\n```';
    const result = parseModelOutput(text);
    expect(result[0].name).toBe('鸡腿');
  });

  test('剥离不带语言标的 ``` 包裹', () => {
    const text = '```\n[{"name":"a","weight_g":1,"kcal":1,"protein_g":1,"fat_g":1,"carbs_g":1}]\n```';
    expect(parseModelOutput(text)).toHaveLength(1);
  });

  test('空数组返回空数组', () => {
    expect(parseModelOutput('[]')).toEqual([]);
  });

  test('两端空白容忍', () => {
    expect(parseModelOutput('  \n[]\n  ')).toEqual([]);
  });

  test('非法 JSON 抛错', () => {
    expect(() => parseModelOutput('not a json')).toThrow();
  });

  test('返回对象而非数组时抛错', () => {
    expect(() => parseModelOutput('{"name":"a"}')).toThrow(/数组|array/i);
  });

  test('缺失字段时抛错', () => {
    expect(() => parseModelOutput('[{"name":"a"}]')).toThrow(/字段|field/i);
  });
});
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `npx jest cloudfunctions/recognize-food/__tests__/parser.test.js`
Expected: FAIL

- [ ] **Step 3: 实现 `parser.js`**

Create `cloudfunctions/recognize-food/lib/parser.js`:
```js
const REQUIRED_FIELDS = ['name', 'weight_g', 'kcal', 'protein_g', 'fat_g', 'carbs_g'];

function stripCodeFence(text) {
  const trimmed = text.trim();
  // 匹配 ```json ... ``` 或 ``` ... ```
  const match = trimmed.match(/^```(?:json)?\s*\n?([\s\S]*?)\n?```$/);
  return match ? match[1].trim() : trimmed;
}

function validateItem(item) {
  for (const field of REQUIRED_FIELDS) {
    if (!(field in item)) {
      throw new Error(`缺少字段 ${field} (missing field)`);
    }
  }
}

function parseModelOutput(text) {
  const clean = stripCodeFence(text);
  const parsed = JSON.parse(clean);
  if (!Array.isArray(parsed)) {
    throw new Error('模型输出不是数组 (not an array)');
  }
  for (const item of parsed) {
    validateItem(item);
  }
  return parsed;
}

module.exports = { parseModelOutput };
```

- [ ] **Step 4: 运行测试，确认通过**

Run: `npx jest cloudfunctions/recognize-food/__tests__/parser.test.js`
Expected: PASS, 8 tests passed

- [ ] **Step 5: Commit**

```bash
git add cloudfunctions/recognize-food/lib/parser.js cloudfunctions/recognize-food/__tests__/parser.test.js
git commit -m "feat(cloudfn): 添加模型输出 JSON 解析与容错"
```

---

## Task 6：云函数 - DashScope 客户端 `lib/dashscope.js`

**Files:**
- Create: `cloudfunctions/recognize-food/lib/dashscope.js`
- Create: `cloudfunctions/recognize-food/__tests__/dashscope.test.js`

实现 `callDashScope({ imageBase64, prompt, apiKey, httpClient })`：返回模型输出字符串。httpClient 注入便于测试。

API 端点参考：DashScope `multimodal-generation/generation`，OpenAI 兼容模式更简单（`POST /compatible-mode/v1/chat/completions`）。

- [ ] **Step 1: 写失败测试**

Create `cloudfunctions/recognize-food/__tests__/dashscope.test.js`:
```js
const { callDashScope } = require('../lib/dashscope');

describe('callDashScope', () => {
  test('正确构造请求并返回模型输出', async () => {
    let captured;
    const httpClient = {
      post: async (url, body, config) => {
        captured = { url, body, config };
        return {
          data: {
            choices: [{ message: { content: '[]' } }]
          }
        };
      }
    };

    const result = await callDashScope({
      imageBase64: 'iVBORw0KGgo=',
      prompt: 'test prompt',
      apiKey: 'sk-test',
      httpClient
    });

    expect(result).toBe('[]');
    expect(captured.url).toMatch(/dashscope.aliyuncs.com/);
    expect(captured.config.headers.Authorization).toBe('Bearer sk-test');
    expect(captured.body.model).toBe('qwen-vl-plus');
    const userMsg = captured.body.messages.find(m => m.role === 'user');
    expect(userMsg.content).toEqual(expect.arrayContaining([
      expect.objectContaining({ type: 'text', text: 'test prompt' }),
      expect.objectContaining({ type: 'image_url' })
    ]));
  });

  test('HTTP 错误抛出', async () => {
    const httpClient = {
      post: async () => { throw new Error('Network error'); }
    };
    await expect(callDashScope({
      imageBase64: 'x', prompt: 'p', apiKey: 'k', httpClient
    })).rejects.toThrow();
  });

  test('响应结构缺失 choices 抛错', async () => {
    const httpClient = {
      post: async () => ({ data: {} })
    };
    await expect(callDashScope({
      imageBase64: 'x', prompt: 'p', apiKey: 'k', httpClient
    })).rejects.toThrow(/响应|response/i);
  });
});
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `npx jest cloudfunctions/recognize-food/__tests__/dashscope.test.js`
Expected: FAIL

- [ ] **Step 3: 实现 `dashscope.js`**

Create `cloudfunctions/recognize-food/lib/dashscope.js`:
```js
const ENDPOINT = 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions';

async function callDashScope({ imageBase64, prompt, apiKey, httpClient }) {
  const body = {
    model: 'qwen-vl-plus',
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: prompt },
          { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${imageBase64}` } }
        ]
      }
    ]
  };

  const response = await httpClient.post(ENDPOINT, body, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    timeout: 50000
  });

  const content = response?.data?.choices?.[0]?.message?.content;
  if (typeof content !== 'string') {
    throw new Error('DashScope 响应结构异常 (invalid response shape)');
  }
  return content;
}

module.exports = { callDashScope };
```

- [ ] **Step 4: 运行测试，确认通过**

Run: `npx jest cloudfunctions/recognize-food/__tests__/dashscope.test.js`
Expected: PASS, 3 tests passed

- [ ] **Step 5: Commit**

```bash
git add cloudfunctions/recognize-food/lib/dashscope.js cloudfunctions/recognize-food/__tests__/dashscope.test.js
git commit -m "feat(cloudfn): 添加 DashScope API 客户端"
```

---

## Task 7：云函数 - 每日限流 `lib/ratelimit.js`

**Files:**
- Create: `cloudfunctions/recognize-food/lib/ratelimit.js`
- Create: `cloudfunctions/recognize-food/__tests__/ratelimit.test.js`

实现 `hasReachedDailyLimit({ db, openid, date, limit })`：查询 `meals` 集合中当天该用户已写入条数，>= limit 返回 true。

db 注入便于测试。默认 limit = 50（spec §6.2 步骤 0）。

- [ ] **Step 1: 写失败测试**

Create `cloudfunctions/recognize-food/__tests__/ratelimit.test.js`:
```js
const { hasReachedDailyLimit } = require('../lib/ratelimit');

function makeMockDb(countResult) {
  const calls = [];
  const collection = {
    where: (cond) => {
      calls.push({ where: cond });
      return collection;
    },
    count: async () => ({ total: countResult })
  };
  return {
    db: { collection: (name) => { calls.push({ collection: name }); return collection; } },
    calls
  };
}

describe('hasReachedDailyLimit', () => {
  test('当日条数 < 限额返回 false', async () => {
    const { db } = makeMockDb(10);
    const result = await hasReachedDailyLimit({
      db, openid: 'user1', date: '2026-05-27', limit: 50
    });
    expect(result).toBe(false);
  });

  test('当日条数 = 限额返回 true', async () => {
    const { db } = makeMockDb(50);
    const result = await hasReachedDailyLimit({
      db, openid: 'user1', date: '2026-05-27', limit: 50
    });
    expect(result).toBe(true);
  });

  test('当日条数 > 限额返回 true', async () => {
    const { db } = makeMockDb(51);
    expect(await hasReachedDailyLimit({
      db, openid: 'u', date: '2026-05-27', limit: 50
    })).toBe(true);
  });

  test('查询正确的集合和条件', async () => {
    const { db, calls } = makeMockDb(0);
    await hasReachedDailyLimit({
      db, openid: 'user1', date: '2026-05-27', limit: 50
    });
    expect(calls[0]).toEqual({ collection: 'meals' });
    expect(calls[1].where).toEqual({ _openid: 'user1', date: '2026-05-27' });
  });
});
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `npx jest cloudfunctions/recognize-food/__tests__/ratelimit.test.js`
Expected: FAIL

- [ ] **Step 3: 实现 `ratelimit.js`**

Create `cloudfunctions/recognize-food/lib/ratelimit.js`:
```js
async function hasReachedDailyLimit({ db, openid, date, limit }) {
  const { total } = await db.collection('meals')
    .where({ _openid: openid, date })
    .count();
  return total >= limit;
}

module.exports = { hasReachedDailyLimit };
```

- [ ] **Step 4: 运行测试，确认通过**

Run: `npx jest cloudfunctions/recognize-food/__tests__/ratelimit.test.js`
Expected: PASS, 4 tests passed

- [ ] **Step 5: Commit**

```bash
git add cloudfunctions/recognize-food/lib/ratelimit.js cloudfunctions/recognize-food/__tests__/ratelimit.test.js
git commit -m "feat(cloudfn): 添加每用户每日限流检查"
```

---

## Task 8：云函数 - 主流程 `index.js` 与 `package.json`

**Files:**
- Create: `cloudfunctions/recognize-food/package.json`
- Create: `cloudfunctions/recognize-food/index.js`

编排：限流 → 下载图 → 调模型 → 解析 → 求和 → 写库。错误处理按 spec §6.3 错误矩阵。

注：`index.js` 是薄编排层，依赖 `wx-server-sdk`（云开发环境注入），无自动测试，靠端到端人工验收（Task 14）。

- [ ] **Step 1: 创建云函数 `package.json`**

Create `cloudfunctions/recognize-food/package.json`:
```json
{
  "name": "recognize-food",
  "version": "1.0.0",
  "description": "识别食物并保存到 meals 集合",
  "main": "index.js",
  "dependencies": {
    "wx-server-sdk": "~2.6.3",
    "axios": "^1.6.0"
  }
}
```

- [ ] **Step 2: 在云函数目录安装依赖**

Run:
```bash
cd cloudfunctions/recognize-food && npm install && cd ../..
```
Expected: 创建 `cloudfunctions/recognize-food/node_modules/`

- [ ] **Step 3: 实现 `index.js`**

Create `cloudfunctions/recognize-food/index.js`:
```js
const cloud = require('wx-server-sdk');
const axios = require('axios');

const { buildPrompt } = require('./lib/prompt');
const { parseModelOutput } = require('./lib/parser');
const { callDashScope } = require('./lib/dashscope');
const { hasReachedDailyLimit } = require('./lib/ratelimit');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const DAILY_LIMIT = 50;

function round1(n) { return Math.round(n * 10) / 10; }

function calculateTotal(items) {
  const sum = items.reduce((a, it) => ({
    kcal: a.kcal + (it.kcal || 0),
    protein_g: a.protein_g + (it.protein_g || 0),
    fat_g: a.fat_g + (it.fat_g || 0),
    carbs_g: a.carbs_g + (it.carbs_g || 0)
  }), { kcal: 0, protein_g: 0, fat_g: 0, carbs_g: 0 });
  return {
    kcal: round1(sum.kcal),
    protein_g: round1(sum.protein_g),
    fat_g: round1(sum.fat_g),
    carbs_g: round1(sum.carbs_g)
  };
}

function getLocalDateString(date = new Date()) {
  const bj = new Date(date.getTime() + 8 * 3600 * 1000);
  return bj.toISOString().slice(0, 10);
}

async function deleteImageQuietly(fileID) {
  try { await cloud.deleteFile({ fileList: [fileID] }); } catch (_) {}
}

exports.main = async (event) => {
  const { fileID } = event;
  const { OPENID } = cloud.getWXContext();
  const db = cloud.database();
  const date = getLocalDateString();
  const apiKey = process.env.DASHSCOPE_API_KEY;

  if (!apiKey) {
    return { success: false, error: '服务未配置 API Key' };
  }
  if (!fileID) {
    return { success: false, error: '缺少 fileID' };
  }

  // 0. 限流
  try {
    if (await hasReachedDailyLimit({ db, openid: OPENID, date, limit: DAILY_LIMIT })) {
      await deleteImageQuietly(fileID);
      return { success: false, error: '今日识别次数已达上限' };
    }
  } catch (e) {
    console.error('ratelimit check failed', e);
    // 限流查询失败不阻塞流程，仅记录
  }

  // 1. 下载图片
  let imageBase64;
  try {
    const res = await cloud.downloadFile({ fileID });
    imageBase64 = res.fileContent.toString('base64');
  } catch (e) {
    console.error('downloadFile failed', e);
    return { success: false, error: '图片读取失败' };
  }

  // 2. 调用模型（含 1 次重试解析失败）
  let items;
  let lastErr;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const raw = await callDashScope({
        imageBase64,
        prompt: buildPrompt(),
        apiKey,
        httpClient: axios
      });
      items = parseModelOutput(raw);
      break;
    } catch (e) {
      lastErr = e;
      console.error(`attempt ${attempt} failed`, e.message);
      if (attempt === 1) {
        const isParseErr = /JSON|字段|数组|missing|field/i.test(e.message);
        await deleteImageQuietly(fileID);
        return {
          success: false,
          error: isParseErr ? '识别结果异常，请重试' : '识别服务不可用'
        };
      }
    }
  }

  // 3. 空数组：不入库
  if (items.length === 0) {
    await deleteImageQuietly(fileID);
    return { success: false, error: '未识别到食物' };
  }

  // 4. 求和 + 写库
  const total = calculateTotal(items);
  try {
    const { _id } = await db.collection('meals').add({
      data: {
        date,
        createdAt: new Date(),
        imageFileID: fileID,
        items,
        total
      }
    });
    return { success: true, mealId: _id, total };
  } catch (e) {
    console.error('db insert failed', e);
    await deleteImageQuietly(fileID);
    return { success: false, error: '保存失败' };
  }
};
```

- [ ] **Step 4: 静态检查**

Run: `node -c cloudfunctions/recognize-food/index.js`
Expected: 无语法错误（无输出）

- [ ] **Step 5: 在 `.gitignore` 追加云函数 node_modules**

Edit `.gitignore`, 在 Node 段下追加：
```
cloudfunctions/**/node_modules/
```

- [ ] **Step 6: Commit**

```bash
git add cloudfunctions/recognize-food/package.json cloudfunctions/recognize-food/index.js .gitignore
git commit -m "feat(cloudfn): 添加 recognize-food 主流程编排"
```

---

## Task 9：小程序入口 + 全局配置 + 项目配置

**Files:**
- Create: `miniprogram/app.js`
- Create: `miniprogram/app.json`
- Create: `miniprogram/app.wxss`
- Create: `miniprogram/sitemap.json`
- Create: `project.config.json` (项目根)

⚠️ **前置：** 工程师必须已经在微信公众平台拿到 AppID。下方 `<YOUR_APPID>` 与 `<YOUR_CLOUD_ENV_ID>` 在 commit 前替换。

- [ ] **Step 1: 创建 `miniprogram/app.js`**

```js
App({
  onLaunch() {
    if (!wx.cloud) {
      console.error('当前微信基础库不支持云开发，请升级到 2.2.3+');
      return;
    }
    wx.cloud.init({
      env: '<YOUR_CLOUD_ENV_ID>',
      traceUser: true
    });
  }
});
```

- [ ] **Step 2: 创建 `miniprogram/app.json`**

```json
{
  "pages": [
    "pages/capture/capture",
    "pages/today/today",
    "pages/history/history",
    "pages/detail/detail"
  ],
  "window": {
    "navigationBarBackgroundColor": "#ffffff",
    "navigationBarTitleText": "卡路里",
    "navigationBarTextStyle": "black",
    "backgroundColor": "#f5f5f5"
  },
  "tabBar": {
    "color": "#999",
    "selectedColor": "#07c160",
    "backgroundColor": "#ffffff",
    "list": [
      {
        "pagePath": "pages/capture/capture",
        "text": "拍照",
        "iconPath": "images/tab_capture.png",
        "selectedIconPath": "images/tab_capture_active.png"
      },
      {
        "pagePath": "pages/today/today",
        "text": "今日",
        "iconPath": "images/tab_today.png",
        "selectedIconPath": "images/tab_today_active.png"
      },
      {
        "pagePath": "pages/history/history",
        "text": "历史",
        "iconPath": "images/tab_history.png",
        "selectedIconPath": "images/tab_history_active.png"
      }
    ]
  },
  "style": "v2",
  "sitemapLocation": "sitemap.json"
}
```

- [ ] **Step 3: 创建 `miniprogram/app.wxss`**

```css
page {
  background: #f5f5f5;
  font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif;
  color: #222;
}
```

- [ ] **Step 4: 创建 `miniprogram/sitemap.json`**

```json
{
  "rules": [{
    "action": "disallow",
    "page": "*"
  }]
}
```

（个人自用工具不希望被搜索）

- [ ] **Step 5: 创建项目根 `project.config.json`**

```json
{
  "miniprogramRoot": "miniprogram/",
  "cloudfunctionRoot": "cloudfunctions/",
  "appid": "<YOUR_APPID>",
  "projectname": "calorie",
  "description": "拍照识别卡路里",
  "compileType": "miniprogram",
  "setting": {
    "es6": true,
    "enhance": true,
    "postcss": true,
    "minified": true,
    "newFeature": true,
    "useCompilerPlugins": false
  },
  "libVersion": "2.20.0",
  "cloudfunctionTemplateRoot": ""
}
```

- [ ] **Step 6: tabBar 图标占位**

由于 PNG 资源需要设计/下载，先放占位说明：

Create `miniprogram/images/README.md`:
```markdown
需要 6 个 PNG 图标（建议 81x81px，PNG 透明背景）：
- tab_capture.png / tab_capture_active.png — 拍照
- tab_today.png / tab_today_active.png — 日历/统计
- tab_history.png / tab_history_active.png — 列表

可从 iconpark.oceanengine.com / iconfont.cn 下载，普通态用灰色 #999999，激活态用 #07c160。

放置到本目录后，可在微信开发者工具中预览验证 tabBar 显示。
```

- [ ] **Step 7: Commit**

```bash
git add miniprogram/app.js miniprogram/app.json miniprogram/app.wxss miniprogram/sitemap.json miniprogram/images/README.md project.config.json
git commit -m "feat: 添加小程序入口、全局配置、tabBar"
```

⚠️ **提醒工程师：** commit 前把 `app.js` 里的 `<YOUR_CLOUD_ENV_ID>` 和 `project.config.json` 里的 `<YOUR_APPID>` 替换为真实值。如果不想把 AppID 入仓库，可把 `project.config.json` 改名为 `project.private.config.json`（已在 .gitignore 排除）。

---

## Task 10：拍照页 `pages/capture/`

**Files:** 4 个文件 `capture.{js,wxml,wxss,json}`

功能：大按钮拍照 → 上传到云存储 → 调云函数 → toast 反馈 + 刷新最近 3 条预览。

- [ ] **Step 1: 创建 `capture.json`**

```json
{
  "navigationBarTitleText": "拍照识别"
}
```

- [ ] **Step 2: 创建 `capture.wxml`**

```xml
<view class="container">
  <view class="hero">
    <button class="capture-btn" bindtap="onCapture" disabled="{{loading}}">
      <text wx:if="{{!loading}}">📷  拍照识别</text>
      <text wx:else>识别中...</text>
    </button>
    <view class="hint">拍下你刚吃的，自动估算热量与营养</view>
  </view>

  <view class="recent" wx:if="{{recent.length > 0}}">
    <view class="recent-title">最近记录</view>
    <view class="recent-list">
      <view
        class="recent-card"
        wx:for="{{recent}}"
        wx:key="_id"
        bindtap="onTapMeal"
        data-id="{{item._id}}">
        <image class="recent-img" src="{{item.imageFileID}}" mode="aspectFill"/>
        <view class="recent-info">
          <view class="recent-kcal">{{item.total.kcal}} kcal</view>
          <view class="recent-time">{{item._displayTime}}</view>
        </view>
      </view>
    </view>
  </view>
</view>
```

- [ ] **Step 3: 创建 `capture.wxss`**

```css
.container { padding: 40rpx 32rpx; }

.hero { padding: 80rpx 0 60rpx; text-align: center; }

.capture-btn {
  width: 400rpx;
  height: 400rpx;
  border-radius: 50%;
  background: #07c160;
  color: #fff;
  font-size: 40rpx;
  font-weight: 500;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  box-shadow: 0 8rpx 24rpx rgba(7,193,96,0.3);
}
.capture-btn[disabled] { background: #999; box-shadow: none; }
.capture-btn::after { border: none; }

.hint { margin-top: 40rpx; color: #888; font-size: 26rpx; }

.recent { margin-top: 60rpx; }
.recent-title { font-size: 28rpx; color: #666; margin-bottom: 20rpx; }
.recent-list { display: flex; flex-direction: column; gap: 16rpx; }

.recent-card {
  display: flex;
  background: #fff;
  border-radius: 16rpx;
  overflow: hidden;
  padding: 16rpx;
}
.recent-img { width: 120rpx; height: 120rpx; border-radius: 8rpx; }
.recent-info { margin-left: 20rpx; display: flex; flex-direction: column; justify-content: center; }
.recent-kcal { font-size: 32rpx; font-weight: 500; color: #222; }
.recent-time { font-size: 24rpx; color: #999; margin-top: 8rpx; }
```

- [ ] **Step 4: 创建 `capture.js`**

```js
const db = wx.cloud.database();

function formatTime(date) {
  const d = new Date(date);
  const h = String(d.getHours()).padStart(2, '0');
  const m = String(d.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

Page({
  data: {
    loading: false,
    recent: []
  },

  onShow() {
    this.loadRecent();
  },

  async loadRecent() {
    try {
      const { data } = await db.collection('meals')
        .orderBy('createdAt', 'desc')
        .limit(3)
        .get();
      const recent = data.map(m => ({
        ...m,
        _displayTime: formatTime(m.createdAt)
      }));
      this.setData({ recent });
    } catch (e) {
      console.error('loadRecent', e);
    }
  },

  async onCapture() {
    if (this.data.loading) return;
    let fileID;
    try {
      const choice = await wx.chooseMedia({
        count: 1,
        mediaType: ['image'],
        sourceType: ['camera', 'album'],
        sizeType: ['compressed']
      });
      const localPath = choice.tempFiles[0].tempFilePath;

      this.setData({ loading: true });
      wx.showLoading({ title: '上传中...', mask: true });

      const upload = await wx.cloud.uploadFile({
        cloudPath: `food/${Date.now()}-${Math.random().toString(36).slice(2,8)}.jpg`,
        filePath: localPath
      });
      fileID = upload.fileID;

      wx.showLoading({ title: '识别中...', mask: true });
      const { result } = await wx.cloud.callFunction({
        name: 'recognize-food',
        data: { fileID }
      });

      wx.hideLoading();
      if (result.success) {
        wx.showToast({ title: `已记录 ${result.total.kcal} kcal`, icon: 'success' });
        this.loadRecent();
      } else {
        wx.showToast({ title: result.error || '识别失败', icon: 'none' });
      }
    } catch (e) {
      wx.hideLoading();
      if (e?.errMsg?.includes('cancel')) return;
      console.error('onCapture', e);
      wx.showToast({ title: '出错了，请重试', icon: 'none' });
    } finally {
      this.setData({ loading: false });
    }
  },

  onTapMeal(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: `/pages/detail/detail?id=${id}` });
  }
});
```

- [ ] **Step 5: Commit**

```bash
git add miniprogram/pages/capture/
git commit -m "feat(page): 添加拍照页（拍照/上传/调云函数/最近记录）"
```

- [ ] **Step 6: 人工验收（需开发者工具 + 部署云函数）**

在开发者工具里：
1. 部署云函数 `recognize-food`（右键 cloudfunctions/recognize-food → 上传并部署：云端安装依赖）
2. 在云函数控制台配置：
   - 环境变量 `DASHSCOPE_API_KEY = <从 dashscope.aliyun.com 拿到的 key>`
   - **超时时间 60 秒**（默认 20s 对 VL 模型不够）
   - **内存 256 MB**
3. 创建 meals 集合并设置权限"仅创建者可读写"
4. 创建索引：`_openid + date`（升序）、`_openid + createdAt`（降序）
5. 预览二维码扫码或真机调试，点拍照按钮
6. ✅ 应该能拍照、看到 loading、toast 显示 "已记录 XXX kcal"
7. ✅ 拍完后底部最近列表应出现该条

---

## Task 11：今日页 `pages/today/`

**Files:** 4 个 `today.{js,wxml,wxss,json}`

功能：顶部显示今日总热量大字 + 蛋白/脂肪/碳水卡片 + 今日各餐列表。

- [ ] **Step 1: 创建 `today.json`**

```json
{
  "navigationBarTitleText": "今日",
  "enablePullDownRefresh": true
}
```

- [ ] **Step 2: 创建 `today.wxml`**

```xml
<view class="container">
  <view class="summary">
    <view class="kcal-big">{{total.kcal}}</view>
    <view class="kcal-label">kcal 今日总摄入</view>
    <view class="macros">
      <view class="macro">
        <view class="macro-val">{{total.protein_g}}g</view>
        <view class="macro-label">蛋白质</view>
      </view>
      <view class="macro">
        <view class="macro-val">{{total.fat_g}}g</view>
        <view class="macro-label">脂肪</view>
      </view>
      <view class="macro">
        <view class="macro-val">{{total.carbs_g}}g</view>
        <view class="macro-label">碳水</view>
      </view>
    </view>
  </view>

  <view class="meals" wx:if="{{meals.length > 0}}">
    <view
      class="meal-card"
      wx:for="{{meals}}"
      wx:key="_id"
      bindtap="onTapMeal"
      data-id="{{item._id}}">
      <image class="meal-img" src="{{item.imageFileID}}" mode="aspectFill"/>
      <view class="meal-body">
        <view class="meal-items">{{item._namesJoined}}</view>
        <view class="meal-meta">
          <text class="meal-time">{{item._displayTime}}</text>
          <text class="meal-kcal">{{item.total.kcal}} kcal</text>
        </view>
      </view>
    </view>
  </view>
  <view class="empty" wx:else>今天还没记录</view>
</view>
```

- [ ] **Step 3: 创建 `today.wxss`**

```css
.container { padding: 32rpx; }

.summary {
  background: #07c160;
  color: #fff;
  border-radius: 24rpx;
  padding: 60rpx 40rpx;
  text-align: center;
  margin-bottom: 32rpx;
}
.kcal-big { font-size: 96rpx; font-weight: 600; line-height: 1; }
.kcal-label { font-size: 26rpx; opacity: 0.9; margin-top: 12rpx; }
.macros {
  display: flex;
  justify-content: space-around;
  margin-top: 48rpx;
  border-top: 1rpx solid rgba(255,255,255,0.3);
  padding-top: 32rpx;
}
.macro-val { font-size: 36rpx; font-weight: 500; }
.macro-label { font-size: 24rpx; opacity: 0.85; margin-top: 8rpx; }

.meals { display: flex; flex-direction: column; gap: 20rpx; }
.meal-card {
  display: flex;
  background: #fff;
  border-radius: 16rpx;
  overflow: hidden;
  padding: 20rpx;
}
.meal-img { width: 140rpx; height: 140rpx; border-radius: 12rpx; flex-shrink: 0; }
.meal-body { margin-left: 24rpx; flex: 1; display: flex; flex-direction: column; justify-content: space-between; }
.meal-items { font-size: 28rpx; color: #333; line-height: 1.4; }
.meal-meta { display: flex; justify-content: space-between; align-items: center; }
.meal-time { font-size: 24rpx; color: #999; }
.meal-kcal { font-size: 32rpx; color: #07c160; font-weight: 500; }

.empty {
  text-align: center;
  color: #999;
  padding: 120rpx 0;
  font-size: 28rpx;
}
```

- [ ] **Step 4: 创建 `today.js`**

```js
const db = wx.cloud.database();
const { getLocalDateString } = require('../../utils/date.js');
const { calculateTotal } = require('../../utils/meal.js');

function formatTime(date) {
  const d = new Date(date);
  return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
}

Page({
  data: {
    total: { kcal: 0, protein_g: 0, fat_g: 0, carbs_g: 0 },
    meals: []
  },

  onShow() {
    this.load();
  },

  async onPullDownRefresh() {
    await this.load();
    wx.stopPullDownRefresh();
  },

  async load() {
    const today = getLocalDateString();
    try {
      const { data } = await db.collection('meals')
        .where({ date: today })
        .orderBy('createdAt', 'asc')
        .get();

      const meals = data.map(m => ({
        ...m,
        _displayTime: formatTime(m.createdAt),
        _namesJoined: m.items.map(it => it.name).join(' · ')
      }));

      // 用所有 items 求总，而不是各 meal.total 求和（避免累积舍入误差）
      const allItems = data.flatMap(m => m.items);
      const total = calculateTotal(allItems);

      this.setData({ meals, total });
    } catch (e) {
      console.error('today.load', e);
    }
  },

  onTapMeal(e) {
    wx.navigateTo({ url: `/pages/detail/detail?id=${e.currentTarget.dataset.id}` });
  }
});
```

- [ ] **Step 5: Commit**

```bash
git add miniprogram/pages/today/
git commit -m "feat(page): 添加今日页（总热量+宏量素+餐列表）"
```

- [ ] **Step 6: 人工验收**

在开发者工具/真机：
- ✅ 切到"今日" Tab，能看到拍照页刚记的那条
- ✅ 总热量正确累加
- ✅ 下拉刷新工作
- ✅ 点餐卡片能跳转到详情页（详情页此时空，Task 13 后再验证完整跳转）

---

## Task 12：历史页 `pages/history/`

**Files:** 4 个 `history.{js,wxml,wxss,json}`

功能：按日期分组的列表，触底加载更早 50 条。

- [ ] **Step 1: 创建 `history.json`**

```json
{
  "navigationBarTitleText": "历史",
  "onReachBottomDistance": 50
}
```

- [ ] **Step 2: 创建 `history.wxml`**

```xml
<view class="container">
  <block wx:if="{{groups.length > 0}}">
    <view class="day-group" wx:for="{{groups}}" wx:key="date" wx:for-item="group">
      <view class="day-header">
        <text class="day-label">{{group._label}}</text>
        <text class="day-kcal">{{group._totalKcal}} kcal</text>
      </view>
      <view class="day-meals">
        <view
          class="meal-card"
          wx:for="{{group.meals}}"
          wx:for-item="meal"
          wx:key="_id"
          bindtap="onTapMeal"
          data-id="{{meal._id}}">
          <image class="meal-img" src="{{meal.imageFileID}}" mode="aspectFill"/>
          <view class="meal-body">
            <view class="meal-items">{{meal._namesJoined}}</view>
            <view class="meal-meta">
              <text class="meal-time">{{meal._displayTime}}</text>
              <text class="meal-kcal">{{meal.total.kcal}} kcal</text>
            </view>
          </view>
        </view>
      </view>
    </view>
    <view class="loading-more" wx:if="{{loadingMore}}">加载中...</view>
    <view class="no-more" wx:if="{{noMore}}">没有更早的记录了</view>
  </block>
  <view class="empty" wx:else>还没有任何记录</view>
</view>
```

- [ ] **Step 3: 创建 `history.wxss`**

```css
.container { padding: 32rpx; }

.day-group { margin-bottom: 40rpx; }
.day-header {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: 16rpx;
  padding: 0 8rpx;
}
.day-label { font-size: 30rpx; font-weight: 500; color: #333; }
.day-kcal { font-size: 26rpx; color: #07c160; }

.day-meals { display: flex; flex-direction: column; gap: 16rpx; }
.meal-card {
  display: flex;
  background: #fff;
  border-radius: 16rpx;
  overflow: hidden;
  padding: 20rpx;
}
.meal-img { width: 120rpx; height: 120rpx; border-radius: 12rpx; flex-shrink: 0; }
.meal-body { margin-left: 20rpx; flex: 1; display: flex; flex-direction: column; justify-content: space-between; }
.meal-items { font-size: 26rpx; color: #333; line-height: 1.4; }
.meal-meta { display: flex; justify-content: space-between; }
.meal-time { font-size: 22rpx; color: #999; }
.meal-kcal { font-size: 28rpx; color: #07c160; font-weight: 500; }

.loading-more, .no-more {
  text-align: center;
  color: #999;
  font-size: 24rpx;
  padding: 24rpx 0;
}
.empty {
  text-align: center;
  color: #999;
  padding: 200rpx 0;
  font-size: 28rpx;
}
```

- [ ] **Step 4: 创建 `history.js`**

```js
const db = wx.cloud.database();
const { groupByDate, calculateTotal } = require('../../utils/meal.js');
const { getLocalDateString } = require('../../utils/date.js');

const PAGE_SIZE = 50;

function formatTime(date) {
  const d = new Date(date);
  return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
}

function dayLabel(dateStr) {
  const today = getLocalDateString();
  if (dateStr === today) return '今天';
  // 计算昨天
  const yesterday = new Date(Date.now() - 86400000);
  if (getLocalDateString(yesterday) === dateStr) return '昨天';
  return dateStr;
}

function decorateMeals(rawMeals) {
  return rawMeals.map(m => ({
    ...m,
    _displayTime: formatTime(m.createdAt),
    _namesJoined: m.items.map(it => it.name).join(' · ')
  }));
}

function decorateGroups(groups) {
  return groups.map(g => ({
    ...g,
    _label: dayLabel(g.date),
    _totalKcal: calculateTotal(g.meals.flatMap(m => m.items)).kcal
  }));
}

Page({
  data: {
    groups: [],
    oldestCreatedAt: null,
    loadingMore: false,
    noMore: false,
    allMeals: []
  },

  onShow() {
    this.reset();
    this.loadMore();
  },

  reset() {
    this.setData({ groups: [], oldestCreatedAt: null, noMore: false, allMeals: [] });
  },

  async onReachBottom() {
    if (this.data.loadingMore || this.data.noMore) return;
    await this.loadMore();
  },

  async loadMore() {
    this.setData({ loadingMore: true });
    try {
      const _ = db.command;
      const query = this.data.oldestCreatedAt
        ? { createdAt: _.lt(this.data.oldestCreatedAt) }
        : {};
      const { data } = await db.collection('meals')
        .where(query)
        .orderBy('createdAt', 'desc')
        .limit(PAGE_SIZE)
        .get();

      if (data.length === 0) {
        this.setData({ noMore: true, loadingMore: false });
        return;
      }

      const merged = this.data.allMeals.concat(decorateMeals(data));
      const groups = decorateGroups(groupByDate(merged));
      const oldest = data[data.length - 1].createdAt;
      this.setData({
        allMeals: merged,
        groups,
        oldestCreatedAt: oldest,
        loadingMore: false,
        noMore: data.length < PAGE_SIZE
      });
    } catch (e) {
      console.error('history.loadMore', e);
      this.setData({ loadingMore: false });
    }
  },

  onTapMeal(e) {
    wx.navigateTo({ url: `/pages/detail/detail?id=${e.currentTarget.dataset.id}` });
  }
});
```

- [ ] **Step 5: Commit**

```bash
git add miniprogram/pages/history/
git commit -m "feat(page): 添加历史页（日期分组+触底加载）"
```

- [ ] **Step 6: 人工验收**

- ✅ 切到"历史" Tab，能看到所有已记录的餐
- ✅ 今天的餐显示在"今天"组下
- ✅ 多拍几条不同日期数据（可手动改云数据库 createdAt 测试昨天/前天分组）
- ✅ 如果记录超过 50 条，滚动到底部能加载更早

---

## Task 13：详情页 `pages/detail/` + 删除

**Files:** 4 个 `detail.{js,wxml,wxss,json}`

功能：展示一餐的大图 + 食物列表 + 合计 + 右上角删除按钮（二次确认）。

- [ ] **Step 1: 创建 `detail.json`**

```json
{
  "navigationBarTitleText": "餐详情"
}
```

- [ ] **Step 2: 创建 `detail.wxml`**

```xml
<view class="container" wx:if="{{meal}}">
  <image class="hero-img" src="{{meal.imageFileID}}" mode="widthFix" bindtap="onPreviewImage"/>

  <view class="card">
    <view class="card-title">食物明细</view>
    <view class="item" wx:for="{{meal.items}}" wx:key="index">
      <view class="item-header">
        <text class="item-name">{{item.name}}</text>
        <text class="item-kcal">{{item.kcal}} kcal</text>
      </view>
      <view class="item-detail">
        <text>{{item.weight_g}}g</text>
        <text>蛋白 {{item.protein_g}}g</text>
        <text>脂肪 {{item.fat_g}}g</text>
        <text>碳水 {{item.carbs_g}}g</text>
      </view>
    </view>
  </view>

  <view class="total-card">
    <view class="total-row"><text>总热量</text><text class="total-kcal">{{meal.total.kcal}} kcal</text></view>
    <view class="total-row sub"><text>蛋白质</text><text>{{meal.total.protein_g}}g</text></view>
    <view class="total-row sub"><text>脂肪</text><text>{{meal.total.fat_g}}g</text></view>
    <view class="total-row sub"><text>碳水化合物</text><text>{{meal.total.carbs_g}}g</text></view>
  </view>

  <button class="delete-btn" bindtap="onDelete">删除这条记录</button>
</view>
<view class="loading" wx:else>加载中...</view>
```

- [ ] **Step 3: 创建 `detail.wxss`**

```css
.container { padding-bottom: 60rpx; }

.hero-img { width: 100%; display: block; }

.card, .total-card {
  background: #fff;
  margin: 24rpx 32rpx 0;
  border-radius: 16rpx;
  padding: 32rpx;
}

.card-title { font-size: 28rpx; color: #666; margin-bottom: 24rpx; }

.item { padding: 20rpx 0; border-bottom: 1rpx solid #f0f0f0; }
.item:last-child { border-bottom: none; }
.item-header { display: flex; justify-content: space-between; align-items: baseline; }
.item-name { font-size: 32rpx; color: #222; font-weight: 500; }
.item-kcal { font-size: 28rpx; color: #07c160; font-weight: 500; }
.item-detail {
  display: flex;
  gap: 24rpx;
  font-size: 24rpx;
  color: #888;
  margin-top: 12rpx;
  flex-wrap: wrap;
}

.total-row { display: flex; justify-content: space-between; padding: 12rpx 0; font-size: 30rpx; color: #333; }
.total-row.sub { font-size: 26rpx; color: #777; }
.total-kcal { color: #07c160; font-weight: 600; font-size: 36rpx; }

.delete-btn {
  margin: 60rpx 32rpx 0;
  background: transparent;
  color: #e64340;
  font-size: 28rpx;
  border: 1rpx solid #e64340;
  border-radius: 12rpx;
}
.delete-btn::after { border: none; }

.loading { text-align: center; padding: 200rpx 0; color: #999; }
```

- [ ] **Step 4: 创建 `detail.js`**

```js
const db = wx.cloud.database();

Page({
  data: { meal: null },

  onLoad(query) {
    this.mealId = query.id;
    this.load();
  },

  async load() {
    try {
      const { data } = await db.collection('meals').doc(this.mealId).get();
      this.setData({ meal: data });
    } catch (e) {
      console.error('detail.load', e);
      wx.showToast({ title: '记录不存在', icon: 'none' });
      setTimeout(() => wx.navigateBack(), 1000);
    }
  },

  onPreviewImage() {
    if (!this.data.meal) return;
    wx.previewImage({ urls: [this.data.meal.imageFileID] });
  },

  async onDelete() {
    const confirm = await new Promise(resolve =>
      wx.showModal({
        title: '确认删除',
        content: '删除后无法恢复',
        confirmColor: '#e64340',
        success: r => resolve(r.confirm)
      })
    );
    if (!confirm) return;

    wx.showLoading({ title: '删除中...', mask: true });
    try {
      const fileID = this.data.meal.imageFileID;
      await db.collection('meals').doc(this.mealId).remove();
      // 图片删除失败不阻塞返回
      try { await wx.cloud.deleteFile({ fileList: [fileID] }); } catch (_) {}
      wx.hideLoading();
      wx.showToast({ title: '已删除', icon: 'success' });
      setTimeout(() => wx.navigateBack(), 600);
    } catch (e) {
      wx.hideLoading();
      console.error('delete', e);
      wx.showToast({ title: '删除失败', icon: 'none' });
    }
  }
});
```

- [ ] **Step 5: Commit**

```bash
git add miniprogram/pages/detail/
git commit -m "feat(page): 添加餐详情页与删除功能"
```

- [ ] **Step 6: 人工验收**

- ✅ 从今日页/历史页/拍照页点任意一条 → 进入详情
- ✅ 大图、食物列表、合计正确显示
- ✅ 点大图能预览（双指放大）
- ✅ 点删除 → 弹二次确认 → 确认后返回上一页
- ✅ 删除后回到今日页/历史页，该记录消失，今日总和正确减少
- ✅ 在云存储控制台确认对应图片已被删除

---

## Task 14：上线前检查 + 体验者分发

**Files:** 无（人工操作 checklist）

- [ ] **Step 1: DashScope 控制台设置消费上限告警**

进入 [dashscope.aliyun.com](https://dashscope.aliyun.com) → 费用管理 → 设置月度消费上限（建议 50 元，超过自动停服）。

- [ ] **Step 2: 验证云数据库权限**

云开发控制台 → 数据库 → meals 集合 → 权限设置：
- 选择 "仅创建者可读写"

- [ ] **Step 3: 创建数据库索引**

云开发控制台 → 数据库 → meals → 索引管理：
- 复合索引 1：`_openid` 升 + `date` 升
- 复合索引 2：`_openid` 升 + `createdAt` 降

- [ ] **Step 4: 完整功能验证（spec §12 验收清单）**

逐条验证：
- [ ] 真机拍一张含 2-3 种食物的照片，10 秒内看到识别结果 toast
- [ ] 识别完的记录立即出现在"今日"页，总热量正确累加
- [ ] 历史页能按日期分组显示，今天的记录在"今天"组下
- [ ] 详情页能展示图片和所有食物项
- [ ] 删除一条记录后，今日总热量正确减少，云存储图片同步删除
- [ ] 连续拍 5 张不同照片，无明显错误，应用不崩溃
- [ ] 关闭网络后拍照，能看到明确错误提示（不静默失败）
- [ ] 用另一个体验者微信号登录，**只能看到自己的记录**，看不到作者的数据
- [ ] 同一用户当日识别 50 次后，第 51 次能看到"今日识别次数已达上限"提示

- [ ] **Step 5: 添加体验者**

[mp.weixin.qq.com](https://mp.weixin.qq.com) → 管理 → 成员管理 → 体验成员：
- 添加好友的微信号（≤20 个）

- [ ] **Step 6: 上传体验版**

开发者工具 → 右上角"上传"按钮 → 填版本号 1.0.0 + 备注 → 上传后在 mp 后台"版本管理"看到体验版。

- [ ] **Step 7: 分享给体验者**

mp 后台 → 版本管理 → 体验版 → 生成体验版二维码或分享链接 → 发给体验者。

- [ ] **Step 8: 跑完整测试用例后 Commit 一个 release 标记**

```bash
git tag -a v1.0.0 -m "首次发布体验版"
git commit --allow-empty -m "release: v1.0.0 体验版上线"
```

---

## 完成标准

- 所有 14 个 task 的 checkbox 已勾选
- `npm test` 全部通过（覆盖 prompt / parser / dashscope / ratelimit / date / meal 共 6 个模块）
- Task 14 的 9 条验收用例全部通过
- 至少 1 个体验者实际试用后无明显问题
