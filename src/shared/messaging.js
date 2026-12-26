// GitHub Notes — 扩展页与 background 消息
(function () {
  const shared = globalThis.GitHubNotesShared;
  const ACTIONS = shared.constants.ACTIONS;

  shared.messaging = {
    ACTIONS,

    async sendToBackground(action, payload = {}) {
      const request = { action, ...payload };
      return chrome.runtime.sendMessage(request);
    }
  };
})();