// GitHub Notes — Stars 列表页备注
class StarsNotesFeature {
  constructor(host) {
    this.host = host;
    this.starsObserver = null;
    this.starsObserverDebounce = null;
    this.starsTurboFrameHandler = null;
    this.starsNotesRendering = false;
  }

  parseStarsRepoFromHref(href) {
    if (!href || !href.startsWith('/')) {
      return null;
    }

    const parts = href.split('?')[0].split('#')[0].split('/').filter((part) => part);
    if (parts.length !== 2) {
      return null;
    }

    const [owner] = parts;
    if (owner === 'stars' || owner === 'settings' || owner === 'orgs' || owner === 'marketplace') {
      return null;
    }

    return `${parts[0]}/${parts[1]}`;
  }

  findStarsListRoot() {
    return (
      document.querySelector('#user-starred-repos') ||
      document.querySelector('#user-list-repositories') ||
      document.querySelector('main') ||
      document.body
    );
  }

  findStarsObserveTarget() {
    return this.findStarsListRoot();
  }

  collectStarsRepoLinks(root) {
    const scope = root || this.findStarsListRoot();
    const selectors = [
      '#user-starred-repos .col-12.d-block.width-full h3 > a',
      '#user-list-repositories .col-12.d-block.width-full h2 > a',
      '.col-12.d-block.width-full h3 > a[href^="/"]',
      '.col-12.d-block.width-full h2 > a[href^="/"]',
      'h3 > a[href^="/"]',
      'h2 > a[href^="/"]'
    ];

    const reposToFetch = [];
    const linkMap = new Map();
    const seenLinks = new Set();

    selectors.forEach((selector) => {
      scope.querySelectorAll(selector).forEach((link) => {
        if (seenLinks.has(link)) {
          return;
        }

        const repoFullName = this.parseStarsRepoFromHref(link.getAttribute('href'));
        if (!repoFullName) {
          return;
        }

        seenLinks.add(link);
        if (!reposToFetch.includes(repoFullName)) {
          reposToFetch.push(repoFullName);
        }

        if (!linkMap.has(repoFullName)) {
          linkMap.set(repoFullName, []);
        }
        linkMap.get(repoFullName).push(link);
      });
    });

    return { reposToFetch, linkMap };
  }

  findStarsListItem(link) {
    return (
      link.closest('.col-12.d-block.width-full') ||
      link.closest('li[class*="border-bottom"]') ||
      link.closest('li.tmp-py-4') ||
      link.closest('div[class*="border-bottom"]') ||
      link.closest('div.col-12') ||
      link.closest('div.py-4') ||
      link.closest('div.tmp-py-4') ||
      link.closest('li')
    );
  }

  findStarsInsertAnchor(listItem, link) {
    const descDiv = listItem.querySelector('[itemprop="description"]');
    if (descDiv) {
      const pyDiv = descDiv.closest('div[class*="py-"]');
      const mtDiv = descDiv.closest('div[class*="mt-"]');
      const wrapperDiv =
        (pyDiv && pyDiv !== listItem && listItem.contains(pyDiv) && pyDiv) ||
        (mtDiv && mtDiv !== listItem && listItem.contains(mtDiv) && mtDiv) ||
        null;

      if (wrapperDiv && wrapperDiv.parentNode) {
        return { parent: wrapperDiv.parentNode, before: wrapperDiv.nextSibling };
      }

      if (descDiv.parentNode && listItem.contains(descDiv.parentNode)) {
        return { parent: descDiv.parentNode, before: descDiv.nextSibling };
      }
    }

    const hContainer = link.closest('.d-inline-block.mb-1') || link.closest('h3') || link.closest('h2');
    if (hContainer && hContainer.parentNode) {
      return { parent: hContainer.parentNode, before: hContainer.nextSibling };
    }

    return { parent: listItem, append: true };
  }

  removeOrphanedStarsNoteBadges(root) {
    const scope = root || this.findStarsListRoot();
    if (!scope) {
      return;
    }

    scope.querySelectorAll(':scope > .github-notes-star-badge').forEach((badge) => {
      badge.remove();
    });
  }

  hasStarsNoteBadge(listItem, mountParent, repo) {
    const badgeSelector = `.github-notes-star-badge[data-repo="${repo}"]`;
    if (listItem.querySelector(badgeSelector)) {
      return true;
    }
    return !!(mountParent && mountParent.querySelector(`:scope > ${badgeSelector}`));
  }

  mountStarsNoteBadge(listItem, link, repo, noteData) {
    const anchor = this.findStarsInsertAnchor(listItem, link);
    const mountParent = anchor.parent;
    if (!mountParent || this.hasStarsNoteBadge(listItem, mountParent, repo)) {
      return;
    }

    const hasContent = Boolean(noteData && noteData.content && String(noteData.content).trim());
    const noteDiv = document.createElement('div');
    noteDiv.className = 'github-notes-star-badge mt-2';
    noteDiv.classList.toggle('github-notes-star-badge--has-note', hasContent);
    noteDiv.classList.toggle('github-notes-star-badge--empty', !hasContent);
    noteDiv.setAttribute('data-repo', repo);
    noteDiv.setAttribute('data-github-notes-surface', 'stars-list');

    const noteContentDiv = document.createElement('div');
    noteContentDiv.className = 'github-notes-content';

    noteContentDiv.appendChild(globalThis.GitHubNotesDom.createStarsNoteHeader());
    noteContentDiv.appendChild(globalThis.GitHubNotesDom.buildNoteContentNodes(noteData, {
      compactPlaceholder: true,
      metaRequiresUpdatedAt: true
    }));

    noteContentDiv.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.host.noteEditor.openEditor(repo);
    });

    noteDiv.appendChild(noteContentDiv);

    if (anchor.append) {
      anchor.parent.appendChild(noteDiv);
    } else {
      anchor.parent.insertBefore(noteDiv, anchor.before);
    }
  }

  disconnectStarsObserver() {
    if (this.starsObserver) {
      this.starsObserver.disconnect();
      this.starsObserver = null;
    }

    if (this.starsObserverDebounce) {
      clearTimeout(this.starsObserverDebounce);
      this.starsObserverDebounce = null;
    }

    if (this.starsTurboFrameHandler) {
      document.removeEventListener('turbo:frame-load', this.starsTurboFrameHandler);
      this.starsTurboFrameHandler = null;
    }
  }

  scheduleStarsNotesRender() {
    if (this.starsObserverDebounce) {
      clearTimeout(this.starsObserverDebounce);
    }

    this.starsObserverDebounce = setTimeout(() => {
      this.starsObserverDebounce = null;
      this.renderStarsNotes();
    }, 450);
  }

  async waitForStarsListContent() {
    const maxWaitTime = 5000;
    const checkInterval = 100;
    let waitTime = 0;

    return new Promise((resolve) => {
      const check = () => {
        const root = this.findStarsListRoot();
        const { reposToFetch } = this.collectStarsRepoLinks(root);
        if (reposToFetch.length > 0 || waitTime >= maxWaitTime) {
          resolve();
          return;
        }

        waitTime += checkInterval;
        setTimeout(check, checkInterval);
      };

      check();
    });
  }

  async setupStarsNotes() {
    try {
      console.log('GitHub Notes: 开始设置 Stars 页面备注...');
      this.disconnectStarsObserver();
      await this.waitForStarsListContent();
      await this.renderStarsNotes();

      const container = this.findStarsObserveTarget();
      console.log('GitHub Notes: Stars 页面监听容器:', container);
      if (container) {
        this.starsObserver = new MutationObserver(() => {
          if (this.starsNotesRendering) {
            return;
          }
          this.scheduleStarsNotesRender();
        });
        this.starsObserver.observe(container, { childList: true, subtree: true });
      }

      this.starsTurboFrameHandler = (event) => {
        const target = event.target;
        if (!target || (target.id !== 'user-starred-repos' && target.id !== 'user-list-repositories')) {
          return;
        }
        this.scheduleStarsNotesRender();
      };
      document.addEventListener('turbo:frame-load', this.starsTurboFrameHandler);
    } catch (error) {
      console.error('GitHub Notes: 设置 Stars 页面备注失败', error);
    }
  }

  async renderStarsNotes() {
    if (this.starsNotesRendering) {
      return;
    }

    this.starsNotesRendering = true;
    try {
      console.log('GitHub Notes: 开始执行 renderStarsNotes');
      const root = this.findStarsListRoot();
      this.removeOrphanedStarsNoteBadges(root);
      const { reposToFetch, linkMap } = this.collectStarsRepoLinks(root);
      console.log(`GitHub Notes: 找到 ${reposToFetch.length} 个仓库链接`);

      if (reposToFetch.length === 0) {
        return;
      }

      const results = await chrome.storage.local.get(reposToFetch);
      console.log('GitHub Notes: 存储查询结果:', results);

      for (const repo of reposToFetch) {
        const noteData = results[repo];
        const links = linkMap.get(repo) || [];

        links.forEach((link) => {
          const listItem = this.findStarsListItem(link);
          if (!listItem) {
            console.log(`GitHub Notes: 找不到仓库 ${repo} 的外层容器 (listItem 为 null)`);
            return;
          }

          this.mountStarsNoteBadge(listItem, link, repo, noteData);
        });
      }
    } catch (error) {
      console.error('GitHub Notes: 渲染 Stars 页面备注失败', error);
    } finally {
      this.starsNotesRendering = false;
    }
  }
}