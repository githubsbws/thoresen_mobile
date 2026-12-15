// src/report/report.service.ts
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '../../generated/prisma/client';

/** ค่าที่ frontend ส่งมาคือ placeholder (ยังไม่ได้เลือก) */
function isPlaceholder(val?: string): boolean {
  if (!val) return true;
  const lower = val.trim().toLowerCase();
  return (
    lower.startsWith('select') ||
    lower.startsWith('เลือก') ||
    lower === '' ||
    lower === 'undefined' ||
    lower === 'null' ||
    lower === 'all'
  );
}

function parseEmployeeTypeId(value?: string): number | undefined {
  if (!value || isPlaceholder(value)) return undefined;
  const employeeType = value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '');
  if (['ship', 'shipstaff', 'พนักงานเรือ'].includes(employeeType)) return 1;
  if (['office', 'officestaff', 'พนักงานสำนักงาน'].includes(employeeType)) {
    return 2;
  }
  return undefined;
}

type TestReportQuery = {
  course?: string;
  userId?: string;
  employeeType?: string;
  department?: string;
  position?: string;
  level?: string;
  status?: string;
  startDate?: string;
  endDate?: string;
  fromYear?: string;
  toYear?: string;
};

const userStatusByLabel: Record<string, number> = {
  approved: 1,
  'อนุมัติ': 1,
  disapproved: 0,
  'ไม่อนุมัติ': 0,
  suspension: 2,
  'ระงับการใช้งาน': 2,
};

const userStatusLabelByValue: Record<number, string> = {
  0: 'Disapproved',
  1: 'Approved',
  2: 'Suspension',
};

/** แปลง DD-MM-YYYY -> Date object */
function parseDMY(val?: string): Date | null {
  if (!val || val.trim() === '') return null;
  const parts = val.split('-');
  if (parts.length !== 3) return null;
  let [d, m, y] = parts;
  // กรณี format YYYY-MM-DD
  if (d.length === 4) {
    const temp = d;
    d = y;
    y = temp;
  }
  const date = new Date(Number(y), Number(m) - 1, Number(d));
  return isNaN(date.getTime()) ? null : date;
}

function parseYear(val?: string): number | null {
  const year = val?.trim();
  return year && /^\d{4}$/.test(year) ? Number(year) : null;
}

function parseAge(val?: string): number | null {
  const age = val?.trim();
  if (!age || !/^\d+$/.test(age)) return null;
  const parsedAge = Number(age);
  return Number.isSafeInteger(parsedAge) && parsedAge <= 2147483647
    ? parsedAge
    : null;
}

@Injectable()
export class ReportService {
  constructor(private readonly prisma: PrismaService) {}

  async getUserReport(userId: number) {
    const totalCourses = await this.prisma.tbl_course_online.count({
      where: { active: 'y', status: '1' },
    });
    const completedCourses = await this.prisma.tbl_coursepasscours.count({
      where: { passcours_user: userId },
    });
    return {
      userId,
      totalCourses,
      completedCourses,
      progressPercentage:
        totalCourses > 0 ? (completedCourses / totalCourses) * 100 : 0,
    };
  }

  /**
   * รายงานการลงทะเบียน (Register Reports): ภาพรวม, ลูกเรือ (Ship), และพนักงานสำนักงาน (Office)
   * ดึงข้อมูลจริงจาก tbl_users และ tbl_profiles พร้อม lookup ชื่อสังกัดจาก tbl_department และ tbl_position
   */
  async getOverviewReport(query: any) {
    const totalCourses = await this.prisma.tbl_course_online.count({
      where: { active: 'y' },
    });

    // Lookup maps สำหรับ Department และ Position
    const [depts, positions, divisions] = await Promise.all([
      this.prisma.tbl_department.findMany({
        select: { id: true, dep_title: true },
      }),
      this.prisma.tbl_position.findMany({
        select: { id: true, position_title: true },
      }),
      this.prisma.tbl_division.findMany({
        select: { id: true, div_title: true },
      }),
    ]);

    const deptMap = new Map<number, string>(
      depts.map((d) => [d.id, d.dep_title || '']),
    );
    const posMap = new Map<number, string>(
      positions.map((p) => [p.id, p.position_title || '']),
    );
    const divMap = new Map<number, string>(
      divisions.map((dv) => [dv.id, dv.div_title || '']),
    );

    const whereCondition: any = {
      del_status: 0,
    };

    if (!isPlaceholder(query.level)) {
      whereCondition.AND = [
        ...(whereCondition.AND || []),
        { group: query.level.trim() },
      ];
    }

    const selectedStatus =
      typeof query.status === 'string'
        ? userStatusByLabel[query.status.trim().toLowerCase()]
        : undefined;
    if (selectedStatus !== undefined) {
      whereCondition.AND = [
        ...(whereCondition.AND || []),
        { status: selectedStatus },
      ];
    }

    const fromAge = parseAge(query.fromAge);
    const toAge = parseAge(query.toAge);
    const ageRange: { gte?: number; lte?: number } = {};
    if (fromAge !== null) ageRange.gte = fromAge;
    if (toAge !== null) ageRange.lte = toAge;
    if (ageRange.gte !== undefined || ageRange.lte !== undefined) {
      whereCondition.AND = [
        ...(whereCondition.AND || []),
        { tbl_profiles: { age: ageRange } },
      ];
    }

    // กรองตาม Department ตาม selector ให้ตรงกับที่มีอยู่แล้ว
    if (!isPlaceholder(query.department)) {
      const target = query.department.trim().toLowerCase();
      const matchedDeptIds = depts
        .filter(
          (d) => d.dep_title && d.dep_title.toLowerCase().includes(target),
        )
        .map((d) => String(d.id));
      whereCondition.AND = [
        ...(whereCondition.AND || []),
        {
          OR: [
            { department_id: { in: matchedDeptIds } },
            {
              tbl_profiles: {
                department: { contains: query.department.trim() },
              },
            },
          ],
        },
      ];
    }

    // กรองตาม Division
    if (!isPlaceholder(query.division)) {
      const target = query.division.trim().toLowerCase();
      const matchedDivIds = divisions
        .filter(
          (division) =>
            division.div_title &&
            division.div_title.toLowerCase().includes(target),
        )
        .map((division) => String(division.id));

      whereCondition.AND = [
        ...(whereCondition.AND || []),
        {
          OR: [
            { division_id: { in: matchedDivIds } },
            {
              tbl_profiles: {
                division_title: { contains: query.division.trim() },
              },
            },
          ],
        },
      ];
    }

    // กรองตาม employeeType
    const employeeTypeId = parseEmployeeTypeId(query.employeeType);
    if (employeeTypeId !== undefined) {
      whereCondition.AND = [
        ...(whereCondition.AND || []),
        { tbl_profiles: { type_employee: employeeTypeId } },
      ];
    }

    // กรองตาม Position
    if (!isPlaceholder(query.position)) {
      const target = query.position.toLowerCase();
      const matchedPosIds = positions
        .filter(
          (p) =>
            p.position_title && p.position_title.toLowerCase().includes(target),
        )
        .map((p) => String(p.id));

      whereCondition.AND = [
        ...(whereCondition.AND || []),
        {
          OR: [
            { position_id: { in: matchedPosIds } },
            { tbl_profiles: { position: { contains: query.position } } },
          ],
        },
      ];
    }

    // กรองตามช่วงวันที่
    const sd = parseDMY(query.startDate);
    const ed = parseDMY(query.endDate);
    const fromYear = parseYear(query.fromYear);
    const toYear = parseYear(query.toYear);
    const createAtRange: { gte?: Date; lte?: Date } = {};

    if (sd) createAtRange.gte = sd;
    if (fromYear) {
      const startOfYear = new Date(fromYear, 0, 1);
      if (!createAtRange.gte || startOfYear > createAtRange.gte) {
        createAtRange.gte = startOfYear;
      }
    }

    if (ed) {
      // ขยายเวลาไปจนสุดวัน
      createAtRange.lte = new Date(
        ed.getTime() + 24 * 60 * 60 * 1000 - 1,
      );
    }
    if (toYear) {
      const endOfYear = new Date(toYear, 11, 31, 23, 59, 59, 999);
      if (!createAtRange.lte || endOfYear < createAtRange.lte) {
        createAtRange.lte = endOfYear;
      }
    }
    if (createAtRange.gte || createAtRange.lte) {
      whereCondition.create_at = createAtRange;
    }

    const users = await this.prisma.tbl_users.findMany({
      where: whereCondition,
      take: 100,
      orderBy: { create_at: 'desc' },
      select: {
        id: true,
        username: true,
        email: true,
        department_id: true,
        position_id: true,
        division_id: true,
        status: true,
        create_at: true,
        tbl_profiles: {
          select: {
            firstname: true,
            lastname: true,
            department: true,
            position: true,
            division_title: true,
          },
        },
      },
    });

    const data = users.map((u) => {
      const deptId = Number(u.department_id);
      const posId = Number(u.position_id);
      const divId = Number(u.division_id);

      const department =
        (!isNaN(deptId) && deptMap.get(deptId)) ||
        u.tbl_profiles?.department ||
        'General';
      const position =
        (!isNaN(posId) && posMap.get(posId)) ||
        u.tbl_profiles?.position ||
        'Staff';
      const division =
        (!isNaN(divId) && divMap.get(divId)) ||
        u.tbl_profiles?.division_title ||
        'General';

      const fullName =
        `${u.tbl_profiles?.firstname || ''} ${u.tbl_profiles?.lastname || ''}`.trim();
      const name = fullName || u.username || `User #${u.id}`;

      return {
        id: u.id,
        name,
        title: name,
        username: u.username,
        email: u.email,
        department,
        dept: department,
        position,
        pos: position,
        division,
        status: userStatusLabelByValue[u.status] || 'Pending',
        registerDate: u.create_at
          ? u.create_at.toISOString().split('T')[0]
          : 'N/A',
      };
    });

    // คำนวณสถิติจริงสำหรับนำไปวาดกราฟ (Group by Department)
    const deptStats: Record<string, number> = {};
    data.forEach((item) => {
      const label = item.department || 'Other';
      deptStats[label] = (deptStats[label] || 0) + 1;
    });
    const chartData = Object.entries(deptStats)
      .slice(0, 6)
      .map(([label, value]) => ({ label, value }));

    return {
      filters: query,
      totalResults: data.length,
      summary: { totalCourses, totalUsers: data.length },
      chartData,
      data,
    };
  }

  /**
   * รายงานการฝึกอบรม (Training Reports):
   * ดึงข้อมูลคอร์สจริงจาก tbl_course_online
   * และคำนวณสถิติอัตราการผ่าน (Completion Rate) จริงจาก tbl_coursescore
   */
  async getTrainingReport(query: any) {
    const where: any = { active: 'y', status: '1' };
    if (!isPlaceholder(query.course)) {
      where.course_title = { contains: query.course };
    }

    const sd = parseDMY(query.startDate);
    const ed = parseDMY(query.endDate);
    const fromYear = parseYear(query.fromYear);
    const toYear = parseYear(query.toYear);
    const createDateRange: { gte?: Date; lte?: Date } = {};
    if (sd) createDateRange.gte = sd;
    if (fromYear) {
      const startOfYear = new Date(fromYear, 0, 1);
      if (!createDateRange.gte || startOfYear > createDateRange.gte) {
        createDateRange.gte = startOfYear;
      }
    }
    if (ed) {
      const endOfDay = new Date(ed.getTime() + 24 * 60 * 60 * 1000 - 1);
      if (!createDateRange.lte || endOfDay < createDateRange.lte) {
        createDateRange.lte = endOfDay;
      }
    }
    if (toYear) {
      const endOfYear = new Date(toYear, 11, 31, 23, 59, 59, 999);
      if (!createDateRange.lte || endOfYear < createDateRange.lte) {
        createDateRange.lte = endOfYear;
      }
    }
    if (createDateRange.gte || createDateRange.lte) {
      where.create_date = createDateRange;
    }

    const courses = await this.prisma.tbl_course_online.findMany({
      where,
      take: 50,
      orderBy: { create_date: 'desc' },
      select: { course_id: true, course_title: true, create_date: true },
    });

    const courseIds = courses.map((c) => c.course_id);

    const scoreWhere: {
      course_id: { in: number[] };
      user_id?: { in: number[] };
    } = {
      course_id: { in: courseIds },
    };
    const employeeTypeId = parseEmployeeTypeId(query.employeeType);
    const department = isPlaceholder(query.department)
      ? undefined
      : query.department.trim();
    const division = isPlaceholder(query.division)
      ? undefined
      : query.division.trim();
    const position = isPlaceholder(query.position)
      ? undefined
      : query.position.trim();
    const level = isPlaceholder(query.level) ? undefined : query.level.trim();
    if (department || division || position || level) {
      const [departments, divisions, positions] = await Promise.all([
        department
          ? this.prisma.tbl_department.findMany({
              select: { id: true, dep_title: true },
            })
          : Promise.resolve(null),
        division
          ? this.prisma.tbl_division.findMany({
              select: { id: true, div_title: true },
            })
          : Promise.resolve(null),
        position
          ? this.prisma.tbl_position.findMany({
              select: { id: true, position_title: true },
            })
          : Promise.resolve(null),
      ]);
      const userFilters: any[] = [];
      if (employeeTypeId !== undefined) {
        userFilters.push({ tbl_profiles: { type_employee: employeeTypeId } });
      }
      if (level) userFilters.push({ group: level });
      if (department) {
        const target = department.toLowerCase();
        const matchedDepartmentIds = (departments ?? [])
          .filter(
            (item) =>
              item.dep_title &&
              item.dep_title.toLowerCase().includes(target),
          )
          .map((item) => String(item.id));
        userFilters.push({
          OR: [
            { department_id: { in: matchedDepartmentIds } },
            { tbl_profiles: { department: { contains: department } } },
          ],
        });
      }
      if (division) {
        const target = division.toLowerCase();
        const matchedDivisionIds = (divisions ?? [])
          .filter(
            (item) =>
              item.div_title &&
              item.div_title.toLowerCase().includes(target),
          )
          .map((item) => String(item.id));
        userFilters.push({
          OR: [
            { division_id: { in: matchedDivisionIds } },
            { tbl_profiles: { division_title: { contains: division } } },
          ],
        });
      }
      if (position) {
        const target = position.toLowerCase();
        const matchedPositionIds = (positions ?? [])
          .filter(
            (item) =>
              item.position_title &&
              item.position_title.toLowerCase().includes(target),
          )
          .map((item) => String(item.id));
        userFilters.push({
          OR: [
            { position_id: { in: matchedPositionIds } },
            { tbl_profiles: { position: { contains: position } } },
          ],
        });
      }
      const userWhere =
        userFilters.length === 1 ? userFilters[0] : { AND: userFilters };
      const users = await this.prisma.tbl_users.findMany({
        where: userWhere,
        select: { id: true },
      });
      scoreWhere.user_id = { in: users.map((user) => user.id) };
    } else if (employeeTypeId !== undefined) {
      const profiles = await this.prisma.tbl_profiles.findMany({
        where: { type_employee: employeeTypeId },
        select: { user_id: true },
      });
      scoreWhere.user_id = { in: profiles.map((profile) => profile.user_id) };
    }

    // ดึงสถิติผลสอบจริงตามคอร์สจาก tbl_coursescore
    const scoreGroups = await this.prisma.tbl_coursescore.groupBy({
      by: ['course_id', 'score_past'],
      where: scoreWhere,
      _count: { score_id: true },
    });

    const courseStatsMap = new Map<
      number,
      { pass: number; fail: number; total: number }
    >();
    scoreGroups.forEach((g) => {
      if (!g.course_id) return;
      const current = courseStatsMap.get(g.course_id) || {
        pass: 0,
        fail: 0,
        total: 0,
      };
      const count = g._count.score_id;
      current.total += count;
      if (g.score_past?.toLowerCase() === 'y') {
        current.pass += count;
      } else {
        current.fail += count;
      }
      courseStatsMap.set(g.course_id, current);
    });

    const data = courses.map((c) => {
      const stats = courseStatsMap.get(c.course_id) || {
        pass: 0,
        fail: 0,
        total: 0,
      };
      const completionRateNum =
        stats.total > 0 ? Math.round((stats.pass / stats.total) * 100) : 0;
      return {
        id: c.course_id,
        title: c.course_title,
        startDate: c.create_date
          ? c.create_date.toISOString().split('T')[0]
          : 'N/A',
        status:
          stats.total > 0
            ? completionRateNum >= 70
              ? 'Completed'
              : 'In Progress'
            : 'Active',
        rate: `${completionRateNum}%`,
        completionRate: `${completionRateNum}%`,
        completionRateNumber: completionRateNum,
        totalTakers: stats.total,
        passedCount: stats.pass,
      };
    });

    const chartData = data.slice(0, 8).map((c) => ({
      label: c.title
        ? c.title.split(' ').slice(0, 2).join(' ')
        : `Course #${c.id}`,
      value: c.completionRateNumber,
    }));

    return {
      reportType: 'training',
      filters: query,
      totalResults: data.length,
      chartData,
      data,
    };
  }

  /**
   * รายงานผลการทดสอบ (Test Results Report):
   * ดึงข้อมูลคะแนนสอบจริงจาก tbl_coursescore พร้อม join ชื่อคอร์สและผู้เข้าสอบจริง
   */
  async getTestReport(query: TestReportQuery) {
    const scoreWhere: {
      course_id?: { in: number[] };
      user_id?: number | { in: number[] };
      create_date?: { gte?: Date; lte?: Date };
      score_past?: string | null;
    } = {};

    if (!isPlaceholder(query.course)) {
      const matchedCourses = await this.prisma.tbl_course_online.findMany({
        where: { course_title: { contains: query.course }, active: 'y' },
        select: { course_id: true },
      });
      const courseIds = matchedCourses.map((c) => c.course_id);
      scoreWhere.course_id = { in: courseIds };
    }

    const userId = isPlaceholder(query.userId)
      ? undefined
      : Number(query.userId);
    if (userId !== undefined) {
      scoreWhere.user_id = userId;
    }

    const employeeTypeId = parseEmployeeTypeId(query.employeeType);
    const department =
      query.department && !isPlaceholder(query.department)
        ? query.department.trim()
        : undefined;
    const position =
      query.position && !isPlaceholder(query.position)
        ? query.position.trim()
        : undefined;
    const level =
      query.level && !isPlaceholder(query.level)
        ? query.level.trim()
        : undefined;

    if (department || position || level) {
      const [departments, positions] = await Promise.all([
        department
          ? this.prisma.tbl_department.findMany({
              select: { id: true, dep_title: true },
            })
          : Promise.resolve(null),
        position
          ? this.prisma.tbl_position.findMany({
              select: { id: true, position_title: true },
            })
          : Promise.resolve(null),
      ]);
      const userFilters: Prisma.tbl_usersWhereInput[] = [];
      if (employeeTypeId !== undefined) {
        userFilters.push({ tbl_profiles: { type_employee: employeeTypeId } });
      }
      if (level) userFilters.push({ group: level });
      if (department) {
        const target = department.toLowerCase();
        const matchedDepartmentIds = (departments ?? [])
          .filter(
            (item) =>
              item.dep_title && item.dep_title.toLowerCase().includes(target),
          )
          .map((item) => String(item.id));
        userFilters.push({
          OR: [
            { department_id: { in: matchedDepartmentIds } },
            { tbl_profiles: { department: { contains: department } } },
          ],
        });
      }
      if (position) {
        const target = position.toLowerCase();
        const matchedPositionIds = (positions ?? [])
          .filter(
            (item) =>
              item.position_title &&
              item.position_title.toLowerCase().includes(target),
          )
          .map((item) => String(item.id));
        userFilters.push({
          OR: [
            { position_id: { in: matchedPositionIds } },
            { tbl_profiles: { position: { contains: position } } },
          ],
        });
      }
      const users = await this.prisma.tbl_users.findMany({
        where: userFilters.length === 1 ? userFilters[0] : { AND: userFilters },
        select: { id: true },
      });
      const userIds = users.map((user) => user.id);
      scoreWhere.user_id = {
        in:
          userId === undefined
            ? userIds
            : userIds.filter((id) => id === userId),
      };
    } else if (employeeTypeId !== undefined) {
      const profiles = (await this.prisma.tbl_profiles.findMany({
        where: { type_employee: employeeTypeId },
        select: { user_id: true },
      })) as { user_id: number }[];
      const userIds = profiles.map(
        (profile: { user_id: number }) => profile.user_id,
      );
      scoreWhere.user_id = {
        in:
          userId === undefined
            ? userIds
            : userIds.filter((id) => id === userId),
      };
    }

    const sd = parseDMY(query.startDate);
    const ed = parseDMY(query.endDate);
    const fromYear = parseYear(query.fromYear);
    const toYear = parseYear(query.toYear);
    const createDateRange: { gte?: Date; lte?: Date } = {};
    if (sd) createDateRange.gte = sd;
    if (fromYear) {
      const startOfYear = new Date(fromYear, 0, 1);
      if (!createDateRange.gte || startOfYear > createDateRange.gte) {
        createDateRange.gte = startOfYear;
      }
    }
    if (ed) {
      createDateRange.lte = new Date(ed.getTime() + 24 * 60 * 60 * 1000 - 1);
    }
    if (toYear) {
      const endOfYear = new Date(toYear, 11, 31, 23, 59, 59, 999);
      if (!createDateRange.lte || endOfYear < createDateRange.lte) {
        createDateRange.lte = endOfYear;
      }
    }
    if (createDateRange.gte || createDateRange.lte) {
      scoreWhere.create_date = createDateRange;
    }

    const status =
      query.status && !isPlaceholder(query.status)
        ? query.status.trim().toLowerCase()
        : '';
    if (status === 'pass' || status === 'ผ่าน') {
      scoreWhere.score_past = 'y';
    } else if (status === 'fail' || status === 'ไม่ผ่าน') {
      scoreWhere.score_past = 'n';
    } else if (status === 'incomplete' || status === 'ไม่สมบูรณ์') {
      scoreWhere.score_past = null;
    }

    const scores = await this.prisma.tbl_coursescore.findMany({
      where: scoreWhere,
      take: 50,
      orderBy: { create_date: 'desc' },
    });

    // ดึงชื่อ Course และชื่อ User Profile สำหรับแต่ละรายการผลสอบ
    const uniqueCourseIds = [
      ...new Set(
        scores
          .map((s) => s.course_id)
          .filter((id): id is number => id !== null),
      ),
    ];
    const uniqueUserIds = [
      ...new Set(
        scores.map((s) => s.user_id).filter((id): id is number => id !== null),
      ),
    ];

    const [courseRecords, profileRecords] = (await Promise.all([
      uniqueCourseIds.length > 0
        ? this.prisma.tbl_course_online.findMany({
            where: { course_id: { in: uniqueCourseIds } },
            select: { course_id: true, course_title: true },
          })
        : [],
      uniqueUserIds.length > 0
        ? this.prisma.tbl_profiles.findMany({
            where: { user_id: { in: uniqueUserIds } },
            select: {
              user_id: true,
              firstname: true,
              lastname: true,
              department: true,
              position: true,
            },
          })
        : [],
    ])) as [any[], any[]];

    const courseMap = new Map<number, string | null>();
    courseRecords.forEach((c: any) =>
      courseMap.set(c.course_id, c.course_title),
    );

    const profileMap = new Map<number, any>();
    profileRecords.forEach((p: any) => profileMap.set(p.user_id, p));

    const data = scores.map((s) => {
      const courseTitle = s.course_id ? courseMap.get(s.course_id) : null;
      const profile: any = s.user_id ? profileMap.get(s.user_id) : null;
      const userName = profile
        ? `${profile.firstname || ''} ${profile.lastname || ''}`.trim()
        : `User #${s.user_id}`;

      const scoreNumber = s.score_number ?? 0;
      const scoreTotal = s.score_total ?? 100;
      const isPass = s.score_past?.toLowerCase() === 'y';
      const isIncomplete = !s.score_past;
      const percentage =
        scoreTotal > 0
          ? Math.round((scoreNumber / scoreTotal) * 100)
          : scoreNumber;

      return {
        id: s.score_id,
        userId: s.user_id,
        userName: userName || `User #${s.user_id}`,
        courseId: s.course_id,
        course: courseTitle || `Course #${s.course_id}`,
        title: courseTitle || `Course #${s.course_id}`,
        score: `${scoreNumber}/${scoreTotal}`,
        scorePercentage: percentage,
        numericScore: percentage,
        date: s.create_date ? s.create_date.toISOString().split('T')[0] : 'N/A',
        status: isIncomplete ? 'INCOMPLETE' : isPass ? 'PASS' : 'FAIL',
      };
    });

    const chartData = data.slice(0, 8).map((s) => ({
      label: s.course
        ? String(s.course).split(' ').slice(0, 2).join(' ')
        : `Test #${s.id}`,
      value: s.numericScore,
    }));

    return {
      reportType: 'test',
      filters: query,
      totalResults: data.length,
      chartData,
      data,
    };
  }

  /**
   * รายงานการประเมินผล (Evaluation Report):
   * ดึงคะแนนแบบประเมินจริงจาก q_quest_ans_course + q_answers_course
   * (แบบสอบถามความพึงพอใจหลักสูตร) สรุปคะแนนเฉลี่ยรายหัวข้อการประเมิน
   */
  async getEvaluationReport(query: any) {
    const employeeTypeId = parseEmployeeTypeId(query.employeeType);
    const department = isPlaceholder(query.department)
      ? undefined
      : query.department.trim();
    const position = isPlaceholder(query.position)
      ? undefined
      : query.position.trim();
    const level = isPlaceholder(query.level)
      ? undefined
      : query.level.trim();

    const userFilters: Prisma.tbl_usersWhereInput[] = [];
    if (employeeTypeId !== undefined) {
      userFilters.push({ tbl_profiles: { type_employee: employeeTypeId } });
    }
    if (level) {
      userFilters.push({ group: level });
    }
    if (department || position) {
      const [departments, positions] = await Promise.all([
        department
          ? this.prisma.tbl_department.findMany({
              select: { id: true, dep_title: true },
            })
          : Promise.resolve(null),
        position
          ? this.prisma.tbl_position.findMany({
              select: { id: true, position_title: true },
            })
          : Promise.resolve(null),
      ]);
      if (department) {
        const target = department.toLowerCase();
        const matchedDepartmentIds = (departments ?? [])
          .filter(
            (item) =>
              item.dep_title &&
              item.dep_title.toLowerCase().includes(target),
          )
          .map((item) => String(item.id));
        userFilters.push({
          OR: [
            { department_id: { in: matchedDepartmentIds } },
            { tbl_profiles: { department: { contains: department } } },
          ],
        });
      }
      if (position) {
        const target = position.toLowerCase();
        const matchedPositionIds = (positions ?? [])
          .filter(
            (item) =>
              item.position_title &&
              item.position_title.toLowerCase().includes(target),
          )
          .map((item) => String(item.id));
        userFilters.push({
          OR: [
            { position_id: { in: matchedPositionIds } },
            { tbl_profiles: { position: { contains: position } } },
          ],
        });
      }
    }

    let userIds: number[] | undefined;
    if (userFilters.length > 0) {
      const users = await this.prisma.tbl_users.findMany({
        where:
          userFilters.length === 1 ? userFilters[0] : { AND: userFilters },
        select: { id: true },
      });
      userIds = users.map((user) => user.id);
    }

    let courseIds: number[] | undefined;
    if (!isPlaceholder(query.course)) {
      const matchedCourses = await this.prisma.tbl_course_online.findMany({
        where: { course_title: { contains: query.course }, active: 'y' },
        select: { course_id: true },
      });
      courseIds = matchedCourses.map((c) => c.course_id);
    }

    const sd = parseDMY(query.startDate);
    const ed = parseDMY(query.endDate);
    const fromYear = parseYear(query.fromYear);
    const toYear = parseYear(query.toYear);
    const dateRange: { gte?: Date; lte?: Date } = {};
    if (sd) dateRange.gte = sd;
    if (fromYear) {
      const startOfYear = new Date(fromYear, 0, 1);
      if (!dateRange.gte || startOfYear > dateRange.gte) {
        dateRange.gte = startOfYear;
      }
    }
    if (ed) {
      dateRange.lte = new Date(ed.getTime() + 24 * 60 * 60 * 1000 - 1);
    }
    if (toYear) {
      const endOfYear = new Date(toYear, 11, 31, 23, 59, 59, 999);
      if (!dateRange.lte || endOfYear < dateRange.lte) {
        dateRange.lte = endOfYear;
      }
    }

    const conditions: string[] = ['a.answer_numeric IS NOT NULL'];
    const params: unknown[] = [];
    const pushIn = (column: string, ids: number[]) => {
      conditions.push(
        `${column} IN (${ids.map(() => '?').join(',')})`,
      );
      params.push(...ids);
    };
    if (userIds) pushIn('qa.user_id', userIds);
    if (courseIds) {
      if (courseIds.length === 0) {
        return {
          reportType: 'evaluation',
          filters: query,
          totalResults: 0,
          chartData: [],
          data: [],
        };
      }
      pushIn('qa.course_id', courseIds);
    }
    if (dateRange.gte) {
      conditions.push('qa.date >= ?');
      params.push(dateRange.gte);
    }
    if (dateRange.lte) {
      conditions.push('qa.date <= ?');
      params.push(dateRange.lte);
    }

    const rows = (await this.prisma.$queryRawUnsafe(
      `SELECT
         oc.option_choice_id AS choiceId,
         oc.option_choice_name AS topic,
         sh.survey_name AS surveyName,
         AVG(a.answer_numeric) AS avgScore,
         COUNT(DISTINCT qa.user_id) AS respondents
       FROM q_answers_course a
       JOIN q_quest_ans_course qa ON qa.id = a.quest_ans_id
       JOIN q_option_choices oc ON oc.option_choice_id = a.choice_id
       LEFT JOIN q_survey_headers sh ON sh.survey_header_id = qa.header_id
       WHERE ${conditions.join(' AND ')}
       GROUP BY oc.option_choice_id, oc.option_choice_name, sh.survey_name
       ORDER BY respondents DESC, avgScore DESC
       LIMIT 50`,
      ...params,
    )) as {
      choiceId: number;
      topic: string | null;
      surveyName: string | null;
      avgScore: unknown;
      respondents: unknown;
    }[];

    const data = rows.map((row, index) => {
      const avg10 = Number(row.avgScore) || 0;
      // แปลงสเกล 10 -> 5.0 ให้ตรงกับรูปแบบเดิมของรายงาน
      const numericScore = Math.round((avg10 / 2) * 10) / 10;
      return {
        id: row.choiceId ?? index + 1,
        topic: (row.topic || `Evaluation #${index + 1}`).trim(),
        course: (row.surveyName || 'Evaluation').trim(),
        score: `${numericScore.toFixed(1)} / 5.0`,
        numericScore,
        totalEvaluators: Number(row.respondents) || 0,
      };
    });

    const chartData = data.slice(0, 8).map((e) => ({
      label: e.topic.length > 15 ? e.topic.substring(0, 15) + '...' : e.topic,
      value: e.numericScore * 20, // สเกล 5.0 แปลงเป็น 100%
    }));

    return {
      reportType: 'evaluation',
      filters: query,
      totalResults: data.length,
      chartData,
      data,
    };
  }
}
