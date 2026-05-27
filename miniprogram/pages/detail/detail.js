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
