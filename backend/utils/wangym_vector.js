// 姓名：王一鸣 | 学号：24002060518 | 时间：2026-11-26 | 大模型：DeepSeek-V4.1-Flash
// 轻量本地向量：中文二元组 + 英文单词哈希到 256 维，L2 归一化，用于余弦检索
const WANGYM_DIM = 256;

function wangymVectorize(wangymText) {
  const wangymVector = new Array(WANGYM_DIM).fill(0);
  const wangymClean = String(wangymText || '').toLowerCase().replace(/[^\u4e00-\u9fa5a-z0-9]+/g, ' ');

  for (const wangymWord of wangymClean.split(' ')) {
    if (!wangymWord) continue;
    const wangymTokens = [];
    if (/^[a-z0-9]+$/.test(wangymWord)) {
      if (wangymWord.length > 1) wangymTokens.push(wangymWord);
    } else {
      for (let wangymIndex = 0; wangymIndex < wangymWord.length - 1; wangymIndex++) {
        wangymTokens.push(wangymWord.slice(wangymIndex, wangymIndex + 2));
      }
    }
    for (const wangymToken of wangymTokens) {
      let wangymHash = 2166136261;
      for (let wangymPos = 0; wangymPos < wangymToken.length; wangymPos++) {
        wangymHash ^= wangymToken.charCodeAt(wangymPos);
        wangymHash = Math.imul(wangymHash, 16777619);
      }
      wangymVector[Math.abs(wangymHash) % WANGYM_DIM] += 1;
    }
  }

  let wangymNorm = 0;
  for (const wangymValue of wangymVector) {
    wangymNorm += wangymValue * wangymValue;
  }
  wangymNorm = Math.sqrt(wangymNorm) || 1;
  return wangymVector.map((wangymValue) => Number((wangymValue / wangymNorm).toFixed(5)));
}

function wangymCosine(wangymA, wangymB) {
  if (!Array.isArray(wangymA) || !Array.isArray(wangymB)) return 0;
  const wangymLength = Math.min(wangymA.length, wangymB.length);
  let wangymDot = 0;
  for (let wangymIndex = 0; wangymIndex < wangymLength; wangymIndex++) {
    wangymDot += wangymA[wangymIndex] * wangymB[wangymIndex];
  }
  return wangymDot;
}

module.exports = { wangymVectorize, wangymCosine };
