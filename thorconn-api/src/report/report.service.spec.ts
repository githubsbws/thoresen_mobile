import { PrismaService } from '../prisma/prisma.service';
import { ReportService } from './report.service';

describe('ReportService.getOverviewReport', () => {
  it('returns overview rows without selecting absent legacy columns', async () => {
    const prisma = {
      tbl_course_online: { count: jest.fn().mockResolvedValue(1) },
      tbl_department: { findMany: jest.fn().mockResolvedValue([]) },
      tbl_position: { findMany: jest.fn().mockResolvedValue([]) },
      tbl_division: { findMany: jest.fn().mockResolvedValue([]) },
      tbl_users: {
        findMany: jest.fn(({ select }) => {
          if (!select) {
            throw new Error('Unknown column tbl_users.updated_at');
          }

          return [
            {
              id: 1,
              username: 'test',
              email: 'test@example.com',
              department_id: null,
              position_id: null,
              division_id: null,
              status: 1,
              create_at: new Date('2026-01-01T00:00:00Z'),
              tbl_profiles: null,
            },
          ];
        }),
      },
    } as unknown as PrismaService;

    const result = await new ReportService(prisma).getOverviewReport({});

    expect(result.totalResults).toBe(1);
    expect(result.data[0].username).toBe('test');
  });

  it('filters users by the selected Division', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const prisma = {
      tbl_course_online: { count: jest.fn().mockResolvedValue(0) },
      tbl_department: { findMany: jest.fn().mockResolvedValue([]) },
      tbl_position: { findMany: jest.fn().mockResolvedValue([]) },
      tbl_division: {
        findMany: jest.fn().mockResolvedValue([
          { id: 3, div_title: 'HR & ADM' },
        ]),
      },
      tbl_users: { findMany },
    } as unknown as PrismaService;

    await new ReportService(prisma).getOverviewReport({
      division: 'HR & ADM',
    });

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          AND: expect.arrayContaining([
            {
              OR: [
                { division_id: { in: ['3'] } },
                {
                  tbl_profiles: {
                    division_title: { contains: 'HR & ADM' },
                  },
                },
              ],
            },
          ]),
        }),
      }),
    );
  });

  it.each([
    ['ship', 1],
    ['Ship Staff', 1],
    ['พนักงานเรือ', 1],
    ['office', 2],
    ['Office Staff', 2],
    ['พนักงานสำนักงาน', 2],
  ])('filters by employee type %s', async (employeeType, typeId) => {
    const findMany = jest.fn().mockResolvedValue([]);
    const prisma = {
      tbl_course_online: { count: jest.fn().mockResolvedValue(0) },
      tbl_department: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: 7, dep_title: 'HR & ADM' }]),
      },
      tbl_position: { findMany: jest.fn().mockResolvedValue([]) },
      tbl_division: { findMany: jest.fn().mockResolvedValue([]) },
      tbl_users: { findMany },
    } as unknown as PrismaService;

    await new ReportService(prisma).getOverviewReport({
      employeeType,
      department: 'HR',
    });

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          AND: expect.arrayContaining([
            { tbl_profiles: { department: { equals: 'HR' } } },
            { tbl_profiles: { type_employee: typeId } },
          ]),
        }),
      }),
    );
  });

  it.each([
    'ACT',
    'ADM',
    'BIU',
    'Chartering',
    'FIN',
    'HR',
    'Ins. & Clam',
    'MAR',
    'MOD Center',
    'MPD',
    'MTT',
    'Operation',
    'Procurement',
    'QAS',
    'TCB Center',
    'Technical',
  ])('filters Office Staff by the exact department option %s', async (department) => {
    const findMany = jest.fn().mockResolvedValue([]);
    const prisma = {
      tbl_course_online: { count: jest.fn().mockResolvedValue(0) },
      tbl_department: {
        findMany: jest.fn().mockResolvedValue([
          { id: 7, dep_title: 'HR & ADM' },
          { id: 9, dep_title: 'FIN & ACT' },
        ]),
      },
      tbl_position: { findMany: jest.fn().mockResolvedValue([]) },
      tbl_division: { findMany: jest.fn().mockResolvedValue([]) },
      tbl_users: { findMany },
    } as unknown as PrismaService;

    await new ReportService(prisma).getOverviewReport({
      employeeType: 'office',
      department,
    });

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          AND: expect.arrayContaining([
            { tbl_profiles: { department: { equals: department } } },
            { tbl_profiles: { type_employee: 2 } },
          ]),
        }),
      }),
    );
  });

});
