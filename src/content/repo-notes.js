// GitHub Notes — 仓库页侧边栏备注
class RepoNotesFeature {
  constructor(host) {
    this.host = host;
    this.noteContainer = null;
    this.retryCount = 0;
    this.maxRetryCount = 12;
    this.retryTimer = null;
    this.repoSidebarObserver = null;
    this.repoSidebarObserverTarget = null;
    this.repoObserverDebounce = null;
  }

  getCurrentRepository() {
    const path = window.location.pathname;

    if (path.startsWith('/stars/')) {
      return null;
    }

    const parts = path.split('/').filter((part) => part);

    if (parts.length >= 2) {
      return `${parts[0]}/${parts[1]}`;
    }
    return null;
  }

  removeExistingNoteContainer() {
    if (this.noteContainer) {
      if (document.body.contains(this.noteContainer)) {
        this.noteContainer.remove();
      }
      this.noteContainer = null;
    }

    const existingContainers = document.querySelectorAll('.github-notes-container');
    existingContainers.forEach((container) => {
      if (container.parentNode) {
        container.parentNode.removeChild(container);
      }
    });
  }

  isNoteContainerProperlyMounted() {
    if (!this.noteContainer || !document.body.contains(this.noteContainer)) {
      return false;
    }

    const mount = globalThis.GitHubNotesDom.findSidebarMount();
    if (!mount || !mount.mountParent) {
      return false;
    }

    if (mount.layout === 'split') {
      return this.noteContainer.parentElement === mount.mountParent;
    }

    return mount.mountParent.contains(this.noteContainer);
  }

  disconnectRepoSidebarObserver() {
    if (this.repoSidebarObserver) {
      this.repoSidebarObserver.disconnect();
      this.repoSidebarObserver = null;
    }
    this.repoSidebarObserverTarget = null;
    if (this.repoObserverDebounce) {
      clearTimeout(this.repoObserverDebounce);
      this.repoObserverDebounce = null;
    }
  }

  setupRepoSidebarObserver(mount) {
    if (!mount || !mount.observeTarget) {
      return;
    }

    if (this.repoSidebarObserverTarget === mount.observeTarget && this.repoSidebarObserver) {
      return;
    }

    this.disconnectRepoSidebarObserver();
    this.repoSidebarObserverTarget = mount.observeTarget;

    this.repoSidebarObserver = new MutationObserver(() => {
      if (!this.host.pageRouter.isRepositoryPage() || this.host.pageRouter.isStarsPage()) {
        return;
      }

      if (!this.getCurrentRepository()) {
        return;
      }

      const containerLost =
        !this.noteContainer || !document.body.contains(this.noteContainer);
      const wrongMount =
        this.noteContainer &&
        document.body.contains(this.noteContainer) &&
        !this.isNoteContainerProperlyMounted();

      if (!containerLost && !wrongMount) {
        return;
      }

      if (this.repoObserverDebounce) {
        clearTimeout(this.repoObserverDebounce);
      }

      this.repoObserverDebounce = setTimeout(() => {
        this.repoObserverDebounce = null;
        this.rebuildRepoNoteUi();
      }, 400);
    });

    this.repoSidebarObserver.observe(mount.observeTarget, {
      childList: true,
      subtree: true
    });
  }

  rebuildRepoNoteUi() {
    if (!this.host.pageRouter.isRepositoryPage() || this.host.pageRouter.isStarsPage()) {
      return;
    }

    const repo = this.getCurrentRepository();
    if (!repo) {
      return;
    }

    this.host.currentRepo = repo;

    if (this.isNoteContainerProperlyMounted()) {
      return;
    }

    if (this.noteContainer) {
      if (document.body.contains(this.noteContainer)) {
        this.noteContainer.remove();
      }
      this.noteContainer = null;
    }

    const orphan = document.querySelector('.github-notes-container');
    if (orphan) {
      orphan.remove();
    }

    this.createNoteContainer();
    this.loadAndDisplayNote();

    const mount = globalThis.GitHubNotesDom.findSidebarMount();
    if (mount) {
      this.setupRepoSidebarObserver(mount);
    }
  }

  createNoteContainer() {
    try {
      if (this.noteContainer && document.body.contains(this.noteContainer)) {
        console.log('GitHub Notes: 备注容器已存在，跳过创建');
        return;
      }

      const existingContainer = document.querySelector('.github-notes-container');
      if (existingContainer) {
        console.log('GitHub Notes: 发现已存在的容器，移除后重新创建');
        existingContainer.remove();
      }

      const mount = globalThis.GitHubNotesDom.findSidebarMount();
      if (!mount || !mount.mountParent) {
        console.log('GitHub Notes: 未找到侧边栏容器，稍后重试');
        this.scheduleCreateRetry();
        return;
      }

      const { header, content } = globalThis.GitHubNotesDom.createSidebarNotesShell();

      this.noteContainer = document.createElement('div');
      this.noteContainer.setAttribute('data-github-notes-id', Date.now().toString());
      this.noteContainer.setAttribute('data-github-notes-surface', 'repo-sidebar');

      if (mount.layout === 'split') {
        this.noteContainer.className = 'github-notes-container github-notes-container--split hide-sm hide-md';
        this.noteContainer.append(header, content);
      } else {
        this.noteContainer.className = 'BorderGrid-row github-notes-container';
        const cell = document.createElement('div');
        cell.className = 'BorderGrid-cell';
        const hideWrapper = document.createElement('div');
        hideWrapper.className = 'hide-sm hide-md';
        hideWrapper.append(header, content);
        cell.appendChild(hideWrapper);
        this.noteContainer.appendChild(cell);
      }

      if (mount.insertBefore && mount.insertBefore.parentNode === mount.mountParent) {
        mount.mountParent.insertBefore(this.noteContainer, mount.insertBefore);
      } else if (mount.layout === 'split') {
        mount.mountParent.appendChild(this.noteContainer);
      } else {
        mount.mountParent.insertBefore(
          this.noteContainer,
          mount.mountParent.firstElementChild
        );
      }

      this.retryCount = 0;

      const editBtn = this.noteContainer.querySelector('.github-notes-edit-btn');
      if (editBtn) {
        editBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.host.noteEditor.openEditor();
        });
      }

      const contentArea = this.noteContainer.querySelector('.github-notes-content');
      if (contentArea) {
        contentArea.addEventListener('click', () => this.host.noteEditor.openEditor());
        contentArea.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            this.host.noteEditor.openEditor();
          }
        });
      }
    } catch (error) {
      console.error('GitHub Notes: 创建备注容器失败', error);
    }
  }

  scheduleCreateRetry() {
    if (this.retryTimer || this.retryCount >= this.maxRetryCount) {
      return;
    }
    this.retryCount += 1;
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      this.createNoteContainer();
      this.loadAndDisplayNote();
      const mount = globalThis.GitHubNotesDom.findSidebarMount();
      if (mount) {
        this.setupRepoSidebarObserver(mount);
      }
    }, 1000);
  }

  async loadAndDisplayNote() {
    if (!this.host.currentRepo || !this.noteContainer) {
      return;
    }

    try {
      const result = await chrome.storage.local.get([this.host.currentRepo]);
      const noteData = result[this.host.currentRepo];

      const contentDiv = this.noteContainer.querySelector('.github-notes-content');
      contentDiv.tabIndex = 0;
      contentDiv.setAttribute('role', 'button');
      contentDiv.setAttribute('aria-label', chrome.i18n.getMessage('editNote'));

      globalThis.GitHubNotesDom.fillNoteContentArea(contentDiv, noteData);
      this.syncRepoContainerNoteState(noteData);
    } catch (error) {
      console.error('GitHub Notes: 加载备注失败', error);
    }
  }

  syncRepoContainerNoteState(noteData) {
    if (!this.noteContainer) {
      return;
    }
    const hasContent = Boolean(noteData && noteData.content && String(noteData.content).trim());
    this.noteContainer.classList.toggle('github-notes-container--has-note', hasContent);
    this.noteContainer.classList.toggle('github-notes-container--empty', !hasContent);
  }
}