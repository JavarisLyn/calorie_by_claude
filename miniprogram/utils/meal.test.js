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
