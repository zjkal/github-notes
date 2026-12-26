// GitHub Notes — 用户自定义 CSS 注入
class CustomCssInjector {
  constructor() {
    this.styleElementId = 'github-notes-user-style';
    this.settingsKey = GitHubNotesShared.constants.SETTINGS_KEY;
    this.boundStorageListener = this.handleStorageChange.bind(this);
    this.initStarted = false;
  }

  applyCustomCss(cssText) {
    const normalized = typeof cssText === 'string' ? cssText.trim() : '';
    const existing = document.getElementById(this.styleElementId);

    if (!normalized) {
      if (existing) {
        existing.remove();
      }
      return;
    }

    let styleEl = existing;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = this.styleElementId;
      styleEl.setAttribute('data-github-notes-injected', 'user-css');
      (document.head || document.documentElement).appendChild(styleEl);
    }
    styleEl.textContent = normalized;
  }

  async refreshFromStorage() {
    try {
      const settings = await GitHubNotesShared.settingsStore.getSettings();
      this.applyCustomCss(settings.customCss);
    } catch (error) {
      console.error('GitHub Notes: 应用自定义 CSS 失败', error);
    }
  }

  handleStorageChange(changes, namespace) {
    if (namespace !== 'local' || !changes[this.settingsKey]) {
      return;
    }

    const nextSettings = changes[this.settingsKey].newValue || {};
    const prevSettings = changes[this.settingsKey].oldValue || {};
    if (nextSettings.customCss === prevSettings.customCss) {
      return;
    }

    this.applyCustomCss(nextSettings.customCss);
  }

  init() {
    if (this.initStarted) {
      return;
    }
    this.initStarted = true;
    void this.refreshFromStorage();
    chrome.storage.onChanged.addListener(this.boundStorageListener);
  }
}