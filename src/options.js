// GitHub Repository Notes - Options Script
// 选项页面的交互逻辑和设置管理功能

const { util, notesStore, settingsStore, messaging, constants } = GitHubNotesShared;
const { ACTIONS, CUSTOM_CSS_MAX_LENGTH } = constants;

const PANEL_IDS = ['general', 'appearance', 'data', 'about'];
const DEFAULT_PANEL_ID = 'general';
const SOURCE_REPOSITORY_URL = 'https://github.com/zjkal/github-notes#readme';

util.silenceConsoleInProduction();

class GitHubNotesOptions {
  constructor() {
    this.settings = {};
    this.overview = {
      totalNotes: 0,
      latestUpdate: null,
      metadata: {}
    };
    this.activePanelId = DEFAULT_PANEL_ID;
    this.init();
  }

  // 初始化选项页面
  async init() {
    try {
      I18n.initPageText();
      this.bindEventListeners();
      await this.loadSettings();
      await this.loadOverview();
      this.displayVersion();
      this.switchPanel(this.parsePanelFromHash(), { updateHash: false });
    } catch (error) {
      console.error('GitHub Notes Options: 初始化失败', error);
      this.showNotification(t('error'), 'error');
    }
  }

  // 绑定事件监听器
  bindEventListeners() {
    const exportAllBtn = document.getElementById('exportAllBtn');
    if (exportAllBtn) {
      exportAllBtn.addEventListener('click', () => this.exportAllNotes());
    }

    const importBtn = document.getElementById('importBtn');
    if (importBtn) {
      importBtn.addEventListener('click', () => this.importNotes());
    }

    const importFile = document.getElementById('importFile');
    if (importFile) {
      importFile.addEventListener('change', (e) => this.handleFileImport(e));
    }

    const saveSettingsBtn = document.getElementById('saveSettingsBtn');
    if (saveSettingsBtn) {
      saveSettingsBtn.addEventListener('click', () => this.saveAllSettings());
    }

    const resetSettingsBtn = document.getElementById('resetSettingsBtn');
    if (resetSettingsBtn) {
      resetSettingsBtn.addEventListener('click', () => this.resetSettings());
    }

    const saveAppearanceBtn = document.getElementById('saveAppearanceBtn');
    if (saveAppearanceBtn) {
      saveAppearanceBtn.addEventListener('click', () => this.saveAllSettings());
    }

    const resetCustomCssBtn = document.getElementById('resetCustomCssBtn');
    if (resetCustomCssBtn) {
      resetCustomCssBtn.addEventListener('click', () => this.resetCustomCss());
    }

    const customCssField = document.getElementById('customCss');
    if (customCssField) {
      customCssField.addEventListener('input', () => this.updateCustomCssCharCount());
    }

    const openSourceRepoBtn = document.getElementById('openSourceRepoBtn');
    if (openSourceRepoBtn) {
      openSourceRepoBtn.addEventListener('click', () => this.openSourceRepository());
    }

    const settingsNav = document.getElementById('settingsNav');
    if (settingsNav) {
      settingsNav.addEventListener('click', (event) => {
        const navButton = event.target.closest('[data-panel-target]');
        if (!navButton || !settingsNav.contains(navButton)) {
          return;
        }
        const panelId = navButton.getAttribute('data-panel-target');
        if (panelId) {
          this.switchPanel(panelId);
        }
      });
    }

    window.addEventListener('hashchange', () => {
      this.switchPanel(this.parsePanelFromHash(), { updateHash: false });
    });
  }

  parsePanelFromHash() {
    const rawHash = window.location.hash.replace(/^#/, '').trim();
    if (PANEL_IDS.includes(rawHash)) {
      return rawHash;
    }
    return DEFAULT_PANEL_ID;
  }

  switchPanel(panelId, options = {}) {
    const { updateHash = true } = options;
    const targetPanelId = PANEL_IDS.includes(panelId) ? panelId : DEFAULT_PANEL_ID;

    PANEL_IDS.forEach((id) => {
      const panel = document.querySelector(`[data-panel="${id}"]`);
      const isActive = id === targetPanelId;
      if (panel) {
        panel.classList.toggle('is-hidden', !isActive);
        panel.hidden = !isActive;
      }

      const navItem = document.querySelector(`[data-panel-target="${id}"]`);
      if (navItem) {
        navItem.classList.toggle('is-active', isActive);
        if (isActive) {
          navItem.setAttribute('aria-current', 'location');
        } else {
          navItem.removeAttribute('aria-current');
        }
      }
    });

    this.activePanelId = targetPanelId;

    if (updateHash) {
      const nextHash = `#${targetPanelId}`;
      if (window.location.hash !== nextHash) {
        const url = `${window.location.pathname}${window.location.search}${nextHash}`;
        window.history.replaceState(null, '', url);
      }
    }
  }

  // 加载设置
  async loadSettings() {
    try {
      const response = await messaging.sendToBackground(ACTIONS.GET_SETTINGS);

      if (response.success) {
        this.settings = response.settings;
        this.updateSettingsUI();
      }
    } catch (error) {
      console.error('GitHub Notes Options: 加载设置失败', error);
      this.settings = this.getDefaultSettings();
      this.updateSettingsUI();
    }
  }

  // 获取默认设置
  getDefaultSettings() {
    return { ...settingsStore.DEFAULT_SETTINGS };
  }

  supportsSidePanel() {
    return Boolean(chrome.sidePanel?.setPanelBehavior);
  }

  updateSettingsUI() {
    const enableNotifications = document.getElementById('enableNotifications');
    if (enableNotifications) {
      enableNotifications.checked = this.settings.enableNotifications !== false;
      enableNotifications.setAttribute('aria-label', t('enableNotifications'));
    }

    const openInSidePanel = document.getElementById('openInSidePanel');
    const openInSidePanelHelp = document.getElementById('openInSidePanelHelp');
    const sidePanelSupported = this.supportsSidePanel();

    if (openInSidePanel) {
      openInSidePanel.checked = sidePanelSupported && this.settings.openInSidePanel === true;
      openInSidePanel.disabled = !sidePanelSupported;
      openInSidePanel.setAttribute('aria-label', t('openInSidePanel'));
    }

    if (openInSidePanelHelp) {
      openInSidePanelHelp.textContent = sidePanelSupported
        ? t('openInSidePanelHelp')
        : t('openInSidePanelUnsupported');
    }

    const customCssField = document.getElementById('customCss');
    if (customCssField) {
      customCssField.value = typeof this.settings.customCss === 'string' ? this.settings.customCss : '';
    }
    this.updateCustomCssCharCount();
  }

  updateCustomCssCharCount() {
    const customCssField = document.getElementById('customCss');
    const counter = document.getElementById('customCssCharCount');
    if (!customCssField || !counter) {
      return;
    }
    const length = customCssField.value.length;
    counter.textContent = t('customCssCharCount', [
      String(length),
      String(CUSTOM_CSS_MAX_LENGTH)
    ]);
  }

  collectSettingsFromUI() {
    const enableNotifications = document.getElementById('enableNotifications');
    const openInSidePanel = document.getElementById('openInSidePanel');
    const customCssField = document.getElementById('customCss');
    const customCssRaw = customCssField ? customCssField.value : '';
    return {
      enableNotifications: enableNotifications ? enableNotifications.checked : true,
      openInSidePanel: this.supportsSidePanel() && openInSidePanel
        ? openInSidePanel.checked
        : false,
      customCss: customCssRaw.trim()
    };
  }

  validateSettingsBeforeSave(newSettings) {
    const cssLength = newSettings.customCss ? newSettings.customCss.length : 0;
    if (cssLength > CUSTOM_CSS_MAX_LENGTH) {
      this.showNotification(
        t('customCssTooLong', [String(CUSTOM_CSS_MAX_LENGTH)]),
        'error'
      );
      return false;
    }
    return true;
  }

  async saveAllSettings() {
    try {
      const newSettings = this.collectSettingsFromUI();
      if (!this.validateSettingsBeforeSave(newSettings)) {
        return;
      }

      const response = await messaging.sendToBackground(ACTIONS.UPDATE_SETTINGS, {
        settings: newSettings
      });

      if (response.success) {
        this.settings = response.settings;
        this.updateNotificationState();
        this.showNotification(t('settingsSaved'), 'success');
      } else {
        throw new Error(response.error);
      }
    } catch (error) {
      console.error('GitHub Notes Options: 保存设置失败', error);
      this.showNotification(t('saveFailed'), 'error');
    }
  }

  async resetSettings() {
    if (!confirm(t('confirmReset'))) {
      return;
    }

    this.settings = this.getDefaultSettings();
    this.updateSettingsUI();
    await this.saveAllSettings();
  }

  async resetCustomCss() {
    if (!confirm(t('confirmResetCustomCss'))) {
      return;
    }

    const customCssField = document.getElementById('customCss');
    if (customCssField) {
      customCssField.value = '';
    }
    this.updateCustomCssCharCount();
    await this.saveAllSettings();
  }

  async loadOverview() {
    try {
      const allNotes = await notesStore.listAllNotes();
      const notesEntries = Object.entries(allNotes);
      const metadataResult = await chrome.storage.local.get(['plugin_metadata']);
      const metadata = metadataResult.plugin_metadata || {};
      let latestUpdate = null;

      notesEntries.forEach(([, note]) => {
        if (note.updatedAt && (!latestUpdate || new Date(note.updatedAt) > new Date(latestUpdate))) {
          latestUpdate = note.updatedAt;
        }
      });

      this.overview = {
        totalNotes: notesEntries.length,
        latestUpdate,
        metadata
      };

      this.renderOverview();
    } catch (error) {
      console.error('GitHub Notes Options: 加载概览失败', error);
    }
  }

  renderOverview() {
    this.setText('overviewNoteCount', this.overview.totalNotes.toString());

    const latestUpdateText = this.overview.latestUpdate
      ? util.formatDate(this.overview.latestUpdate, '-')
      : t('neverUpdated');

    const lastBackupText = this.overview.metadata.lastBackup
      ? util.formatDate(this.overview.metadata.lastBackup, '-')
      : t('notBackedUpYet');

    const lastImportText = this.overview.metadata.lastImport
      ? util.formatDate(this.overview.metadata.lastImport, '-')
      : t('neverImported');
    this.setText('overviewLatestUpdate', latestUpdateText);
    this.setText('backupLastTime', lastBackupText);
    this.setText('importLastTime', lastImportText);

    this.updateNotificationState();
  }

  updateNotificationState() {
    const notificationState = this.settings.enableNotifications !== false
      ? t('notificationsEnabled')
      : t('notificationsDisabled');

    this.setText('settingsStatus', notificationState);
  }

  async exportAllNotes() {
    try {
      const response = await messaging.sendToBackground(ACTIONS.EXPORT_ALL_NOTES);

      if (response.success) {
        const dataStr = JSON.stringify(response.data, null, 2);
        const dataBlob = new Blob([dataStr], { type: 'application/json' });

        const url = URL.createObjectURL(dataBlob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `github-notes-export-${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        await this.loadOverview();
        this.showNotification(t('exportSuccess'), 'success');
      } else {
        throw new Error(t('exportFailed'));
      }
    } catch (error) {
      console.error('GitHub Notes Options: 导出失败', error);
      this.showNotification(t('exportFailed'), 'error');
    }
  }

  // 导入备注
  importNotes() {
    const importFile = document.getElementById('importFile');
    if (importFile) {
      importFile.click();
    }
  }

  async handleFileImport(event) {
    const file = event.target.files[0];
    if (!file) return;

    try {
      const text = await file.text();
      const importData = JSON.parse(text);

      const response = await messaging.sendToBackground(ACTIONS.IMPORT_NOTES, {
        data: importData
      });

      if (response.success) {
        await this.loadOverview();
        this.showNotification(response.message, 'success');
      } else {
        throw new Error(response.error);
      }
    } catch (error) {
      console.error('GitHub Notes Options: 导入失败', error);
      this.showNotification(t('importFailed') + '：' + error.message, 'error');
    }

    event.target.value = '';
  }

  displayVersion() {
    const manifest = chrome.runtime.getManifest();
    const pluginVersion = document.getElementById('pluginVersion');
    if (pluginVersion) {
      pluginVersion.textContent = t('version', manifest.version);
    }
  }

  openSourceRepository() {
    chrome.tabs.create({ url: SOURCE_REPOSITORY_URL });
  }

  showNotification(message, type = 'info') {
    const existingNotification = document.querySelector('.notification');
    if (existingNotification) {
      existingNotification.remove();
    }

    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;

    document.body.appendChild(notification);

    setTimeout(() => {
      notification.classList.add('show');
    }, 100);

    setTimeout(() => {
      notification.classList.remove('show');
      setTimeout(() => {
        if (notification.parentNode) {
          notification.parentNode.removeChild(notification);
        }
      }, 300);
    }, 3000);
  }

  setText(elementId, value) {
    const element = document.getElementById(elementId);
    if (element) {
      element.textContent = value;
    }
  }

}

// 初始化选项页面
const options = new GitHubNotesOptions();

// 导出到全局作用域
window.options = options;
