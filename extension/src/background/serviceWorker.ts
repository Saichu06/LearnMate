import { handleYouTubeFetchMessage } from './youtubeFetchBridge';

/**
 * LearnMate Manifest V3 background service worker.
 * - Configures the Chrome Side Panel to open when the user clicks the extension toolbar icon.
 * - Mediates strictly allowlisted YouTube watch/timedtext fetches for desktop and mobile origins.
 */

chrome.runtime.onInstalled.addListener(() => {
  if (chrome.sidePanel?.setPanelBehavior) {
    chrome.sidePanel
      .setPanelBehavior({ openPanelOnActionClick: true })
      .catch((error) => {
        console.error('[LearnMate] Failed to configure side panel behavior:', error);
      });
  }
});

chrome.action.onClicked.addListener((tab) => {
  if (tab.windowId !== undefined && chrome.sidePanel?.open) {
    chrome.sidePanel.open({ windowId: tab.windowId }).catch((error) => {
      console.error('[LearnMate] Failed to open side panel:', error);
    });
  }
});

chrome.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
  if (
    message &&
    typeof message === 'object' &&
    (message as { type?: unknown }).type === 'FETCH_YOUTUBE_RESOURCE'
  ) {
    // Only accept requests originating from our own extension / YouTube content script tabs.
    const senderUrl = sender.tab?.url ?? '';
    const isFromYouTubeTab =
      sender.id === chrome.runtime.id &&
      (senderUrl.startsWith('https://www.youtube.com/') ||
        senderUrl.startsWith('https://m.youtube.com/'));

    if (!isFromYouTubeTab) {
      sendResponse({
        ok: false,
        status: 0,
        contentType: '',
        body: '',
        errorKind: 'REQUEST_CONSTRUCTION_ERROR',
        errorMessage: 'Unauthorized sender for YouTube fetch bridge.',
      });
      return true;
    }

    void handleYouTubeFetchMessage(message).then(sendResponse);
    return true;
  }

  return false;
});
