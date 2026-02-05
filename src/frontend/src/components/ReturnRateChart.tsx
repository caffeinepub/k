import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CanisterErrorDisplay } from '@/components/CanisterErrorDisplay';
import { useGetAllStoredData, isTemporaryError } from '@/hooks/useQueries';
import { LineChart, Line, XAxis, YAxis, ResponsiveContainer, Tooltip, Legend, ReferenceLine, CartesianGrid } from 'recharts';
import { Loader2 } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';

interface ReturnRateChartProps {
  currencies: string[];
  startDate: string;
  endDate: string;
}

const CURRENCY_COLORS = [
  '#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#06b6d4', '#f97316', '#84cc16',
];

interface ChartDataPoint {
  date: string;
  timestamp: number;
  [key: string]: number | string;
}

export function ReturnRateChart({ currencies, startDate, endDate }: ReturnRateChartProps) {
  const { data: allStoredData = [], isLoading, error, isFetching, isSuccess, refetch } = useGetAllStoredData();

  const chartData: ChartDataPoint[] = useMemo(() => {
    const dateMap = new Map<number, ChartDataPoint>();
    
    const startTimestamp = BigInt(Math.floor(new Date(startDate).getTime() / 1000));
    const endTimestamp = BigInt(Math.floor(new Date(endDate).getTime() / 1000));
    
    currencies.forEach((currency) => {
      const currencyData = allStoredData.find(([name]) => name === currency);
      if (!currencyData) return;

      const [, data] = currencyData;
      const filteredData = data.filter(([timestamp]) => 
        timestamp >= startTimestamp && timestamp <= endTimestamp
      );

      if (filteredData.length === 0) return;

      const firstPrice = Number(filteredData[0]?.[1] || 0) / 10000;

      filteredData.forEach(([timestamp, closePrice]) => {
        const currentPrice = Number(closePrice) / 10000;
        const returnRate = firstPrice > 0 ? ((currentPrice / firstPrice) - 1) * 100 : 0;
        
        const timestampNum = Number(timestamp);
        const date = new Date(timestampNum * 1000);
        const year = date.getUTCFullYear();
        const month = String(date.getUTCMonth() + 1).padStart(2, '0');
        const day = String(date.getUTCDate()).padStart(2, '0');
        const dateStr = `${year}-${month}-${day}`;
        
        if (!dateMap.has(timestampNum)) {
          dateMap.set(timestampNum, { date: dateStr, timestamp: timestampNum });
        }
        
        const dataPoint = dateMap.get(timestampNum)!;
        dataPoint[currency] = returnRate;
      });
    });

    const sortedData = Array.from(dateMap.values()).sort((a, b) => a.timestamp - b.timestamp);
    
    return sortedData;
  }, [allStoredData, currencies, startDate, endDate]);

  const isTemporary = error ? isTemporaryError(error) : false;
  const hasData = chartData.length > 0;

  // Show full-screen error display for permanent errors without cached data
  if (error && !isTemporary && !hasData) {
    return (
      <CanisterErrorDisplay 
        error={error} 
        onRetry={refetch}
        isRetrying={isFetching}
      />
    );
  }

  // Show loading only on initial load without cached data or temporary errors
  if ((isLoading && !hasData) || (isTemporary && !hasData)) {
    return (
      <div className="w-screen h-screen flex items-center justify-center p-4 bg-[rgb(30,30,80)]">
        <div className="text-center text-white">
          <Loader2 className="w-12 h-12 mx-auto mb-4 animate-spin text-blue-400" />
          <p className="text-xl">正在加载收益率数据...</p>
          {isTemporary && (
            <p className="text-sm text-yellow-300 mt-2">后端 canister 可能正在重启，请稍候...</p>
          )}
        </div>
      </div>
    );
  }

  // Show empty state
  if (!hasData) {
    return (
      <div className="w-screen h-screen flex items-center justify-center p-4 bg-[rgb(30,30,80)]">
        <Alert className="max-w-md bg-[rgb(40,40,90)] border-gray-600">
          <AlertDescription className="text-white">
            所选币种在指定日期范围内没有数据
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  // Render chart with data (even if refetching in background)
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-[rgb(30,30,80)]">
      {/* Subtle background refresh indicator */}
      {isFetching && isSuccess && (
        <div className="absolute top-4 right-4 z-10 bg-blue-600/90 text-white px-3 py-1 rounded-full text-sm flex items-center gap-2">
          <Loader2 className="w-3 h-3 animate-spin" />
          更新中...
        </div>
      )}
      
      <Card className="w-full h-full border-0 rounded-none bg-[rgb(30,30,80)]">
        <CardHeader className="pb-2 px-6 pt-4 shrink-0">
          <CardTitle className="text-white">收益率对比</CardTitle>
        </CardHeader>
        <CardContent className="flex-1 p-0 min-h-0">
          <div className="w-full h-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart 
                data={chartData}
                margin={{ top: 20, right: 30, left: 20, bottom: 50 }}
              >
                <CartesianGrid 
                  strokeDasharray="3 3" 
                  stroke="rgba(255,255,255,0.2)" 
                  strokeOpacity={0.3}
                />
                
                <XAxis 
                  dataKey="date" 
                  tick={{ fontSize: 12, fill: '#ffffff' }}
                  stroke="#ffffff"
                  interval="preserveStartEnd"
                />
                <YAxis 
                  tick={{ fontSize: 12, fill: '#ffffff' }}
                  stroke="#ffffff"
                  tickFormatter={(value) => `${value.toFixed(1)}%`}
                  domain={['dataMin - 5', 'dataMax + 5']}
                />
                
                <ReferenceLine 
                  y={0} 
                  stroke="rgba(255, 255, 255, 0.5)" 
                  strokeDasharray="5 5" 
                  strokeWidth={1}
                />
                
                <Tooltip 
                  formatter={(value: number, name: string) => [`${value.toFixed(2)}%`, name]}
                  labelFormatter={(label) => `日期: ${label}`}
                  contentStyle={{
                    backgroundColor: 'rgba(30, 30, 80, 0.95)',
                    border: '1px solid rgba(255,255,255,0.2)',
                    borderRadius: '8px',
                    color: '#ffffff'
                  }}
                  labelStyle={{ color: '#ffffff', fontWeight: 'bold' }}
                />
                <Legend 
                  wrapperStyle={{ color: 'white' }}
                />
                {currencies.map((currency, index) => (
                  <Line
                    key={currency}
                    type="linear"
                    dataKey={currency}
                    stroke={CURRENCY_COLORS[index % CURRENCY_COLORS.length]}
                    strokeWidth={2}
                    dot={false}
                    animationDuration={0}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
