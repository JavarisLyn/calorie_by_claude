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

  test('数组元素非对象时抛错', () => {
    expect(() => parseModelOutput('[null]')).toThrow(/数组|对象|array|object/i);
  });
});
