import { useState, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { DonationSection } from '@/components/DonationSection';
import { useGetAllStoredData, isTemporaryError } from '@/hooks/useQueries';
import { ArrowLeft, AlertCircle, TrendingUp, TrendingDown, Loader2 } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { PeriodMaxGainDetailPage } from './PeriodMaxGainDetailPage';

interface PeriodMaxGainRanking20251231ToTodayPageProps {
  onBack: () => void;
}

interface CurrencyMaxGain {
  currency: string;
  maxGain: number;
  maxGainDate: string;
  startPrice: number;
  maxPrice: number;
}

export function PeriodMaxGainRanking20251231ToTodayPage({ onBack }: PeriodMaxGainRanking20251231ToTodayPageProps) {
  const [selectedCurrency, setSelectedCurrency] = useState<string | null>(null);

  // Fixed date range: 2025-12-31 to today
  // Start date is EXPLICITLY and PERMANENTLY set to December 31, 2025
  const startDate = useMemo(() => {
    // Explicitly set to 2025-12-31 - this value is locked and cannot change
    return '2025-12-31';
  }, []);
  
  const endDate = useMemo(() => {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }, []);

  const { data: allStoredData = [], isLoading, error, isFetching } = useGetAllStoredData();

  const handleCurrencyClick = (currency: string) => {
    setSelectedCurrency(currency);
  };

  const handleBackFromDetail = () => {
    setSelectedCurrency(null);
  };

  /**
   * Calculate maximum gain percentage for each currency within the date range from local data
   * Maximum Gain = max((price / startPrice - 1) × 100%) within the period
   * Date range: FIXED 2025-12-31 to today
   */
  const maxGainRanking = useMemo<CurrencyMaxGain[]>(() => {
    const gains: CurrencyMaxGain[] = [];
    
    // Convert date strings to timestamps (UTC midnight)
    // startDate is EXPLICITLY 2025-12-31
    const startTimestamp = BigInt(Math.floor(new Date(startDate + 'T00:00:00Z').getTime() / 1000));
    const endTimestamp = BigInt(Math.floor(new Date(endDate + 'T23:59:59Z').getTime() / 1000));

    for (const [currency, data] of allStoredData) {
      if (!data || data.length === 0) continue;

      // Filter by date range (2025-12-31 to today)
      const filteredData = data.filter(([timestamp]) => 
        timestamp >= startTimestamp && timestamp <= endTimestamp
      );

      if (filteredData.length === 0) continue;

      // Sort data by timestamp ascending
      const sortedData = [...filteredData].sort((a, b) => Number(a[0]) - Number(b[0]));

      // Get start price (divide by 10000 to get actual price)
      const startPrice = Number(sortedData[0][1]) / 10000;

      if (startPrice <= 0) continue;

      // Find maximum gain within the period
      let maxGain = -Infinity;
      let maxGainDate = '';
      let maxPrice = startPrice;

      for (const [timestamp, price] of sortedData) {
        const currentPrice = Number(price) / 10000;
        const currentGain = ((currentPrice / startPrice) - 1) * 100;
        
        if (currentGain > maxGain) {
          maxGain = currentGain;
          maxPrice = currentPrice;
          // Convert timestamp to date string
          const date = new Date(Number(timestamp) * 1000);
          maxGainDate = date.toISOString().split('T')[0];
        }
      }

      gains.push({
        currency,
        maxGain,
        maxGainDate,
        startPrice,
        maxPrice
      });
    }

    // Sort by max gain descending (highest max gain first)
    return gains.sort((a, b) => b.maxGain - a.maxGain);
  }, [allStoredData, startDate, endDate]);

  // Prepare data for bar chart (horizontal bars with currencies on Y-axis)
  const chartData = useMemo(() => maxGainRanking.map(item => ({
    currency: item.currency,
    maxGain: item.maxGain
  })), [maxGainRanking]);

  // Check if error is temporary
  const isTemporary = error ? isTemporaryError(error) : false;

  // If a currency is selected, show the detail comparison page
  if (selectedCurrency) {
    return <PeriodMaxGainDetailPage currency={selectedCurrency} onBack={handleBackFromDetail} />;
  }

  return (
    <div className="min-h-screen w-screen bg-[rgb(30,30,80)] flex flex-col">
      {/* Header with Back Button */}
      <div className="w-full bg-[rgb(30,30,80)] border-b border-gray-700 p-4 shrink-0">
        <div className="container mx-auto">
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

      {/* Page Title */}
      <div className="w-full bg-[rgb(30,30,80)] border-b border-gray-700 px-4 py-4 shrink-0">
        <div className="container mx-auto">
          <h1 className="text-3xl font-bold text-white text-center">20251231-今天 周期内排行榜</h1>
          <p className="text-center text-white/70 text-sm mt-2">
            开始日期：2025-12-31，结束日期：今天
          </p>
        </div>
      </div>

      {/* Main Content - Full viewport height */}
      <div className="flex-1 overflow-hidden">
        {/* Loading State */}
        {(isLoading || (isFetching && maxGainRanking.length === 0) || (isTemporary && maxGainRanking.length === 0)) && (
          <div className="h-full flex items-center justify-center">
            <div className="text-center text-white">
              <Loader2 className="w-12 h-12 mx-auto mb-4 animate-spin text-blue-400" />
              <p className="text-xl">正在加载周期内最大涨幅数据...</p>
              {isTemporary && (
                <p className="text-sm text-white/70 mt-2">后端容器正在重启，请稍候...</p>
              )}
            </div>
          </div>
        )}

        {/* Permanent Error State */}
        {!isLoading && !isFetching && error && !isTemporary && maxGainRanking.length === 0 && (
          <div className="p-4">
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                <p className="font-semibold mb-2">加载失败</p>
                <p className="text-sm">{error instanceof Error ? error.message : '未知错误'}</p>
                <p className="text-sm mt-2">请检查网络连接或稍后重试</p>
              </AlertDescription>
            </Alert>
          </div>
        )}

        {/* No Data State */}
        {!isLoading && !error && maxGainRanking.length === 0 && (
          <div className="p-4">
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription className="text-white">
                暂无周期内最大涨幅数据，请先在数据管理中同步币种的K线数据
              </AlertDescription>
            </Alert>
          </div>
        )}

        {/* Data Display */}
        {maxGainRanking.length > 0 && (
          <div className="h-full flex flex-col relative">
            {/* Show subtle loading indicator if refetching in background */}
            {isFetching && (
              <div className="absolute top-4 right-4 z-10 bg-blue-600/90 text-white px-3 py-1 rounded-full text-sm flex items-center gap-2">
                <Loader2 className="w-3 h-3 animate-spin" />
                更新中...
              </div>
            )}
            
            {/* Scrollable List - Takes full viewport height */}
            <div className="flex-1 border-b border-gray-700 overflow-hidden">
              <ScrollArea className="h-full w-full">
                <div className="divide-y divide-gray-700">
                  {maxGainRanking.map((item, index) => (
                    <div 
                      key={item.currency}
                      className="flex items-center justify-between p-4 hover:bg-white/5 transition-colors cursor-pointer"
                      onClick={() => handleCurrencyClick(item.currency)}
                    >
                      {/* Rank and Currency */}
                      <div className="flex items-center gap-4 flex-1">
                        <div className={`flex items-center justify-center w-10 h-10 rounded-full font-bold ${
                          index === 0 ? 'bg-yellow-500 text-white' :
                          index === 1 ? 'bg-gray-400 text-white' :
                          index === 2 ? 'bg-orange-600 text-white' :
                          'bg-gray-600 text-white'
                        }`}>
                          {index + 1}
                        </div>
                        <div>
                          <p className="font-semibold text-lg text-white">{item.currency}</p>
                          <p className="text-xs text-white/70">
                            最高: ${item.maxPrice.toFixed(2)} ({item.maxGainDate})
                          </p>
                          <p className="text-xs text-white/70">
                            起始: ${item.startPrice.toFixed(2)}
                          </p>
                        </div>
                      </div>

                      {/* Max Gain Percentage */}
                      <div className="flex items-center gap-2">
                        {item.maxGain >= 0 ? (
                          <TrendingUp className="w-5 h-5 text-green-400" />
                        ) : (
                          <TrendingDown className="w-5 h-5 text-red-400" />
                        )}
                        <span className={`text-xl font-bold ${
                          item.maxGain >= 0 
                            ? 'text-green-400' 
                            : 'text-red-400'
                        }`}>
                          {item.maxGain >= 0 ? '+' : ''}{item.maxGain.toFixed(2)}%
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </div>

            {/* Horizontal Bar Chart - Currencies on Y-axis */}
            <div className="shrink-0 bg-[rgb(30,30,80)] p-6 overflow-auto">
              <h3 className="text-white text-xl font-bold mb-4 text-center">周期内最大涨幅柱状图</h3>
              <ResponsiveContainer width="100%" height={Math.max(400, chartData.length * 30)}>
                <BarChart 
                  data={chartData}
                  layout="vertical"
                  margin={{ top: 20, right: 30, left: 100, bottom: 20 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                  <XAxis 
                    type="number"
                    tick={{ fill: '#ffffff', fontSize: 12 }}
                    stroke="#ffffff"
                    label={{ value: '最大涨幅 (%)', position: 'insideBottom', offset: -10, fill: '#ffffff' }}
                  />
                  <YAxis 
                    type="category"
                    dataKey="currency" 
                    tick={{ fill: '#ffffff', fontSize: 12 }}
                    stroke="#ffffff"
                    width={90}
                  />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'rgba(30, 30, 80, 0.95)', 
                      border: '1px solid rgba(255,255,255,0.2)',
                      borderRadius: '8px',
                      color: '#ffffff'
                    }}
                    labelStyle={{ color: '#ffffff', fontWeight: 'bold' }}
                    formatter={(value: number) => [`${value.toFixed(2)}%`, '最大涨幅']}
                  />
                  <Bar dataKey="maxGain" radius={[0, 8, 8, 0]}>
                    {chartData.map((entry, index) => (
                      <Cell 
                        key={`cell-${index}`} 
                        fill={entry.maxGain >= 0 ? '#6ee7b7' : '#fca5a5'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>

      {/* Donation Section */}
      <DonationSection />
    </div>
  );
}
