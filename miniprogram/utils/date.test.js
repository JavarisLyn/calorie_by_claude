const { getLocalDateString } = require('./date');

describe('getLocalDateString', () => {
  test('UTC 当天下午对应北京当天晚上', () => {
    // UTC 2026-05-27 15:30 = 北京 2026-05-27 23:30
    const d = new Date(Date.UTC(2026, 4, 27, 15, 30, 0));
    expect(getLocalDateString(d)).toBe('2026-05-27');
  });

  test('UTC 当天晚上对应北京次日凌晨', () => {
    // UTC 2026-05-27 17:00 = 北京 2026-05-28 01:00
    const d = new Date(Date.UTC(2026, 4, 27, 17, 0, 0));
    expect(getLocalDateString(d)).toBe('2026-05-28');
  });

  test('不传参时使用当前时间', () => {
    const result = getLocalDateString();
    expect(result).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  test('月份补零', () => {
    const d = new Date(Date.UTC(2026, 0, 5, 0, 0, 0)); // 北京 2026-01-05 08:00
    expect(getLocalDateString(d)).toBe('2026-01-05');
  });
});
