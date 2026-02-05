import { useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ScrollArea } from '@/components/ui/scroll-area';
import { DonationSection } from '@/components/DonationSection';
import { useGetAllStoredData } from '@/hooks/useQueries';
import { TrendingUp, DollarSign, Target, Calendar, AlertCircle, ArrowLeft } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';

interface DailyInvestment {
  date: bigint;
  closePrice: number;
  coinsPurchased: number;
  cumulativeCoins: number;
}

interface InvestmentStats {
  currency: string;
  totalInvested: number;
  currentValue: number;
  returnRate: number;
  annualizedReturnRate: number;
  dailyInvestments: DailyInvestment[];
}

interface InvestmentPageProps {
  onBack: () => void;
}

export function InvestmentPage({ onBack }: InvestmentPageProps) {
  const { data: allStoredData = [], isLoading } = useGetAllStoredData();

  // Extract K-line data for ETH, BTC, and QQQ from 2022-12-19 to today
  const kLineData = useMemo(() => {
    const dataMap: Record<string, [bigint, bigint][]> = {};
    
    const startTimestamp = BigInt(1671379200); // 2022-12-19
    const endTimestamp = BigInt(Math.floor(Date.now() / 1000));
    
    for (const [currencyName, data] of allStoredData) {
      if (currencyName === 'ETH' || currencyName === 'BTC' || currencyName === 'QQQ') {
        const filteredData = data.filter(([timestamp]) => 
          timestamp >= startTimestamp && timestamp <= endTimestamp
        );
        dataMap[currencyName] = filteredData;
      }
    }
    
    return dataMap;
  }, [allStoredData]);

  /**
   * Calculate DCA investment statistics from K-line data
   * @param currency - Currency name (ETH, BTC, or QQQ)
   * @param data - K-line data array from backend
   * @returns Investment statistics
   */
  const calculateInvestmentStats = (currency: string, data: [bigint, bigint][]): InvestmentStats | null => {
    if (!data || data.length === 0) {
      console.error(`[定投计算错误] ${currency}: 没有K线数据`);
      return null;
    }

    // Sort data by date (timestamp) ascending
    const sortedData = [...data].sort((a, b) => {
      const aNum = Number(a[0]);
      const bNum = Number(b[0]);
      return aNum - bNum;
    });

    // Validate start date is 2022-12-19 (timestamp: 1671379200)
    const firstTimestamp = Number(sortedData[0][0]);
    const expectedStartTimestamp = 1671379200;
    const tolerance = 86400; // 1 day tolerance

    if (Math.abs(firstTimestamp - expectedStartTimestamp) > tolerance) {
      console.warn(`[定投计算警告] ${currency}: 起始日期不是2022-12-19`, {
        实际起始时间戳: firstTimestamp,
        期望时间戳: expectedStartTimestamp,
        实际日期: new Date(firstTimestamp * 1000).toISOString(),
        期望日期: '2022-12-19'
      });
    }

    const dailyInvestmentAmount = 1000; // $1000 per day
    const dailyInvestments: DailyInvestment[] = [];
    let cumulativeCoins = 0;

    // Calculate daily investments
    for (const [timestamp, closePrice] of sortedData) {
      // Convert close price from backend format (multiplied by 10000) to actual price
      const closePriceNum = Number(closePrice) / 10000;

      if (closePriceNum <= 0) {
        console.error(`[定投计算错误] ${currency}: 无效的收盘价`, {
          时间戳: timestamp,
          收盘价: closePriceNum
        });
        continue;
      }

      // Calculate coins purchased with $1000
      const coinsPurchased = dailyInvestmentAmount / closePriceNum;
      cumulativeCoins += coinsPurchased;

      dailyInvestments.push({
        date: timestamp,
        closePrice: closePriceNum,
        coinsPurchased,
        cumulativeCoins
      });
    }

    if (dailyInvestments.length === 0) {
      console.error(`[定投计算错误] ${currency}: 没有有效的每日定投数据`);
      return null;
    }

    // Calculate total invested
    const totalInvested = dailyInvestments.length * dailyInvestmentAmount;

    // Get latest close price for current value calculation
    const latestClosePrice = dailyInvestments[dailyInvestments.length - 1].closePrice;
    const currentValue = cumulativeCoins * latestClosePrice;

    // Calculate return rate
    const returnRate = ((currentValue - totalInvested) / totalInvested) * 100;

    // Calculate annualized return rate using compound interest formula
    // Formula: (currentValue / totalInvested) ^ (365 / investmentDays) - 1
    const investmentDays = dailyInvestments.length;
    const investmentYears = investmentDays / 365;
    const annualizedReturnRate = (Math.pow(currentValue / totalInvested, 1 / investmentYears) - 1) * 100;

    console.log(`[定投计算成功] ${currency}:`, {
      数据天数: dailyInvestments.length,
      累计投入: totalInvested,
      当前市值: currentValue,
      总收益率: returnRate.toFixed(2) + '%',
      年化收益率: annualizedReturnRate.toFixed(2) + '%',
      起始日期: formatDate(dailyInvestments[0].date),
      结束日期: formatDate(dailyInvestments[dailyInvestments.length - 1].date)
    });

    return {
      currency,
      totalInvested,
      currentValue,
      returnRate,
      annualizedReturnRate,
      dailyInvestments
    };
  };

  /**
   * Format timestamp (seconds since epoch) to yyyy-MM-dd string
   * @param timestamp - Unix timestamp in seconds (bigint or number)
   * @returns Formatted date string in yyyy-MM-dd format, or '无效日期' if invalid
   */
  const formatDate = (timestamp: bigint | number): string => {
    try {
      // Convert bigint to number safely
      let timestampNum: number;
      if (typeof timestamp === 'bigint') {
        if (timestamp > BigInt(Number.MAX_SAFE_INTEGER) || timestamp < BigInt(Number.MIN_SAFE_INTEGER)) {
          console.error('[日期格式化错误] BigInt超出安全范围:', timestamp);
          return '无效日期';
        }
        timestampNum = Number(timestamp);
      } else {
        timestampNum = timestamp;
      }
      
      // Validate the timestamp is positive and reasonable
      if (!Number.isFinite(timestampNum) || timestampNum < 0) {
        console.error('[日期格式化错误] 无效的时间戳数值:', timestamp);
        return '无效日期';
      }
      
      // Convert timestamp (seconds) to milliseconds and create Date object
      const date = new Date(timestampNum * 1000);
      
      // Validate the Date object is valid
      if (isNaN(date.getTime())) {
        console.error('[日期格式化错误] 无法创建有效的Date对象:', {
          原始时间戳: timestamp,
          转换后数值: timestampNum
        });
        return '无效日期';
      }
      
      // Check if date is on or after 2022-12-19
      const startDate = new Date('2022-12-19T00:00:00Z');
      if (date < startDate) {
        console.error('[日期验证错误] 日期早于2022-12-19:', {
          时间戳: timestampNum,
          日期: date.toISOString()
        });
        return '无效日期';
      }
      
      // Format date as yyyy-MM-dd using UTC to avoid timezone issues
      const year = date.getUTCFullYear();
      const month = String(date.getUTCMonth() + 1).padStart(2, '0');
      const day = String(date.getUTCDate()).padStart(2, '0');
      
      return `${year}-${month}-${day}`;
    } catch (err) {
      console.error('[日期格式化异常]:', {
        时间戳: timestamp,
        错误: err instanceof Error ? err.message : String(err)
      });
      return '无效日期';
    }
  };

  // Calculate investment statistics for ETH, BTC, and QQQ
  const investmentStats: InvestmentStats[] = useMemo(() => {
    const stats: InvestmentStats[] = [];
    
    if (!isLoading) {
      for (const currency of ['ETH', 'BTC', 'QQQ']) {
        const data = kLineData[currency];
        if (data && data.length > 0) {
          const currencyStats = calculateInvestmentStats(currency, data);
          if (currencyStats) {
            stats.push(currencyStats);
          }
        }
      }
    }
    
    return stats;
  }, [kLineData, isLoading]);

  return (
    <div className="min-h-screen w-screen bg-[rgb(30,30,80)] flex flex-col">
      {/* Header with Back Button */}
      <div className="w-full bg-[rgb(30,30,80)] border-b border-gray-700 p-4">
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

      {/* Main Content */}
      <div className="container mx-auto px-4 py-6 flex-1">
        <Card className="w-full bg-[rgb(40,40,90)] border-gray-700">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-2xl text-white">
              <Target className="w-6 h-6 text-blue-400" />
              定投收益率详细统计（2022-12-19至今）
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading && (
              <div className="text-center text-gray-300 py-8">
                正在加载定投数据...
              </div>
            )}

            {!isLoading && investmentStats.length === 0 && (
              <Alert className="bg-yellow-900/30 border-yellow-700 text-yellow-200">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  暂无定投数据，请先在数据管理中同步ETH、BTC和QQQ的K线数据（从2022-12-19开始）
                </AlertDescription>
              </Alert>
            )}

            {!isLoading && investmentStats.length > 0 && (
              <div className="space-y-6">
                {investmentStats.map((stats) => {
                  const profitLoss = stats.currentValue - stats.totalInvested;
                  const hasValidData = stats.dailyInvestments.length > 0;
                  const firstDateFormatted = hasValidData ? formatDate(stats.dailyInvestments[0].date) : '';
                  const lastDateFormatted = hasValidData ? formatDate(stats.dailyInvestments[stats.dailyInvestments.length - 1].date) : '';
                  
                  return (
                    <div key={stats.currency} className="border border-gray-700 rounded-lg overflow-hidden bg-[rgb(35,35,75)]">
                      {/* Summary Header */}
                      <div className="p-4 bg-[rgb(40,40,85)]">
                        <div className="flex items-center justify-between mb-3">
                          <h3 className="font-semibold text-lg text-white">{stats.currency}</h3>
                          <div className={`px-2 py-1 rounded text-sm font-medium ${
                            stats.returnRate >= 0 
                              ? 'bg-green-600/80 text-green-100' 
                              : 'bg-red-600/80 text-red-100'
                          }`}>
                            {stats.returnRate >= 0 ? '+' : ''}{stats.returnRate.toFixed(2)}%
                          </div>
                        </div>
                        
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                          <div>
                            <span className="flex items-center gap-1 text-xs text-gray-400 mb-1">
                              <DollarSign className="w-3 h-3" />
                              累计投入
                            </span>
                            <span className="font-medium text-sm text-white">
                              ${stats.totalInvested.toFixed(2)}
                            </span>
                          </div>
                          
                          <div>
                            <span className="flex items-center gap-1 text-xs text-gray-400 mb-1">
                              <TrendingUp className="w-3 h-3" />
                              当前市值
                            </span>
                            <span className="font-medium text-sm text-white">
                              ${stats.currentValue.toFixed(2)}
                            </span>
                          </div>

                          <div>
                            <span className="flex items-center gap-1 text-xs text-gray-400 mb-1">
                              <Target className="w-3 h-3" />
                              总收益率
                            </span>
                            <span className={`font-medium text-sm ${
                              stats.returnRate >= 0 ? 'text-green-400' : 'text-red-400'
                            }`}>
                              {stats.returnRate >= 0 ? '+' : ''}{stats.returnRate.toFixed(2)}%
                            </span>
                          </div>

                          <div>
                            <span className="flex items-center gap-1 text-xs text-gray-400 mb-1">
                              <Calendar className="w-3 h-3" />
                              年化收益率
                            </span>
                            <span className={`font-medium text-sm ${
                              stats.annualizedReturnRate >= 0 ? 'text-green-400' : 'text-red-400'
                            }`}>
                              {stats.annualizedReturnRate >= 0 ? '+' : ''}{stats.annualizedReturnRate.toFixed(2)}%
                            </span>
                          </div>
                        </div>
                        
                        <div className="mt-3 pt-3 border-t border-gray-700">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-medium text-gray-300">收益/亏损</span>
                            <span className={`font-bold ${
                              profitLoss >= 0 ? 'text-green-400' : 'text-red-400'
                            }`}>
                              {profitLoss >= 0 ? '+' : ''}${profitLoss.toFixed(2)}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Daily Investment Table */}
                      <div className="p-4">
                        <h4 className="font-semibold text-sm mb-2 text-white">
                          每日定投明细（每日投入 $1000）
                          {hasValidData && (
                            <span className="ml-2 text-xs text-gray-400">
                              {firstDateFormatted} 至 {lastDateFormatted} ({stats.dailyInvestments.length} 天)
                            </span>
                          )}
                        </h4>
                        <ScrollArea className="h-[400px] w-full rounded-md border border-gray-700">
                          <Table>
                            <TableHeader className="sticky top-0 bg-[rgb(40,40,85)] z-10">
                              <TableRow className="border-gray-700 hover:bg-[rgb(45,45,90)]">
                                <TableHead className="w-[120px] text-gray-300">日期</TableHead>
                                <TableHead className="text-right text-gray-300">收盘价（美元）</TableHead>
                                <TableHead className="text-right text-gray-300">当日购买币数</TableHead>
                                <TableHead className="text-right text-gray-300">累计持币数</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {stats.dailyInvestments.length === 0 ? (
                                <TableRow className="border-gray-700">
                                  <TableCell colSpan={4} className="text-center text-gray-400">
                                    暂无定投数据
                                  </TableCell>
                                </TableRow>
                              ) : (
                                stats.dailyInvestments.map((daily, index) => {
                                  const formattedDate = formatDate(daily.date);
                                  const isInvalidDate = formattedDate === '无效日期';
                                  
                                  return (
                                    <TableRow 
                                      key={`${stats.currency}-${index}-${daily.date}`}
                                      className={`border-gray-700 hover:bg-[rgb(45,45,90)] ${isInvalidDate ? 'bg-red-900/30' : ''}`}
                                    >
                                      <TableCell className={`font-medium ${isInvalidDate ? 'text-red-400' : 'text-gray-200'}`}>
                                        {formattedDate}
                                        {isInvalidDate && (
                                          <span className="ml-1 text-xs">
                                            (时间戳: {String(daily.date)})
                                          </span>
                                        )}
                                      </TableCell>
                                      <TableCell className="text-right text-gray-200">
                                        ${daily.closePrice.toFixed(2)}
                                      </TableCell>
                                      <TableCell className="text-right text-gray-200">
                                        {daily.coinsPurchased.toFixed(8)}
                                      </TableCell>
                                      <TableCell className="text-right font-medium text-gray-200">
                                        {daily.cumulativeCoins.toFixed(8)}
                                      </TableCell>
                                    </TableRow>
                                  );
                                })
                              )}
                            </TableBody>
                          </Table>
                        </ScrollArea>
                      </div>
                    </div>
                  );
                })}
                
                <div className="mt-6 p-4 bg-blue-900/30 border border-blue-700 rounded-lg space-y-2">
                  <p className="text-sm text-blue-200 font-semibold">
                    定投策略说明：
                  </p>
                  <p className="text-sm text-blue-200">
                    从<strong>2022年12月19日</strong>开始，每日定投 <strong>$1000</strong>，基于后端存储的真实K线数据，在前端完成所有计算。
                  </p>
                  <div className="text-sm text-blue-200 space-y-1 pl-4">
                    <p>• <strong>每日购买数量</strong> = $1000 ÷ 当日收盘价</p>
                    <p>• <strong>累计投入</strong> = 定投天数 × $1000</p>
                    <p>• <strong>当前市值</strong> = 累计购买币数 × 最新收盘价</p>
                    <p>• <strong>总收益率</strong> = (当前市值 - 累计投入) ÷ 累计投入 × 100%</p>
                    <p>• <strong>年化收益率</strong> = [(当前市值 ÷ 累计投入) ^ (365 ÷ 投资天数) - 1] × 100%</p>
                  </div>
                  <p className="text-xs text-blue-300 italic pt-2">
                    注：所有数据均来自后端存储的真实K线数据，所有定投收益率计算在前端完成。年化收益率采用复利计算公式。所有日期格式为 yyyy-MM-dd。日期范围：<strong>2022-12-19</strong> 至今。后端使用Unix时间戳（秒）存储日期。
                  </p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Donation Section */}
      <DonationSection />
    </div>
  );
}
