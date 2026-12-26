// GitHub Notes — 插件设置
(function () {
  const shared = globalThis.GitHubNotesShared;
  const SETTINGS_KEY = shared.constants.SETTINGS_KEY;

  const DEFAULT_SETTINGS = {
    enableNotifications: true,
    openInSidePanel: false,
    customCss: ''
  };

  const VALID_SETTING_KEYS = ['enableNotifications', 'openInSidePanel', 'customCss'];

  shared.settingsStore = {
    DEFAULT_SETTINGS,
    VALID_SETTING_KEYS,

    async getSettings() {
      try {
        const result = await chrome.storage.local.get([SETTINGS_KEY]);
        return result[SETTINGS_KEY] || {};
      } catch (error) {
        console.error('GitHub Notes: 获取设置失败', error);
        return {};
      }
    },

    async updateSettings(newSettings) {
      const currentSettings = await this.getSettings();
      const mergedSettings = { ...currentSettings, ...newSettings };
      await chrome.storage.local.set({ [SETTINGS_KEY]: mergedSettings });
      return mergedSettings;
    },

    pickValidSettingsForImport(settings) {
      const validSettingsToImport = {};

      VALID_SETTING_KEYS.forEach((key) => {
        if (settings && settings[key] !== undefined) {
          validSettingsToImport[key] = settings[key];
        }
      });

      return validSettingsToImport;
    }
  };
})();