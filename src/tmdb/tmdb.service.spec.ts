import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TmdbService } from './tmdb.service.js';

function createService() {
  const config = {
    getOrThrow: (key: string) => {
      if (key === 'TMDB_API_KEY') return 'test-key';
      if (key === 'TMDB_BASE_URL') return 'https://api.themoviedb.org/3';
      if (key === 'TMDB_IMAGE_BASE_URL') return 'https://image.tmdb.org/t/p/w500';
      throw new Error(`Unexpected key: ${key}`);
    },
  } as unknown as ConfigService;

  return new TmdbService(config);
}

describe('TmdbService.searchMovieBackdrop', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('rejects old year mismatch and returns null when TMDB only has an older series', async () => {
    vi.spyOn(axios, 'get').mockResolvedValue({
      data: {
        results: [
          {
            id: 1,
            media_type: 'tv',
            name: 'Great Teacher Onizuka',
            first_air_date: '1999-06-30',
            backdrop_path: '/old.jpg',
            popularity: 100,
          },
        ],
      },
    });

    const service = createService();
    const res = await service.searchMovieBackdrop({
      name: 'Thầy Giáo Vĩ Đại Onizuka (Bản 2026)',
      originName: 'GTO (2026)',
      year: 2026,
      type: 'series',
    });

    expect(res).toBeNull();
  });

  it('splits "/" originName variants and returns w1280 backdrop URL for matching year and type', async () => {
    const getSpy = vi.spyOn(axios, 'get').mockImplementation(async (_url, config) => {
      const q = (config?.params as { query?: string })?.query;
      if (q === 'The Guardian Of Daxia') {
        return {
          data: {
            results: [
              {
                id: 42,
                media_type: 'tv',
                name: 'The Guardian of Daxia',
                first_air_date: '2026-09-30',
                backdrop_path: '/daxia.jpg',
                popularity: 80,
              },
            ],
          },
        };
      }
      return { data: { results: [] } };
    });

    const service = createService();
    const res = await service.searchMovieBackdrop({
      name: 'Người Giữ Mộ Đại Hạ',
      originName: 'Guardian of Xia Mausoleum / The Guardian Of Daxia',
      year: 2026,
      type: 'hoathinh',
    });

    expect(getSpy).toHaveBeenCalled();
    expect(res).toEqual({
      backdropUrl: 'https://image.tmdb.org/t/p/w1280/daxia.jpg',
      tmdbId: 42,
      mediaType: 'tv',
      title: 'The Guardian of Daxia',
      year: 2026,
    });
  });
});
