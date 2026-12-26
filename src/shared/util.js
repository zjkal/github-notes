// GitHub Notes — 通用工具
(function () {
  const shared = globalThis.GitHubNotesShared;

  shared.util = {
    silenceConsoleInProduction() {
      if ('update_url' in chrome.runtime.getManifest()) {
        console.log = () => {};
        console.info = () => {};
        console.debug = () => {};
      }
    },

    escapeHtml(text) {
      const div = document.createElement('div');
      div.textContent = text;
      return div.innerHTML;
    },

    formatDate(dateString, emptyValue = '') {
      if (!dateString) {
        return emptyValue;
      }

      try {
        return new Date(dateString).toLocaleString();
      } catch (error) {
        return dateString;
      }
    }
  };
})();