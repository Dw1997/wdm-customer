/**
 * 接口环境配置（按微信 envVersion 自动切换）
 */
const BASE_URLS = {
  develop: 'http://192.168.100.171:9020/api/v1',
  trial: 'https://sitwdm.dwhhh.cn/api/v1',
  release: 'https://wdm.dwhhh.cn/api/v1'
};

function getBaseUrl() {
  try {
    const info = wx.getAccountInfoSync();
    const env = info && info.miniProgram && info.miniProgram.envVersion;
    return BASE_URLS[env] || BASE_URLS.develop;
  } catch (e) {
    return BASE_URLS.develop;
  }
}

module.exports = {
  getBaseUrl
};
