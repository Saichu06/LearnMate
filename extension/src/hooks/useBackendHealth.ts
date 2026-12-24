import { useCallback, useEffect, useState } from 'react';
import { fetchBackendHealth } from '../api/healthApi';
import type { HealthStatus } from '../types/learning';

export type BackendConnectionState = 'checking' | 'online' | 'offline';

export interface UseBackendHealthResult {
  connectionState: BackendConnectionState;
  health: HealthStatus | null;
  errorMessage: string | null;
  recheck: () => void;
}

/**
 * Checks connectivity to the local LearnMate Spring Boot backend via {@code GET /api/v1/health}.
 */
export function useBackendHealth(): UseBackendHealthResult {
  const [connectionState, setConnectionState] = useState<BackendConnectionState>('checking');
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const checkHealth = useCallback(async (signal?: AbortSignal) => {
    setConnectionState('checking');
    setErrorMessage(null);

    try {
      const response = await fetchBackendHealth(undefined, signal);
      setHealth(response.data);
      setConnectionState('online');
    } catch (error) {
      if (signal?.aborted) {
        return;
      }
      setHealth(null);
      setConnectionState('offline');
      setErrorMessage(
        error instanceof Error ? error.message : 'Unable to connect to local backend'
      );
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void checkHealth(controller.signal);

    return () => {
      controller.abort();
    };
  }, [checkHealth]);

  const recheck = useCallback(() => {
    void checkHealth();
  }, [checkHealth]);

  return { connectionState, health, errorMessage, recheck };
}
