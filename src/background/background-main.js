// GitHub Notes — Background Service Worker 主逻辑
(function () {
  const shared = globalThis.GitHubNotesShared;
  const { constants, settingsStore, messageHandlers } = shared;
  const METADATA_KEY = constants.METADATA_KEY;
  const SETTINGS_KEY = constants.SETTINGS_KEY;

  class GitHubNotesBackground {
    constructor() {
      this.currentVersion = chrome.runtime.getManifest().version;
      messageHandlers.attach(this);
      this.init();
    }

    init() {
      chrome.runtime.onInstalled.addListener((details) => {
        this.handleInstalled(details);
      });

      chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
        this.handleMessage(request, sender, sendResponse);
        return true;
      });

      chrome.storage.onChanged.addListener((changes, namespace) => {
        this.handleStorageChanged(changes, namespace);
      });

      chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
        this.handleTabUpdated(tabId, changeInfo, tab);
      });

      this.applyPanelBehaviorFromSettings();
    }

    async handleInstalled(details) {
      console.log('GitHub Notes: 插件已安装', details);

      if (details.reason === 'install') {
        await this.initializePlugin();
        chrome.runtime.openOptionsPage();
      } else if (details.reason === 'update') {
        await this.handlePluginUpdate(details.previousVersion);
      }
    }

    async initializePlugin() {
      try {
        const defaultSettings = { ...settingsStore.DEFAULT_SETTINGS };

        const metadata = {
          version: this.currentVersion,
          installDate: new Date().toISOString(),
          totalNotes: 0,
          lastBackup: null
        };

        await chrome.storage.local.set({
          [SETTINGS_KEY]: defaultSettings,
          [METADATA_KEY]: metadata
        });

        console.log('GitHub Notes: 插件初始化完成');
      } catch (error) {
        console.error('GitHub Notes: 插件初始化失败', error);
      }
    }

    async handlePluginUpdate(previousVersion) {
      try {
        console.log(`GitHub Notes: 插件从 ${previousVersion} 更新到 ${this.currentVersion}`);

        const result = await chrome.storage.local.get([METADATA_KEY]);
        const metadata = result[METADATA_KEY] || {};

        metadata.version = this.currentVersion;
        metadata.lastUpdate = new Date().toISOString();

        await chrome.storage.local.set({ [METADATA_KEY]: metadata });

        await this.migrateData(previousVersion);
      } catch (error) {
        console.error('GitHub Notes: 插件更新处理失败', error);
      }
    }

    async migrateData(fromVersion) {
      console.log(`GitHub Notes: 数据迁移完成 (从 ${fromVersion})`);
    }

    async handleMessage(request, sender, sendResponse) {
      const response = await messageHandlers.dispatch(request);
      sendResponse(response);
    }

    async applyPanelBehaviorFromSettings() {
      try {
        const settings = await settingsStore.getSettings();
        await this.applySidePanelBehavior(settings.openInSidePanel === true);
      } catch (error) {
        console.error('GitHub Notes: 同步侧边栏行为失败', error);
      }
    }

    async applySidePanelBehavior(enabled) {
      if (!chrome.sidePanel?.setPanelBehavior) {
        return;
      }

      try {
        await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: enabled });

        if (chrome.action?.setPopup) {
          await chrome.action.setPopup({
            popup: enabled ? '' : 'pages/popup.html'
          });
        }
      } catch (error) {
        console.error('GitHub Notes: 应用侧边栏行为失败', error);
      }
    }

    handleStorageChanged(changes, namespace) {
      if (namespace === 'local') {
        console.log('GitHub Notes: 存储数据已变化', Object.keys(changes));

        if (changes[SETTINGS_KEY]) {
          const settings = changes[SETTINGS_KEY].newValue || {};
          this.applySidePanelBehavior(settings.openInSidePanel === true);
        }
      }
    }

    handleTabUpdated(tabId, changeInfo, tab) {
      if (changeInfo.status === 'complete' && tab.url && tab.url.includes('github.com')) {
        console.log('GitHub Notes: GitHub页面已加载', tab.url);
      }
    }
  }

  globalThis.GitHubNotesBackground = GitHubNotesBackground;
})();