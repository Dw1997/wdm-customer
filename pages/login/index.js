const app = getApp();
const { wechatLogin, wechatBindPhone, customerPasswordLogin } = require('../../services/shop');
const { setTokens, getAccessToken, isManualLogout } = require('../../utils/request');

const AGREE_TIP = '请先阅读并勾选同意《用户服务协议》与《隐私政策》';

function wxLoginCode() {
  return new Promise((resolve) => {
    wx.login({
      success: (res) => resolve((res && res.code) || ''),
      fail: () => resolve('')
    });
  });
}

Page({
  data: {
    fontClass: 'font-large',
    agreed: false,
    loginMode: 'phone',
    accountPhone: '',
    accountPassword: '',
    hasReferral: false,
    submitting: false,
    blockReason: '',
    contactPhone: '13330143106'
  },

  async onShow() {
    const ref = app.getValidReferral();
    this.setData({
      fontClass: app.globalData.fontClass,
      hasReferral: !!(ref && (ref.sales_code || ref.share_code))
    });
    if (!getAccessToken() && !isManualLogout()) {
      await this.trySilentWechatLogin();
    }
  },

  async trySilentWechatLogin() {
    const code = await wxLoginCode();
    if (!code) return;
    try {
      const res = await wechatLogin({ code });
      if (res && !res.need_bind_phone && res.access_token) {
        setTokens(res.access_token, res.refresh_token);
        if (res.customer) app.globalData.customer = res.customer;
        this.navigateAfterLogin();
      }
    } catch (err) {
      if (err && err.code === 'customer_login_disabled') {
        const salesPhone = err.details && err.details.sales_phone;
        this.setData({
          blockReason: err.message || '您的账号已被限制登录，请联系业务员核实。',
          contactPhone: salesPhone || this.data.contactPhone
        });
      }
    }
  },

  toggleAgree() {
    this.setData({ agreed: !this.data.agreed });
  },

  onRequireAgree() {
    wx.showToast({ title: AGREE_TIP, icon: 'none', duration: 2500 });
  },

  openLegal(e) {
    const type = e.currentTarget.dataset.type === 'terms' ? 'terms' : 'privacy';
    wx.navigateTo({ url: '/pages/legal/index?type=' + type });
  },

  switchLoginMode() {
    if (this.data.submitting) return;
    this.setData({
      loginMode: this.data.loginMode === 'phone' ? 'password' : 'phone'
    });
  },

  onPhoneInput(e) {
    this.setData({ accountPhone: e.detail.value });
  },

  onPasswordInput(e) {
    this.setData({ accountPassword: e.detail.value });
  },

  applyLoginResult(res) {
    if (!res) return;
    if (res.access_token) {
      setTokens(res.access_token, res.refresh_token);
    }
    if (res.customer) {
      app.globalData.customer = res.customer;
      if (res.customer.status === 'login_disabled') {
        this.setData({
          blockReason: res.customer.reject_reason || '您的账号已被限制登录，请联系业务员核实。',
          contactPhone: res.customer.sales_phone || this.data.contactPhone
        });
        return;
      }
    }
    app.clearReferral();
    wx.showToast({ title: '登录成功', icon: 'success' });
    setTimeout(() => {
      this.navigateAfterLogin();
    }, 600);
  },

  navigateAfterLogin() {
    const pages = getCurrentPages();
    if (pages.length > 1) {
      wx.navigateBack({ delta: 1 });
    } else {
      wx.switchTab({ url: '/pages/category/index' });
    }
  },

  async onGetPhoneNumber(e) {
    if (this.data.submitting) return;
    if (!this.data.agreed) {
      this.onRequireAgree();
      return;
    }

    if (!e.detail || !e.detail.code) {
      wx.showToast({ title: '已取消手机号授权', icon: 'none' });
      return;
    }

    this.setData({ submitting: true });
    try {
      const loginCode = await wxLoginCode();
      if (!loginCode) {
        wx.showToast({ title: '获取登录凭证失败，请重试', icon: 'none' });
        return;
      }
      const ref = app.getValidReferral() || {};
      const res = await wechatBindPhone({
        code: loginCode,
        phone_code: e.detail.code,
        sales_code: ref.sales_code || undefined,
        share_code: ref.share_code || undefined
      });
      this.applyLoginResult(res);
    } catch (err) {
      if (err && err.code === 'phone_bound_other_wechat') {
        this.setData({
          blockReason: '该手机号已绑定其他账号，请联系专属业务员为您解绑后重新登录。'
        });
      } else if (err && err.code === 'customer_login_disabled') {
        const salesPhone = err.details && err.details.sales_phone;
        this.setData({
          blockReason: err.message || '您的账号已被限制登录，请联系业务员核实。',
          contactPhone: salesPhone || this.data.contactPhone
        });
      }
    } finally {
      this.setData({ submitting: false });
    }
  },

  async onPasswordLogin() {
    if (this.data.submitting) return;
    if (!this.data.agreed) {
      this.onRequireAgree();
      return;
    }
    const phone = (this.data.accountPhone || '').trim();
    const password = this.data.accountPassword || '';
    if (!/^1\d{10}$/.test(phone)) {
      wx.showToast({ title: '请输入正确的手机号', icon: 'none' });
      return;
    }
    if (!password) {
      wx.showToast({ title: '请输入登录密码', icon: 'none' });
      return;
    }

    this.setData({ submitting: true });
    try {
      const res = await customerPasswordLogin({ phone, password });
      this.applyLoginResult(res);
    } catch (err) {
      if (err && err.code === 'customer_login_disabled') {
        const salesPhone = err.details && err.details.sales_phone;
        this.setData({
          blockReason: err.message || '您的账号已被限制登录，请联系业务员核实。',
          contactPhone: salesPhone || this.data.contactPhone
        });
      }
    } finally {
      this.setData({ submitting: false });
    }
  },

  onSkip() {
    wx.switchTab({ url: '/pages/category/index' });
  },

  callShop() {
    wx.makePhoneCall({ phoneNumber: this.data.contactPhone });
  }
});
