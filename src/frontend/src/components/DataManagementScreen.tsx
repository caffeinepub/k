import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Loader2, X, Database, Trash2, Download } from 'lucide-react';
import { useStoredCurrencies, useDeleteCurrency } from '@/hooks/useQueries';
import { toast } from 'sonner';

interface DataManagementScreenProps {
  onClose: () => void;
}

interface FetchedKLineData {
  timestamp: number;
  close: number;
}

export function DataManagementScreen({ onClose }: DataManagementScreenProps) {
  const [currency, setCurrency] = useState('');
  const [startDate, setStartDate] = useState(() => {
    // Set default start date to today
    const today = new Date();
    return today.toISOString().split('T')[0];
  });
  const [endDate, setEndDate] = useState('');
  const [dataSource, setDataSource] = useState<'binance' | 'bitget'>('binance');
  const [fetchedData, setFetchedData] = useState<FetchedKLineData[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const { data: storedCurrencies = [], refetch: refetchCurrencies } = useStoredCurrencies();
  const deleteCurrencyMutation = useDeleteCurrency();

  const fetchKLineDataFromAPI = async (symbol: string, start: number, end: number, source: 'binance' | 'bitget'): Promise<FetchedKLineData[]> => {
    const limit = source === 'binance' ? 1000 : 300;
    const interval = 86400000; // 1 day in milliseconds
    const batches: FetchedKLineData[] = [];
    
    let currentStart = start;
    
    while (currentStart < end) {
      const currentEnd = Math.min(currentStart + (limit * interval), end);
      
      try {
        let apiUrl = '';
        if (source === 'binance') {
          apiUrl = `https://api.binance.com/api/v3/klines?symbol=${symbol}USDT&interval=1d&startTime=${currentStart}&endTime=${currentEnd}&limit=${limit}`;
        } else {
          apiUrl = `https://api.bitget.com/api/v2/spot/market/candles?symbol=${symbol}USDT&granularity=1day&startTime=${currentStart}&endTime=${currentEnd}&limit=${limit}`;
        }

        const response = await fetch(apiUrl);
        if (!response.ok) {
          throw new Error(`API请求失败: ${response.status}`);
        }

        const data = await response.json();
        let batchData: FetchedKLineData[] = [];
        
        if (source === 'binance') {
          batchData = data.map((item: any[]) => ({
            timestamp: Math.floor(item[0] / 1000),
            close: parseFloat(item[4])
          }));
        } else {
          const klineData = data.data || [];
          batchData = klineData.map((item: any[]) => ({
            timestamp: Math.floor(parseInt(item[0]) / 1000),
            close: parseFloat(item[4])
          }));
        }
        
        batches.push(...batchData);
        currentStart = currentEnd + 1;
        
        // Add delay between requests to avoid rate limiting
        if (currentStart < end) {
          await new Promise(resolve => setTimeout(resolve, 100));
        }
      } catch (error) {
        console.error(`批次获取失败 (${currentStart}-${currentEnd}):`, error);
        throw error;
      }
    }
    
    return batches.sort((a, b) => a.timestamp - b.timestamp);
  };

  const fetchKLineData = async () => {
    if (!currency || !startDate || !endDate) {
      toast.error('请填写所有必需字段');
      return;
    }

    const startTimestamp = new Date(startDate).getTime();
    const endTimestamp = new Date(endDate).getTime();
    
    if (startTimestamp >= endTimestamp) {
      toast.error('开始日期必须早于结束日期');
      return;
    }

    setIsLoading(true);
    
    try {
      const data = await fetchKLineDataFromAPI(currency.toUpperCase(), startTimestamp, endTimestamp, dataSource);
      setFetchedData(data);
      toast.success(`成功获取 ${data.length} 条数据`);
    } catch (error) {
      console.error('获取数据失败:', error);
      toast.error(`获取数据失败: ${error instanceof Error ? error.message : '请检查网络连接和参数'}`);
    } finally {
      setIsLoading(false);
    }
  };

  const deleteCurrency = async (currencyToDelete: string) => {
    try {
      await deleteCurrencyMutation.mutateAsync(currencyToDelete);
      toast.success(`已删除 ${currencyToDelete} 的数据`);
      refetchCurrencies();
    } catch (error) {
      console.error('删除数据失败:', error);
      toast.error('删除数据失败');
    }
  };

  return (
    <div className="fixed inset-0 bg-background z-50">
      <header className="border-b border-border bg-card">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Database className="w-6 h-6" />
            数据管理
          </h1>
          <Button variant="ghost" size="icon" onClick={onClose} className="btn-3d-ghost">
            <X className="w-5 h-5" />
          </Button>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6 h-[calc(100vh-80px)] overflow-auto">
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 h-full">
          {/* Left Panel - Data Fetching */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Download className="w-5 h-5" />
                  拉取数据
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="currency">币种</Label>
                    <Input
                      id="currency"
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                      placeholder="例如: BTC"
                    />
                  </div>
                  <div>
                    <Label htmlFor="dataSource">数据源</Label>
                    <Select value={dataSource} onValueChange={(value: 'binance' | 'bitget') => setDataSource(value)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-popover border border-border shadow-lg backdrop-blur-sm">
                        <SelectItem value="binance">Binance</SelectItem>
                        <SelectItem value="bitget">Bitget</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="startDate">开始日期</Label>
                    <Input
                      id="startDate"
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="endDate">结束日期</Label>
                    <Input
                      id="endDate"
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                    />
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button onClick={fetchKLineData} disabled={isLoading} className="flex-1 btn-3d">
                    {isLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                    拉取数据
                  </Button>
                </div>

                {fetchedData.length > 0 && (
                  <div className="mt-4">
                    <Label>获取的数据 ({fetchedData.length} 条)</Label>
                    <ScrollArea className="h-32 w-full border rounded-md p-2 mt-2">
                      {fetchedData.slice(0, 10).map((item, index) => (
                        <div key={index} className="text-sm py-1 flex justify-between">
                          <span>{new Date(item.timestamp * 1000).toLocaleDateString('zh-CN')}</span>
                          <span>收盘价: ${item.close.toFixed(2)}</span>
                        </div>
                      ))}
                      {fetchedData.length > 10 && (
                        <div className="text-xs text-muted-foreground text-center py-1">
                          ... 还有 {fetchedData.length - 10} 条数据
                        </div>
                      )}
                    </ScrollArea>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right Panel - Stored Data (Simplified Summary) */}
          <Card>
            <CardHeader>
              <CardTitle>已存储数据</CardTitle>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[calc(100vh-200px)]">
                {storedCurrencies.length === 0 ? (
                  <div className="text-center text-muted-foreground py-8">
                    暂无存储的数据
                  </div>
                ) : (
                  <div className="space-y-3">
                    {storedCurrencies.map(([currencyName, dataCount]) => (
                      <Card key={currencyName} className="border">
                        <CardContent className="py-4">
                          <div className="flex items-center justify-between">
                            <div className="flex-1">
                              <h3 className="text-lg font-bold text-foreground">{currencyName}</h3>
                              <p className="text-sm text-muted-foreground">共 {Number(dataCount)} 条数据</p>
                            </div>
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  disabled={deleteCurrencyMutation.isPending}
                                  className="btn-3d-ghost"
                                >
                                  <Trash2 className="w-4 h-4 mr-1" />
                                  删除
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>确认删除</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    确定要删除 {currencyName} 的所有数据吗？此操作无法撤销。
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel className="btn-3d">取消</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={() => deleteCurrency(currencyName)}
                                    className="btn-3d btn-3d-destructive bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                  >
                                    删除
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </ScrollArea>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
