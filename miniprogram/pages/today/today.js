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
