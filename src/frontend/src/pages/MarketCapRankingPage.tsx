import { useMemo, useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { ArrowLeft, Loader2, Info, Star } from 'lucide-react';
import { useGetAllStoredData, isTemporaryError, useGetSelfSelected, useAddSelfSelected, useRemoveSelfSelected, useGetAllCoinSupplies } from '@/hooks/useQueries';
import { CanisterErrorDisplay } from '@/components/CanisterErrorDisplay';
import { DonationSection } from '@/components/DonationSection';
import { toast } from 'sonner';
import { useInternetIdentity } from '@/hooks/useInternetIdentity';

interface MarketCapRankingPageProps {
  onBack: () => void;
}

interface MarketCapData {
  coinName: string;
  price: number;
  totalSupply: number;
  circulatingSupply: number;
  totalMarketCap: number;
  circulatingMarketCap: number;
}

export function MarketCapRankingPage({ onBack }: MarketCapRankingPageProps) {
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
    data: allCoinSupplies = [],
    isLoading: isLoadingSupplies,
    isError: isErrorSupplies,
    error: errorSupplies,
    refetch: refetchSupplies,
    isFetching: isFetchingSupplies,
  } = useGetAllCoinSupplies();

  const {
    data: selfSelectedCoins = [],
    refetch: refetchSelfSelected,
  } = useGetSelfSelected(principalId);

  const addSelfSelectedMutation = useAddSelfSelected();
  const removeSelfSelectedMutation = useRemoveSelfSelected();

  const [loadingCoins, setLoadingCoins] = useState<Set<string>>(new Set());

  // Calculate market cap data from price data and supply data
  const marketCapData = useMemo<MarketCapData[]>(() => {
    const data: MarketCapData[] = [];
    
    // Create a map of coin supplies for quick lookup
    const supplyMap = new Map(allCoinSupplies.map(([name, info]) => [name.toUpperCase(), info]));
    
    for (const [coinName, priceData] of allStoredData) {
      if (priceData.length === 0) continue;
      
      // Get latest price (last entry)
      const sortedPrices = [...priceData].sort((a, b) => Number(a[0]) - Number(b[0]));
      const latestPrice = Number(sortedPrices[sortedPrices.length - 1][1]) / 10000;
      
      const coinNameUpper = coinName.toUpperCase();
      const supplyInfo = supplyMap.get(coinNameUpper);
      
      if (supplyInfo) {
        const totalSupply = Number(supplyInfo.totalSupply);
        const circulatingSupply = Number(supplyInfo.circulatingSupply);
        const totalMarketCap = totalSupply * latestPrice;
        const circulatingMarketCap = circulatingSupply * latestPrice;
        
        data.push({
          coinName: coinNameUpper,
          price: latestPrice,
          totalSupply,
          circulatingSupply,
          totalMarketCap,
          circulatingMarketCap,
        });
      } else {
        // If no supply data, still add with zeros
        data.push({
          coinName: coinNameUpper,
          price: latestPrice,
          totalSupply: 0,
          circulatingSupply: 0,
          totalMarketCap: 0,
          circulatingMarketCap: 0,
        });
      }
    }
    
    // Sort by circulating market cap (descending)
    return data.sort((a, b) => b.circulatingMarketCap - a.circulatingMarketCap);
  }, [allStoredData, allCoinSupplies]);

  const handleRetry = () => {
    toast.info('正在重新加载数据...');
    refetchAllData();
    refetchSupplies();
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

  const isTemporaryData = errorAllData ? isTemporaryError(errorAllData) : false;
  const isTemporarySupplies = errorSupplies ? isTemporaryError(errorSupplies) : false;
  const isTemporary = isTemporaryData || isTemporarySupplies;
  
  const shouldShowLoading = ((isLoadingAllData || isLoadingSupplies) && allStoredData.length === 0) || 
                           ((isFetchingAllData || isFetchingSupplies) && allStoredData.length === 0 && isTemporary);
  
  const shouldShowPermanentError = (isErrorAllData || isErrorSupplies) && 
                                   !isTemporary && 
                                   allStoredData.length === 0 && 
                                   !isLoadingAllData && 
                                   !isFetchingAllData &&
                                   !isLoadingSupplies &&
                                   !isFetchingSupplies;

  if (shouldShowPermanentError) {
    return (
      <CanisterErrorDisplay 
        error={errorAllData || errorSupplies} 
        onRetry={handleRetry}
        isRetrying={isFetchingAllData || isFetchingSupplies}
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
              <h1 className="text-2xl font-bold text-white">市值排行榜</h1>
              <p className="text-sm text-gray-400 mt-1">
                按流通市值从高到低排序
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
                    <p className="font-semibold text-white mb-1">市值排行榜说明</p>
                    <p>此页面显示所有已存储币种的市值排名。数据包括币种名称、价格、流通量、流通市值和总市值。点击星标可添加/移除自选。供应量数据从后端 getAllCoinSupplies 函数一次性获取。按流通市值从高到低排序。</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Market Cap Ranking List */}
            <Card className="bg-chart-card border-chart-border">
              <CardHeader>
                <CardTitle className="text-white">
                  市值排行榜 ({marketCapData.length} 个币种)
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
                    {marketCapData.map((item, index) => {
                      const isSelected = selfSelectedCoins.includes(item.coinName);
                      const isLoading = loadingCoins.has(item.coinName);

                      return (
                        <div 
                          key={item.coinName}
                          className="grid grid-cols-[auto_1fr_1fr_1fr_1fr_1fr] gap-4 p-4 rounded-lg bg-chart-muted hover:bg-chart-hover transition-colors items-center"
                        >
                          <button
                            onClick={() => handleToggleSelfSelected(item.coinName)}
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
                              #{index + 1}
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-base font-semibold text-green-400">
                              ${item.price.toFixed(4)}
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-base text-white">
                              {formatNumber(item.circulatingSupply)}
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-base font-semibold text-blue-400">
                              ${formatNumber(item.circulatingMarketCap)}
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-base text-gray-300">
                              ${formatNumber(item.totalMarketCap)}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          </div>
        )}
      </main>

      <DonationSection />
    </div>
  );
}
