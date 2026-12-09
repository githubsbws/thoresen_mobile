import { ReportController } from './report.controller';
import { ReportService } from './report.service';

describe('ReportController.searchReport', () => {
  it('forwards date filters to the overview report', async () => {
    const query = {
      startDate: '01-01-2026',
      endDate: '31-01-2026',
    };
    const getOverviewReport = jest.fn().mockResolvedValue({ totalResults: 1 });
    const controller = new ReportController({
      getOverviewReport,
    } as unknown as ReportService);
    const searchReport = controller.searchReport as unknown as (
      query: Record<string, string>,
    ) => Promise<unknown>;

    await searchReport.call(controller, query);

    expect(getOverviewReport).toHaveBeenCalledWith(query);
  });
});
