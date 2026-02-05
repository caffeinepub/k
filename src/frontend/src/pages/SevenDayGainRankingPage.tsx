import { useState, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { DonationSection } from '@/components/DonationSection';
import { useGetAllStoredData, isTemporaryError } from '@/hooks/useQueries';
import { ArrowLeft, AlertCircle, TrendingUp, TrendingDown, Loader2 } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { CurrencyDetailComparisonPage } from './CurrencyDetailComparisonPage';

interface SevenDayGainRankingPageProps {
  onBack: () => void;
}

interface CurrencyGain {
  currency: string;
  gain: number;
  startPrice: number;
  endPrice: number;
}

export function SevenDayGainRankingPage({ onBack }: SevenDayGainRankingPageProps) {
  const [selectedCurrency, setSelectedCurrency] = useState<string | null>(null);

  const { data: allStoredData = [], isLoading, error, isFetching } = useGetAllStoredData();

  const handleCurrencyClick = (currency: string) => {
    setSelectedCurrency(currency);
  };

  const handleBackFromDetail = () => {
    setSelectedCurrency(null);
  };

  /**
   * Calculate gain percentage for each currency from 7 days ago to today
   * Gain = (todayPrice / sevenDaysAgoPrice - 1) × 100%
   */
  const gainRanking = useMemo<CurrencyGain[]>(() => {
    const gains: CurrencyGain[] = [];
    
    // Get today's date at midnight
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayTimestamp = BigInt(Math.floor(today.getTime() / 1000));
    
    // Get 7 days ago date at midnight
    const sevenDaysAgo = new Date(today);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const sevenDaysAgoTimestamp = BigInt(Math.floor(sevenDaysAgo.getTime() / 1000));

    for (const [currency, data] of allStoredData) {
      if (!data || data.length === 0) continue;

      // Sort data by timestamp ascending
      const sortedData = [...data].sort((a, b) => Number(a[0]) - Number(b[0]));

      // Find 7 days ago price (closest price on or before 7 days ago)
      let sevenDaysAgoPrice = 0;
      for (let i = sortedData.length - 1; i >= 0; i--) {
        if (sortedData[i][0] <= sevenDaysAgoTimestamp) {
          sevenDaysAgoPrice = Number(sortedData[i][1]) / 10000;
          break;
        }
      }

      // Find today's price (latest available price)
      const todayPrice = Number(sortedData[sortedData.length - 1][1]) / 10000;

      if (sevenDaysAgoPrice <= 0 || todayPrice <= 0) continue;

      // Calculate gain percentage
      const gain = ((todayPrice / sevenDaysAgoPrice) - 1) * 100;

      gains.push({
        currency,
        gain,
        startPrice: sevenDaysAgoPrice,
        endPrice: todayPrice
      });
    }

    // Sort by gain descending (highest gain first)
    return gains.sort((a, b) => b.gain - a.gain);
  }, [allStoredData]);

  // Prepare data for bar chart (horizontal bars with currencies on Y-axis)
  const chartData = useMemo(() => gainRanking.map(item => ({
    currency: item.currency,
    gain: item.gain
  })), [gainRanking]);

  // Check if error is temporary
  const isTemporary = error ? isTemporaryError(error) : false;

  // If a currency is selected, show the detail comparison page
  if (selectedCurrency) {
    return <CurrencyDetailComparisonPage currency={selectedCurrency} onBack={handleBackFromDetail} />;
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
          <h1 className="text-3xl font-bold text-white text-center">7日内涨幅排行榜</h1>
          <p className="text-sm text-white/70 text-center mt-2">从7天前到今天的涨幅</p>
        </div>
      </div>

      {/* Main Content - Full viewport height */}
      <div className="flex-1 overflow-hidden">
        {/* Loading State */}
        {(isLoading || (isFetching && gainRanking.length === 0) || (isTemporary && gainRanking.length === 0)) && (
          <div className="h-full flex items-center justify-center">
            <div className="text-center text-white">
              <Loader2 className="w-12 h-12 mx-auto mb-4 animate-spin text-blue-400" />
              <p className="text-xl">正在加载7日内涨幅数据...</p>
              {isTemporary && (
                <p className="text-sm text-white/70 mt-2">后端容器正在重启，请稍候...</p>
              )}
            </div>
          </div>
        )}

        {/* Permanent Error State */}
        {!isLoading && !isFetching && error && !isTemporary && gainRanking.length === 0 && (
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
        {!isLoading && !error && gainRanking.length === 0 && (
          <div className="p-4">
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription className="text-white">
                暂无7日内涨幅数据，请先在数据管理中同步币种的K线数据
              </AlertDescription>
            </Alert>
          </div>
        )}

        {/* Data Display */}
        {gainRanking.length > 0 && (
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
                  {gainRanking.map((item, index) => (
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
                            ${item.startPrice.toFixed(2)} → ${item.endPrice.toFixed(2)}
                          </p>
                        </div>
                      </div>

                      {/* Gain Percentage */}
                      <div className="flex items-center gap-2">
                        {item.gain >= 0 ? (
                          <TrendingUp className="w-5 h-5 text-green-400" />
                        ) : (
                          <TrendingDown className="w-5 h-5 text-red-400" />
                        )}
                        <span className={`text-xl font-bold ${
                          item.gain >= 0 
                            ? 'text-green-400' 
                            : 'text-red-400'
                        }`}>
                          {item.gain >= 0 ? '+' : ''}{item.gain.toFixed(2)}%
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </div>

            {/* Horizontal Bar Chart - Currencies on Y-axis */}
            <div className="shrink-0 bg-[rgb(30,30,80)] p-6 overflow-auto">
              <h3 className="text-white text-xl font-bold mb-4 text-center">7日内涨幅柱状图</h3>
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
                    label={{ value: '涨幅 (%)', position: 'insideBottom', offset: -10, fill: '#ffffff' }}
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
                    formatter={(value: number) => [`${value.toFixed(2)}%`, '涨幅']}
                  />
                  <Bar dataKey="gain" radius={[0, 8, 8, 0]}>
                    {chartData.map((entry, index) => (
                      <Cell 
                        key={`cell-${index}`} 
                        fill={entry.gain >= 0 ? '#6ee7b7' : '#fca5a5'}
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
