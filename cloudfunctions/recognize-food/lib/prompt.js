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
