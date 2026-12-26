// GitHub Notes — 存储键与消息 action 常量（加载顺序：须最先）
(function () {
  const shared = globalThis.GitHubNotesShared = globalThis.GitHubNotesShared || {};

  shared.constants = {
    PLUGIN_PREFIX: 'plugin_',
    SETTINGS_KEY: 'plugin_settings',
    METADATA_KEY: 'plugin_metadata',
    CUSTOM_CSS_MAX_LENGTH: 32768,
    ACTIONS: {
      GET_NOTE_COUNT: 'getNoteCount',
      EXPORT_ALL_NOTES: 'exportAllNotes',
      IMPORT_NOTES: 'importNotes',
      GET_SETTINGS: 'getSettings',
      UPDATE_SETTINGS: 'updateSettings',
      SEARCH_NOTES: 'searchNotes'
    }
  };
})();