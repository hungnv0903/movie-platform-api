import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { FilmReportsService } from './film-reports.service.js';

describe('FilmReportsService', () => {
  const validReportId = '507f1f77bcf86cd799439021';
  let filmReportModel: any;
  let movieModel: any;
  let service: FilmReportsService;

  beforeEach(() => {
    filmReportModel = vi.fn();
    filmReportModel.findByIdAndDelete = vi.fn();
    filmReportModel.findByIdAndUpdate = vi.fn();
    filmReportModel.find = vi.fn();
    filmReportModel.countDocuments = vi.fn();

    movieModel = {
      findOne: vi.fn(),
    };
    service = new FilmReportsService(filmReportModel, movieModel);
  });

  it('deletes report by _id directly without filtering by admin user_id', async () => {
    filmReportModel.findByIdAndDelete.mockReturnValue({
      exec: vi.fn().mockResolvedValue({ _id: validReportId }),
    });

    const result = await service.remove(validReportId);

    expect(filmReportModel.findByIdAndDelete).toHaveBeenCalledWith(validReportId);
    expect(result).toEqual({ message: 'Xóa báo cáo thành công' });
  });

  it('throws BadRequestException when removing with invalid ObjectId', async () => {
    await expect(service.remove('invalid-id')).rejects.toThrow(BadRequestException);
    expect(filmReportModel.findByIdAndDelete).not.toHaveBeenCalled();
  });

  it('throws NotFoundException when movie cannot be resolved on create', async () => {
    movieModel.findOne.mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockReturnValue({
          exec: vi.fn().mockResolvedValue(null),
        }),
      }),
    });

    await expect(
      service.create(undefined, {
        movie_id: 'non-existent-slug',
        issue_type: 'link_die',
        description: 'broken link',
      }),
    ).rejects.toThrow(NotFoundException);
  });
});
