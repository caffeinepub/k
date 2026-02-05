import { useMemo, useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useGetAllStoredData } from '@/hooks/useQueries';
import { ArrowLeft, Loader2, RefreshCw } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ReferenceLine, TooltipProps } from 'recharts';
import { toast } from 'sonner';

interface AllKLinesPageProps {
  onBack: () => void;
  selectedCurrencies: string[];
}

// Generate distinct, high-contrast colors for multiple currencies
const generateColors = (count: number): string[] => {
  // Predefined palette with good contrast against dark background
  const baseColors = [
    '#3b82f6', // Blue
    '#ef4444', // Red
    '#10b981', // Green
    '#f59e0b', // Amber
    '#8b5cf6', // Purple
    '#06b6d4', // Cyan
    '#f97316', // Orange
    '#84cc16', // Lime
    '#ec4899', // Pink
    '#14b8a6', // Teal
    '#f43f5e', // Rose
    '#6366f1', // Indigo
    '#eab308', // Yellow
    '#a855f7', // Violet
    '#22d3ee', // Sky
    '#fb923c', // Orange-400
  ];

  // If we need more colors than predefined, generate additional ones
  if (count <= baseColors.length) {
    return baseColors.slice(0, count);
  }

  const colors = [...baseColors];
  const hueStep = 360 / (count - baseColors.length);
  
  for (let i = baseColors.length; i < count; i++) {
    const hue = ((i - baseColors.length) * hueStep) % 360;
    colors.push(`hsl(${hue}, 75%, 60%)`);
  }
  
  return colors;
};

// Custom Tooltip Component
interface CustomTooltipProps extends TooltipProps<number, string> {
  currencies: string[];
  colors: string[];
}

const CustomTooltip = ({ active, payload, label, currencies, colors }: CustomTooltipProps) => {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  // Create a map of currency to color
  const colorMap = new Map<string, string>();
  currencies.forEach((currency, index) => {
    colorMap.set(currency, colors[index]);
  });

  // Sort payload by value (high to low)
  const sortedPayload = [...payload].sort((a, b) => {
    const aValue = typeof a.value === 'number' ? a.value : 0;
    const bValue = typeof b.value === 'number' ? b.value : 0;
    return bValue - aValue;
  });

  return (
    <div 
      style={{ 
        backgroundColor: 'rgba(30, 30, 80, 0.95)', 
        border: '1px solid rgba(255,255,255,0.2)',
        borderRadius: '8px',
        padding: '12px',
        color: '#ffffff'
      }}
    >
      <p style={{ fontWeight: 'bold', marginBottom: '8px', color: '#ffffff' }}>
        {label}
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        {sortedPayload.map((entry, index) => {
          const currencyName = entry.dataKey as string;
          const value = typeof entry.value === 'number' ? entry.value : 0;
          const color = colorMap.get(currencyName) || entry.color || '#ffffff';
          
          return (
            <div 
              key={`${currencyName}-${index}`}
              style={{ 
                display: 'flex', 
                alignItems: 'center', 
                gap: '8px',
                fontSize: '13px'
              }}
            >
              <div 
                style={{ 
                  width: '12px', 
                  height: '12px', 
                  backgroundColor: color,
                  borderRadius: '2px',
                  flexShrink: 0
                }} 
              />
              <span style={{ color: '#ffffff', minWidth: '60px' }}>
                {currencyName}:
              </span>
              <span style={{ color: '#ffffff', fontWeight: 'bold' }}>
                {value.toFixed(2)}%
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export function AllKLinesPage({ onBack, selectedCurrencies }: AllKLinesPageProps) {
  // Set default dates: start = 2025-04-08, end = today
  const getDefaultStartDate = () => '2025-04-08';
  const getDefaultEndDate = () => new Date().toISOString().split('T')[0];

  const [startDate, setStartDate] = useState(getDefaultStartDate());
  const [endDate, setEndDate] = useState(getDefaultEndDate());
  const [filterDates, setFilterDates] = useState<{ start: string; end: string }>({
    start: getDefaultStartDate(),
    end: getDefaultEndDate()
  });

  const { data: allStoredData = [], isFetching } = useGetAllStoredData();

  // Automatically load data with default dates on mount
  useEffect(() => {
    // Set filter dates to trigger data loading with default range
    setFilterDates({
      start: getDefaultStartDate(),
      end: getDefaultEndDate()
    });
  }, []);

  const handleRefresh = () => {
    if (!startDate || !endDate) {
      toast.error('请选择开始和结束日期');
      return;
    }
    setFilterDates({ start: startDate, end: endDate });
    toast.success('已刷新数据');
  };

  // Prepare chart data from selected currencies only - convert to return rate format
  const { chartData, currencies } = useMemo(() => {
    if (allStoredData.length === 0 || selectedCurrencies.length === 0) {
      return { chartData: [], currencies: [] };
    }

    // Filter allStoredData to only include selected currencies
    const filteredData = allStoredData.filter(([currency]) => 
      selectedCurrencies.includes(currency)
    );

    if (filteredData.length === 0) {
      return { chartData: [], currencies: [] };
    }

    // Create a map of all dates to return rates for each currency
    const dateMap = new Map<string, Record<string, number>>();
    const currencies: string[] = [];
    const initialPrices = new Map<string, number>();

    for (const [currency, data] of filteredData) {
      if (data.length === 0) continue;
      
      currencies.push(currency);
      
      // Sort data by timestamp
      const sortedData = [...data].sort((a, b) => Number(a[0]) - Number(b[0]));
      
      // Filter by date range if specified
      let filteredDataByDate = sortedData;
      if (filterDates) {
        const startTimestamp = new Date(filterDates.start).getTime() / 1000;
        const endTimestamp = new Date(filterDates.end).getTime() / 1000;
        filteredDataByDate = sortedData.filter(([timestamp]) => {
          const ts = Number(timestamp);
          return ts >= startTimestamp && ts <= endTimestamp;
        });
      }

      if (filteredDataByDate.length === 0) continue;
      
      // Get initial price for this currency (first price in filtered range)
      const initialPrice = Number(filteredDataByDate[0][1]) / 10000;
      initialPrices.set(currency, initialPrice);
      
      for (const [timestamp, price] of filteredDataByDate) {
        const date = new Date(Number(timestamp) * 1000).toISOString().split('T')[0];
        const actualPrice = Number(price) / 10000;
        
        // Calculate return rate as percentage
        const returnRate = ((actualPrice - initialPrice) / initialPrice) * 100;
        
        if (!dateMap.has(date)) {
          dateMap.set(date, {});
        }
        
        const dateData = dateMap.get(date)!;
        dateData[currency] = returnRate;
      }
    }

    // Convert to array and sort by date
    const chartData = Array.from(dateMap.entries())
      .map(([date, returnRates]) => ({
        date,
        ...returnRates
      }))
      .sort((a, b) => a.date.localeCompare(b.date));

    return { chartData, currencies };
  }, [allStoredData, filterDates, selectedCurrencies]);

  const colors = generateColors(currencies.length);

  const hasData = chartData.length > 0;

  // Show message if no currencies selected
  if (selectedCurrencies.length === 0) {
    return (
      <div className="w-screen h-screen bg-[rgb(30,30,80)] flex flex-col overflow-hidden">
        {/* Header with Title and Back Button */}
        <div className="w-full bg-[rgb(30,30,80)] border-b border-gray-700 px-4 py-3 shrink-0">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-bold text-white">全部K线</h1>
            <Button 
              onClick={onBack}
              variant="ghost"
              className="text-white hover:bg-white/10 btn-3d"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              返回主界面
            </Button>
          </div>
        </div>

        {/* No Selection Message */}
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center text-white">
            <p className="text-xl">请先在主界面选择要显示的币种</p>
            <p className="text-sm text-white/70 mt-2">返回主界面添加币种后再查看K线图</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-screen h-screen bg-[rgb(30,30,80)] flex flex-col overflow-hidden">
      {/* Header with Title and Back Button */}
      <div className="w-full bg-[rgb(30,30,80)] border-b border-gray-700 px-4 py-3 shrink-0">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-white">全部K线 ({selectedCurrencies.length} 个币种)</h1>
          <Button 
            onClick={onBack}
            variant="ghost"
            className="text-white hover:bg-white/10 btn-3d"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            返回主界面
          </Button>
        </div>
      </div>

      {/* Date Selection Controls */}
      <div className="w-full bg-[rgb(30,30,80)] border-b border-gray-700 px-4 py-3 shrink-0">
        <div className="flex items-center gap-4 flex-wrap">
          <div className="flex items-center gap-2">
            <label className="text-white text-sm font-medium whitespace-nowrap">开始日期:</label>
            <Input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="bg-[rgb(40,40,90)] text-white border-gray-600 focus:border-blue-500"
            />
          </div>
          <div className="flex items-center gap-2">
            <label className="text-white text-sm font-medium whitespace-nowrap">结束日期:</label>
            <Input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="bg-[rgb(40,40,90)] text-white border-gray-600 focus:border-blue-500"
            />
          </div>
          <Button
            onClick={handleRefresh}
            disabled={!startDate || !endDate || isFetching}
            className="btn-3d bg-blue-600 hover:bg-blue-700 text-white"
          >
            {isFetching ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                刷新中...
              </>
            ) : (
              <>
                <RefreshCw className="w-4 h-4 mr-2" />
                刷新
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Main Content - Chart Area */}
      <div className="flex-1 overflow-hidden">
        {/* Loading State - Show during data fetch */}
        {isFetching && !hasData && (
          <div className="h-full flex items-center justify-center">
            <div className="text-center text-white">
              <Loader2 className="w-12 h-12 mx-auto mb-4 animate-spin text-blue-400" />
              <p className="text-xl">正在加载K线数据...</p>
            </div>
          </div>
        )}

        {/* No Data State - Only show if not loading and no data */}
        {!isFetching && !hasData && (
          <div className="h-full flex items-center justify-center">
            <div className="text-center text-white">
              <p className="text-xl">所选币种暂无K线数据</p>
              <p className="text-sm text-white/70 mt-2">请调整日期范围或在主界面选择其他币种</p>
            </div>
          </div>
        )}

        {/* Chart Display - Show if we have data */}
        {hasData && (
          <div className="w-full h-full p-0 relative">
            {/* Show subtle loading indicator if refetching in background */}
            {isFetching && (
              <div className="absolute top-4 right-4 z-10 bg-blue-600/90 text-white px-3 py-1 rounded-full text-sm flex items-center gap-2">
                <Loader2 className="w-3 h-3 animate-spin" />
                更新中...
              </div>
            )}
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={chartData}
                margin={{ top: 20, right: 30, left: 60, bottom: 60 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.2)" />
                <XAxis 
                  dataKey="date" 
                  stroke="#ffffff"
                  tick={{ fill: '#ffffff', fontSize: 11 }}
                  angle={-45}
                  textAnchor="end"
                  height={80}
                />
                <YAxis 
                  stroke="#ffffff"
                  tick={{ fill: '#ffffff', fontSize: 12 }}
                  label={{ value: '收益率 (%)', angle: -90, position: 'insideLeft', fill: '#ffffff' }}
                />
                <Tooltip 
                  content={<CustomTooltip currencies={currencies} colors={colors} />}
                />
                <Legend 
                  wrapperStyle={{ color: '#ffffff' }}
                  iconType="line"
                />
                {/* 0% reference line */}
                <ReferenceLine 
                  y={0} 
                  stroke="rgba(255,255,255,0.5)" 
                  strokeDasharray="3 3"
                  label={{ value: '0%', fill: '#ffffff', fontSize: 12 }}
                />
                {currencies.map((currency, index) => (
                  <Line
                    key={currency}
                    type="linear"
                    dataKey={currency}
                    stroke={colors[index]}
                    strokeWidth={1}
                    dot={false}
                    isAnimationActive={false}
                    name={currency}
                    connectNulls
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
