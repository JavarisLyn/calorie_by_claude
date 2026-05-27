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
