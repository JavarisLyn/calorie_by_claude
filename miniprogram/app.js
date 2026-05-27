App({
  onLaunch() {
    if (!wx.cloud) {
      console.error('当前微信基础库不支持云开发，请升级到 2.2.3+');
      return;
    }
    wx.cloud.init({
      env: 'cloud1-d8gt9rehzd0d22e26',
      traceUser: true
    });
  }
});
