import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CanisterErrorDisplay } from '@/components/CanisterErrorDisplay';
import { useGetAllStoredData, isTemporaryError } from '@/hooks/useQueries';
import { LineChart, Line, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid } from 'recharts';
import { Loader2 } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';

interface KLineChartProps {
  currency: string;
  startDate: string;
  endDate: string;
}

interface ChartDataPoint {
  date: string;
  price: number;
  timestamp: number;
}

export function KLineChart({ currency, startDate, endDate }: KLineChartProps) {
  const { data: allStoredData = [], isLoading, error, isFetching, isSuccess, refetch } = useGetAllStoredData();

  // Extract and filter data for the specific currency
  const chartData: ChartDataPoint[] = useMemo(() => {
    const currencyData = allStoredData.find(([name]) => name === currency);
    if (!currencyData) return [];
    
    const [, data] = currencyData;
    const startTimestamp = BigInt(Math.floor(new Date(startDate).getTime() / 1000));
    const endTimestamp = BigInt(Math.floor(new Date(endDate).getTime() / 1000));
    
    const filteredData = data.filter(([timestamp]) => 
      timestamp >= startTimestamp && timestamp <= endTimestamp
    );

    return filteredData.map(([timestamp, closePrice]) => {
      const timestampNum = Number(timestamp);
      const date = new Date(timestampNum * 1000);
      const year = date.getUTCFullYear();
      const month = String(date.getUTCMonth() + 1).padStart(2, '0');
      const day = String(date.getUTCDate()).padStart(2, '0');
      const dateStr = `${year}-${month}-${day}`;
      
      return {
        date: dateStr,
        price: Number(closePrice) / 10000,
        timestamp: timestampNum,
      };
    });
  }, [allStoredData, currency, startDate, endDate]);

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
          <p className="text-xl">正在加载K线数据...</p>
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
            该币种在指定日期范围内没有数据
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  const latestPrice = chartData[chartData.length - 1]?.price || 0;
  const firstPrice = chartData[0]?.price || 0;
  const priceChange = latestPrice - firstPrice;
  const priceChangePercent = firstPrice > 0 ? (priceChange / firstPrice) * 100 : 0;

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
          <CardTitle className="flex items-center justify-between text-white">
            <span>{currency} 价格走势</span>
            <div className="text-right">
              <div className="text-lg font-bold">${latestPrice.toFixed(2)}</div>
              <div className={`text-sm ${priceChangePercent >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                {priceChangePercent >= 0 ? '+' : ''}{priceChangePercent.toFixed(2)}%
              </div>
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex-1 p-0 min-h-0 relative">
          <div className="w-full h-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 80 }}>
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
                  tickFormatter={(value) => `$${value.toFixed(0)}`}
                  domain={['dataMin - 5', 'dataMax + 5']}
                />
                
                <Tooltip 
                  formatter={(value: number) => [`$${value.toFixed(2)}`, '收盘价']}
                  labelFormatter={(label) => `日期: ${label}`}
                  contentStyle={{
                    backgroundColor: 'rgba(30, 30, 80, 0.95)',
                    border: '1px solid rgba(255,255,255,0.2)',
                    borderRadius: '8px',
                    color: '#ffffff'
                  }}
                  labelStyle={{ color: '#ffffff', fontWeight: 'bold' }}
                />
                <Line
                  type="linear"
                  dataKey="price"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  dot={false}
                  animationDuration={0}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          
          <div className="absolute bottom-4 left-6 right-6 grid grid-cols-3 gap-4 text-sm bg-[rgb(40,40,90)]/90 p-3 rounded-lg border border-gray-600">
            <div>
              <div className="text-gray-300">最新价格</div>
              <div className="font-semibold text-white">${latestPrice.toFixed(2)}</div>
            </div>
            <div>
              <div className="text-gray-300">价格变化</div>
              <div className={`font-semibold ${priceChange >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                ${priceChange.toFixed(2)}
              </div>
            </div>
            <div>
              <div className="text-gray-300">涨跌幅</div>
              <div className={`font-semibold ${priceChangePercent >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                {priceChangePercent >= 0 ? '+' : ''}{priceChangePercent.toFixed(2)}%
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
