// GitHub Notes — 按页面类型调度备注功能
class GitHubNotesPageRouter {
  constructor(host) {
    this.host = host;
  }

  isRepositoryPage() {
    const path = window.location.pathname;

    if (path === '/' ||
        path.startsWith('/settings') ||
        path.startsWith('/notifications') ||
        path.startsWith('/explore') ||
        path.startsWith('/marketplace') ||
        path.startsWith('/pricing') ||
        path.startsWith('/features') ||
        path.startsWith('/enterprise') ||
        path.startsWith('/login') ||
        path.startsWith('/join') ||
        path.startsWith('/search') ||
        path.startsWith('/stars')) {
      return false;
    }

    const parts = path.split('/').filter((part) => part);
    if (parts.length < 2) {
      return false;
    }

    const repoPattern = /^\/[^/]+\/[^/]+(?:\/.*)?$/;
    return repoPattern.test(path);
  }

  isStarsPage() {
    const path = window.location.pathname;
    const search = window.location.search;
    const parts = path.split('/').filter((part) => part);

    const isNormalStarsPage = parts.length === 1 && search.includes('tab=stars');
    const isStarsHubPage =
      parts.length === 2 && parts[0] === 'stars' && parts[1] !== 'lists';
    const isStarsRoot = path === '/stars' || path === '/stars/';
    const isCustomListsPage = parts.length >= 4 && parts[0] === 'stars' && parts[2] === 'lists';

    return isNormalStarsPage || isStarsHubPage || isStarsRoot || isCustomListsPage;
  }

  setupNotes() {
    try {
      if (this.isStarsPage()) {
        this.host.repoNotes.disconnectRepoSidebarObserver();
        this.host.starsNotes.setupStarsNotes();
        this.host.repoNotes.removeExistingNoteContainer();
        this.host.currentRepo = null;
        return;
      }

      this.host.starsNotes.disconnectStarsObserver();

      if (!this.isRepositoryPage()) {
        this.host.repoNotes.disconnectRepoSidebarObserver();
        this.host.repoNotes.removeExistingNoteContainer();
        this.host.currentRepo = null;
        return;
      }

      const newRepo = this.host.repoNotes.getCurrentRepository();
      if (!newRepo) {
        this.host.repoNotes.disconnectRepoSidebarObserver();
        this.host.repoNotes.removeExistingNoteContainer();
        this.host.currentRepo = null;
        return;
      }

      if (this.host.currentRepo === newRepo && this.host.repoNotes.isNoteContainerProperlyMounted()) {
        const mount = globalThis.GitHubNotesDom.findSidebarMount();
        if (mount) {
          this.host.repoNotes.setupRepoSidebarObserver(mount);
        }
        return;
      }

      this.host.currentRepo = newRepo;
      this.host.repoNotes.removeExistingNoteContainer();
      this.host.repoNotes.createNoteContainer();
      this.host.repoNotes.loadAndDisplayNote();

      const mount = globalThis.GitHubNotesDom.findSidebarMount();
      if (mount) {
        this.host.repoNotes.setupRepoSidebarObserver(mount);
      }

      console.log(`GitHub Notes: 已为仓库 ${newRepo} 加载备注功能`);
    } catch (error) {
      console.error('GitHub Notes: 设置备注功能失败', error);
    }
  }
}