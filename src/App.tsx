import React, { useCallback, useEffect, useState } from 'react';
import { AdminView } from './components/AdminView.tsx';
import { ChristmasAtmosphereProvider } from './components/ChristmasAtmosphere.tsx';
import { DrawView } from './components/DrawView.tsx';
import { AdminSnowfallBackdrop } from './components/NoelDecorations.tsx';
import { RevealView } from './components/RevealView.tsx';
import type { PublicEventStatusResponse } from './shared/types.ts';

export default function App() {
  const [routePath, setRoutePath] = useState<string>(() => window.location.pathname || '/draw');
  const [queryCode, setQueryCode] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('code') || '';
  });

  // In-memory Admin session token (never persisted in localStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);

  // Server clock offset: serverTime - client Date.now()
  const [serverOffsetMs, setServerOffsetMs] = useState<number>(0);
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  const [eventStatus, setEventStatus] = useState<PublicEventStatusResponse | null>(null);

  const syncServerTime = useCallback((serverTimeMs: number) => {
    setServerOffsetMs(serverTimeMs - Date.now());
  }, []);

  const fetchPublicStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/status');
      if (!res.ok) return;
      const data = (await res.json()) as PublicEventStatusResponse;
      setEventStatus(data);
      if (typeof data.serverTime === 'number') {
        syncServerTime(data.serverTime);
      }
    } catch {
      // Ignore transient network errors
    }
  }, [syncServerTime]);

  useEffect(() => {
    fetchPublicStatus();
    const pollTimer = setInterval(fetchPublicStatus, 4000);
    return () => clearInterval(pollTimer);
  }, [fetchPublicStatus]);

  // 1-second ticker for server-synced countdowns
  useEffect(() => {
    const tickTimer = setInterval(() => {
      setNowTick(Date.now());
    }, 1000);
    return () => clearInterval(tickTimer);
  }, []);

  // Browser history popstate listener
  useEffect(() => {
    const onPopState = () => {
      setRoutePath(window.location.pathname || '/draw');
      const params = new URLSearchParams(window.location.search);
      setQueryCode(params.get('code') || '');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((fullPath: string) => {
    window.history.pushState({}, '', fullPath);
    const url = new URL(fullPath, window.location.origin);
    setRoutePath(url.pathname || '/draw');
    setQueryCode(url.searchParams.get('code') || '');
  }, []);

  const serverNowMs = nowTick + serverOffsetMs;
  const activeRoute =
    routePath.startsWith('/reveal')
      ? 'REVEAL'
      : routePath.startsWith('/admin')
        ? 'ADMIN'
        : 'DRAW';

  const isLightAdminConsole = activeRoute === 'ADMIN' && Boolean(adminToken);

  return (
    <ChristmasAtmosphereProvider active={!isLightAdminConsole}>
      <div
        className={`min-h-dvh overflow-x-hidden flex flex-col relative ${
          isLightAdminConsole ? 'bg-[#FDF6EE] text-[#1C1917]' : 'text-white'
        }`}
      >
        {/* Daylight frost backdrop strictly for logged-in light Admin console */}
        {isLightAdminConsole && <AdminSnowfallBackdrop />}

        {/* Layer 4 (z-5): Content Cards cleanly between Layer 3 snow (z-2) and Layer 5 fg snow (z-6) */}
        <main className="flex-1 relative z-[5] flex flex-col">
          {activeRoute === 'DRAW' && (
            <DrawView
              eventStatus={eventStatus}
              serverNowMs={serverNowMs}
              initialCode={queryCode}
              onRefreshStatus={fetchPublicStatus}
            />
          )}

          {activeRoute === 'REVEAL' && (
            <RevealView
              serverNowMs={serverNowMs}
              onSyncServerTime={syncServerTime}
            />
          )}

          {activeRoute === 'ADMIN' && (
            <AdminView
              adminToken={adminToken}
              onSetAdminToken={setAdminToken}
              serverNowMs={serverNowMs}
              onSyncServerTime={syncServerTime}
              onNavigate={navigate}
            />
          )}
        </main>
      </div>
    </ChristmasAtmosphereProvider>
  );
}
