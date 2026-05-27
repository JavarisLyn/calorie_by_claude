const cloud = require('wx-server-sdk');
const axios = require('axios');

const { buildPrompt } = require('./lib/prompt');
const { parseModelOutput } = require('./lib/parser');
const { callDashScope } = require('./lib/dashscope');
const { hasReachedDailyLimit } = require('./lib/ratelimit');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const DAILY_LIMIT = 50;

function round1(n) { return Math.round(n * 10) / 10; }

function calculateTotal(items) {
  const sum = items.reduce((a, it) => ({
    kcal: a.kcal + (it.kcal || 0),
    protein_g: a.protein_g + (it.protein_g || 0),
    fat_g: a.fat_g + (it.fat_g || 0),
    carbs_g: a.carbs_g + (it.carbs_g || 0)
  }), { kcal: 0, protein_g: 0, fat_g: 0, carbs_g: 0 });
  return {
    kcal: round1(sum.kcal),
    protein_g: round1(sum.protein_g),
    fat_g: round1(sum.fat_g),
    carbs_g: round1(sum.carbs_g)
  };
}

function getLocalDateString(date = new Date()) {
  const bj = new Date(date.getTime() + 8 * 3600 * 1000);
  return bj.toISOString().slice(0, 10);
}

async function deleteImageQuietly(fileID) {
  try { await cloud.deleteFile({ fileList: [fileID] }); } catch (_) {}
}

exports.main = async (event) => {
  const { fileID } = event;
  const { OPENID } = cloud.getWXContext();
  const db = cloud.database();
  const date = getLocalDateString();
  const apiKey = process.env.DASHSCOPE_API_KEY;

  if (!apiKey) {
    return { success: false, error: '服务未配置 API Key' };
  }
  if (!fileID) {
    return { success: false, error: '缺少 fileID' };
  }

  // 0. 限流
  try {
    if (await hasReachedDailyLimit({ db, openid: OPENID, date, limit: DAILY_LIMIT })) {
      await deleteImageQuietly(fileID);
      return { success: false, error: '今日识别次数已达上限' };
    }
  } catch (e) {
    console.error('ratelimit check failed', e);
    // 限流查询失败不阻塞流程，仅记录
  }

  // 1. 下载图片
  let imageBase64;
  try {
    const res = await cloud.downloadFile({ fileID });
    imageBase64 = res.fileContent.toString('base64');
  } catch (e) {
    console.error('downloadFile failed', e);
    return { success: false, error: '图片读取失败' };
  }

  // 2. 调用模型（含 1 次重试解析失败）
  let items;
  let lastErr;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const raw = await callDashScope({
        imageBase64,
        prompt: buildPrompt(),
        apiKey,
        httpClient: axios
      });
      items = parseModelOutput(raw);
      break;
    } catch (e) {
      lastErr = e;
      console.error(`attempt ${attempt} failed`, e.message);
      if (attempt === 1) {
        const isParseErr = /JSON|字段|数组|missing|field|对象|object/i.test(e.message);
        await deleteImageQuietly(fileID);
        return {
          success: false,
          error: isParseErr ? '识别结果异常，请重试' : '识别服务不可用'
        };
      }
    }
  }

  // 3. 空数组：不入库
  if (items.length === 0) {
    await deleteImageQuietly(fileID);
    return { success: false, error: '未识别到食物' };
  }

  // 4. 求和 + 写库
  const total = calculateTotal(items);
  try {
    const { _id } = await db.collection('meals').add({
      data: {
        date,
        createdAt: new Date(),
        imageFileID: fileID,
        items,
        total
      }
    });
    return { success: true, mealId: _id, total };
  } catch (e) {
    console.error('db insert failed', e);
    await deleteImageQuietly(fileID);
    return { success: false, error: '保存失败' };
  }
};
