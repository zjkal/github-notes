// GitHub Notes — background 消息 action 处理
(function () {
  const shared = globalThis.GitHubNotesShared;
  const { constants, notesStore, settingsStore, exportImport } = shared;
  const ACTIONS = constants.ACTIONS;

  shared.messageHandlers = {
    _background: null,

    attach(backgroundInstance) {
      this._background = backgroundInstance;
    },

    async dispatch(request) {
      const { action } = request;

      try {
        switch (action) {
          case ACTIONS.GET_NOTE_COUNT: {
            const count = await notesStore.countNotes();
            return { success: true, count };
          }

          case ACTIONS.EXPORT_ALL_NOTES: {
            const data = await exportImport.buildExportPayload();
            return { success: true, data };
          }

          case ACTIONS.IMPORT_NOTES: {
            const result = await exportImport.importPayload(request.data);
            if (result.mergedSettings && this._background) {
              await this._background.applySidePanelBehavior(
                result.mergedSettings.openInSidePanel === true
              );
            }
            return {
              success: true,
              message: chrome.i18n.getMessage('importSuccess', result.importCount.toString()),
              importCount: result.importCount
            };
          }

          case ACTIONS.GET_SETTINGS: {
            const settings = await settingsStore.getSettings();
            return { success: true, settings };
          }

          case ACTIONS.UPDATE_SETTINGS: {
            const mergedSettings = await settingsStore.updateSettings(request.settings);
            if (this._background) {
              await this._background.applySidePanelBehavior(
                mergedSettings.openInSidePanel === true
              );
            }
            return {
              success: true,
              message: chrome.i18n.getMessage('settingsSaved'),
              settings: mergedSettings
            };
          }

          case ACTIONS.SEARCH_NOTES: {
            const results = await notesStore.searchNotes(request.query);
            return { success: true, results };
          }

          default:
            return {
              success: false,
              error: chrome.i18n.getMessage('unknownAction')
            };
        }
      } catch (error) {
        console.error('GitHub Notes: 处理消息失败', error);
        return { success: false, error: error.message };
      }
    }
  };
})();