const { createWxPayPrepay, createWxPayCheckout, getWxPayStatus } = require('../services/shop');
const { generateIdempotencyKey } = require('./step');

function getFreshWxLoginCode() {
  return new Promise((resolve) => {
    if (typeof wx.login !== 'function') {
      console.warn('[wxpay] wx.login not supported');
      resolve('');
      return;
    }
    wx.login({
      success: (res) => resolve((res && res.code) || ''),
      fail: (err) => {
        console.warn('[wxpay] wx.login fail:', err);
        resolve('');
      }
    });
  });
}

function requestWechatPayment(payParams) {
  return new Promise((resolve, reject) => {
    if (typeof wx.requestCommonPayment !== 'function') {
      const err = new Error('当前微信版本过低，请升级微信后重试');
      err.errMsg = '当前微信版本过低，请升级微信后重试';
      reject(err);
      return;
    }
    wx.requestCommonPayment({
      mode: payParams.mode || 'retail_pay_goods',
      signData: payParams.signData,
      paySig: payParams.paySig,
      signature: payParams.signature,
      success: resolve,
      fail: reject
    });
  });
}

function isPaymentCancelled(err) {
  return (
    ((err && err.errMsg) || '').toLowerCase().includes('cancel') ||
    Number(err && err.errCode) === -2
  );
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function pollPayResult(outTradeNo, maxAttempts = 6) {
  for (let i = 0; i < maxAttempts; i += 1) {
    const st = await getWxPayStatus(outTradeNo);
    if (st && st.status === 'paid') {
      return st;
    }
    if (st && (st.status === 'closed' || st.status === 'failed')) {
      return st;
    }
    if (i < maxAttempts - 1) {
      await sleep(1000);
    }
  }
  return getWxPayStatus(outTradeNo);
}

/**
 * 统一发起微信小程序支付（支持单单或勾选多单合并支付）
 * @param {number[]} orderIds
 * @returns {Promise<{paid: boolean, cancelled?: boolean, status?: object}>}
 */
async function payOrders(orderIds) {
  const ids = (orderIds || []).map((id) => Number(id)).filter((id) => id > 0);
  if (!ids.length) {
    wx.showToast({ title: '请选择待支付订单', icon: 'none' });
    return { paid: false, cancelled: true };
  }

  wx.showLoading({ title: '正在发起支付...', mask: true });
  let prepay = null;
  try {
    const wxCode = await getFreshWxLoginCode();
    prepay = await createWxPayPrepay(ids, generateIdempotencyKey(), wxCode);
  } finally {
    wx.hideLoading();
  }

  if (!prepay || !prepay.out_trade_no) {
    return { paid: false };
  }

  // 正式微信小程序支付
  try {
    await requestWechatPayment(prepay.pay_params);
  } catch (err) {
    console.error('[wxpay] requestCommonPayment fail:', err);
    if (isPaymentCancelled(err)) {
      wx.showToast({ title: '已取消支付，可在订单列表继续付款', icon: 'none', duration: 2400 });
      return { paid: false, cancelled: true };
    }
    wx.showToast({ title: '调起微信支付失败，请重试', icon: 'none' });
    return { paid: false };
  }

  wx.showLoading({ title: '正在确认支付结果...', mask: true });
  try {
    const status = await pollPayResult(prepay.out_trade_no);
    if (status && status.status === 'paid') {
      wx.showToast({ title: '支付成功', icon: 'success' });
      return { paid: true, status };
    }
    wx.showToast({ title: '支付处理中，请稍后刷新查看', icon: 'none', duration: 2400 });
    return { paid: false, status };
  } finally {
    wx.hideLoading();
  }
}

/**
 * 确认订单页「立即微信支付」：先付款后建单
 * @param {object} payload 与 POST /shop/orders 相同的下单请求体
 * @param {string} idempotencyKey
 * @returns {Promise<{paid: boolean, cancelled?: boolean, pending?: boolean, status?: object}>}
 */
async function payCheckout(payload, idempotencyKey) {
  wx.showLoading({ title: '正在发起支付...', mask: true });
  let prepay = null;
  try {
    const wxCode = await getFreshWxLoginCode();
    prepay = await createWxPayCheckout(payload, idempotencyKey || generateIdempotencyKey(), wxCode);
  } finally {
    wx.hideLoading();
  }

  if (!prepay || !prepay.out_trade_no) {
    return { paid: false };
  }

  try {
    await requestWechatPayment(prepay.pay_params);
  } catch (err) {
    console.error('[wxpay] checkout requestCommonPayment fail:', err);
    if (isPaymentCancelled(err)) {
      return { paid: false, cancelled: true };
    }
    wx.showToast({ title: '调起微信支付失败，请重试', icon: 'none' });
    return { paid: false };
  }

  wx.showLoading({ title: '正在确认支付结果...', mask: true });
  try {
    const status = await pollPayResult(prepay.out_trade_no);
    if (status && status.status === 'paid') {
      return { paid: true, status };
    }
    return { paid: false, pending: true, status };
  } finally {
    wx.hideLoading();
  }
}

module.exports = {
  payOrders,
  payCheckout
};
