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
