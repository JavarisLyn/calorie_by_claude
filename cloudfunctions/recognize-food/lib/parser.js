const REQUIRED_FIELDS = ['name', 'weight_g', 'kcal', 'protein_g', 'fat_g', 'carbs_g'];

function stripCodeFence(text) {
  const trimmed = text.trim();
  // 匹配 ```json ... ``` 或 ``` ... ```
  const match = trimmed.match(/^```(?:json)?\s*\n?([\s\S]*?)\n?```$/);
  return match ? match[1].trim() : trimmed;
}

function validateItem(item) {
  if (item === null || typeof item !== 'object') {
    throw new Error('数组元素非对象 (array item is not an object)');
  }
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
