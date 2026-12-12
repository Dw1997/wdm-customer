const app = getApp();

const CONTACT_PHONE = '13330143106';
const CONTACT_ADDRESS = '江西省赣州市章贡区华东城2号仓库';

const TITLES = {
  terms: '用户服务协议',
  privacy: '隐私政策'
};

Page({
  data: {
    fontClass: 'font-large',
    type: 'privacy',
    title: '隐私政策',
    updatedAt: '2026年12月11日',
    contactPhone: CONTACT_PHONE,
    contactAddress: CONTACT_ADDRESS
  },

  onLoad(options) {
    const type = options && options.type === 'terms' ? 'terms' : 'privacy';
    this.setData({ type, title: TITLES[type] });
    wx.setNavigationBarTitle({ title: TITLES[type] });
  },

  onShow() {
    this.setData({ fontClass: app.globalData.fontClass });
    wx.setNavigationBarTitle({ title: this.data.title });
  },

  callShop() {
    wx.makePhoneCall({ phoneNumber: this.data.contactPhone });
  }
});
