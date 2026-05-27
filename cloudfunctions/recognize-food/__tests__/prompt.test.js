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
