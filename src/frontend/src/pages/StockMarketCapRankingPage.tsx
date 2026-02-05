import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { ArrowLeft, Loader2, Info, Star } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { useGetAllStoredData, isTemporaryError, useGetSelfSelected, useAddSelfSelected, useRemoveSelfSelected, useGetCoinSupply } from '@/hooks/useQueries';
import { CanisterErrorDisplay } from '@/components/CanisterErrorDisplay';
import { DonationSection } from '@/components/DonationSection';
import { toast } from 'sonner';
import { useInternetIdentity } from '@/hooks/useInternetIdentity';

interface StockMarketCapRankingPageProps {
  onBack: () => void;
}

interface MarketCapData {
  coinName: string;
  price: number;
  totalSupply: number;
  circulatingSupply: number;
  totalMarketCap: number;
  circulatingMarketCap: number;
  rank: number;
}

// Stock coin list as defined in the specification
const STOCK_COINS = [
  'NVDA', 'GOOGL', 'AAPL', 'MSFT', 'AMZN', 'TSM', 'AVGO', 'META', 
  'TSLA', 'PLTR', 'BABA', 'MU', 'AMD', 'KO', 'INTC', 'QQQ', 
  'GLD', 'SMH', 'SPY', 'TCEHY'
];

export function StockMarketCapRankingPage({ onBack }: StockMarketCapRankingPageProps) {
  const { identity } = useInternetIdentity();
  const principalId = identity?.getPrincipal().toString() || '';

  const {
    data: allStoredData = [],
    isLoading: isLoadingAllData,
    isError: isErrorAllData,
    error: errorAllData,
    refetch: refetchAllData,
    isFetching: isFetchingAllData,
  } = useGetAllStoredData();

  const {
    data: selfSelectedCoins = [],
    refetch: refetchSelfSelected,
  } = useGetSelfSelected(principalId);

  const addSelfSelectedMutation = useAddSelfSelected();
  const removeSelfSelectedMutation = useRemoveSelfSelected();

  const [loadingCoins, setLoadingCoins] = useState<Set<string>>(new Set());

  // Filter data to only include stock coins
  const stockMarketCapRankingData = useMemo<MarketCapData[]>(() => {
    const data: MarketCapData[] = [];
    
    for (const [coinName, priceData] of allStoredData) {
      // Only include coins in STOCK_COINS list
      if (!STOCK_COINS.includes(coinName.toUpperCase())) continue;
      
      if (priceData.length === 0) continue;
      
      // Get latest price (last entry)
      const sortedPrices = [...priceData].sort((a, b) => Number(a[0]) - Number(b[0]));
      const latestPrice = Number(sortedPrices[sortedPrices.length - 1][1]) / 10000;
      
      // Placeholder values - will be fetched by CoinRow
      data.push({
        coinName: coinName.toUpperCase(),
        price: latestPrice,
        totalSupply: 0,
        circulatingSupply: 0,
        totalMarketCap: 0,
        circulatingMarketCap: 0,
        rank: 0,
      });
    }
    
    return data;
  }, [allStoredData]);

  const handleRetry = () => {
    toast.info('正在重新加载数据...');
    refetchAllData();
  };

  const handleToggleSelfSelected = async (coinName: string) => {
    if (!principalId) {
      toast.error('请先登录');
      return;
    }

    const isSelected = selfSelectedCoins.includes(coinName);
    setLoadingCoins(prev => new Set(prev).add(coinName));

    try {
      if (isSelected) {
        await removeSelfSelectedMutation.mutateAsync({ principalId, coinName });
        toast.success(`已从自选中移除 ${coinName}`);
      } else {
        await addSelfSelectedMutation.mutateAsync({ principalId, coinName });
        toast.success(`已添加 ${coinName} 到自选`);
      }
      await refetchSelfSelected();
    } catch (error) {
      console.error('Toggle self-selected error:', error);
      toast.error(isSelected ? '移除自选失败' : '添加自选失败');
    } finally {
      setLoadingCoins(prev => {
        const newSet = new Set(prev);
        newSet.delete(coinName);
        return newSet;
      });
    }
  };

  const formatNumber = (num: number): string => {
    if (num === 0) return '-';
    if (num >= 1e12) return `${(num / 1e12).toFixed(2)}T`;
    if (num >= 1e9) return `${(num / 1e9).toFixed(2)}B`;
    if (num >= 1e6) return `${(num / 1e6).toFixed(2)}M`;
    if (num >= 1e3) return `${(num / 1e3).toFixed(2)}K`;
    return num.toFixed(2);
  };

  const isTemporary = errorAllData ? isTemporaryError(errorAllData) : false;
  const shouldShowLoading = (isLoadingAllData && allStoredData.length === 0) || 
                           (isFetchingAllData && allStoredData.length === 0 && isTemporary);
  const shouldShowPermanentError = isErrorAllData && 
                                   !isTemporary && 
                                   allStoredData.length === 0 && 
                                   !isLoadingAllData && 
                                   !isFetchingAllData;

  if (shouldShowPermanentError) {
    return (
      <CanisterErrorDisplay 
        error={errorAllData} 
        onRetry={handleRetry}
        isRetrying={isFetchingAllData}
      />
    );
  }

  return (
    <div className="min-h-screen bg-chart-dark text-white flex flex-col">
      <header className="border-b border-chart-border bg-chart-dark sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center gap-4">
            <Button
              onClick={onBack}
              variant="ghost"
              size="sm"
              className="btn-3d-ghost text-white hover:bg-chart-hover"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              返回
            </Button>
            <div>
              <h1 className="text-2xl font-bold text-white">股票市值排行榜</h1>
              <p className="text-sm text-gray-400 mt-1">
                按流通市值从高到低排序（仅显示股票币种）
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6 flex-1">
        {shouldShowLoading ? (
          <div className="max-w-2xl mx-auto">
            <Card className="bg-chart-card border-chart-border">
              <CardContent className="py-6">
                <div className="flex flex-col items-center justify-center gap-3">
                  <div className="flex items-center gap-3 text-blue-400">
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span className="text-white">正在加载数据...</span>
                  </div>
                  {isTemporary && (
                    <p className="text-sm text-yellow-300 text-center mt-2">
                      后端 canister 可能正在重启，请稍候...
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        ) : (
          <div className="max-w-7xl mx-auto space-y-6">
            {/* Info Card */}
            <Card className="bg-chart-card border-chart-border">
              <CardContent className="py-4">
                <div className="flex items-start gap-3">
                  <Info className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
                  <div className="text-sm text-gray-300">
                    <p className="font-semibold text-white mb-1">股票市值排行榜说明</p>
                    <p>此页面仅显示股票相关币种（NVDA、GOOGL、AAPL、MSFT、AMZN、TSM、AVGO、META、TSLA、PLTR、BABA、MU、AMD、KO、INTC、QQQ、GLD、SMH、SPY、TCEHY）的市值排名。数据包括币种、价格、流通量、流通市值和总市值。点击星标可添加/移除自选。供应量数据从后端 getCoinSupply 函数获取。按流通市值从高到低排序。</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Market Cap Ranking List */}
            <Card className="bg-chart-card border-chart-border">
              <CardHeader>
                <CardTitle className="text-white">
                  股票市值排行榜 ({stockMarketCapRankingData.length} 个币种)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[500px] w-full">
                  <div className="space-y-2 pr-4">
                    {/* Table Header */}
                    <div className="grid grid-cols-[auto_1fr_1fr_1fr_1fr_1fr] gap-4 p-4 bg-chart-muted rounded-lg font-semibold text-gray-300 text-sm">
                      <div className="w-8"></div>
                      <div>币种</div>
                      <div className="text-right">价格</div>
                      <div className="text-right">流通量</div>
                      <div className="text-right">流通市值</div>
                      <div className="text-right">总市值</div>
                    </div>

                    {/* Table Rows - sorted by circulating market cap */}
                    <CoinRowList
                      marketCapRankingData={stockMarketCapRankingData}
                      selfSelectedCoins={selfSelectedCoins}
                      loadingCoins={loadingCoins}
                      principalId={principalId}
                      onToggleSelfSelected={handleToggleSelfSelected}
                      formatNumber={formatNumber}
                    />
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>

            {/* Market Cap Bar Chart */}
            <StockMarketCapBarChart 
              marketCapRankingData={stockMarketCapRankingData}
              formatNumber={formatNumber}
            />
          </div>
        )}
      </main>

      <DonationSection />
    </div>
  );
}

// Component to manage sorting and rendering of coin rows
function CoinRowList({ 
  marketCapRankingData, 
  selfSelectedCoins, 
  loadingCoins, 
  principalId, 
  onToggleSelfSelected,
  formatNumber 
}: {
  marketCapRankingData: MarketCapData[];
  selfSelectedCoins: string[];
  loadingCoins: Set<string>;
  principalId: string;
  onToggleSelfSelected: (coinName: string) => void;
  formatNumber: (num: number) => string;
}) {
  const [coinMarketCaps, setCoinMarketCaps] = useState<Map<string, { circulatingMarketCap: number; totalMarketCap: number; circulatingSupply: number; totalSupply: number }>>(new Map());

  // Update market cap for a specific coin
  const updateCoinMarketCap = (coinName: string, circulatingMarketCap: number, totalMarketCap: number, circulatingSupply: number, totalSupply: number) => {
    setCoinMarketCaps(prev => {
      const newMap = new Map(prev);
      newMap.set(coinName, { circulatingMarketCap, totalMarketCap, circulatingSupply, totalSupply });
      return newMap;
    });
  };

  // Sort coins by circulating market cap (descending)
  const sortedCoins = useMemo(() => {
    return [...marketCapRankingData].sort((a, b) => {
      const aMarketCap = coinMarketCaps.get(a.coinName)?.circulatingMarketCap || 0;
      const bMarketCap = coinMarketCaps.get(b.coinName)?.circulatingMarketCap || 0;
      return bMarketCap - aMarketCap;
    });
  }, [marketCapRankingData, coinMarketCaps]);

  return (
    <>
      {sortedCoins.map((item, index) => {
        const isSelected = selfSelectedCoins.includes(item.coinName);
        const isLoading = loadingCoins.has(item.coinName);
        const marketCapData = coinMarketCaps.get(item.coinName);

        return (
          <CoinRow
            key={item.coinName}
            item={item}
            rank={index + 1}
            isSelected={isSelected}
            isLoading={isLoading}
            principalId={principalId}
            onToggleSelfSelected={onToggleSelfSelected}
            formatNumber={formatNumber}
            onMarketCapUpdate={updateCoinMarketCap}
            marketCapData={marketCapData}
          />
        );
      })}
    </>
  );
}

// Separate component for each coin row to fetch supply data individually
function CoinRow({ 
  item, 
  rank,
  isSelected, 
  isLoading, 
  principalId, 
  onToggleSelfSelected,
  formatNumber,
  onMarketCapUpdate,
  marketCapData
}: {
  item: MarketCapData;
  rank: number;
  isSelected: boolean;
  isLoading: boolean;
  principalId: string;
  onToggleSelfSelected: (coinName: string) => void;
  formatNumber: (num: number) => string;
  onMarketCapUpdate: (coinName: string, circulatingMarketCap: number, totalMarketCap: number, circulatingSupply: number, totalSupply: number) => void;
  marketCapData?: { circulatingMarketCap: number; totalMarketCap: number; circulatingSupply: number; totalSupply: number };
}) {
  // Fetch supply data for this specific coin
  const { data: supplyData } = useGetCoinSupply(item.coinName);

  // Calculate market caps using fetched supply data
  const totalSupply = supplyData ? Number(supplyData.totalSupply) : 0;
  const circulatingSupply = supplyData ? Number(supplyData.circulatingSupply) : 0;
  const totalMarketCap = totalSupply * item.price;
  const circulatingMarketCap = circulatingSupply * item.price;

  // Update parent component when supply data is fetched
  useMemo(() => {
    if (supplyData) {
      onMarketCapUpdate(item.coinName, circulatingMarketCap, totalMarketCap, circulatingSupply, totalSupply);
    }
  }, [supplyData, item.coinName, circulatingMarketCap, totalMarketCap, circulatingSupply, totalSupply, onMarketCapUpdate]);

  return (
    <div className="grid grid-cols-[auto_1fr_1fr_1fr_1fr_1fr] gap-4 p-4 rounded-lg bg-chart-muted hover:bg-chart-hover transition-colors items-center">
      <button
        onClick={() => onToggleSelfSelected(item.coinName)}
        disabled={isLoading || !principalId}
        className="w-8 h-8 flex items-center justify-center hover:scale-110 transition-transform disabled:opacity-50 disabled:cursor-not-allowed"
        title={isSelected ? '移除自选' : '添加自选'}
      >
        {isLoading ? (
          <Loader2 className="w-5 h-5 animate-spin text-yellow-400" />
        ) : (
          <Star
            className={`w-5 h-5 ${
              isSelected
                ? 'fill-yellow-400 text-yellow-400'
                : 'text-gray-400 hover:text-yellow-400'
            }`}
          />
        )}
      </button>
      <div>
        <div className="font-bold text-white text-lg">
          {item.coinName}
        </div>
        <div className="text-xs text-gray-400">
          #{rank}
        </div>
      </div>
      <div className="text-right">
        <div className="text-base font-semibold text-green-400">
          ${item.price.toFixed(4)}
        </div>
      </div>
      <div className="text-right">
        <div className="text-base text-white">
          {formatNumber(circulatingSupply)}
        </div>
      </div>
      <div className="text-right">
        <div className="text-base font-semibold text-blue-400">
          ${formatNumber(circulatingMarketCap)}
        </div>
      </div>
      <div className="text-right">
        <div className="text-base text-gray-300">
          ${formatNumber(totalMarketCap)}
        </div>
      </div>
    </div>
  );
}

// Bar chart component for stock market cap visualization
function StockMarketCapBarChart({ 
  marketCapRankingData,
  formatNumber 
}: {
  marketCapRankingData: MarketCapData[];
  formatNumber: (num: number) => string;
}) {
  const [coinMarketCaps, setCoinMarketCaps] = useState<Map<string, number>>(new Map());

  // Collect market cap data from all coins
  const updateCoinMarketCap = (coinName: string, circulatingMarketCap: number) => {
    setCoinMarketCaps(prev => {
      const newMap = new Map(prev);
      newMap.set(coinName, circulatingMarketCap);
      return newMap;
    });
  };

  // Prepare chart data sorted by circulating market cap (descending)
  const chartData = useMemo(() => {
    const data = marketCapRankingData
      .map(item => ({
        name: item.coinName,
        marketCap: coinMarketCaps.get(item.coinName) || 0,
      }))
      .filter(item => item.marketCap > 0)
      .sort((a, b) => b.marketCap - a.marketCap);
    
    return data;
  }, [marketCapRankingData, coinMarketCaps]);

  // Fetch supply data for all coins to populate chart
  return (
    <>
      {/* Hidden components to fetch data */}
      <div className="hidden">
        {marketCapRankingData.map(item => (
          <ChartDataFetcher
            key={item.coinName}
            coinName={item.coinName}
            price={item.price}
            onMarketCapUpdate={updateCoinMarketCap}
          />
        ))}
      </div>

      {/* Chart display */}
      <Card className="bg-chart-card border-chart-border">
        <CardHeader>
          <CardTitle className="text-white">股票流通市值柱状图</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="w-full h-[600px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                layout="vertical"
                margin={{ top: 5, right: 30, left: 100, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                <XAxis 
                  type="number" 
                  stroke="#9ca3af"
                  tickFormatter={(value) => formatNumber(value)}
                />
                <YAxis 
                  type="category" 
                  dataKey="name" 
                  stroke="#9ca3af"
                  width={90}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1f2937',
                    border: '1px solid #374151',
                    borderRadius: '0.5rem',
                    color: '#fff',
                  }}
                  formatter={(value: number) => [`$${formatNumber(value)}`, '流通市值']}
                  labelStyle={{ color: '#fff' }}
                />
                <Bar dataKey="marketCap" fill="#60a5fa" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </>
  );
}

// Helper component to fetch supply data for chart
function ChartDataFetcher({
  coinName,
  price,
  onMarketCapUpdate,
}: {
  coinName: string;
  price: number;
  onMarketCapUpdate: (coinName: string, circulatingMarketCap: number) => void;
}) {
  const { data: supplyData } = useGetCoinSupply(coinName);

  useMemo(() => {
    if (supplyData) {
      const circulatingSupply = Number(supplyData.circulatingSupply);
      const circulatingMarketCap = circulatingSupply * price;
      onMarketCapUpdate(coinName, circulatingMarketCap);
    }
  }, [supplyData, coinName, price, onMarketCapUpdate]);

  return null;
}
