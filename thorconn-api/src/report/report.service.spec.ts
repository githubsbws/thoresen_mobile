import { PrismaService } from '../prisma/prisma.service';
import { ReportService } from './report.service';

describe('ReportService.getTestReport', () => {
  it.each([
    ['ship', 1, 21],
    ['Ship Staff', 1, 21],
    ['Office Staff', 2, 34],
  ])(
    'limits test scores to users with selected employee type %s',
    async (employeeType, typeId, userId) => {
      const scoreFindMany = jest.fn().mockResolvedValue([]);
      const profileFindMany = jest
        .fn()
        .mockResolvedValue([{ user_id: userId }]);
      const prisma = {
        tbl_course_online: { findMany: jest.fn().mockResolvedValue([]) },
        tbl_coursescore: { findMany: scoreFindMany },
        tbl_profiles: { findMany: profileFindMany },
      } as unknown as PrismaService;

      await new ReportService(prisma).getTestReport({ employeeType });

      expect(profileFindMany).toHaveBeenCalledWith({
        where: { type_employee: typeId },
        select: { user_id: true },
      });
      expect(scoreFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { user_id: { in: [userId] } },
        }),
      );
    },
  );

  it('does not restrict test scores when employee type is not selected', async () => {
    const scoreFindMany = jest.fn().mockResolvedValue([]);
    const profileFindMany = jest.fn();
    const prisma = {
      tbl_course_online: { findMany: jest.fn().mockResolvedValue([]) },
      tbl_coursescore: { findMany: scoreFindMany },
      tbl_profiles: { findMany: profileFindMany },
    } as unknown as PrismaService;

    await new ReportService(prisma).getTestReport({
      employeeType: 'select type',
    });

    expect(profileFindMany).not.toHaveBeenCalled();
    expect(scoreFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: {} }),
    );
  });

  it('combines employee type, department, position, and level filters for users', async () => {
    const userFindMany = jest.fn().mockResolvedValue([{ id: 21 }]);
    const scoreFindMany = jest.fn().mockResolvedValue([]);
    const prisma = {
      tbl_course_online: { findMany: jest.fn().mockResolvedValue([]) },
      tbl_department: {
        findMany: jest.fn().mockResolvedValue([{ id: 7, dep_title: 'HR' }]),
      },
      tbl_position: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: 3, position_title: 'MASTER' }]),
      },
      tbl_users: { findMany: userFindMany },
      tbl_profiles: { findMany: jest.fn().mockResolvedValue([]) },
      tbl_coursescore: { findMany: scoreFindMany },
    } as unknown as PrismaService;

    await new ReportService(prisma).getTestReport({
      employeeType: 'Ship Staff',
      department: 'HR',
      position: 'MASTER',
      level: 'G3',
    });

    expect(userFindMany).toHaveBeenCalledWith({
      where: {
        AND: [
          { tbl_profiles: { type_employee: 1 } },
          { group: 'G3' },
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
      select: { id: true },
    });
    expect(scoreFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { user_id: { in: [21] } },
      }),
    );
  });

  it.each([
    ['pass', 'y'],
    ['fail', 'n'],
    ['incomplete', null],
  ])(
    'applies the selected %s status and year bounds to test scores',
    async (status, scorePast) => {
      const scoreFindMany = jest.fn().mockResolvedValue([]);
      const prisma = {
        tbl_course_online: { findMany: jest.fn().mockResolvedValue([]) },
        tbl_coursescore: { findMany: scoreFindMany },
        tbl_profiles: { findMany: jest.fn().mockResolvedValue([]) },
      } as unknown as PrismaService;

      await new ReportService(prisma).getTestReport({
        status,
        startDate: '15-06-2021',
        endDate: '10-02-2025',
        fromYear: '2022',
        toYear: '2024',
      });

      expect(scoreFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            score_past: scorePast,
            create_date: {
              gte: new Date(2022, 0, 1),
              lte: new Date(2024, 11, 31, 23, 59, 59, 999),
            },
          },
        }),
      );
    },
  );

  it('displays incomplete scores with an incomplete status', async () => {
    const prisma = {
      tbl_course_online: { findMany: jest.fn().mockResolvedValue([]) },
      tbl_coursescore: {
        findMany: jest.fn().mockResolvedValue([
          {
            score_id: 1,
            user_id: 21,
            course_id: null,
            create_date: null,
            score_past: null,
            score_number: null,
            score_total: null,
          },
        ]),
      },
      tbl_profiles: { findMany: jest.fn().mockResolvedValue([]) },
    } as unknown as PrismaService;

    const result = await new ReportService(prisma).getTestReport({});

    expect(result.data[0].status).toBe('INCOMPLETE');
  });

  it('returns no scores when the selected course has no matches', async () => {
    const courseFindMany = jest.fn().mockResolvedValue([]);
    const scoreFindMany = jest.fn().mockResolvedValue([]);
    const prisma = {
      tbl_course_online: { findMany: courseFindMany },
      tbl_coursescore: { findMany: scoreFindMany },
      tbl_profiles: { findMany: jest.fn().mockResolvedValue([]) },
    } as unknown as PrismaService;

    await new ReportService(prisma).getTestReport({ course: 'Unknown course' });

    expect(scoreFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { course_id: { in: [] } },
      }),
    );
  });
});

describe('ReportService.getEvaluationReport', () => {
  const evalRows = [
    {
      choiceId: 194,
      topic: 'Overall satisfaction',
      surveyName: 'Evaluation Form',
      avgScore: 8.5,
      respondents: 30,
    },
  ];

  function buildPrisma(overrides: Record<string, unknown> = {}) {
    return {
      tbl_users: { findMany: jest.fn().mockResolvedValue([{ id: 21 }]) },
      tbl_department: { findMany: jest.fn().mockResolvedValue([]) },
      tbl_position: { findMany: jest.fn().mockResolvedValue([]) },
      tbl_course_online: { findMany: jest.fn().mockResolvedValue([]) },
      $queryRawUnsafe: jest.fn().mockResolvedValue(evalRows),
      ...overrides,
    } as unknown as PrismaService;
  }

  it('aggregates evaluation scores per topic from questionnaire answers', async () => {
    const prisma = buildPrisma();

    const result = await new ReportService(prisma).getEvaluationReport({});

    expect(result.data).toEqual([
      {
        id: 194,
        topic: 'Overall satisfaction',
        course: 'Evaluation Form',
        score: '4.3 / 5.0',
        numericScore: 4.3,
        totalEvaluators: 30,
      },
    ]);
    expect(result.chartData).toEqual([
      { label: 'Overall satisfa...', value: 86 },
    ]);
  });

  it('limits evaluation scores to users with the selected employee type', async () => {
    const userFindMany = jest
      .fn()
      .mockResolvedValue([{ id: 21 }, { id: 22 }]);
    const queryRawUnsafe = jest.fn().mockResolvedValue(evalRows);
    const prisma = buildPrisma({
      tbl_users: { findMany: userFindMany },
      $queryRawUnsafe: queryRawUnsafe,
    });

    await new ReportService(prisma).getEvaluationReport({
      employeeType: 'Ship Staff',
    });

    expect(userFindMany).toHaveBeenCalledWith({
      where: { tbl_profiles: { type_employee: 1 } },
      select: { id: true },
    });
    expect(queryRawUnsafe).toHaveBeenCalledWith(
      expect.stringContaining('qa.user_id IN'),
      21,
      22,
    );
  });

  it('filters evaluation scores by selected department', async () => {
    const userFindMany = jest
      .fn()
      .mockResolvedValue([{ id: 21 }, { id: 22 }]);
    const queryRawUnsafe = jest.fn().mockResolvedValue(evalRows);
    const prisma = buildPrisma({
      tbl_users: { findMany: userFindMany },
      tbl_department: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: 4, dep_title: 'DECK DEPARTMENT' }]),
      },
      $queryRawUnsafe: queryRawUnsafe,
    });

    await new ReportService(prisma).getEvaluationReport({
      department: 'DECK DEPARTMENT',
    });

    expect(userFindMany).toHaveBeenCalledWith({
      where: {
        OR: [
          { department_id: { in: ['4'] } },
          {
            tbl_profiles: {
              department: { contains: 'DECK DEPARTMENT' },
            },
          },
        ],
      },
      select: { id: true },
    });
    expect(queryRawUnsafe).toHaveBeenCalledWith(
      expect.stringContaining('qa.user_id IN'),
      21,
      22,
    );
  });

  it('combines employee type and department filters for evaluation users', async () => {
    const userFindMany = jest.fn().mockResolvedValue([{ id: 21 }]);
    const prisma = buildPrisma({
      tbl_users: { findMany: userFindMany },
      tbl_department: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: 4, dep_title: 'DECK DEPARTMENT' }]),
      },
    });

    await new ReportService(prisma).getEvaluationReport({
      employeeType: 'Ship Staff',
      department: 'DECK DEPARTMENT',
    });

    expect(userFindMany).toHaveBeenCalledWith({
      where: {
        AND: [
          { tbl_profiles: { type_employee: 1 } },
          {
            OR: [
              { department_id: { in: ['4'] } },
              {
                tbl_profiles: {
                  department: { contains: 'DECK DEPARTMENT' },
                },
              },
            ],
          },
        ],
      },
      select: { id: true },
    });
  });

  it('filters evaluation scores by selected position', async () => {
    const userFindMany = jest.fn().mockResolvedValue([{ id: 21 }]);
    const prisma = buildPrisma({
      tbl_users: { findMany: userFindMany },
      tbl_position: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: 3, position_title: 'MASTER' }]),
      },
    });

    await new ReportService(prisma).getEvaluationReport({
      position: 'MASTER',
    });

    expect(userFindMany).toHaveBeenCalledWith({
      where: {
        OR: [
          { position_id: { in: ['3'] } },
          { tbl_profiles: { position: { contains: 'MASTER' } } },
        ],
      },
      select: { id: true },
    });
  });

  it('filters evaluation scores by selected level', async () => {
    const userFindMany = jest.fn().mockResolvedValue([{ id: 21 }]);
    const prisma = buildPrisma({
      tbl_users: { findMany: userFindMany },
    });

    await new ReportService(prisma).getEvaluationReport({ level: 'G3' });

    expect(userFindMany).toHaveBeenCalledWith({
      where: { group: 'G3' },
      select: { id: true },
    });
  });

  it('does not restrict users when no user selector is chosen', async () => {
    const userFindMany = jest.fn();
    const queryRawUnsafe = jest.fn().mockResolvedValue(evalRows);
    const prisma = buildPrisma({
      tbl_users: { findMany: userFindMany },
      $queryRawUnsafe: queryRawUnsafe,
    });

    await new ReportService(prisma).getEvaluationReport({
      employeeType: 'Select Employee Type',
      department: 'select department',
      position: 'select position',
      level: 'select level',
    });

    expect(userFindMany).not.toHaveBeenCalled();
    const [sql] = queryRawUnsafe.mock.calls[0];
    expect(sql).not.toContain('qa.user_id IN');
  });

  it('limits evaluation scores to the selected course and date range', async () => {
    const courseFindMany = jest
      .fn()
      .mockResolvedValue([{ course_id: 11 }, { course_id: 12 }]);
    const queryRawUnsafe = jest.fn().mockResolvedValue(evalRows);
    const prisma = buildPrisma({
      tbl_course_online: { findMany: courseFindMany },
      $queryRawUnsafe: queryRawUnsafe,
    });

    await new ReportService(prisma).getEvaluationReport({
      course: 'Safety',
      startDate: '01-01-2024',
      endDate: '31-12-2024',
    });

    expect(courseFindMany).toHaveBeenCalledWith({
      where: { course_title: { contains: 'Safety' }, active: 'y' },
      select: { course_id: true },
    });
    expect(queryRawUnsafe).toHaveBeenCalledWith(
      expect.stringContaining('qa.course_id IN'),
      11,
      12,
      new Date(2024, 0, 1),
      new Date(2024, 11, 31, 23, 59, 59, 999),
    );
  });

  it('returns no scores when the selected course has no matches', async () => {
    const queryRawUnsafe = jest.fn();
    const prisma = buildPrisma({
      tbl_course_online: { findMany: jest.fn().mockResolvedValue([]) },
      $queryRawUnsafe: queryRawUnsafe,
    });

    const result = await new ReportService(prisma).getEvaluationReport({
      course: 'Unknown course',
    });

    expect(queryRawUnsafe).not.toHaveBeenCalled();
    expect(result.totalResults).toBe(0);
    expect(result.data).toEqual([]);
  });
});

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
