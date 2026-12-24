import { useCallback, useEffect, useState } from 'react';
import type { DetectedVideo, ExtensionMessage } from '../types/learning';
import { cleanYouTubeTitle, extractYouTubeVideoId } from '../utils/youtube';

export type VideoDetectionStatus = 'checking' | 'detected' | 'not_youtube' | 'unavailable';

export interface UseYouTubeVideoResult {
  status: VideoDetectionStatus;
  video: DetectedVideo | null;
  refresh: () => void;
}

function hasChromeTabsApi(): boolean {
  return typeof chrome !== 'undefined' && Boolean(chrome.tabs?.query);
}

/**
 * Detects the active browser tab's YouTube video using Chrome Tabs and Runtime Messaging APIs.
 * Falls back cleanly to URL/title inspection if the content script has not yet injected.
 */
export function useYouTubeVideo(): UseYouTubeVideoResult {
  const [status, setStatus] = useState<VideoDetectionStatus>('checking');
  const [video, setVideo] = useState<DetectedVideo | null>(null);

  const detectActiveTabVideo = useCallback(async () => {
    if (!hasChromeTabsApi()) {
      setVideo(null);
      setStatus('unavailable');
      return;
    }

    setStatus('checking');

    try {
      const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const tabUrl = activeTab?.url ?? '';
      const tabId = activeTab?.id;

      const parsedVideoId = extractYouTubeVideoId(tabUrl);
      if (!parsedVideoId || tabId === undefined) {
        setVideo(null);
        setStatus('not_youtube');
        return;
      }

      try {
        const message: ExtensionMessage = { type: 'GET_CURRENT_VIDEO' };
        const response = (await chrome.tabs.sendMessage(tabId, message)) as DetectedVideo | null;
        if (response?.videoId) {
          setVideo(response);
          setStatus('detected');
          return;
        }
      } catch {
        // Content script may not be active on pre-existing tabs before reload; fall back to tab metadata.
      }

      setVideo({
        videoId: parsedVideoId,
        title: cleanYouTubeTitle(activeTab.title ?? ''),
        url: tabUrl,
        isAvailable: true,
        transcriptAvailability: 'unknown',
        availableCaptionTracks: [],
        detectedAt: new Date().toISOString(),
      });
      setStatus('detected');
    } catch {
      setVideo(null);
      setStatus('unavailable');
    }
  }, []);

  useEffect(() => {
    void detectActiveTabVideo();

    if (!hasChromeTabsApi()) {
      return;
    }

    const handleTabActivated = () => {
      void detectActiveTabVideo();
    };

    const handleTabUpdated = (
      _tabId: number,
      changeInfo: chrome.tabs.TabChangeInfo,
      tab: chrome.tabs.Tab
    ) => {
      if (tab.active && (changeInfo.status === 'complete' || Boolean(changeInfo.url))) {
        void detectActiveTabVideo();
      }
    };

    const handleRuntimeMessage = (message: ExtensionMessage) => {
      if (message?.type === 'VIDEO_DETECTED') {
        if (message.payload) {
          setVideo(message.payload);
          setStatus('detected');
        } else {
          setVideo(null);
          setStatus('not_youtube');
        }
      }
    };

    chrome.tabs.onActivated.addListener(handleTabActivated);
    chrome.tabs.onUpdated.addListener(handleTabUpdated);
    chrome.runtime.onMessage.addListener(handleRuntimeMessage);

    return () => {
      chrome.tabs.onActivated.removeListener(handleTabActivated);
      chrome.tabs.onUpdated.removeListener(handleTabUpdated);
      chrome.runtime.onMessage.removeListener(handleRuntimeMessage);
    };
  }, [detectActiveTabVideo]);

  const refresh = useCallback(() => {
    void detectActiveTabVideo();
  }, [detectActiveTabVideo]);

  return { status, video, refresh };
}
