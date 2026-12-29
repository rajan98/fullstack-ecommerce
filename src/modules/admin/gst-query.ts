/** The month chosen on the GST report (URL: fy=26-27&month=4), last month by default. */
import { financialYear, toDay } from '@/lib/datetime';
import { firstParam, type SearchParams } from '@/lib/list-params';
import { recentFinancialYears } from './gst-summary';

export function parseGstQuery(query: SearchParams, now = new Date()) {
  // Returns are filed for the month just ended.
  const [year, thisMonth] = toDay(now).split('-').map(Number) as [number, number];
  const lastMonth = thisMonth === 1 ? 12 : thisMonth - 1;
  const lastMonthYear = thisMonth === 1 ? year - 1 : year;

  const fy =
    recentFinancialYears(4, now).find((value) => value === firstParam(query.fy)) ??
    financialYear(new Date(Date.UTC(lastMonthYear, lastMonth - 1, 15)));
  const month = Number(firstParam(query.month));
  return { fy, month: Number.isInteger(month) && month >= 1 && month <= 12 ? month : lastMonth };
}
