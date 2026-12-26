// GitHub Notes — 备注编辑模态框
class NoteEditorFeature {
  constructor(host) {
    this.host = host;
    this.isEditing = false;
    this.modalEscapeHandler = null;
  }

  openEditor(repoName = this.host.currentRepo) {
    if (this.isEditing) {
      return;
    }

    if (!repoName) {
      return;
    }

    this.isEditing = true;
    this.createEditorModal(repoName);
  }

  async createEditorModal(repoName) {
    const existingModal = document.querySelector('.github-notes-modal');
    if (existingModal) {
      existingModal.remove();
    }

    let currentContent = '';
    try {
      const result = await chrome.storage.local.get([repoName]);
      const noteData = result[repoName];
      if (noteData && noteData.content) {
        currentContent = noteData.content;
      }
    } catch (error) {
      console.error('GitHub Notes: 获取备注内容失败', error);
    }

    const modal = document.createElement('div');
    modal.className = 'github-notes-modal';
    modal.setAttribute('data-github-notes-surface', 'editor-modal');

    let title = chrome.i18n.getMessage('editNoteTitle', repoName);
    if (!title) {
      title = `编辑 ${repoName} 的备注`;
    }

    const modalContent = document.createElement('div');
    modalContent.className = 'github-notes-modal-content';

    const header = document.createElement('div');
    header.className = 'github-notes-modal-header';
    const titleEl = document.createElement('h3');
    titleEl.textContent = title;
    const closeBtn = document.createElement('button');
    closeBtn.className = 'github-notes-close-btn';
    closeBtn.textContent = '\u00D7';
    header.append(titleEl, closeBtn);

    const body = document.createElement('div');
    body.className = 'github-notes-modal-body';
    const textarea = document.createElement('textarea');
    textarea.className = 'github-notes-textarea';
    textarea.placeholder = chrome.i18n.getMessage('notePlaceholder') || '请输入备注内容...';
    textarea.value = currentContent;
    const editorMeta = document.createElement('div');
    editorMeta.className = 'github-notes-editor-meta';
    const shortcutHint = document.createElement('span');
    shortcutHint.className = 'github-notes-shortcut-hint';
    shortcutHint.textContent = chrome.i18n.getMessage('editorShortcutHint')
      || '支持 Markdown 格式 • Ctrl/Cmd + S 或 Ctrl/Cmd + Enter 保存 • Esc 取消';
    const characterCount = document.createElement('span');
    characterCount.className = 'github-notes-character-count';
    characterCount.id = 'github-notes-character-count';
    editorMeta.append(shortcutHint, characterCount);
    body.append(textarea, editorMeta);

    const footer = document.createElement('div');
    footer.className = 'github-notes-modal-footer';
    const footerLeft = document.createElement('div');
    footerLeft.className = 'github-notes-footer-left';
    let deleteBtn = null;
    if (currentContent.trim()) {
      deleteBtn = document.createElement('button');
      deleteBtn.className = 'github-notes-delete-btn';
      deleteBtn.textContent = chrome.i18n.getMessage('delete') || '删除';
      footerLeft.appendChild(deleteBtn);
    }
    const footerRight = document.createElement('div');
    footerRight.className = 'github-notes-footer-right';
    const saveBtn = document.createElement('button');
    saveBtn.className = 'github-notes-save-btn';
    saveBtn.textContent = chrome.i18n.getMessage('save') || '保存';
    const cancelBtn = document.createElement('button');
    cancelBtn.className = 'github-notes-cancel-btn';
    cancelBtn.textContent = chrome.i18n.getMessage('cancel') || '取消';
    footerRight.append(saveBtn, cancelBtn);
    footer.append(footerLeft, footerRight);

    modalContent.append(header, body, footer);
    modal.appendChild(modalContent);
    document.body.appendChild(modal);

    const updateCharacterCount = () => {
      if (characterCount) {
        characterCount.textContent = chrome.i18n.getMessage('characterCount', textarea.value.length.toString()) || `共 ${textarea.value.length} 字`;
      }
    };

    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(textarea.value.length, textarea.value.length);
    }, 100);
    updateCharacterCount();
    textarea.addEventListener('input', updateCharacterCount);

    saveBtn.addEventListener('click', () => this.saveNote(textarea.value, modal, repoName));
    cancelBtn.addEventListener('click', () => this.closeEditor(modal));
    closeBtn.addEventListener('click', () => this.closeEditor(modal));
    if (deleteBtn) {
      deleteBtn.addEventListener('click', () => this.deleteNote(modal, repoName));
    }

    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        this.closeEditor(modal);
      }
    });

    this.modalEscapeHandler = (e) => {
      if (e.key === 'Escape') {
        this.closeEditor(modal);
      }
    };
    document.addEventListener('keydown', this.modalEscapeHandler);

    textarea.addEventListener('keydown', (e) => {
      const isSaveShortcut = (e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'Enter');
      if (isSaveShortcut) {
        e.preventDefault();
        this.saveNote(textarea.value, modal, repoName);
      }
    });
  }

  async saveNote(content, modal, repoName = this.host.currentRepo) {
    if (!repoName) {
      return;
    }

    const trimmedContent = content.trim();
    if (!trimmedContent) {
      this.host.showNotification(chrome.i18n.getMessage('emptyNoteWarning') || '备注内容不能为空', 'info');
      return;
    }

    const noteData = {
      content: trimmedContent,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      version: 1
    };

    try {
      const result = await chrome.storage.local.get([repoName]);
      const existingNote = result[repoName];
      if (existingNote && existingNote.createdAt) {
        noteData.createdAt = existingNote.createdAt;
      }

      await chrome.storage.local.set({ [repoName]: noteData });

      if (this.host.pageRouter.isStarsPage()) {
        const existingBadges = document.querySelectorAll(`.github-notes-star-badge[data-repo="${repoName}"]`);
        existingBadges.forEach((badge) => badge.remove());
        this.host.starsNotes.renderStarsNotes();
      } else if (this.host.currentRepo === repoName) {
        this.host.repoNotes.loadAndDisplayNote();
      }

      this.closeEditor(modal);
      this.host.showNotification(chrome.i18n.getMessage('noteSaved') || '备注已保存', 'success');
    } catch (error) {
      console.error('GitHub Notes: 保存备注失败', error);
      this.host.showNotification(chrome.i18n.getMessage('saveFailed') || '保存失败，请重试', 'error');
    }
  }

  async deleteNote(modal, repoName = this.host.currentRepo) {
    if (!repoName) {
      return;
    }

    if (!confirm(chrome.i18n.getMessage('confirmDeleteNote') || '确定要删除这条备注吗？')) {
      return;
    }

    try {
      await chrome.storage.local.remove([repoName]);

      if (this.host.pageRouter.isStarsPage()) {
        const existingBadges = document.querySelectorAll(`.github-notes-star-badge[data-repo="${repoName}"]`);
        existingBadges.forEach((badge) => badge.remove());
        this.host.starsNotes.renderStarsNotes();
      } else if (this.host.currentRepo === repoName) {
        this.host.repoNotes.loadAndDisplayNote();
      }

      this.closeEditor(modal);
      this.host.showNotification(chrome.i18n.getMessage('noteDeleted') || '备注已删除', 'success');
    } catch (error) {
      console.error('GitHub Notes: 删除备注失败', error);
      this.host.showNotification(chrome.i18n.getMessage('deleteFailed') || '删除失败，请重试', 'error');
    }
  }

  closeEditor(modal) {
    if (modal && modal.parentNode) {
      modal.parentNode.removeChild(modal);
    }
    if (this.modalEscapeHandler) {
      document.removeEventListener('keydown', this.modalEscapeHandler);
      this.modalEscapeHandler = null;
    }
    this.isEditing = false;
  }
}