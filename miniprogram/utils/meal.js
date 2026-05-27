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
