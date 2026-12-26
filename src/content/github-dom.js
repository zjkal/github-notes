// GitHub Notes — GitHub 页面 DOM 工具与备注 UI 片段
(function () {
  const util = globalThis.GitHubNotesShared.util;

  const GitHubNotesDom = {
  async waitForGitHubElements() {
    const maxWaitTime = 5000;
    const checkInterval = 100;
    let waitTime = 0;

    return new Promise((resolve) => {
      const checkElements = () => {
        const hasHeader =
          document.querySelector('header[role="banner"]') ||
          document.querySelector('header.GlobalNav') ||
          document.querySelector('header[class*="GlobalNav"]') ||
          document.querySelector('header[class*="appHeader"]') ||
          document.querySelector('.Header') ||
          document.querySelector('[data-testid="header"]') ||
          document.querySelector('header');

        const hasMainContent =
          document.querySelector('main') ||
          document.querySelector('#js-repo-pjax-container') ||
          document.querySelector('.application-main');

        if (hasHeader && hasMainContent) {
          resolve();
          return;
        }

        waitTime += checkInterval;
        if (waitTime >= maxWaitTime) {
          console.warn('GitHub Notes: 等待页面元素超时，继续初始化');
          resolve();
          return;
        }

        setTimeout(checkElements, checkInterval);
      };

      checkElements();
    });
  },

  queryByModuleClass(root, modulePrefix, token) {
    const scope = root || document;
    return scope.querySelector(`[class*="${modulePrefix}"][class*="${token}"]`);
  },

  findSplitSidebarPane() {
    const panes = document.querySelectorAll('[data-component="SplitPageLayout.Pane"]');
    for (const pane of panes) {
      const borderGrid = this.queryByModuleClass(pane, 'CodeViewSidebar', 'borderGrid');
      if (borderGrid) {
        return { pane, borderGrid };
      }
    }

    const fallbackPane = document.querySelector('[class*="prc-PageLayout-Pane-"]');
    if (fallbackPane) {
      const borderGrid =
        this.queryByModuleClass(fallbackPane, 'CodeViewSidebar', 'borderGrid') ||
        fallbackPane.firstElementChild;
      if (borderGrid) {
        return { pane: fallbackPane, borderGrid };
      }
    }

    return null;
  },

  findAboutSectionInRoot(root) {
    if (!root) {
      return null;
    }

    const headings = root.querySelectorAll('h2');
    let fallback = null;

    for (const heading of headings) {
      if (!/^(About|关于)$/i.test(heading.textContent.trim())) {
        continue;
      }

      const section = heading.closest('[class*="sidebarSection"]') || heading.parentElement;
      if (!section) {
        continue;
      }

      const { width, height } = section.getBoundingClientRect();
      if (width > 0 && height > 0) {
        return section;
      }

      if (!fallback) {
        fallback = section;
      }
    }

    return fallback;
  },

  resolveMountInsertBefore(mountParent, aboutSection) {
    if (!aboutSection || !mountParent) {
      return null;
    }

    let node = aboutSection;
    while (node && node.parentElement !== mountParent) {
      node = node.parentElement;
    }

    return node && node.parentElement === mountParent ? node : null;
  },

  findSidebarMount() {
    const split = this.findSplitSidebarPane();
    if (split) {
      const { pane, borderGrid } = split;
      const aboutSection = this.findAboutSectionInRoot(borderGrid);
      const insertBefore = this.resolveMountInsertBefore(borderGrid, aboutSection);

      return {
        layout: 'split',
        mountParent: borderGrid,
        insertBefore: insertBefore || null,
        observeTarget: borderGrid || pane
      };
    }

    const sidebar =
      document.querySelector('.Layout-sidebar') ||
      document.querySelector('rails-partial[data-partial-name="codeViewRepoRoute.Sidebar"]') ||
      document.querySelector('aside[aria-label="Repository sidebar"]');

    if (!sidebar) {
      return null;
    }

    const aboutSection =
      sidebar.querySelector('.BorderGrid.about-margin') ||
      sidebar.querySelector('.BorderGrid');

    if (!aboutSection) {
      return null;
    }

    return {
      layout: 'border-grid',
      mountParent: aboutSection,
      insertBefore: aboutSection.firstElementChild,
      observeTarget: sidebar
    };
  },

  createPencilOcticon({ size = 16, className = 'octicon octicon-pencil' } = {}) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('height', String(size));
    svg.setAttribute('width', String(size));
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('version', '1.1');
    svg.setAttribute('data-view-component', 'true');
    svg.setAttribute('class', className);
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute(
      'd',
      'M11.013 1.427a1.75 1.75 0 012.474 0l1.086 1.086a1.75 1.75 0 010 2.474l-8.61 8.61c-.21.21-.47.364-.756.445l-3.251.93a.75.75 0 01-.927-.928l.929-3.25a1.75 1.75 0 01.445-.758l8.61-8.61zm1.414 1.06a.25.25 0 00-.354 0L10.811 3.75l1.439 1.44 1.263-1.263a.25.25 0 000-.354l-1.086-1.086zM11.189 6.25L9.75 4.81l-6.286 6.287a.25.25 0 00-.064.108l-.558 1.953 1.953-.558a.25.25 0 00.108-.064l6.286-6.286z'
    );
    svg.appendChild(path);
    return svg;
  },

  createStarsNoteHeader() {
    const header = document.createElement('div');
    header.className = 'github-notes-header';
    header.style.marginBottom = '4px';
    header.style.display = 'flex';
    header.style.alignItems = 'center';
    header.style.justifyContent = 'space-between';

    const heading = document.createElement('h4');
    heading.className = 'mb-0 github-notes-header-title github-notes-stars-header-title';
    heading.style.fontSize = '12px';
    heading.style.color = 'var(--fgColor-muted, #656d76)';
    heading.style.display = 'flex';
    heading.style.alignItems = 'center';
    heading.style.fontWeight = '600';
    heading.append(
      this.createPencilOcticon({ size: 14, className: 'octicon octicon-pencil mr-1' }),
      document.createTextNode(chrome.i18n.getMessage('myNotes') || '我的备注')
    );
    header.appendChild(heading);
    return header;
  },

  createSidebarNotesShell() {
    const header = document.createElement('div');
    header.className = 'github-notes-header';

    const heading = document.createElement('h2');
    heading.className = 'mb-0 h4 github-notes-header-title';
    heading.textContent = chrome.i18n.getMessage('myNotes');

    const editBtn = document.createElement('button');
    editBtn.className = 'github-notes-edit-btn btn-octicon';
    editBtn.type = 'button';
    editBtn.title = chrome.i18n.getMessage('editNote');
    editBtn.appendChild(this.createPencilOcticon());

    header.append(heading, editBtn);

    const content = document.createElement('div');
    content.className = 'f4 my-3 github-notes-content';

    return { header, content };
  },

  buildNoteContentNodes(noteData, { emptyFallback, compactPlaceholder = false, metaRequiresUpdatedAt = false } = {}) {
    const fragment = document.createDocumentFragment();
    const hasContent = noteData && noteData.content;

    if (hasContent) {
      const textDiv = document.createElement('div');
      textDiv.className = 'github-notes-text';
      textDiv.textContent = noteData.content;
      fragment.appendChild(textDiv);

      const showMeta = metaRequiresUpdatedAt ? noteData.updatedAt : true;
      if (showMeta) {
        const meta = document.createElement('div');
        meta.className = 'github-notes-meta';
        const updatedSpan = document.createElement('span');
        updatedSpan.textContent = chrome.i18n.getMessage(
          'lastUpdated',
          util.formatDate(noteData.updatedAt)
        ) || `最后更新: ${util.formatDate(noteData.updatedAt)}`;
        const hintSpan = document.createElement('span');
        hintSpan.className = 'github-notes-edit-hint';
        hintSpan.textContent = chrome.i18n.getMessage('clickToEditHint') || '点击编辑';
        meta.append(updatedSpan, hintSpan);
        fragment.appendChild(meta);
      }
    } else {
      const placeholder = document.createElement('div');
      placeholder.className = 'github-notes-placeholder';
      if (compactPlaceholder) {
        placeholder.style.fontSize = '12px';
        placeholder.style.padding = '6px 8px';
      }
      const defaultEmpty = compactPlaceholder ? '点击添加备注' : '暂无备注';
      placeholder.textContent = chrome.i18n.getMessage('clickToAddNote') || emptyFallback || defaultEmpty;
      fragment.appendChild(placeholder);
    }

    return fragment;
  },

  fillNoteContentArea(contentEl, noteData, options = {}) {
    const hasContent = Boolean(noteData && noteData.content && String(noteData.content).trim());
    contentEl.classList.toggle('github-notes-content--has-note', hasContent);
    contentEl.classList.toggle('github-notes-content--empty', !hasContent);
    contentEl.replaceChildren();
    contentEl.appendChild(this.buildNoteContentNodes(noteData, options));
  }
  };

  globalThis.GitHubNotesDom = GitHubNotesDom;
})();