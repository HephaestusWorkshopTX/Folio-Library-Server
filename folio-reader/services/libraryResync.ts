import { kavitaAPI } from './kavitaAPI';
import { absAPI } from './audiobookshelfAPI';

export type ResyncTarget = 'both' | 'kavita' | 'abs';

export interface ResyncOptions {
  kavitaLibraryId?: number | null;
  absLibraryId?: string | null;
}

export interface ResyncFailure {
  server: string;
  reason: string;
}

export interface ResyncResult {
  ok: boolean;
  succeeded: string[];
  failed: ResyncFailure[];
  message: string;
  level: 'success' | 'error' | 'info';
}

interface HttpLikeError {
  response?: { status?: number };
  message?: string;
}

export function formatResyncError(err: unknown): string {
  const e = err as HttpLikeError | null | undefined;
  const status = e?.response?.status;
  if (status === 401 || status === 403) {
    return 'requires admin privileges';
  }
  if (typeof status === 'number') {
    return `HTTP ${status}`;
  }
  return e?.message || 'scan failed';
}

/**
 * Trigger library rescans on Kavita, Audiobookshelf, or both configured servers.
 * Uses Promise.allSettled so one unreachable server does not block the other.
 */
export async function resyncLibraries(
  target: ResyncTarget,
  opts: ResyncOptions = {},
): Promise<ResyncResult> {
  const jobs: { server: string; run: () => Promise<void> }[] = [];

  const wantKavita = target === 'both' || target === 'kavita';
  const wantAbs = target === 'both' || target === 'abs';

  if (wantKavita && kavitaAPI.hasCredentials()) {
    jobs.push({
      server: 'Kavita',
      run: () =>
        opts.kavitaLibraryId != null
          ? kavitaAPI.scanLibrary(opts.kavitaLibraryId)
          : kavitaAPI.scanAllLibraries(),
    });
  }

  if (wantAbs && absAPI.hasCredentials()) {
    jobs.push({
      server: 'Audiobookshelf',
      run: () =>
        opts.absLibraryId
          ? absAPI.scanLibrary(opts.absLibraryId)
          : absAPI.scanAllLibraries(),
    });
  }

  if (jobs.length === 0) {
    return {
      ok: false,
      succeeded: [],
      failed: [],
      message: 'No library server configured — connect Kavita or Audiobookshelf in Settings.',
      level: 'info',
    };
  }

  const settled = await Promise.allSettled(jobs.map((job) => job.run()));
  const succeeded: string[] = [];
  const failed: ResyncFailure[] = [];

  settled.forEach((outcome, index) => {
    const server = jobs[index].server;
    if (outcome.status === 'fulfilled') {
      succeeded.push(server);
    } else {
      failed.push({ server, reason: formatResyncError(outcome.reason) });
    }
  });

  if (failed.length === 0) {
    const names = succeeded.join(' & ');
    return {
      ok: true,
      succeeded,
      failed,
      message: `Resync queued for ${names} — new files will appear shortly.`,
      level: 'success',
    };
  }

  const failSummary = failed.map((f) => `${f.server} (${f.reason})`).join(', ');
  if (succeeded.length > 0) {
    return {
      ok: false,
      succeeded,
      failed,
      message: `Resync queued for ${succeeded.join(' & ')}; failed: ${failSummary}`,
      level: 'error',
    };
  }

  return {
    ok: false,
    succeeded,
    failed,
    message: `Resync failed: ${failSummary}`,
    level: 'error',
  };
}
