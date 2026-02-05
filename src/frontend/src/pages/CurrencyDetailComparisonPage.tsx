import { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { useGetAllStoredData, isTemporaryError } from '@/hooks/useQueries';
import { ArrowLeft, AlertCircle, Loader2 } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ReferenceLine } from 'recharts';

interface CurrencyDetailComparisonPageProps {
  currency: string;
  onBack: () => void;
}

interface TooltipData {
  x: string;
  y: number;
  data: any;
}

export function CurrencyDetailComparisonPage({ currency, onBack }: CurrencyDetailComparisonPageProps) {
  const startDate = '2022-12-19';
  const today = new Date();
  const endDate = today.toISOString().split('T')[0];

  const currencies = [currency, 'BTC', 'ETH'];
  const { data: allStoredData = [], isLoading, error, isFetching, isSuccess } = useGetAllStoredData();

  const [clickedPoint, setClickedPoint] = useState<TooltipData | null>(null);
  const [tooltipPosition, setTooltipPosition] = useState({ x: 100, y: 100 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const tooltipRef = useRef<HTMLDivElement>(null);

  const chartData = useMemo(() => {
    const startTimestamp = BigInt(Math.floor(new Date(startDate).getTime() / 1000));
    const endTimestamp = BigInt(Math.floor(new Date(endDate).getTime() / 1000));

    const allDates = new Set<number>();
    const currencyDataMaps: Record<string, Map<number, number>> = {};

    currencies.forEach(curr => {
      const currencyData = allStoredData.find(([name]) => name === curr);
      if (!currencyData) return;

      const [, data] = currencyData;
      const filteredData = data.filter(([timestamp]) => 
        timestamp >= startTimestamp && timestamp <= endTimestamp
      );

      const dataMap = new Map<number, number>();
      filteredData.forEach(([timestamp, close]) => {
        const timestampNum = Number(timestamp);
        allDates.add(timestampNum);
        dataMap.set(timestampNum, Number(close) / 10000);
      });
      currencyDataMaps[curr] = dataMap;
    });

    const sortedDates = Array.from(allDates).sort((a, b) => a - b);

    return sortedDates.map(timestamp => {
      const date = new Date(timestamp * 1000);
      const year = date.getUTCFullYear();
      const month = String(date.getUTCMonth() + 1).padStart(2, '0');
      const day = String(date.getUTCDate()).padStart(2, '0');
      const dateStr = `${year}-${month}-${day}`;

      const dataPoint: any = {
        date: dateStr,
        timestamp
      };

      currencies.forEach(curr => {
        const price = currencyDataMaps[curr]?.get(timestamp);
        if (price !== undefined) {
          dataPoint[curr] = price;
        }
      });

      return dataPoint;
    });
  }, [allStoredData, currencies, startDate, endDate]);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    setIsDragging(true);
    setDragStart({
      x: e.clientX - tooltipPosition.x,
      y: e.clientY - tooltipPosition.y
    });
  }, [tooltipPosition]);

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (isDragging) {
      setTooltipPosition({
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y
      });
    }
  }, [isDragging, dragStart]);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      return () => {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [isDragging, handleMouseMove, handleMouseUp]);

  const handleChartClick = (data: any) => {
    if (data && data.activePayload && data.activePayload.length > 0) {
      setClickedPoint({
        x: data.activeLabel,
        y: data.activePayload[0].value,
        data: data.activePayload
      });
    }
  };

  const closeTooltip = () => {
    setClickedPoint(null);
  };

  const currencyColors: Record<string, string> = {
    [currency]: '#22c55e',
    'BTC': '#f59e0b',
    'ETH': '#3b82f6'
  };

  const isTemporary = error ? isTemporaryError(error) : false;
  const hasData = chartData.length > 0;

  return (
    <div className="min-h-screen w-screen bg-[rgb(30,30,80)] flex flex-col overflow-hidden">
      <div className="w-full bg-[rgb(30,30,80)] border-b border-gray-700 p-4 shrink-0">
        <div className="container mx-auto">
          <Button 
            onClick={onBack}
            variant="ghost"
            className="text-white hover:bg-white/10 btn-3d"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            返回涨幅排行榜
          </Button>
        </div>
      </div>

      <div className="w-full bg-[rgb(30,30,80)] border-b border-gray-700 px-4 py-4 shrink-0">
        <div className="container mx-auto text-center">
          <h2 className="text-2xl font-bold text-white">
            {currency} vs BTC vs ETH 价格对比
          </h2>
          <p className="text-sm text-white/70 mt-1">
            日期范围: {startDate} 至 {endDate}
          </p>
        </div>
      </div>

      <div className="flex-1 overflow-hidden relative">
        {/* Loading State - Show during initial load without cached data */}
        {isLoading && !hasData && (
          <div className="absolute inset-0 flex items-center justify-center text-white text-lg bg-[rgb(30,30,80)]">
            <div className="text-center">
              <Loader2 className="w-12 h-12 mx-auto mb-4 animate-spin text-blue-400" />
              <p>正在加载K线数据...</p>
            </div>
          </div>
        )}

        {/* Loading State - Show for temporary errors without cached data */}
        {isTemporary && !hasData && (
          <div className="absolute inset-0 flex items-center justify-center text-white text-lg bg-[rgb(30,30,80)]">
            <div className="text-center">
              <Loader2 className="w-12 h-12 mx-auto mb-4 animate-spin text-blue-400" />
              <p>正在加载K线数据...</p>
              <p className="text-sm text-white/70 mt-2">后端容器正在重启，请稍候...</p>
            </div>
          </div>
        )}

        {/* Permanent Error State - Only show if not temporary and no cached data */}
        {error && !isTemporary && !hasData && (
          <div className="absolute inset-0 flex items-center justify-center p-4">
            <Alert className="max-w-md bg-[rgb(40,40,90)] border-gray-600">
              <AlertCircle className="h-4 w-4 text-white" />
              <AlertDescription className="text-white">
                暂无K线数据，请先在数据管理中同步币种的K线数据
              </AlertDescription>
            </Alert>
          </div>
        )}

        {/* No Data State - Only show if not loading and no error */}
        {!isLoading && !error && !hasData && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="text-center text-white">
              <p className="text-xl">暂无K线数据</p>
              <p className="text-sm text-white/70 mt-2">请先在数据管理界面同步币种数据</p>
            </div>
          </div>
        )}

        {/* Chart Display - Show if we have data (even if refetching in background) */}
        {hasData && (
          <>
            {/* Subtle background refresh indicator */}
            {isFetching && isSuccess && (
              <div className="absolute top-4 right-4 z-10 bg-blue-600/90 text-white px-3 py-1 rounded-full text-sm flex items-center gap-2">
                <Loader2 className="w-3 h-3 animate-spin" />
                更新中...
              </div>
            )}
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={chartData}
                margin={{ top: 20, right: 30, left: 60, bottom: 60 }}
                onClick={handleChartClick}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.2)" />
                <XAxis 
                  dataKey="date" 
                  stroke="#ffffff"
                  tick={{ fill: '#ffffff', fontSize: 12 }}
                  angle={-45}
                  textAnchor="end"
                  height={80}
                />
                <YAxis 
                  stroke="#ffffff"
                  tick={{ fill: '#ffffff', fontSize: 12 }}
                  label={{ value: '价格 (USD)', angle: -90, position: 'insideLeft', fill: '#ffffff' }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'rgba(30, 30, 80, 0.95)',
                    border: '1px solid rgba(255,255,255,0.2)',
                    borderRadius: '8px',
                    color: '#ffffff'
                  }}
                  labelStyle={{ color: '#ffffff', fontWeight: 'bold' }}
                />
                <Legend 
                  wrapperStyle={{ color: '#ffffff' }}
                  iconType="line"
                />
                
                {clickedPoint && (
                  <ReferenceLine
                    x={clickedPoint.x}
                    stroke="rgba(255,255,255,0.5)"
                    strokeDasharray="3 3"
                    strokeWidth={2}
                  />
                )}

                {currencies.map(curr => (
                  <Line
                    key={curr}
                    type="linear"
                    dataKey={curr}
                    stroke={currencyColors[curr]}
                    strokeWidth={2}
                    dot={false}
                    isAnimationActive={false}
                    connectNulls={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </>
        )}

        {clickedPoint && (
          <div
            ref={tooltipRef}
            className="absolute bg-[rgba(30,30,80,0.95)] border border-white/20 rounded-lg p-4 shadow-lg cursor-move z-50"
            style={{
              left: `${tooltipPosition.x}px`,
              top: `${tooltipPosition.y}px`,
              minWidth: '200px'
            }}
            onMouseDown={handleMouseDown}
          >
            <div className="flex justify-between items-start mb-2">
              <h4 className="text-white font-bold text-sm">详细信息</h4>
              <button
                onClick={closeTooltip}
                className="text-white/70 hover:text-white text-lg leading-none"
              >
                ×
              </button>
            </div>
            <div className="text-white text-xs space-y-1">
              <p className="font-semibold">日期: {clickedPoint.x}</p>
              {clickedPoint.data.map((item: any, index: number) => (
                <p key={index} style={{ color: item.stroke }}>
                  {item.name}: ${item.value?.toFixed(2) || 'N/A'}
                </p>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
