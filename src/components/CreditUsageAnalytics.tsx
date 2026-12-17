import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Calendar,
  Flame,
  LineChart as LineChartIcon,
  RefreshCw,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { authFetch } from '../lib/firebase';
import { formatIndianNumber } from '../lib/i18n';
import {
  CREDIT_USAGE_CATEGORIES,
  type CreditAnalyticsPayload,
  type CreditAnalyticsPoint,
  type CreditAnalyticsRange,
  type CreditCategoryBreakdownItem,
  type CreditUsageCategory,
  type NavViewId,
} from '../types/studio';

const RANGE_OPTIONS: Array<{ id: CreditAnalyticsRange; label: string; granularity: string }> = [
  { id: '7d', label: 'Last 7 Days', granularity: 'Daily' },
  { id: '30d', label: 'Last 30 Days', granularity: 'Daily' },
  { id: '90d', label: 'Last 90 Days', granularity: 'Weekly' },
  { id: '12m', label: 'Last 12 Months', granularity: 'Monthly' },
];

const CATEGORY_COLORS: Record<CreditUsageCategory, string> = {
  'Text to Speech': '#8175C9',
  'AI Music': '#B99A70',
  'Indian Voice Studio': '#389B75',
  'Sound Effects': '#5E7CE2',
  'Voice Cloning': '#B6A8E8',
  'Audio Translation': '#D48C70',
  'AI Dubbing': '#8D6E97',
};

function buildSamplePreviewPayload(
  range: CreditAnalyticsRange,
  availableCredits: number,
  planTier: CreditAnalyticsPayload['planTier'],
): CreditAnalyticsPayload {
  const now = new Date();
  const series: CreditAnalyticsPoint[] = [];

  if (range === '7d' || range === '30d') {
    const count = range === '7d' ? 7 : 30;
    for (let i = count - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setUTCDate(now.getUTCDate() - i);
      const wave = Math.sin((count - i) * 0.72) * 14 + Math.cos((count - i) * 0.35) * 9;
      const credits = Math.max(0, Math.round(28 + wave + ((count - i) % 5 === 0 ? 18 : 0)));
      const prevWave = Math.sin((count - i + 3) * 0.65) * 12;
      const previousCredits = Math.max(0, Math.round(23 + prevWave));
      const cat = CREDIT_USAGE_CATEGORIES[(count - i) % CREDIT_USAGE_CATEGORIES.length];
      series.push({
        key: d.toISOString().slice(0, 10),
        label:
          range === '7d'
            ? d.toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'UTC' })
            : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' }),
        exactDate: d.toLocaleDateString('en-IN', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          year: 'numeric',
          timeZone: 'UTC',
        }),
        credits,
        previousCredits,
        topCategory: credits > 0 ? cat : null,
        eventCount: credits > 0 ? Math.max(1, Math.round(credits / 7)) : 0,
      });
    }
  } else if (range === '90d') {
    for (let w = 12; w >= 0; w--) {
      const start = new Date(now);
      start.setUTCDate(now.getUTCDate() - w * 7 - 6);
      const end = new Date(start);
      end.setUTCDate(start.getUTCDate() + 6);
      const credits = Math.round(145 + Math.sin((13 - w) * 0.6) * 48 + (13 - w) * 6);
      const previousCredits = Math.round(122 + Math.cos((13 - w) * 0.5) * 36);
      const cat = CREDIT_USAGE_CATEGORIES[(13 - w) % CREDIT_USAGE_CATEGORIES.length];
      series.push({
        key: start.toISOString().slice(0, 10),
        label: start.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' }),
        exactDate: `${start.toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          timeZone: 'UTC',
        })} – ${end.toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
          timeZone: 'UTC',
        })}`,
        credits,
        previousCredits,
        topCategory: cat,
        eventCount: Math.round(credits / 8),
      });
    }
  } else {
    for (let m = 11; m >= 0; m--) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - m, 1));
      const credits = Math.round(380 + (12 - m) * 28 + Math.sin((12 - m) * 0.8) * 90);
      const previousCredits = Math.round(310 + (12 - m) * 18);
      const cat = CREDIT_USAGE_CATEGORIES[(12 - m) % CREDIT_USAGE_CATEGORIES.length];
      series.push({
        key: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`,
        label: d.toLocaleDateString('en-IN', { month: 'short', timeZone: 'UTC' }),
        exactDate: d.toLocaleDateString('en-IN', {
          month: 'long',
          year: 'numeric',
          timeZone: 'UTC',
        }),
        credits,
        previousCredits,
        topCategory: cat,
        eventCount: Math.round(credits / 9),
      });
    }
  }

  const totalCreditsUsed = series.reduce((acc, s) => acc + s.credits, 0);
  const previousPeriodUsed = series.reduce((acc, s) => acc + (s.previousCredits ?? 0), 0);
  const daysDivisor = range === '7d' ? 7 : range === '30d' ? 30 : range === '90d' ? 90 : 365;
  const peakPoint = series.reduce(
    (best, cur) => (cur.credits > best.credits ? cur : best),
    series[0],
  );

  const weights = [0.27, 0.14, 0.24, 0.11, 0.06, 0.1, 0.08];
  const categoryBreakdown: CreditCategoryBreakdownItem[] = CREDIT_USAGE_CATEGORIES.map(
    (category, idx) => {
      const credits = Math.max(1, Math.round(totalCreditsUsed * weights[idx]));
      return {
        category,
        credits,
        sharePct: Math.round(weights[idx] * 1000) / 10,
        count: Math.max(1, Math.round(credits / 8)),
      };
    },
  );

  return {
    range,
    availableCredits,
    planTier,
    summary: {
      totalCreditsUsed,
      previousPeriodUsed,
      averageDailyUsage: Math.round((totalCreditsUsed / daysDivisor) * 10) / 10,
      highestUsageDay: {
        dateLabel: peakPoint.exactDate,
        credits: peakPoint.credits,
      },
    },
    series,
    categoryBreakdown,
    transactions: [],
  };
}

function formatComparison(current: number, previous: number | null) {
  if (previous === null) return null;
  const diff = current - previous;
  if (previous === 0) {
    if (current === 0) return { label: '0% vs prior period', tone: 'neutral' as const };
    return { label: `+${formatIndianNumber(current)} cr vs 0 cr prior`, tone: 'up' as const };
  }
  const pct = Math.round((diff / previous) * 100);
  const sign = pct > 0 ? '+' : '';
  return {
    label: `${sign}${pct}% vs prior (${formatIndianNumber(previous)} cr)`,
    tone: diff > 0 ? ('up' as const) : diff < 0 ? ('down' as const) : ('neutral' as const),
  };
}

interface CustomBarTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: CreditAnalyticsPoint }>;
}

function UsageBarTooltip({ active, payload }: CustomBarTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0].payload;
  const comp = formatComparison(point.credits, point.previousCredits);

  return (
    <div className="rounded-xl bg-white border border-[#ECECF1] px-3.5 py-2.5 shadow-[0_12px_32px_-8px_rgba(37,36,50,0.12)] min-w-[180px] max-w-[calc(100vw-2.5rem)]">
      <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783]">
        {point.exactDate}
      </p>
      <div className="flex items-baseline justify-between gap-4 mt-1.5">
        <span className="text-lg font-semibold font-mono-tabular text-[#252432]">
          {formatIndianNumber(point.credits)} cr
        </span>
        {point.eventCount > 0 && (
          <span className="text-[11px] font-mono-tabular text-[#777783]">
            {point.eventCount} {point.eventCount === 1 ? 'run' : 'runs'}
          </span>
        )}
      </div>
      <div className="mt-2 pt-2 border-t border-[#ECECF1] space-y-1 text-xs">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[#777783]">Top Category</span>
          <span className="font-medium text-[#252432] flex items-center gap-1.5">
            {point.topCategory ? (
              <>
                <span
                  className="w-2 h-2 rounded-full inline-block"
                  style={{ backgroundColor: CATEGORY_COLORS[point.topCategory] }}
                />
                {point.topCategory}
              </>
            ) : (
              'No activity'
            )}
          </span>
        </div>
        {comp && (
          <div className="flex items-center justify-between gap-3">
            <span className="text-[#777783]">Comparison</span>
            <span
              className={`font-mono-tabular font-medium ${
                comp.tone === 'up'
                  ? 'text-[#8175C9]'
                  : comp.tone === 'down'
                    ? 'text-[#389B75]'
                    : 'text-[#777783]'
              }`}
            >
              {comp.label}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

interface CategoryTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: CreditCategoryBreakdownItem }>;
}

function CategoryBarTooltip({ active, payload }: CategoryTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0].payload;

  return (
    <div className="rounded-xl bg-white border border-[#ECECF1] px-3.5 py-2.5 shadow-[0_12px_32px_-8px_rgba(37,36,50,0.12)] min-w-[180px]">
      <div className="flex items-center gap-2">
        <span
          className="w-2.5 h-2.5 rounded-sm shrink-0"
          style={{ backgroundColor: CATEGORY_COLORS[item.category] }}
        />
        <p className="text-xs font-semibold text-[#252432]">{item.category}</p>
      </div>
      <div className="flex items-baseline justify-between gap-3 mt-1.5 text-xs">
        <span className="font-mono-tabular font-semibold text-[#252432]">
          {formatIndianNumber(item.credits)} cr
        </span>
        <span className="font-mono-tabular text-[#777783]">
          {item.sharePct}% · {item.count} {item.count === 1 ? 'run' : 'runs'}
        </span>
      </div>
    </div>
  );
}

export function CreditUsageAnalytics({
  availableCredits,
  planTier,
  onNavigate,
  onAnalyticsLoaded,
  compactMode = false,
}: {
  availableCredits: number;
  planTier: CreditAnalyticsPayload['planTier'];
  onNavigate?: (view: NavViewId) => void;
  onAnalyticsLoaded?: (payload: CreditAnalyticsPayload) => void;
  compactMode?: boolean;
}) {
  const [range, setRange] = useState<CreditAnalyticsRange>('30d');
  const [chartType, setChartType] = useState<'bar' | 'line'>('bar');
  const [isMobileViewport, setIsMobileViewport] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 640 : false,
  );
  const [analytics, setAnalytics] = useState<CreditAnalyticsPayload | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [hoveredBarIndex, setHoveredBarIndex] = useState<number | null>(null);
  const [previewSample, setPreviewSample] = useState(false);

  useEffect(() => {
    const onResize = () => setIsMobileViewport(window.innerWidth < 640);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const fetchAnalytics = useCallback(
    async (selectedRange: CreditAnalyticsRange) => {
      setIsLoading(true);
      setErrorMessage('');
      try {
        const res = await authFetch(`/api/analytics/credits?range=${selectedRange}`);
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Could not fetch credit analytics.');
        setAnalytics(json as CreditAnalyticsPayload);
        onAnalyticsLoaded?.(json as CreditAnalyticsPayload);
      } catch (err: unknown) {
        setErrorMessage(
          err instanceof Error ? err.message : 'Unable to load credit analytics right now.',
        );
      } finally {
        setIsLoading(false);
      }
    },
    [onAnalyticsLoaded],
  );

  useEffect(() => {
    void fetchAnalytics(range);
  }, [range, fetchAnalytics]);

  const activeData = useMemo(() => {
    if (previewSample) {
      return buildSamplePreviewPayload(
        range,
        analytics?.availableCredits ?? availableCredits,
        analytics?.planTier ?? planTier,
      );
    }
    return analytics;
  }, [previewSample, range, analytics, availableCredits, planTier]);

  const rangeMeta = RANGE_OPTIONS.find((r) => r.id === range) ?? RANGE_OPTIONS[1];
  const summary = activeData?.summary;
  const totalUsed = summary?.totalCreditsUsed ?? 0;
  const prevUsed = summary?.previousPeriodUsed ?? 0;
  const periodDelta =
    prevUsed > 0
      ? Math.round(((totalUsed - prevUsed) / prevUsed) * 100)
      : totalUsed > 0
        ? null
        : 0;

  const hasChartActivity = (activeData?.series ?? []).some((s) => s.credits > 0);
  const sortedCategories = useMemo(
    () =>
      [...(activeData?.categoryBreakdown ?? [])].sort((a, b) => b.credits - a.credits),
    [activeData?.categoryBreakdown],
  );

  return (
    <div className="space-y-6">
      {/* Filter & Preview Controls Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Credit analytics timeframe"
          className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-[#FAFAFC] border border-[#ECECF1] p-1"
        >
          {RANGE_OPTIONS.map((opt) => {
            const active = range === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setRange(opt.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  active
                    ? 'bg-white text-[#252432] border border-[#ECECF1] shadow-[0_2px_6px_rgba(37,36,50,0.05)]'
                    : 'text-[#777783] hover:text-[#252432] border border-transparent'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setPreviewSample((prev) => !prev)}
            className={`px-3.5 py-1.5 rounded-xl border text-xs font-medium transition-colors flex items-center gap-1.5 ${
              previewSample
                ? 'bg-[#F0EDFA] border-[#8175C9]/60 text-[#8175C9]'
                : 'bg-white border-[#ECECF1] text-[#777783] hover:text-[#252432] hover:border-[#B6A8E8]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" strokeWidth={1.6} />
            <span>{previewSample ? 'Exit Sample Preview' : 'Preview Sample Data'}</span>
          </button>

          <button
            type="button"
            onClick={() => void fetchAnalytics(range)}
            disabled={isLoading}
            aria-label="Refresh credit analytics"
            className="px-3 py-1.5 rounded-xl bg-white border border-[#ECECF1] hover:border-[#8175C9] text-xs font-medium text-[#252432] flex items-center gap-1.5 transition-colors disabled:opacity-50"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-[#8175C9] ${isLoading ? 'animate-spin' : ''}`}
              strokeWidth={1.6}
            />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {previewSample && (
        <div className="rounded-xl bg-[#FAFAFC] border border-[#B99A70]/40 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-[#252432]">
            <span className="font-semibold text-[#B99A70]">Sample Preview Active:</span> Displaying
            simulated studio consumption data so you can inspect multi-period chart interactions.
          </span>
          <button
            type="button"
            onClick={() => setPreviewSample(false)}
            className="font-medium text-[#8175C9] hover:text-[#6E62B6]"
          >
            Return to live metrics
          </button>
        </div>
      )}

      {errorMessage && (
        <div className="rounded-2xl bg-[#FDF4F5] border border-[#C84655]/30 p-4 flex items-center justify-between gap-3 text-xs text-[#C84655]">
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => void fetchAnalytics(range)}
            className="px-3 py-1.5 rounded-lg bg-white border border-[#C84655]/30 font-medium hover:bg-[#FDF4F5]"
          >
            Retry
          </button>
        </div>
      )}

      {/* 4 Credit Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <div className="rounded-2xl bg-white border border-[#ECECF1] p-6 luxury-shadow">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#777783]">
              Total Credits Used
            </span>
            <Activity className="w-4 h-4 text-[#8175C9]" strokeWidth={1.6} />
          </div>
          {isLoading && !activeData ? (
            <div className="h-9 w-28 rounded-lg bg-[#FAFAFC] animate-pulse mt-3" />
          ) : (
            <>
              <p className="text-3xl font-semibold font-mono-tabular text-[#252432] mt-2 tracking-tight">
                {formatIndianNumber(totalUsed)} cr
              </p>
              <div className="mt-1.5 flex items-center gap-1.5 text-xs">
                {periodDelta !== null && periodDelta !== 0 ? (
                  <>
                    {periodDelta > 0 ? (
                      <ArrowUpRight className="w-3.5 h-3.5 text-[#8175C9]" />
                    ) : (
                      <ArrowDownRight className="w-3.5 h-3.5 text-[#389B75]" />
                    )}
                    <span
                      className={`font-mono-tabular font-medium ${
                        periodDelta > 0 ? 'text-[#8175C9]' : 'text-[#389B75]'
                      }`}
                    >
                      {periodDelta > 0 ? `+${periodDelta}%` : `${periodDelta}%`}
                    </span>
                    <span className="text-[#777783]">vs previous {rangeMeta.label.toLowerCase()}</span>
                  </>
                ) : (
                  <span className="text-[#777783]">{rangeMeta.label} window</span>
                )}
              </div>
            </>
          )}
        </div>

        <div className="rounded-2xl bg-white border border-[#ECECF1] p-6 luxury-shadow">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#777783]">
              Available Credits
            </span>
            <Sparkles className="w-4 h-4 text-[#B99A70]" strokeWidth={1.6} />
          </div>
          {isLoading && !activeData ? (
            <div className="h-9 w-28 rounded-lg bg-[#FAFAFC] animate-pulse mt-3" />
          ) : (
            <>
              <p className="text-3xl font-semibold font-mono-tabular text-[#252432] mt-2 tracking-tight">
                {formatIndianNumber(activeData?.availableCredits ?? availableCredits)} cr
              </p>
              <p className="mt-1.5 text-xs text-[#777783]">
                Active Plan:{' '}
                <span className="font-medium text-[#8175C9]">
                  {activeData?.planTier ?? planTier}
                </span>
              </p>
            </>
          )}
        </div>

        <div className="rounded-2xl bg-white border border-[#ECECF1] p-6 luxury-shadow">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#777783]">
              Average Daily Usage
            </span>
            <TrendingUp className="w-4 h-4 text-[#389B75]" strokeWidth={1.6} />
          </div>
          {isLoading && !activeData ? (
            <div className="h-9 w-24 rounded-lg bg-[#FAFAFC] animate-pulse mt-3" />
          ) : (
            <>
              <p className="text-3xl font-semibold font-mono-tabular text-[#252432] mt-2 tracking-tight">
                {formatIndianNumber(summary?.averageDailyUsage ?? 0)} cr
              </p>
              <p className="mt-1.5 text-xs text-[#777783]">
                Per day across {rangeMeta.label.toLowerCase()}
              </p>
            </>
          )}
        </div>

        <div className="rounded-2xl bg-white border border-[#ECECF1] p-6 luxury-shadow">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#777783]">
              Highest Usage Day
            </span>
            <Flame className="w-4 h-4 text-[#B99A70]" strokeWidth={1.6} />
          </div>
          {isLoading && !activeData ? (
            <div className="h-9 w-28 rounded-lg bg-[#FAFAFC] animate-pulse mt-3" />
          ) : (
            <>
              <p className="text-3xl font-semibold font-mono-tabular text-[#252432] mt-2 tracking-tight">
                {summary?.highestUsageDay
                  ? `${formatIndianNumber(summary.highestUsageDay.credits)} cr`
                  : '0 cr'}
              </p>
              <p className="mt-1.5 text-xs text-[#777783] truncate flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 shrink-0 text-[#777783]" strokeWidth={1.5} />
                <span>{summary?.highestUsageDay?.dateLabel ?? 'No consumption recorded'}</span>
              </p>
            </>
          )}
        </div>
      </div>

      {/* Primary Consumption Chart (Bar or Trend Line) */}
      <div className="rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-6 lg:p-7 space-y-5 sm:space-y-6 luxury-shadow overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8175C9]">
              {rangeMeta.granularity} Consumption Telemetry
            </p>
            <h2 className="text-lg font-semibold text-[#252432] tracking-[-0.015em] mt-0.5">
              AI Credit Consumption Over Time
            </h2>
            <p className="text-xs text-[#777783] mt-0.5">
              Hover or tap any point to inspect exact period, top generation studio, and prior-period comparison.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-between md:justify-end gap-3">
            <div className="inline-flex items-center gap-1 rounded-xl bg-[#FAFAFC] border border-[#ECECF1] p-1">
              <button
                type="button"
                onClick={() => setChartType('bar')}
                className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors ${
                  chartType === 'bar'
                    ? 'bg-white text-[#252432] border border-[#ECECF1] shadow-2xs'
                    : 'text-[#777783] hover:text-[#252432]'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5 text-[#8175C9]" strokeWidth={1.6} />
                <span>Bars</span>
              </button>
              <button
                type="button"
                onClick={() => setChartType('line')}
                className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors ${
                  chartType === 'line'
                    ? 'bg-white text-[#252432] border border-[#ECECF1] shadow-2xs'
                    : 'text-[#777783] hover:text-[#252432]'
                }`}
              >
                <LineChartIcon className="w-3.5 h-3.5 text-[#8175C9]" strokeWidth={1.6} />
                <span>Line</span>
              </button>
            </div>
            <div className="hidden sm:flex items-center gap-4 text-xs text-[#777783]">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#8175C9] inline-block" />
                Credits Consumed
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#F0EDFA] border border-[#B6A8E8] inline-block" />
                Active Hover
              </span>
            </div>
          </div>
        </div>

        {isLoading && !activeData ? (
          <div className="h-[320px] rounded-xl bg-[#FAFAFC] border border-[#ECECF1] animate-pulse" />
        ) : !hasChartActivity ? (
          <div className="h-[280px] rounded-xl bg-[#FAFAFC] border border-dashed border-[#ECECF1] flex flex-col items-center justify-center text-center px-6 space-y-3">
            <Activity className="w-7 h-7 text-[#8175C9]" strokeWidth={1.5} />
            <div className="space-y-1 max-w-md">
              <p className="text-sm font-medium text-[#252432]">
                No credits consumed in {rangeMeta.label.toLowerCase()}
              </p>
              <p className="text-xs text-[#777783]">
                Generate speech in Text to Speech, Indian Voice Studios, or Sound Effects to populate live credit consumption bars.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('tts')}
                  className="px-4 py-2 rounded-xl bg-[#8175C9] hover:bg-[#6E62B6] text-xs font-medium text-white transition-colors"
                >
                  Open Text to Speech
                </button>
              )}
              <button
                type="button"
                onClick={() => setPreviewSample(true)}
                className="px-4 py-2 rounded-xl bg-white border border-[#ECECF1] hover:border-[#8175C9] text-xs font-medium text-[#252432] transition-colors"
              >
                Preview Sample Chart
              </button>
            </div>
          </div>
        ) : (
          <div className={compactMode ? 'h-[240px] sm:h-[260px] w-full' : 'h-[260px] sm:h-[320px] w-full'}>
            <ResponsiveContainer width="100%" height="100%">
              {chartType === 'bar' ? (
                <BarChart
                  data={activeData?.series ?? []}
                  margin={{ top: 10, right: 6, left: -18, bottom: 4 }}
                  onMouseLeave={() => setHoveredBarIndex(null)}
                >
                  <CartesianGrid vertical={false} stroke="#ECECF1" strokeDasharray="0" />
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    interval={range === '30d' ? 'preserveStartEnd' : isMobileViewport ? 'preserveStartEnd' : 0}
                    minTickGap={range === '30d' ? 24 : 10}
                    tick={{ fill: '#777783', fontSize: isMobileViewport ? 10 : 11 }}
                    dy={8}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    allowDecimals={false}
                    width={42}
                    tick={{ fill: '#777783', fontSize: isMobileViewport ? 10 : 11 }}
                    tickFormatter={(val: number) => formatIndianNumber(val)}
                  />
                  <Tooltip
                    wrapperStyle={{ zIndex: 30, pointerEvents: 'none' }}
                    cursor={{ fill: '#F0EDFA', opacity: 0.72, radius: 8 }}
                    content={<UsageBarTooltip />}
                  />
                  <Bar
                    dataKey="credits"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={range === '30d' ? 16 : range === '90d' ? 28 : 38}
                    animationDuration={450}
                    onMouseEnter={(_data, idx) => setHoveredBarIndex(idx)}
                  >
                    {(activeData?.series ?? []).map((entry, idx) => {
                      const isHovered = hoveredBarIndex === idx;
                      const fill =
                        entry.credits === 0
                          ? '#F0EDFA'
                          : isHovered
                            ? '#6E62B6'
                            : '#8175C9';
                      return <Cell key={entry.key} fill={fill} className="transition-colors duration-200" />;
                    })}
                  </Bar>
                </BarChart>
              ) : (
                <LineChart
                  data={activeData?.series ?? []}
                  margin={{ top: 10, right: 12, left: -18, bottom: 4 }}
                >
                  <CartesianGrid vertical={false} stroke="#ECECF1" strokeDasharray="0" />
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    interval={range === '30d' ? 'preserveStartEnd' : isMobileViewport ? 'preserveStartEnd' : 0}
                    minTickGap={range === '30d' ? 24 : 10}
                    tick={{ fill: '#777783', fontSize: isMobileViewport ? 10 : 11 }}
                    dy={8}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    allowDecimals={false}
                    width={42}
                    tick={{ fill: '#777783', fontSize: isMobileViewport ? 10 : 11 }}
                    tickFormatter={(val: number) => formatIndianNumber(val)}
                  />
                  <Tooltip
                    wrapperStyle={{ zIndex: 30, pointerEvents: 'none' }}
                    cursor={{ stroke: '#B6A8E8', strokeWidth: 1, strokeDasharray: '4 4' }}
                    content={<UsageBarTooltip />}
                  />
                  <Line
                    type="monotone"
                    dataKey="credits"
                    stroke="#8175C9"
                    strokeWidth={2.5}
                    dot={{ r: 3.5, fill: '#FFFFFF', stroke: '#8175C9', strokeWidth: 2 }}
                    activeDot={{ r: 5.5, fill: '#8175C9', stroke: '#FFFFFF', strokeWidth: 2 }}
                    animationDuration={450}
                  />
                </LineChart>
              )}
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Category Usage Breakdown Chart (7 Coordinated Categories) */}
      {!compactMode && (
        <div className="rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-6 lg:p-7 space-y-5 sm:space-y-6 luxury-shadow overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#B99A70]">
                Studio Distribution
              </p>
              <h2 className="text-lg font-semibold text-[#252432] tracking-[-0.015em] mt-0.5">
                Usage Breakdown by Category
              </h2>
              <p className="text-xs text-[#777783] mt-0.5">
                Credits consumed across Speech, Music, Indian Voices, Sound Effects, Cloning, Translation, and Dubbing.
              </p>
            </div>
            <span className="text-xs font-mono-tabular text-[#777783]">
              Total: {formatIndianNumber(totalUsed)} cr ({rangeMeta.label})
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-7 h-[270px] sm:h-[290px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={sortedCategories}
                  layout="vertical"
                  margin={{ top: 4, right: 12, left: 4, bottom: 4 }}
                >
                  <CartesianGrid horizontal={false} stroke="#ECECF1" />
                  <XAxis
                    type="number"
                    axisLine={false}
                    tickLine={false}
                    allowDecimals={false}
                    tick={{ fill: '#777783', fontSize: isMobileViewport ? 10 : 11 }}
                    tickFormatter={(val: number) => formatIndianNumber(val)}
                  />
                  <YAxis
                    type="category"
                    dataKey="category"
                    axisLine={false}
                    tickLine={false}
                    width={isMobileViewport ? 108 : 138}
                    tick={{ fill: '#252432', fontSize: isMobileViewport ? 10.5 : 12, fontWeight: 500 }}
                  />
                  <Tooltip
                    wrapperStyle={{ zIndex: 30, pointerEvents: 'none' }}
                    cursor={{ fill: '#FAFAFC', radius: 6 }}
                    content={<CategoryBarTooltip />}
                  />
                  <Bar
                    dataKey="credits"
                    radius={[0, 6, 6, 0]}
                    barSize={18}
                    animationDuration={450}
                  >
                    {sortedCategories.map((entry) => (
                      <Cell
                        key={entry.category}
                        fill={entry.credits > 0 ? CATEGORY_COLORS[entry.category] : '#ECECF1'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="lg:col-span-5 divide-y divide-[#ECECF1] border border-[#ECECF1] rounded-xl bg-[#FAFAFC]/60 px-4">
              {sortedCategories.map((item) => (
                <div
                  key={item.category}
                  className="py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: CATEGORY_COLORS[item.category] }}
                    />
                    <span className="font-medium text-[#252432] truncate">{item.category}</span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0 font-mono-tabular">
                    <span className="text-[#777783]">{item.sharePct}%</span>
                    <span className="font-semibold text-[#252432] min-w-[54px] text-right">
                      {formatIndianNumber(item.credits)} cr
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
