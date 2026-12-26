// GitHub Notes — Service Worker 入口（勿调整 importScripts 顺序）
importScripts(
  'shared/constants.js',
  'shared/util.js',
  'shared/notes-store.js',
  'shared/settings-store.js',
  'shared/export-import.js',
  'shared/messaging.js',
  'background/message-handlers.js',
  'background/background-main.js'
);

GitHubNotesShared.util.silenceConsoleInProduction();

const gitHubNotesBackground = new GitHubNotesBackground();
self.gitHubNotesBackground = gitHubNotesBackground;