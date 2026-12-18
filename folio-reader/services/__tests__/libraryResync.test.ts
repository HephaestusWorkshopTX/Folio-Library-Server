jest.mock('../kavitaAPI', () => ({
  kavitaAPI: {
    hasCredentials: jest.fn(),
    scanLibrary: jest.fn(),
    scanAllLibraries: jest.fn(),
  },
}));

jest.mock('../audiobookshelfAPI', () => ({
  absAPI: {
    hasCredentials: jest.fn(),
    scanLibrary: jest.fn(),
    scanAllLibraries: jest.fn(),
  },
}));

import { kavitaAPI } from '../kavitaAPI';
import { absAPI } from '../audiobookshelfAPI';
import { formatResyncError, resyncLibraries } from '../libraryResync';

const mockKavita = kavitaAPI as jest.Mocked<typeof kavitaAPI>;
const mockAbs = absAPI as jest.Mocked<typeof absAPI>;

describe('libraryResync', () => {
  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('scans both Kavita and Audiobookshelf when target is both and both are configured', async () => {
    mockKavita.hasCredentials.mockReturnValue(true);
    mockAbs.hasCredentials.mockReturnValue(true);
    mockKavita.scanAllLibraries.mockResolvedValue();
    mockAbs.scanAllLibraries.mockResolvedValue();

    const res = await resyncLibraries('both');

    expect(mockKavita.scanAllLibraries).toHaveBeenCalledTimes(1);
    expect(mockAbs.scanAllLibraries).toHaveBeenCalledTimes(1);
    expect(res.ok).toBe(true);
    expect(res.level).toBe('success');
    expect(res.succeeded).toEqual(['Kavita', 'Audiobookshelf']);
    expect(res.message).toContain('Kavita & Audiobookshelf');
  });

  it('skips unconfigured servers when target is both', async () => {
    mockKavita.hasCredentials.mockReturnValue(true);
    mockAbs.hasCredentials.mockReturnValue(false);
    mockKavita.scanAllLibraries.mockResolvedValue();

    const res = await resyncLibraries('both');

    expect(mockKavita.scanAllLibraries).toHaveBeenCalledTimes(1);
    expect(mockAbs.scanAllLibraries).not.toHaveBeenCalled();
    expect(res.ok).toBe(true);
    expect(res.succeeded).toEqual(['Kavita']);
  });

  it('reports partial failure honestly with admin-privilege hint on 403', async () => {
    mockKavita.hasCredentials.mockReturnValue(true);
    mockAbs.hasCredentials.mockReturnValue(true);
    mockKavita.scanAllLibraries.mockResolvedValue();
    mockAbs.scanAllLibraries.mockRejectedValue({ response: { status: 403 } });

    const res = await resyncLibraries('both');

    expect(res.ok).toBe(false);
    expect(res.level).toBe('error');
    expect(res.succeeded).toEqual(['Kavita']);
    expect(res.failed).toEqual([
      { server: 'Audiobookshelf', reason: 'requires admin privileges' },
    ]);
    expect(res.message).toContain('Kavita');
    expect(res.message).toContain('requires admin privileges');
  });

  it('targets a single Kavita or ABS library when library ID is supplied', async () => {
    mockKavita.hasCredentials.mockReturnValue(true);
    mockAbs.hasCredentials.mockReturnValue(true);
    mockKavita.scanLibrary.mockResolvedValue();
    mockAbs.scanLibrary.mockResolvedValue();

    await resyncLibraries('kavita', { kavitaLibraryId: 4 });
    expect(mockKavita.scanLibrary).toHaveBeenCalledWith(4);
    expect(mockKavita.scanAllLibraries).not.toHaveBeenCalled();

    await resyncLibraries('abs', { absLibraryId: 'lib-audio-1' });
    expect(mockAbs.scanLibrary).toHaveBeenCalledWith('lib-audio-1');
    expect(mockAbs.scanAllLibraries).not.toHaveBeenCalled();
  });

  it('returns info status when no servers are configured', async () => {
    mockKavita.hasCredentials.mockReturnValue(false);
    mockAbs.hasCredentials.mockReturnValue(false);

    const res = await resyncLibraries('both');

    expect(res.ok).toBe(false);
    expect(res.level).toBe('info');
    expect(res.message).toContain('Settings');
  });

  it('formats HTTP status and generic error messages cleanly', () => {
    expect(formatResyncError({ response: { status: 401 } })).toBe('requires admin privileges');
    expect(formatResyncError({ response: { status: 502 } })).toBe('HTTP 502');
    expect(formatResyncError(new Error('Network Error'))).toBe('Network Error');
  });
});
