// 弹窗底部的「反馈问题」：只在用户点击并提交时才把填写的内容发到 prompt2app.cn
import P2AFeedback from './p2a-feedback.js';

const version = chrome.runtime.getManifest().version;
document.getElementById('ver').textContent = `v${version}`;
document.getElementById('feedbackBtn').addEventListener('click', () => {
  P2AFeedback.open({ app: '100night', version, lang: chrome.i18n.getMessage('lang') || 'en', theme: 'dark' });
});
