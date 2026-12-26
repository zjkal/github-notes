// GitHub Repository Notes - Content Script 入口
globalThis.GitHubNotesShared.util.silenceConsoleInProduction();

class GitHubNotesManager {
  constructor() {
    this.currentRepo = null;
    this.isInitialized = false;
    this.lastUrl = window.location.href;

    this.noteEditor = new NoteEditorFeature(this);
    this.starsNotes = new StarsNotesFeature(this);
    this.repoNotes = new RepoNotesFeature(this);
    this.pageRouter = new GitHubNotesPageRouter(this);
    this.customCssInjector = new CustomCssInjector();

    this.init();
  }

  init() {
    this.customCssInjector.init();
    this.waitForPageStable().then(() => {
      this.pageRouter.setupNotes();
      this.startUrlMonitoring();
      this.startVisibilityMonitoring();
    });
  }

  async waitForPageStable() {
    if (document.readyState !== 'complete') {
      await new Promise((resolve) => {
        if (document.readyState === 'loading') {
          document.addEventListener('DOMContentLoaded', resolve, { once: true });
        } else {
          window.addEventListener('load', resolve, { once: true });
        }
      });
    }

    await globalThis.GitHubNotesDom.waitForGitHubElements();
  }

  startUrlMonitoring() {
    let urlChangeTimeout = null;

    const handleUrlChangeDebounced = () => {
      if (urlChangeTimeout) {
        clearTimeout(urlChangeTimeout);
      }
      urlChangeTimeout = setTimeout(() => {
        this.handleUrlChange();
        urlChangeTimeout = null;
      }, 2000);
    };

    window.addEventListener('popstate', handleUrlChangeDebounced);

    setInterval(() => {
      const currentUrl = window.location.href;
      if (currentUrl !== this.lastUrl) {
        console.log(`GitHub Notes: URL变化检测 ${this.lastUrl} -> ${currentUrl}`);
        this.lastUrl = currentUrl;
        handleUrlChangeDebounced();
      }
    }, 1500);
  }

  async handleUrlChange() {
    console.log('GitHub Notes: 处理URL变化，等待页面稳定...');
    await this.waitForPageStable();
    this.pageRouter.setupNotes();
  }

  startVisibilityMonitoring() {
    let visibilityTimeout = null;

    const refreshWhenVisible = () => {
      if (document.hidden) {
        return;
      }
      if (visibilityTimeout) {
        clearTimeout(visibilityTimeout);
      }
      visibilityTimeout = setTimeout(() => {
        visibilityTimeout = null;
        void this.waitForPageStable().then(() => {
          this.pageRouter.setupNotes();
        });
      }, 400);
    };

    document.addEventListener('visibilitychange', refreshWhenVisible);
    window.addEventListener('pageshow', refreshWhenVisible);
    window.addEventListener('focus', refreshWhenVisible);
  }

  showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `github-notes-notification github-notes-notification-${type}`;
    notification.setAttribute('data-github-notes-surface', 'notification');
    notification.textContent = message;

    document.body.appendChild(notification);

    setTimeout(() => {
      notification.classList.add('github-notes-notification-show');
    }, 100);

    setTimeout(() => {
      notification.classList.remove('github-notes-notification-show');
      setTimeout(() => {
        if (notification.parentNode) {
          notification.parentNode.removeChild(notification);
        }
      }, 300);
    }, 3000);
  }
}

const gitHubNotes = new GitHubNotesManager();
window.gitHubNotes = gitHubNotes;