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

  it('filters users by the selected level in their group', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const prisma = {
      tbl_course_online: { count: jest.fn().mockResolvedValue(0) },
      tbl_department: { findMany: jest.fn().mockResolvedValue([]) },
      tbl_position: { findMany: jest.fn().mockResolvedValue([]) },
      tbl_division: { findMany: jest.fn().mockResolvedValue([]) },
      tbl_users: { findMany },
    } as unknown as PrismaService;

    await new ReportService(prisma).getOverviewReport({ level: 'G3' });

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          AND: [{ group: 'G3' }],
        }),
      }),
    );
  });

  it.each([
    ['Approved', 1],
    ['อนุมัติ', 1],
    ['Disapproved', 0],
    ['ไม่อนุมัติ', 0],
    ['Suspension', 2],
    ['ระงับการใช้งาน', 2],
  ])('filters by status %s', async (status, statusValue) => {
    const findMany = jest.fn().mockResolvedValue([]);
    const prisma = {
      tbl_course_online: { count: jest.fn().mockResolvedValue(0) },
      tbl_department: { findMany: jest.fn().mockResolvedValue([]) },
      tbl_position: { findMany: jest.fn().mockResolvedValue([]) },
      tbl_division: { findMany: jest.fn().mockResolvedValue([]) },
      tbl_users: { findMany },
    } as unknown as PrismaService;

    await new ReportService(prisma).getOverviewReport({ status });

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          AND: [{ status: statusValue }],
        }),
      }),
    );
  });

  it('displays the account status for each user', async () => {
    const users = [0, 1, 2].map((status, index) => ({
      id: index + 1,
      username: `user-${index + 1}`,
      email: null,
      department_id: null,
      position_id: null,
      division_id: null,
      status,
      create_at: null,
      tbl_profiles: null,
    }));
    const prisma = {
      tbl_course_online: { count: jest.fn().mockResolvedValue(0) },
      tbl_department: { findMany: jest.fn().mockResolvedValue([]) },
      tbl_position: { findMany: jest.fn().mockResolvedValue([]) },
      tbl_division: { findMany: jest.fn().mockResolvedValue([]) },
      tbl_users: { findMany: jest.fn().mockResolvedValue(users) },
    } as unknown as PrismaService;

    const result = await new ReportService(prisma).getOverviewReport({});

    expect(result.data.map((user) => user.status)).toEqual([
      'Disapproved',
      'Approved',
      'Suspension',
    ]);
  });

  it('filters users by the selected minimum and maximum age', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const prisma = {
      tbl_course_online: { count: jest.fn().mockResolvedValue(0) },
      tbl_department: { findMany: jest.fn().mockResolvedValue([]) },
      tbl_position: { findMany: jest.fn().mockResolvedValue([]) },
      tbl_division: { findMany: jest.fn().mockResolvedValue([]) },
      tbl_users: { findMany },
    } as unknown as PrismaService;

    await new ReportService(prisma).getOverviewReport({
      fromAge: '25',
      toAge: '40',
    });

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          AND: [{ tbl_profiles: { age: { gte: 25, lte: 40 } } }],
        }),
      }),
    );
  });

  it('filters users from the beginning of fromYear through the end of toYear', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const prisma = {
      tbl_course_online: { count: jest.fn().mockResolvedValue(0) },
      tbl_department: { findMany: jest.fn().mockResolvedValue([]) },
      tbl_position: { findMany: jest.fn().mockResolvedValue([]) },
      tbl_division: { findMany: jest.fn().mockResolvedValue([]) },
      tbl_users: { findMany },
    } as unknown as PrismaService;

    await new ReportService(prisma).getOverviewReport({
      fromYear: '2022',
      toYear: '2024',
    });

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          create_at: {
            gte: new Date(2022, 0, 1),
            lte: new Date(2024, 11, 31, 23, 59, 59, 999),
          },
        }),
      }),
    );
  });

  it('intersects year filters with the selected start and end dates', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const prisma = {
      tbl_course_online: { count: jest.fn().mockResolvedValue(0) },
      tbl_department: { findMany: jest.fn().mockResolvedValue([]) },
      tbl_position: { findMany: jest.fn().mockResolvedValue([]) },
      tbl_division: { findMany: jest.fn().mockResolvedValue([]) },
      tbl_users: { findMany },
    } as unknown as PrismaService;

    await new ReportService(prisma).getOverviewReport({
      fromYear: '2022',
      toYear: '2024',
      startDate: '15-06-2023',
      endDate: '10-02-2024',
    });

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          create_at: {
            gte: new Date(2023, 5, 15),
            lte: new Date(2024, 1, 10, 23, 59, 59, 999),
          },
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
