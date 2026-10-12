import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';

export interface TmdbPersonResult {
  avatarUrl?: string;
  bio?: string;
  nationality?: string;
  birthday?: Date;
  tmdbId?: number;
  name?: string;
}

@Injectable()
export class TmdbService {
  private readonly logger = new Logger(TmdbService.name);
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly imageBaseUrl: string;

  constructor(private configService: ConfigService) {
    this.apiKey = this.configService.getOrThrow<string>('TMDB_API_KEY');
    this.baseUrl = this.configService.getOrThrow<string>('TMDB_BASE_URL');
    this.imageBaseUrl = this.configService.getOrThrow<string>('TMDB_IMAGE_BASE_URL');
  }

  /**
   * Bỏ dấu tiếng Việt để tìm kiếm bổ sung nếu tìm có dấu không ra
   */
  private removeVietnameseTones(str: string): string {
    return str
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .trim();
  }

  /**
   * Chuẩn hóa quốc gia từ place_of_birth của TMDB
   */
  private extractCountry(placeOfBirth?: string): string {
    if (!placeOfBirth) return '';
    const parts = placeOfBirth.split(',').map((p) => p.trim());
    const lastPart = parts[parts.length - 1];
    
    // Map một số quốc gia phổ biến sang tiếng Việt
    const countryMap: Record<string, string> = {
      USA: 'Mỹ',
      'United States': 'Mỹ',
      China: 'Trung Quốc',
      Taiwan: 'Đài Loan',
      'Hong Kong': 'Hồng Kông',
      'South Korea': 'Hàn Quốc',
      Korea: 'Hàn Quốc',
      Japan: 'Nhật Bản',
      UK: 'Anh',
      'United Kingdom': 'Anh',
      England: 'Anh',
      France: 'Pháp',
      Germany: 'Đức',
      Canada: 'Canada',
      Australia: 'Úc',
      Thailand: 'Thái Lan',
      Vietnam: 'Việt Nam',
      India: 'Ấn Độ',
      Spain: 'Tây Ban Nha',
      Italy: 'Ý',
    };

    return countryMap[lastPart] || lastPart || placeOfBirth;
  }

  /**
   * Tìm kiếm diễn viên trên TMDB theo tên và trả về avatar, tiểu sử, ngày sinh, quốc tịch
   */
  async searchPerson(actorName: string): Promise<TmdbPersonResult | null> {
    const cleanName = actorName.trim();
    if (!cleanName) return null;

    try {
      // 1. Thử tìm với tên gốc
      let match = await this.queryTmdbPerson(cleanName);

      // 2. Nếu không tìm thấy hoặc kết quả không có ảnh, thử tìm với tên không dấu
      if (!match || !match.profile_path) {
        const unaccented = this.removeVietnameseTones(cleanName);
        if (unaccented !== cleanName) {
          const fallbackMatch = await this.queryTmdbPerson(unaccented);
          if (fallbackMatch?.profile_path) {
            match = fallbackMatch;
          } else if (!match && fallbackMatch) {
            match = fallbackMatch;
          }
        }
      }

      if (!match) {
        return null;
      }

      const avatarUrl = match.profile_path
        ? `${this.imageBaseUrl}${match.profile_path}`
        : undefined;

      // 3. Lấy thêm thông tin chi tiết (tiểu sử, ngày sinh, nơi sinh) nếu có id
      let bio: string | undefined;
      let nationality: string | undefined;
      let birthday: Date | undefined;

      if (match.id) {
        try {
          const detailRes = await axios.get(
            `${this.baseUrl}/person/${match.id}`,
            {
              params: {
                api_key: this.apiKey,
                language: 'vi-VN',
              },
              timeout: 6000,
            },
          );

          const detail = detailRes.data;
          bio = detail?.biography?.trim() || undefined;

          // Nếu tiểu sử tiếng Việt trống, lấy tiểu sử tiếng Anh
          if (!bio) {
            const enDetailRes = await axios.get(
              `${this.baseUrl}/person/${match.id}`,
              {
                params: {
                  api_key: this.apiKey,
                  language: 'en-US',
                },
                timeout: 6000,
              },
            );
            bio = enDetailRes.data?.biography?.trim() || undefined;
          }

          if (detail?.place_of_birth) {
            nationality = this.extractCountry(detail.place_of_birth);
          }

          if (detail?.birthday) {
            const bDate = new Date(detail.birthday);
            if (!isNaN(bDate.getTime())) {
              birthday = bDate;
            }
          }
        } catch {
          // Bỏ qua lỗi lấy detail nếu chỉ lấy được avatar từ search
        }
      }

      return {
        avatarUrl,
        bio,
        nationality,
        birthday,
        tmdbId: match.id,
        name: match.name,
      };
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unknown error';
      this.logger.warn(`Lỗi tìm kiếm TMDB cho diễn viên "${actorName}": ${msg}`);
      return null;
    }
  }

  /**
   * Gọi API tìm kiếm person trên TMDB
   */
  private async queryTmdbPerson(query: string): Promise<any | null> {
    try {
      const response = await axios.get(`${this.baseUrl}/search/person`, {
        params: {
          api_key: this.apiKey,
          query,
          include_adult: false,
        },
        timeout: 6000,
      });

      const results = response.data?.results as any[];
      if (!results || results.length === 0) return null;

      // Ưu tiên kết quả có ảnh đại diện profile_path và có độ phổ biến cao nhất
      const withPhoto = results.filter((r) => r.profile_path);
      if (withPhoto.length > 0) {
        withPhoto.sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
        return withPhoto[0];
      }

      return results[0];
    } catch {
      return null;
    }
  }
}
