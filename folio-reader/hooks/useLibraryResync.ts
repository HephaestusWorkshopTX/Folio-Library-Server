import { useCallback, useEffect, useRef, useState } from 'react';
import { resyncLibraries, ResyncOptions, ResyncTarget } from '../services/libraryResync';
import { toast } from '../services/feedback';

const REFRESH_DELAY_MS = 2500;

/**
 * Coordinates library resync state (pending spinner, double-tap guard,
 * toast feedback, and delayed list refresh) for tab screens.
 */
export function useLibraryResync(
  target: ResyncTarget,
  opts: ResyncOptions & { onAfterResync?: () => void } = {},
) {
  const [resyncing, setResyncing] = useState(false);
  const inFlightRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { kavitaLibraryId, absLibraryId, onAfterResync } = opts;
  const afterRef = useRef(onAfterResync);
  afterRef.current = onAfterResync;

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const triggerResync = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setResyncing(true);
    try {
      const result = await resyncLibraries(target, {
        kavitaLibraryId,
        absLibraryId,
      });
      toast(result.message, result.level);
      if (result.succeeded.length > 0 && afterRef.current) {
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => {
          afterRef.current?.();
        }, REFRESH_DELAY_MS);
      }
    } finally {
      inFlightRef.current = false;
      setResyncing(false);
    }
  }, [target, kavitaLibraryId, absLibraryId]);

  return { resyncing, triggerResync };
}
