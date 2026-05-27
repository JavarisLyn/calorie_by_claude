const { hasReachedDailyLimit } = require('../lib/ratelimit');

function makeMockDb(countResult) {
  const calls = [];
  const collection = {
    where: (cond) => {
      calls.push({ where: cond });
      return collection;
    },
    count: async () => ({ total: countResult })
  };
  return {
    db: { collection: (name) => { calls.push({ collection: name }); return collection; } },
    calls
  };
}

describe('hasReachedDailyLimit', () => {
  test('当日条数 < 限额返回 false', async () => {
    const { db } = makeMockDb(10);
    const result = await hasReachedDailyLimit({
      db, openid: 'user1', date: '2026-05-27', limit: 50
    });
    expect(result).toBe(false);
  });

  test('当日条数 = 限额返回 true', async () => {
    const { db } = makeMockDb(50);
    const result = await hasReachedDailyLimit({
      db, openid: 'user1', date: '2026-05-27', limit: 50
    });
    expect(result).toBe(true);
  });

  test('当日条数 > 限额返回 true', async () => {
    const { db } = makeMockDb(51);
    expect(await hasReachedDailyLimit({
      db, openid: 'u', date: '2026-05-27', limit: 50
    })).toBe(true);
  });

  test('查询正确的集合和条件', async () => {
    const { db, calls } = makeMockDb(0);
    await hasReachedDailyLimit({
      db, openid: 'user1', date: '2026-05-27', limit: 50
    });
    expect(calls[0]).toEqual({ collection: 'meals' });
    expect(calls[1].where).toEqual({ _openid: 'user1', date: '2026-05-27' });
  });
});
