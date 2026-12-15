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

describe('ReportService.getTrainingReport', () => {
  it.each([
    ['Ship Staff', 1],
    ['ship', 1],
    ['shipstaff', 1],
    ['พนักงานเรือ', 1],
    ['พนักงานสำนักงาน', 2],
  ])('limits training statistics to %s users', async (employeeType, typeId) => {
    const profileFindMany = jest
      .fn()
      .mockResolvedValue([{ user_id: 7 }, { user_id: 8 }]);
    const scoreGroupBy = jest.fn().mockResolvedValue([
      { course_id: 11, score_past: 'y', _count: { score_id: 1 } },
      { course_id: 11, score_past: 'n', _count: { score_id: 1 } },
    ]);
    const prisma = {
      tbl_course_online: {
        findMany: jest.fn().mockResolvedValue([
          {
            course_id: 11,
            course_title: 'Safety',
            create_date: new Date('2026-01-01T00:00:00Z'),
          },
        ]),
      },
      tbl_profiles: { findMany: profileFindMany },
      tbl_coursescore: { groupBy: scoreGroupBy },
    } as unknown as PrismaService;

    const result = await new ReportService(prisma).getTrainingReport({
      employeeType,
    });

    expect(profileFindMany).toHaveBeenCalledWith({
      where: { type_employee: typeId },
      select: { user_id: true },
    });
    expect(scoreGroupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          course_id: { in: [11] },
          user_id: { in: [7, 8] },
        },
      }),
    );
    expect(result.data[0]).toMatchObject({
      totalTakers: 2,
      passedCount: 1,
      completionRateNumber: 50,
    });
  });

  it('does not include other users when the selected type has no profiles', async () => {
    const profileFindMany = jest.fn().mockResolvedValue([]);
    const scoreGroupBy = jest.fn().mockResolvedValue([]);
    const prisma = {
      tbl_course_online: {
        findMany: jest.fn().mockResolvedValue([
          {
            course_id: 11,
            course_title: 'Safety',
            create_date: new Date('2026-01-01T00:00:00Z'),
          },
        ]),
      },
      tbl_profiles: { findMany: profileFindMany },
      tbl_coursescore: { groupBy: scoreGroupBy },
    } as unknown as PrismaService;

    const result = await new ReportService(prisma).getTrainingReport({
      employeeType: 'Ship Staff',
    });

    expect(scoreGroupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          course_id: { in: [11] },
          user_id: { in: [] },
        },
      }),
    );
    expect(result.data[0]).toMatchObject({
      totalTakers: 0,
      passedCount: 0,
      completionRateNumber: 0,
    });
  });

  it.each([
    [
      'select type',
      {
        OR: [
          { department_id: { in: ['7'] } },
          { tbl_profiles: { department: { contains: 'HR' } } },
        ],
      },
    ],
    [
      'Ship Staff',
      {
        AND: [
          { tbl_profiles: { type_employee: 1 } },
          {
            OR: [
              { department_id: { in: ['7'] } },
              { tbl_profiles: { department: { contains: 'HR' } } },
            ],
          },
        ],
      },
    ],
  ])(
    'limits training statistics to the selected HR department for %s',
    async (employeeType, expectedUserWhere) => {
      const userFindMany = jest.fn().mockResolvedValue([{ id: 7 }, { id: 8 }]);
      const scoreGroupBy = jest
        .fn()
        .mockResolvedValue([
          { course_id: 11, score_past: 'y', _count: { score_id: 2 } },
        ]);
      const prisma = {
        tbl_course_online: {
          findMany: jest.fn().mockResolvedValue([
            {
              course_id: 11,
              course_title: 'Safety',
              create_date: new Date('2026-01-01T00:00:00Z'),
            },
          ]),
        },
        tbl_department: {
          findMany: jest
            .fn()
            .mockResolvedValue([{ id: 7, dep_title: 'HR & ADM' }]),
        },
        tbl_users: { findMany: userFindMany },
        tbl_profiles: { findMany: jest.fn() },
        tbl_coursescore: { groupBy: scoreGroupBy },
      } as unknown as PrismaService;

      const result = await new ReportService(prisma).getTrainingReport({
        employeeType,
        department: 'HR',
      });

      expect(userFindMany).toHaveBeenCalledWith({
        where: expectedUserWhere,
        select: { id: true },
      });
      expect(scoreGroupBy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            course_id: { in: [11] },
            user_id: { in: [7, 8] },
          },
        }),
      );
      expect(result.data[0]).toMatchObject({
        totalTakers: 2,
        passedCount: 2,
        completionRateNumber: 100,
      });
    },
  );

  it.each([
    [
      'select type',
      'select department',
      {
        OR: [
          { position_id: { in: ['3'] } },
          { tbl_profiles: { position: { contains: 'MASTER' } } },
        ],
      },
    ],
    [
      'Ship Staff',
      'HR',
      {
        AND: [
          { tbl_profiles: { type_employee: 1 } },
          {
            OR: [
              { department_id: { in: ['7'] } },
              { tbl_profiles: { department: { contains: 'HR' } } },
            ],
          },
          {
            OR: [
              { position_id: { in: ['3'] } },
              { tbl_profiles: { position: { contains: 'MASTER' } } },
            ],
          },
        ],
      },
    ],
  ])(
    'limits training statistics to MASTER position for %s and %s',
    async (employeeType, department, expectedUserWhere) => {
      const userFindMany = jest.fn().mockResolvedValue([{ id: 7 }, { id: 8 }]);
      const scoreGroupBy = jest
        .fn()
        .mockResolvedValue([
          { course_id: 11, score_past: 'y', _count: { score_id: 2 } },
        ]);
      const prisma = {
        tbl_course_online: {
          findMany: jest.fn().mockResolvedValue([
            {
              course_id: 11,
              course_title: 'Safety',
              create_date: new Date('2026-01-01T00:00:00Z'),
            },
          ]),
        },
        tbl_department: {
          findMany: jest
            .fn()
            .mockResolvedValue([{ id: 7, dep_title: 'HR & ADM' }]),
        },
        tbl_position: {
          findMany: jest
            .fn()
            .mockResolvedValue([{ id: 3, position_title: 'MASTER' }]),
        },
        tbl_users: { findMany: userFindMany },
        tbl_profiles: { findMany: jest.fn() },
        tbl_coursescore: { groupBy: scoreGroupBy },
      } as unknown as PrismaService;

      const result = await new ReportService(prisma).getTrainingReport({
        employeeType,
        department,
        position: 'MASTER',
      });

      expect(userFindMany).toHaveBeenCalledWith({
        where: expectedUserWhere,
        select: { id: true },
      });
      expect(scoreGroupBy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            course_id: { in: [11] },
            user_id: { in: [7, 8] },
          },
        }),
      );
      expect(result.data[0]).toMatchObject({
        totalTakers: 2,
        passedCount: 2,
        completionRateNumber: 100,
      });
    },
  );

  it('limits training statistics to users in the selected level', async () => {
    const userFindMany = jest.fn().mockResolvedValue([{ id: 7 }, { id: 8 }]);
    const scoreGroupBy = jest
      .fn()
      .mockResolvedValue([
        { course_id: 11, score_past: 'y', _count: { score_id: 2 } },
      ]);
    const prisma = {
      tbl_course_online: {
        findMany: jest.fn().mockResolvedValue([
          {
            course_id: 11,
            course_title: 'Safety',
            create_date: new Date('2026-01-01T00:00:00Z'),
          },
        ]),
      },
      tbl_users: { findMany: userFindMany },
      tbl_profiles: { findMany: jest.fn() },
      tbl_coursescore: { groupBy: scoreGroupBy },
    } as unknown as PrismaService;

    const result = await new ReportService(prisma).getTrainingReport({
      level: 'G3',
    });

    expect(userFindMany).toHaveBeenCalledWith({
      where: { group: 'G3' },
      select: { id: true },
    });
    expect(scoreGroupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          course_id: { in: [11] },
          user_id: { in: [7, 8] },
        },
      }),
    );
    expect(result.data[0]).toMatchObject({
      totalTakers: 2,
      passedCount: 2,
      completionRateNumber: 100,
    });
  });

  it('limits training statistics to Office Staff in the selected division', async () => {
    const userFindMany = jest.fn().mockResolvedValue([{ id: 7 }, { id: 8 }]);
    const divisionFindMany = jest
      .fn()
      .mockResolvedValue([{ id: 4, div_title: 'Marine Transport' }]);
    const scoreGroupBy = jest
      .fn()
      .mockResolvedValue([
        { course_id: 11, score_past: 'y', _count: { score_id: 2 } },
      ]);
    const prisma = {
      tbl_course_online: {
        findMany: jest.fn().mockResolvedValue([
          {
            course_id: 11,
            course_title: 'Safety',
            create_date: new Date('2026-01-01T00:00:00Z'),
          },
        ]),
      },
      tbl_division: { findMany: divisionFindMany },
      tbl_users: { findMany: userFindMany },
      tbl_profiles: { findMany: jest.fn() },
      tbl_coursescore: { groupBy: scoreGroupBy },
    } as unknown as PrismaService;

    const result = await new ReportService(prisma).getTrainingReport({
      employeeType: 'office',
      division: 'Marine',
    });

    expect(divisionFindMany).toHaveBeenCalledWith({
      select: { id: true, div_title: true },
    });
    expect(userFindMany).toHaveBeenCalledWith({
      where: {
        AND: [
          { tbl_profiles: { type_employee: 2 } },
          {
            OR: [
              { division_id: { in: ['4'] } },
              { tbl_profiles: { division_title: { contains: 'Marine' } } },
            ],
          },
        ],
      },
      select: { id: true },
    });
    expect(scoreGroupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          course_id: { in: [11] },
          user_id: { in: [7, 8] },
        },
      }),
    );
    expect(result.data[0]).toMatchObject({
      totalTakers: 2,
      passedCount: 2,
      completionRateNumber: 100,
    });
  });

  it('filters training courses to the inclusive selected year range', async () => {
    const courseFindMany = jest.fn().mockResolvedValue([]);
    const prisma = {
      tbl_course_online: { findMany: courseFindMany },
      tbl_coursescore: { groupBy: jest.fn().mockResolvedValue([]) },
    } as unknown as PrismaService;

    await new ReportService(prisma).getTrainingReport({
      fromYear: '2020',
      toYear: '2022',
    });

    expect(courseFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          create_date: {
            gte: new Date(2020, 0, 1),
            lte: new Date(2022, 11, 31, 23, 59, 59, 999),
          },
        }),
      }),
    );
  });

  it('intersects selected years with explicit training date filters', async () => {
    const courseFindMany = jest.fn().mockResolvedValue([]);
    const prisma = {
      tbl_course_online: { findMany: courseFindMany },
      tbl_coursescore: { groupBy: jest.fn().mockResolvedValue([]) },
    } as unknown as PrismaService;

    await new ReportService(prisma).getTrainingReport({
      fromYear: '2020',
      toYear: '2022',
      startDate: '15-06-2021',
      endDate: '30-09-2023',
    });

    expect(courseFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          create_date: {
            gte: new Date(2021, 5, 15),
            lte: new Date(2022, 11, 31, 23, 59, 59, 999),
          },
        }),
      }),
    );
  });
});
