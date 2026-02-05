import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Input } from '@/components/ui/input';
import { ArrowLeft, Loader2, Info, Star, Plus, Trash2, ArrowUpDown } from 'lucide-react';
import { useGetAllStoredData, isTemporaryError, useGetSelfSelected, useAddSelfSelected, useRemoveSelfSelected, useGetCoinSupply } from '@/hooks/useQueries';
import { CanisterErrorDisplay } from '@/components/CanisterErrorDisplay';
import { DonationSection } from '@/components/DonationSection';
import { toast } from 'sonner';
import { useInternetIdentity } from '@/hooks/useInternetIdentity';

interface SelfSelectedListPageProps {
  onBack: () => void;
}

interface CoinData {
  coinName: string;
  price: number;
  circulatingSupply: number;
  circulatingMarketCap: number;
  todayGain: number;
}

type SortBy = 'marketCap' | 'todayGain';

export function SelfSelectedListPage({ onBack }: SelfSelectedListPageProps) {
  const { identity, login, loginStatus } = useInternetIdentity();
  const principalId = identity?.getPrincipal().toString() || '';
  const isAuthenticated = !!identity;

  const [newCoinInput, setNewCoinInput] = useState('');
  const [sortBy, setSortBy] = useState<SortBy>('marketCap');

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
    isLoading: isLoadingSelfSelected,
  } = useGetSelfSelected(principalId);

  const addSelfSelectedMutation = useAddSelfSelected();
  const removeSelfSelectedMutation = useRemoveSelfSelected();

  const [loadingCoins, setLoadingCoins] = useState<Set<string>>(new Set());

  // Calculate today's gain for each coin
  const calculateTodayGain = (priceData: Array<[bigint, bigint]>): number => {
    if (priceData.length < 2) return 0;
    
    const sortedPrices = [...priceData].sort((a, b) => Number(a[0]) - Number(b[0]));
    const latestPrice = Number(sortedPrices[sortedPrices.length - 1][1]) / 10000;
    const yesterdayPrice = Number(sortedPrices[sortedPrices.length - 2][1]) / 10000;
    
    if (yesterdayPrice <= 0) return 0;
    
    return ((latestPrice - yesterdayPrice) / yesterdayPrice) * 100;
  };

  // Prepare self-selected coin data
  const selfSelectedCoinData = useMemo<CoinData[]>(() => {
    const data: CoinData[] = [];
    
    for (const coinName of selfSelectedCoins) {
      const coinData = allStoredData.find(([name]) => name.toUpperCase() === coinName.toUpperCase());
      
      if (!coinData || coinData[1].length === 0) continue;
      
      const [, priceData] = coinData;
      const sortedPrices = [...priceData].sort((a, b) => Number(a[0]) - Number(b[0]));
      const latestPrice = Number(sortedPrices[sortedPrices.length - 1][1]) / 10000;
      const todayGain = calculateTodayGain(priceData);
      
      data.push({
        coinName: coinName.toUpperCase(),
        price: latestPrice,
        circulatingSupply: 0, // Will be fetched by CoinRow
        circulatingMarketCap: 0, // Will be calculated by CoinRow
        todayGain,
      });
    }
    
    return data;
  }, [selfSelectedCoins, allStoredData]);

  const handleRetry = () => {
    toast.info('正在重新加载数据...');
    refetchAllData();
  };

  const handleLogin = async () => {
    try {
      await login();
      toast.success('登录成功');
    } catch (error) {
      console.error('Login error:', error);
      toast.error('登录失败');
    }
  };

  const handleAddCoin = async () => {
    if (!isAuthenticated) {
      toast.error('请先登录');
      return;
    }

    const coinName = newCoinInput.trim().toUpperCase();
    if (!coinName) {
      toast.error('请输入币种名称');
      return;
    }

    if (selfSelectedCoins.includes(coinName)) {
      toast.error('该币种已在自选列表中');
      return;
    }

    setLoadingCoins(prev => new Set(prev).add(coinName));

    try {
      await addSelfSelectedMutation.mutateAsync({ principalId, coinName });
      toast.success(`已添加 ${coinName} 到自选`);
      setNewCoinInput('');
      await refetchSelfSelected();
    } catch (error) {
      console.error('Add self-selected error:', error);
      toast.error('添加自选失败');
    } finally {
      setLoadingCoins(prev => {
        const newSet = new Set(prev);
        newSet.delete(coinName);
        return newSet;
      });
    }
  };

  const handleRemoveCoin = async (coinName: string) => {
    if (!isAuthenticated) {
      toast.error('请先登录');
      return;
    }

    setLoadingCoins(prev => new Set(prev).add(coinName));

    try {
      await removeSelfSelectedMutation.mutateAsync({ principalId, coinName });
      toast.success(`已从自选中移除 ${coinName}`);
      await refetchSelfSelected();
    } catch (error) {
      console.error('Remove self-selected error:', error);
      toast.error('移除自选失败');
    } finally {
      setLoadingCoins(prev => {
        const newSet = new Set(prev);
        newSet.delete(coinName);
        return newSet;
      });
    }
  };

  const toggleSortBy = () => {
    setSortBy(prev => prev === 'marketCap' ? 'todayGain' : 'marketCap');
    toast.info(sortBy === 'marketCap' ? '已切换为按今日涨幅排序' : '已切换为按流通市值排序');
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
          <div className="flex items-center justify-between">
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
                <h1 className="text-2xl font-bold text-white">自选列表</h1>
                <p className="text-sm text-gray-400 mt-1">
                  管理您的自选币种
                </p>
              </div>
            </div>
            {!isAuthenticated && (
              <Button
                onClick={handleLogin}
                disabled={loginStatus === 'logging-in'}
                className="btn-3d bg-blue-600 hover:bg-blue-700 text-white"
              >
                {loginStatus === 'logging-in' ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    登录中...
                  </>
                ) : (
                  '登录'
                )}
              </Button>
            )}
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
        ) : !isAuthenticated ? (
          <div className="max-w-2xl mx-auto">
            <Card className="bg-chart-card border-chart-border">
              <CardContent className="py-8">
                <div className="flex flex-col items-center justify-center gap-4">
                  <Info className="w-12 h-12 text-blue-400" />
                  <p className="text-lg text-white text-center">
                    请先登录以查看和管理您的自选列表
                  </p>
                  <Button
                    onClick={handleLogin}
                    disabled={loginStatus === 'logging-in'}
                    className="btn-3d bg-blue-600 hover:bg-blue-700 text-white"
                  >
                    {loginStatus === 'logging-in' ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        登录中...
                      </>
                    ) : (
                      '立即登录'
                    )}
                  </Button>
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
                    <p className="font-semibold text-white mb-1">自选列表说明</p>
                    <p>此页面显示您的自选币种。数据包括币种名称、价格、流通量、流通市值和今日涨幅。您可以添加或移除自选币种，并按流通市值或今日涨幅排序。供应量数据从后端 getCoinSupply 函数获取。</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Add Coin Section */}
            <Card className="bg-chart-card border-chart-border">
              <CardHeader>
                <CardTitle className="text-white">添加自选币种</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex gap-2">
                  <Input
                    value={newCoinInput}
                    onChange={(e) => setNewCoinInput(e.target.value)}
                    placeholder="输入币种名称 (如: BTC)"
                    onKeyPress={(e) => e.key === 'Enter' && handleAddCoin()}
                    className="bg-chart-input border-chart-border text-white placeholder:text-gray-400"
                  />
                  <Button 
                    onClick={handleAddCoin}
                    disabled={!newCoinInput.trim()}
                    className="btn-3d bg-blue-600 hover:bg-blue-700 text-white"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    添加
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Self-Selected Coins List */}
            <Card className="bg-chart-card border-chart-border">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-white">
                    我的自选 ({selfSelectedCoinData.length} 个币种)
                  </CardTitle>
                  <Button
                    onClick={toggleSortBy}
                    variant="ghost"
                    size="sm"
                    className="btn-3d-ghost text-white hover:bg-chart-hover"
                  >
                    <ArrowUpDown className="w-4 h-4 mr-2" />
                    {sortBy === 'marketCap' ? '按流通市值排序' : '按今日涨幅排序'}
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {isLoadingSelfSelected ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="w-6 h-6 animate-spin text-blue-400" />
                    <span className="ml-2 text-white">加载中...</span>
                  </div>
                ) : selfSelectedCoinData.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-8 text-gray-400">
                    <Star className="w-12 h-12 mb-2" />
                    <p>暂无自选币种</p>
                    <p className="text-sm mt-1">使用上方输入框添加币种到自选列表</p>
                  </div>
                ) : (
                  <ScrollArea className="h-[500px] w-full">
                    <div className="space-y-2 pr-4">
                      {/* Table Header */}
                      <div className="grid grid-cols-[1fr_1fr_1fr_1fr_1fr_auto] gap-4 p-4 bg-chart-muted rounded-lg font-semibold text-gray-300 text-sm">
                        <div>币种</div>
                        <div className="text-right">价格</div>
                        <div className="text-right">流通量</div>
                        <div className="text-right">流通市值</div>
                        <div className="text-right">今日涨幅</div>
                        <div className="w-20"></div>
                      </div>

                      {/* Table Rows */}
                      <CoinRowList
                        selfSelectedCoinData={selfSelectedCoinData}
                        loadingCoins={loadingCoins}
                        onRemove={handleRemoveCoin}
                        formatNumber={formatNumber}
                        sortBy={sortBy}
                      />
                    </div>
                  </ScrollArea>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </main>

      <DonationSection />
    </div>
  );
}

// Component to manage sorting and rendering of coin rows
function CoinRowList({ 
  selfSelectedCoinData, 
  loadingCoins, 
  onRemove,
  formatNumber,
  sortBy
}: {
  selfSelectedCoinData: CoinData[];
  loadingCoins: Set<string>;
  onRemove: (coinName: string) => void;
  formatNumber: (num: number) => string;
  sortBy: SortBy;
}) {
  const [coinMarketCaps, setCoinMarketCaps] = useState<Map<string, { circulatingMarketCap: number; circulatingSupply: number }>>(new Map());

  // Update market cap for a specific coin
  const updateCoinMarketCap = (coinName: string, circulatingMarketCap: number, circulatingSupply: number) => {
    setCoinMarketCaps(prev => {
      const newMap = new Map(prev);
      newMap.set(coinName, { circulatingMarketCap, circulatingSupply });
      return newMap;
    });
  };

  // Sort coins based on selected sort option
  const sortedCoins = useMemo(() => {
    return [...selfSelectedCoinData].sort((a, b) => {
      if (sortBy === 'marketCap') {
        const aMarketCap = coinMarketCaps.get(a.coinName)?.circulatingMarketCap || 0;
        const bMarketCap = coinMarketCaps.get(b.coinName)?.circulatingMarketCap || 0;
        return bMarketCap - aMarketCap; // Descending
      } else {
        return b.todayGain - a.todayGain; // Descending
      }
    });
  }, [selfSelectedCoinData, coinMarketCaps, sortBy]);

  return (
    <>
      {sortedCoins.map((item) => {
        const isLoading = loadingCoins.has(item.coinName);
        const marketCapData = coinMarketCaps.get(item.coinName);

        return (
          <CoinRow
            key={item.coinName}
            item={item}
            isLoading={isLoading}
            onRemove={onRemove}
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
  isLoading, 
  onRemove,
  formatNumber,
  onMarketCapUpdate,
  marketCapData
}: {
  item: CoinData;
  isLoading: boolean;
  onRemove: (coinName: string) => void;
  formatNumber: (num: number) => string;
  onMarketCapUpdate: (coinName: string, circulatingMarketCap: number, circulatingSupply: number) => void;
  marketCapData?: { circulatingMarketCap: number; circulatingSupply: number };
}) {
  // Fetch supply data for this specific coin
  const { data: supplyData } = useGetCoinSupply(item.coinName);

  // Calculate market cap using fetched supply data
  const circulatingSupply = supplyData ? Number(supplyData.circulatingSupply) : 0;
  const circulatingMarketCap = circulatingSupply * item.price;

  // Update parent component when supply data is fetched
  useMemo(() => {
    if (supplyData) {
      onMarketCapUpdate(item.coinName, circulatingMarketCap, circulatingSupply);
    }
  }, [supplyData, item.coinName, circulatingMarketCap, circulatingSupply, onMarketCapUpdate]);

  return (
    <div className="grid grid-cols-[1fr_1fr_1fr_1fr_1fr_auto] gap-4 p-4 rounded-lg bg-chart-muted hover:bg-chart-hover transition-colors items-center">
      <div>
        <div className="font-bold text-white text-lg">
          {item.coinName}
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
        <div className={`text-base font-semibold ${
          item.todayGain > 0 ? 'text-green-400' : item.todayGain < 0 ? 'text-red-400' : 'text-gray-400'
        }`}>
          {item.todayGain > 0 ? '+' : ''}{item.todayGain.toFixed(2)}%
        </div>
      </div>
      <div className="w-20">
        <Button
          onClick={() => onRemove(item.coinName)}
          disabled={isLoading}
          variant="ghost"
          size="sm"
          className="btn-3d-ghost text-white hover:bg-red-600"
        >
          {isLoading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Trash2 className="w-4 h-4" />
          )}
        </Button>
      </div>
    </div>
  );
}
