// GitHub Notes — 导入导出 JSON
(function () {
  const shared = globalThis.GitHubNotesShared;
  const { constants, notesStore, settingsStore } = shared;
  const METADATA_KEY = constants.METADATA_KEY;

  shared.exportImport = {
    async buildExportPayload() {
      const currentVersion = chrome.runtime.getManifest().version;
      const result = await chrome.storage.local.get(null);
      const notes = await notesStore.listAllNotes();
      const settings = result[constants.SETTINGS_KEY] || {};
      const metadata = result[METADATA_KEY] || {};

      const validSettings = {
        enableNotifications: settings.enableNotifications
      };

      Object.keys(validSettings).forEach((key) => {
        if (validSettings[key] === undefined) {
          delete validSettings[key];
        }
      });

      const exportData = {
        version: currentVersion,
        exportedAt: new Date().toISOString(),
        notes,
        settings: validSettings,
        metadata: {
          totalNotes: Object.keys(notes).length,
          exportSource: 'GitHub Notes Extension'
        }
      };

      metadata.lastBackup = new Date().toISOString();
      await chrome.storage.local.set({ [METADATA_KEY]: metadata });

      return exportData;
    },

    async importPayload(importData) {
      if (!importData || !importData.notes) {
        throw new Error(chrome.i18n.getMessage('invalidImportData'));
      }

      const { notes, settings } = importData;

      const existingNoteKeys = Object.keys(await notesStore.listAllNotes());
      if (existingNoteKeys.length > 0) {
        await chrome.storage.local.remove(existingNoteKeys);
      }

      const notesToWrite = {};
      let importCount = 0;

      for (const repoKey in notes) {
        const noteData = notes[repoKey];
        if (noteData && noteData.content !== undefined) {
          notesToWrite[repoKey] = noteData;
          importCount++;
        }
      }

      if (Object.keys(notesToWrite).length > 0) {
        await chrome.storage.local.set(notesToWrite);
      }

      let mergedSettings = null;
      if (settings) {
        const validSettingsToImport = settingsStore.pickValidSettingsForImport(settings);
        mergedSettings = { ...settingsStore.DEFAULT_SETTINGS, ...validSettingsToImport };
        await chrome.storage.local.set({ [constants.SETTINGS_KEY]: mergedSettings });
      }

      const metadataResult = await chrome.storage.local.get([METADATA_KEY]);
      const metadata = metadataResult[METADATA_KEY] || {};
      metadata.lastImport = new Date().toISOString();
      metadata.totalNotes = await notesStore.countNotes();
      await chrome.storage.local.set({ [METADATA_KEY]: metadata });

      return {
        importCount,
        mergedSettings
      };
    }
  };
})();