// GitHub Notes — 备注读写与搜索
(function () {
  const shared = globalThis.GitHubNotesShared;
  const PLUGIN_PREFIX = shared.constants.PLUGIN_PREFIX;

  function isNoteEntry(key, value) {
    return !key.startsWith(PLUGIN_PREFIX) && value !== undefined && value.content !== undefined;
  }

  function highlightText(text, query) {
    if (!query || query.trim() === '') {
      return text;
    }

    const regex = new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
    return text.replace(regex, '<mark>$1</mark>');
  }

  shared.notesStore = {
    isNoteEntry(key, value) {
      return isNoteEntry(key, value);
    },

    async listAllNotes() {
      const result = await chrome.storage.local.get(null);
      const notes = {};

      for (const key in result) {
        if (isNoteEntry(key, result[key])) {
          notes[key] = result[key];
        }
      }

      return notes;
    },

    async countNotes() {
      const notes = await this.listAllNotes();
      return Object.keys(notes).length;
    },

    async getNote(repoKey) {
      const result = await chrome.storage.local.get([repoKey]);
      return result[repoKey] || null;
    },

    async saveNote(repoKey, content, existingCreatedAt) {
      const trimmedContent = content.trim();
      const noteData = {
        content: trimmedContent,
        createdAt: existingCreatedAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        version: 1
      };

      const existing = await this.getNote(repoKey);
      if (existing && existing.createdAt) {
        noteData.createdAt = existing.createdAt;
      }
      if (existingCreatedAt) {
        noteData.createdAt = existingCreatedAt;
      }

      await chrome.storage.local.set({ [repoKey]: noteData });
      return noteData;
    },

    async deleteNote(repoKey) {
      await chrome.storage.local.remove([repoKey]);
    },

    async searchNotes(query) {
      const searchResults = [];

      if (!query || query.trim() === '') {
        return searchResults;
      }

      const result = await chrome.storage.local.get(null);
      const searchTerm = query.toLowerCase();

      for (const key in result) {
        if (!isNoteEntry(key, result[key])) {
          continue;
        }

        const noteData = result[key];
        const content = noteData.content.toLowerCase();
        const repoName = key.toLowerCase();

        if (content.includes(searchTerm) || repoName.includes(searchTerm)) {
          searchResults.push({
            repoKey: key,
            content: noteData.content,
            createdAt: noteData.createdAt,
            updatedAt: noteData.updatedAt,
            highlightedContent: highlightText(noteData.content, query)
          });
        }
      }

      searchResults.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
      return searchResults;
    }
  };
})();