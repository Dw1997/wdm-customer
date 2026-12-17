/**
 * 接口环境配置（按微信 envVersion 自动切换）
 */
const BASE_URLS = {
  develop: 'http://127.0.0.1:9020/api/v1',
  trial: 'https://sitwdm.dwhhh.cn/api/v1',
  release: 'https://wdm.dwhhh.cn/api/v1'
};

function isDevtools() {
  try {
    const info = (wx.getDeviceInfo && wx.getDeviceInfo())
      || (wx.getSystemInfoSync && wx.getSystemInfoSync());
    return Boolean(info && info.platform === 'devtools');
  } catch (e) {
    return false;
  }
}

function getBaseUrl() {
  try {
    const info = wx.getAccountInfoSync();
    const env = info && info.miniProgram && info.miniProgram.envVersion;
    if (env === 'release') return BASE_URLS.release;
    if (env === 'trial') return BASE_URLS.trial;
    if (env === 'develop') return isDevtools() ? BASE_URLS.develop : BASE_URLS.trial;
    return BASE_URLS.release;
  } catch (e) {
    return BASE_URLS.release;
  }
}

module.exports = {
  getBaseUrl
};
