async function hasReachedDailyLimit({ db, openid, date, limit }) {
  const { total } = await db.collection('meals')
    .where({ _openid: openid, date })
    .count();
  return total >= limit;
}

module.exports = { hasReachedDailyLimit };
