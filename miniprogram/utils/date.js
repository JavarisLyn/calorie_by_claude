function getLocalDateString(date = new Date()) {
  // 转东八区：UTC 时间 + 8h，然后取 ISO 字符串前 10 位
  const beijing = new Date(date.getTime() + 8 * 3600 * 1000);
  return beijing.toISOString().slice(0, 10);
}

module.exports = { getLocalDateString };
