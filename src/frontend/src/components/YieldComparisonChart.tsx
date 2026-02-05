import { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { LineChart, Line, XAxis, YAxis, ResponsiveContainer, ReferenceLine, CartesianGrid, Legend } from 'recharts';
import { AlertCircle, ChevronLeft, ChevronRight, X, ArrowLeft, Pause } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';

interface YieldComparisonChartProps {
  currencies: string[];
  startDate: string;
  endDate: string;
  highlightCurrency?: string;
  onBack?: () => void;
  isAutoComparing?: boolean;
  onStopAutoCompare?: () => void;
  autoCompareIndex?: number;
  sortedCurrenciesByGain?: [string, number][];
  allStoredData: [string, [bigint, bigint][]][];
}

interface ChartDataPoint {
  date: string;
  timestamp: number;
  [key: string]: number | string;
}

interface TooltipData {
  x: number;
  y: number;
  data: {
    date: string;
    currencies: Array<{
      name: string;
      yieldRate: number;
      price: number;
      color: string;
    }>;
  };
}

// Fixed colors for specific currencies
const getCurrencyColor = (currency: string, index: number): string => {
  if (currency === 'BTC') return '#f59e0b'; // yellow
  if (currency === 'ETH') return '#3b82f6'; // blue
  
  // For the third currency (comparison currency), use green
  const otherCurrencies = ['BTC', 'ETH'];
  if (!otherCurrencies.includes(currency)) {
    return '#22c55e'; // green for third currency
  }
  
  // Fallback colors for additional currencies
  const fallbackColors = [
    '#10b981', // green
    '#8b5cf6', // purple
    '#06b6d4', // cyan
    '#f97316', // orange
    '#84cc16', // lime
    '#ec4899', // pink
    '#6b7280', // gray
  ];
  
  return fallbackColors[index % fallbackColors.length];
};

// Get currency name color for display
const getCurrencyNameColor = (currency: string): string => {
  if (currency === 'BTC') return '#f59e0b'; // yellow
  if (currency === 'ETH') return '#3b82f6'; // blue
  
  // For the third currency (comparison currency), use green
  const otherCurrencies = ['BTC', 'ETH'];
  if (!otherCurrencies.includes(currency)) {
    return '#22c55e'; // green for third currency
  }
  
  return '#ffffff'; // white for other currencies
};

export function YieldComparisonChart({ 
  currencies, 
  startDate, 
  endDate, 
  highlightCurrency, 
  onBack,
  isAutoComparing = false,
  onStopAutoCompare,
  autoCompareIndex = 0,
  sortedCurrenciesByGain = [],
  allStoredData
}: YieldComparisonChartProps) {
  const [currentCurrencyIndex, setCurrentCurrencyIndex] = useState(0);
  const [clickPosition, setClickPosition] = useState<{ x: number; timestamp: number } | null>(null);
  const [tooltip, setTooltip] = useState<TooltipData | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [stableChartData, setStableChartData] = useState<ChartDataPoint[]>([]);
  const [stableVisibleCurrencies, setStableVisibleCurrencies] = useState<string[]>([]);
  const [isDataReady, setIsDataReady] = useState(false);
  const [showAverageLine, setShowAverageLine] = useState(false);
  const [showEthBtcAverageLine, setShowEthBtcAverageLine] = useState(false);
  const chartRef = useRef<HTMLDivElement>(null);

  // Get data for all currencies from local storage
  const allCurrenciesForFetch = useMemo(() => {
    const baseCurrencies = ['BTC', 'ETH'];
    const otherCurrencies = currencies.filter(c => !baseCurrencies.includes(c));
    return [...baseCurrencies, ...otherCurrencies].filter((c, i, arr) => arr.indexOf(c) === i);
  }, [currencies]);

  // Extract data from allStoredData for the currencies we need
  const allCurrencyData = useMemo(() => {
    const dataMap: Record<string, [bigint, bigint][]> = {};
    
    for (const [currency, data] of allStoredData) {
      if (allCurrenciesForFetch.includes(currency)) {
        // Filter by date range
        const startTimestamp = BigInt(Math.floor(new Date(startDate).getTime() / 1000));
        const endTimestamp = BigInt(Math.floor(new Date(endDate).getTime() / 1000));
        
        const filteredData = data.filter(([timestamp]) => 
          timestamp >= startTimestamp && timestamp <= endTimestamp
        );
        
        dataMap[currency] = filteredData;
      }
    }
    
    return dataMap;
  }, [allStoredData, allCurrenciesForFetch, startDate, endDate]);

  const isLoading = false; // Data is already loaded from parent
  const error = null;

  // Calculate yield data for all currencies
  const fullChartData: ChartDataPoint[] = useMemo(() => {
    const dateMap = new Map<number, ChartDataPoint>();
    
    // Process each currency
    allCurrenciesForFetch.forEach((currency) => {
      const currencyData = allCurrencyData[currency] || [];
      if (currencyData.length === 0) return;

      const firstPrice = Number(currencyData[0]?.[1] || 0) / 10000;

      currencyData.forEach(([timestamp, closePrice]) => {
        const currentPrice = Number(closePrice) / 10000;
        const yieldRate = firstPrice > 0 ? ((currentPrice / firstPrice) - 1) * 100 : 0;
        
        const timestampNum = Number(timestamp);
        const date = new Date(timestampNum * 1000).toLocaleDateString('zh-CN');
        
        if (!dateMap.has(timestampNum)) {
          dateMap.set(timestampNum, {
            date,
            timestamp: timestampNum,
          });
        }
        
        const dataPoint = dateMap.get(timestampNum)!;
        dataPoint[`${currency}_yield`] = yieldRate;
        dataPoint[`${currency}_price`] = currentPrice;
      });
    });

    // Fill missing data points with previous values
    const sortedData = Array.from(dateMap.values()).sort((a, b) => a.timestamp - b.timestamp);
    
    allCurrenciesForFetch.forEach((currency) => {
      let lastYieldRate = 0;
      let lastPrice = 0;
      
      sortedData.forEach((dataPoint) => {
        if (dataPoint[`${currency}_yield`] !== undefined) {
          lastYieldRate = dataPoint[`${currency}_yield`] as number;
          lastPrice = dataPoint[`${currency}_price`] as number;
        } else {
          dataPoint[`${currency}_yield`] = lastYieldRate;
          dataPoint[`${currency}_price`] = lastPrice;
        }
      });
    });

    return sortedData;
  }, [allCurrencyData, allCurrenciesForFetch]);

  // Get sorted non-BTC/ETH currencies based on gain (descending order - highest first)
  const sortedOtherCurrencies = useMemo(() => {
    const otherCurrencies = currencies.filter(c => !['BTC', 'ETH'].includes(c));
    
    if (sortedCurrenciesByGain.length === 0) {
      return otherCurrencies;
    }
    
    // Create a map of currency to gain for sorting
    const gainMap = new Map(sortedCurrenciesByGain.map(([name, gain]) => [name, gain]));
    
    // Sort other currencies by gain (descending - highest first)
    return [...otherCurrencies].sort((a, b) => {
      const gainA = gainMap.get(a) ?? -Infinity;
      const gainB = gainMap.get(b) ?? -Infinity;
      return gainB - gainA; // Descending order: highest gain first
    });
  }, [currencies, sortedCurrenciesByGain]);

  // Get visible currencies (BTC/ETH always shown + current cycling currency)
  const visibleCurrencies = useMemo(() => {
    if (isAutoComparing) {
      // In auto compare mode, show the currencies passed from parent
      return currencies;
    }
    
    const alwaysVisible = ['BTC', 'ETH'].filter(c => currencies.includes(c));
    
    if (sortedOtherCurrencies.length === 0) return alwaysVisible;
    
    // Use sorted currencies for navigation (descending by gain - highest first)
    const currentCurrency = sortedOtherCurrencies[currentCurrencyIndex % sortedOtherCurrencies.length];
    return [...alwaysVisible, currentCurrency];
  }, [currencies, currentCurrencyIndex, isAutoComparing, sortedOtherCurrencies]);

  // Initialize with highest-gain currency (index 0) when component mounts or sortedOtherCurrencies changes
  useEffect(() => {
    if (!isAutoComparing && sortedOtherCurrencies.length > 0) {
      // Always start with index 0, which is the highest-gain currency
      setCurrentCurrencyIndex(0);
    }
  }, [sortedOtherCurrencies.length, isAutoComparing]);

  // Calculate average yield rate for the three currencies and ETH-BTC average
  const chartDataWithAverage = useMemo(() => {
    const dataWithAverages = fullChartData.map(dataPoint => {
      const newPoint = { ...dataPoint };
      
      // Calculate three-currency average if enabled
      if (showAverageLine && visibleCurrencies.length === 3) {
        const yields = visibleCurrencies.map(currency => 
          dataPoint[`${currency}_yield`] as number || 0
        );
        const averageYield = yields.reduce((sum, val) => sum + val, 0) / yields.length;
        newPoint.average_yield = averageYield;
      }
      
      // Calculate ETH-BTC average if enabled
      if (showEthBtcAverageLine) {
        const ethYield = dataPoint['ETH_yield'] as number || 0;
        const btcYield = dataPoint['BTC_yield'] as number || 0;
        const ethBtcAverage = (ethYield + btcYield) / 2;
        newPoint.eth_btc_average_yield = ethBtcAverage;
      }
      
      return newPoint;
    });

    return dataWithAverages;
  }, [fullChartData, showAverageLine, showEthBtcAverageLine, visibleCurrencies]);

  // Update stable data only when new data is ready and not loading
  useEffect(() => {
    if (!isLoading && chartDataWithAverage.length > 0) {
      // Only update if we have data for the visible currencies
      const hasDataForVisibleCurrencies = visibleCurrencies.every(currency => 
        chartDataWithAverage.some(point => point[`${currency}_yield`] !== undefined)
      );
      
      if (hasDataForVisibleCurrencies) {
        setStableChartData(chartDataWithAverage);
        setStableVisibleCurrencies(visibleCurrencies);
        setIsDataReady(true);
      }
    }
  }, [isLoading, chartDataWithAverage, visibleCurrencies]);

  // Use stable data for display to prevent flickering
  const displayChartData = stableChartData.length > 0 ? stableChartData : chartDataWithAverage;
  const displayVisibleCurrencies = stableVisibleCurrencies.length > 0 ? stableVisibleCurrencies : visibleCurrencies;

  // Calculate the last date yield rate for the third currency (green line)
  const thirdCurrencyLastYield = useMemo(() => {
    const thirdCurrency = displayVisibleCurrencies.find(c => c !== 'BTC' && c !== 'ETH');
    if (!thirdCurrency || displayChartData.length === 0) return null;
    
    const lastDataPoint = displayChartData[displayChartData.length - 1];
    const yieldRate = lastDataPoint[`${thirdCurrency}_yield`] as number;
    
    return yieldRate !== undefined ? yieldRate : null;
  }, [displayChartData, displayVisibleCurrencies]);

  // Function to create default tooltip with latest data
  const createDefaultTooltip = useCallback(() => {
    if (displayChartData.length === 0 || displayVisibleCurrencies.length === 0) return null;

    // Get the last data point
    const lastDataPoint = displayChartData[displayChartData.length - 1];

    // Prepare tooltip data for all visible currencies
    const tooltipCurrencies = displayVisibleCurrencies.map((currency, index) => ({
      name: currency,
      yieldRate: lastDataPoint[`${currency}_yield`] as number || 0,
      price: lastDataPoint[`${currency}_price`] as number || 0,
      color: getCurrencyColor(currency, index),
    })).sort((a, b) => b.yieldRate - a.yieldRate);

    // Add average line data if enabled
    if (showAverageLine && displayVisibleCurrencies.length === 3) {
      tooltipCurrencies.push({
        name: '平均收益率',
        yieldRate: lastDataPoint.average_yield as number || 0,
        price: 0,
        color: '#ffffff',
      });
    }

    // Add ETH-BTC average line data if enabled
    if (showEthBtcAverageLine) {
      tooltipCurrencies.push({
        name: 'ETH-BTC平均收益率',
        yieldRate: lastDataPoint.eth_btc_average_yield as number || 0,
        price: 0,
        color: '#ef4444',
      });
    }

    return {
      x: 20, // Fixed position at top-left
      y: 20,
      data: {
        date: lastDataPoint.date,
        currencies: tooltipCurrencies,
      },
    };
  }, [displayChartData, displayVisibleCurrencies, showAverageLine, showEthBtcAverageLine]);

  // Show default tooltip on load and when currencies change
  useEffect(() => {
    if (isDataReady && displayChartData.length > 0 && displayVisibleCurrencies.length > 0) {
      const defaultTooltip = createDefaultTooltip();
      if (defaultTooltip) {
        setTooltip(defaultTooltip);
      }
    }
  }, [isDataReady, displayChartData, displayVisibleCurrencies, createDefaultTooltip]);

  const handleChartClick = useCallback((event: any) => {
    if (!chartRef.current || !event) return;

    const rect = chartRef.current.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const chartWidth = rect.width - 60; // Account for margins
    const dataIndex = Math.round((x - 30) / chartWidth * (displayChartData.length - 1));
    
    if (dataIndex >= 0 && dataIndex < displayChartData.length) {
      const dataPoint = displayChartData[dataIndex];
      setClickPosition({ x, timestamp: dataPoint.timestamp });
      
      // Prepare tooltip data
      const tooltipCurrencies = displayVisibleCurrencies.map((currency, index) => ({
        name: currency,
        yieldRate: dataPoint[`${currency}_yield`] as number || 0,
        price: dataPoint[`${currency}_price`] as number || 0,
        color: getCurrencyColor(currency, index),
      })).sort((a, b) => b.yieldRate - a.yieldRate);

      // Add average line data if enabled
      if (showAverageLine && displayVisibleCurrencies.length === 3) {
        tooltipCurrencies.push({
          name: '平均收益率',
          yieldRate: dataPoint.average_yield as number || 0,
          price: 0,
          color: '#ffffff',
        });
      }

      // Add ETH-BTC average line data if enabled
      if (showEthBtcAverageLine) {
        tooltipCurrencies.push({
          name: 'ETH-BTC平均收益率',
          yieldRate: dataPoint.eth_btc_average_yield as number || 0,
          price: 0,
          color: '#ef4444',
        });
      }

      setTooltip({
        x: Math.min(x, rect.width - 200),
        y: 100,
        data: {
          date: dataPoint.date,
          currencies: tooltipCurrencies,
        },
      });
    }
  }, [displayChartData, displayVisibleCurrencies, showAverageLine, showEthBtcAverageLine]);

  const handleTooltipDrag = useCallback((event: React.MouseEvent) => {
    if (!isDragging || !tooltip || !chartRef.current) return;

    const rect = chartRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(event.clientX - rect.left, rect.width - 200));
    const y = Math.max(0, Math.min(event.clientY - rect.top, rect.height - 150));

    setTooltip(prev => prev ? { ...prev, x, y } : null);
  }, [isDragging, tooltip]);

  const nextCurrency = useCallback(() => {
    // Stop auto comparison when manually navigating
    if (isAutoComparing && onStopAutoCompare) {
      onStopAutoCompare();
    }
    
    if (sortedOtherCurrencies.length > 0) {
      // Move to next currency in descending gain order (cycles forward)
      setCurrentCurrencyIndex((prev) => (prev + 1) % sortedOtherCurrencies.length);
    }
  }, [sortedOtherCurrencies, isAutoComparing, onStopAutoCompare]);

  const prevCurrency = useCallback(() => {
    // Stop auto comparison when manually navigating
    if (isAutoComparing && onStopAutoCompare) {
      onStopAutoCompare();
    }
    
    if (sortedOtherCurrencies.length > 0) {
      // Move to previous currency in descending gain order (cycles backward)
      setCurrentCurrencyIndex((prev) => (prev - 1 + sortedOtherCurrencies.length) % sortedOtherCurrencies.length);
    }
  }, [sortedOtherCurrencies, isAutoComparing, onStopAutoCompare]);

  // Keyboard shortcut handling
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Only handle keyboard shortcuts when not in an input field
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
        return;
      }

      // Prevent default behavior to avoid page scrolling
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        
        if (event.key === 'ArrowRight') {
          nextCurrency();
        } else if (event.key === 'ArrowLeft') {
          prevCurrency();
        }
      }
    };

    // Add event listener to document
    document.addEventListener('keydown', handleKeyDown);

    // Cleanup
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [nextCurrency, prevCurrency]);

  if (error) {
    return (
      <div className="w-screen h-screen flex items-center justify-center p-4" style={{ backgroundColor: 'rgb(30,30,80)' }}>
        <Alert variant="destructive" className="max-w-md">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            加载数据时出错，请稍后重试
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  if (displayChartData.length === 0) {
    return (
      <div className="w-screen h-screen flex items-center justify-center p-4" style={{ backgroundColor: 'rgb(30,30,80)' }}>
        <Alert className="max-w-md">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            所选币种在指定日期范围内没有数据。请先在数据管理界面获取并存储数据。
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  // Separate currencies for display layout
  const btcCurrency = displayVisibleCurrencies.find(c => c === 'BTC');
  const ethCurrency = displayVisibleCurrencies.find(c => c === 'ETH');
  const thirdCurrency = displayVisibleCurrencies.find(c => c !== 'BTC' && c !== 'ETH');

  return (
    <div className="w-screen h-screen overflow-hidden" style={{ backgroundColor: 'rgb(30,30,80)' }}>
      <Card className="w-full h-full border-0 rounded-none" style={{ backgroundColor: 'rgb(30,30,80)' }}>
        <CardHeader className="pb-2 px-6 pt-4 shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              {onBack && (
                <Button onClick={onBack} variant="outline" size="sm" className="text-white border-white hover:bg-white/10 hover:text-white btn-3d">
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  <span className="text-white">返回</span>
                </Button>
              )}
              <CardTitle className="text-white">
                收益率对比图表
                {isAutoComparing && (
                  <span className="text-green-400 text-sm ml-2">
                    (自动对比中)
                  </span>
                )}
                {isLoading && !isDataReady && (
                  <span className="text-yellow-400 text-sm ml-2">
                    (加载中...)
                  </span>
                )}
                {isLoading && isDataReady && (
                  <span className="text-blue-400 text-sm ml-2">
                    (更新中...)
                  </span>
                )}
              </CardTitle>
            </div>
            <div className="flex items-center gap-6">
              {/* Average Line Toggle */}
              {displayVisibleCurrencies.length === 3 && (
                <div className="flex items-center gap-2 bg-white/10 px-3 py-2 rounded-md">
                  <Switch
                    id="average-line"
                    checked={showAverageLine}
                    onCheckedChange={setShowAverageLine}
                  />
                  <Label htmlFor="average-line" className="text-white text-sm cursor-pointer">
                    显示平均收益率线
                  </Label>
                </div>
              )}
              
              {/* ETH-BTC Average Line Toggle */}
              <div className="flex items-center gap-2 bg-white/10 px-3 py-2 rounded-md">
                <Switch
                  id="eth-btc-average-line"
                  checked={showEthBtcAverageLine}
                  onCheckedChange={setShowEthBtcAverageLine}
                />
                <Label htmlFor="eth-btc-average-line" className="text-white text-sm cursor-pointer">
                  显示ETH-BTC平均收益率线
                </Label>
              </div>
              
              {isAutoComparing && onStopAutoCompare && (
                <Button onClick={onStopAutoCompare} variant="destructive" size="sm" className="btn-3d btn-3d-destructive">
                  <Pause className="w-4 h-4 mr-2" />
                  <span className="text-white">停止自动对比</span>
                </Button>
              )}
              {!isAutoComparing && sortedOtherCurrencies.length > 0 && (
                <div className="flex items-center gap-2">
                  <Button onClick={prevCurrency} variant="outline" size="sm" className="text-white border-white hover:bg-white/10 hover:text-white btn-3d">
                    <ChevronLeft className="w-4 h-4" />
                    <span className="text-white">上一个</span>
                  </Button>
                  <Button onClick={nextCurrency} variant="outline" size="sm" className="text-white border-white hover:bg-white/10 hover:text-white btn-3d">
                    <span className="text-white">下一个</span>
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              )}
            </div>
          </div>
          
          {/* Currency Legend with centered third currency */}
          <div className="flex items-center justify-between mt-2">
            {/* Left side - BTC and ETH */}
            <div className="flex gap-4">
              {btcCurrency && (
                <div className="flex items-center gap-2">
                  <div 
                    className="w-3 h-3 rounded-full"
                    style={{ 
                      backgroundColor: getCurrencyColor(btcCurrency, 0),
                      border: highlightCurrency === btcCurrency ? '2px solid white' : 'none'
                    }}
                  />
                  <span 
                    className={`text-sm ${highlightCurrency === btcCurrency ? 'font-bold' : ''}`}
                    style={{ 
                      color: getCurrencyNameColor(btcCurrency)
                    }}
                  >
                    {btcCurrency}
                  </span>
                </div>
              )}
              {ethCurrency && (
                <div className="flex items-center gap-2">
                  <div 
                    className="w-3 h-3 rounded-full"
                    style={{ 
                      backgroundColor: getCurrencyColor(ethCurrency, 1),
                      border: highlightCurrency === ethCurrency ? '2px solid white' : 'none'
                    }}
                  />
                  <span 
                    className={`text-sm ${highlightCurrency === ethCurrency ? 'font-bold' : ''}`}
                    style={{ 
                      color: getCurrencyNameColor(ethCurrency)
                    }}
                  >
                    {ethCurrency}
                  </span>
                </div>
              )}
            </div>

            {/* Center - Third currency (green) */}
            {thirdCurrency && (
              <div className="flex items-center gap-2">
                <div 
                  className="w-3 h-3 rounded-full"
                  style={{ 
                    backgroundColor: getCurrencyColor(thirdCurrency, 2)
                  }}
                />
                <span 
                  className={`text-sm ${highlightCurrency === thirdCurrency ? 'font-bold' : ''}`}
                  style={{ 
                    color: getCurrencyNameColor(thirdCurrency)
                  }}
                >
                  {thirdCurrency}
                </span>
              </div>
            )}

            {/* Right side - Average line indicators */}
            <div className="flex gap-4">
              {showAverageLine && displayVisibleCurrencies.length === 3 && (
                <div className="flex items-center gap-2">
                  <div 
                    className="w-3 h-3 rounded-full"
                    style={{ 
                      backgroundColor: '#ffffff'
                    }}
                  />
                  <span className="text-sm text-white">
                    平均收益率
                  </span>
                </div>
              )}
              {showEthBtcAverageLine && (
                <div className="flex items-center gap-2">
                  <div 
                    className="w-3 h-3 rounded-full"
                    style={{ 
                      backgroundColor: '#ef4444'
                    }}
                  />
                  <span className="text-sm" style={{ color: '#ef4444' }}>
                    ETH-BTC平均收益率
                  </span>
                </div>
              )}
            </div>
          </div>
        </CardHeader>
        
        <CardContent className="flex-1 relative px-0 pb-0 min-h-0">
          <div 
            ref={chartRef}
            className="w-full h-full"
            onClick={handleChartClick}
            onMouseMove={handleTooltipDrag}
            onMouseUp={() => setIsDragging(false)}
          >
            <ResponsiveContainer width="100%" height="100%">
              <LineChart 
                data={displayChartData}
                margin={{ top: 20, right: 30, left: 20, bottom: 50 }}
              >
                {/* Dark auxiliary grid lines */}
                <CartesianGrid 
                  strokeDasharray="3 3" 
                  stroke="#4a5568" 
                  strokeOpacity={0.3}
                />
                
                <XAxis 
                  dataKey="date" 
                  tick={{ fontSize: 12, fill: 'white' }}
                  interval="preserveStartEnd"
                  axisLine={{ stroke: 'white' }}
                  tickLine={{ stroke: 'white' }}
                />
                <YAxis 
                  tick={{ fontSize: 12, fill: 'white' }}
                  tickFormatter={(value) => `${value.toFixed(1)}%`}
                  axisLine={{ stroke: 'white' }}
                  tickLine={{ stroke: 'white' }}
                  domain={['dataMin - 5', 'dataMax + 5']}
                />
                
                <Legend 
                  wrapperStyle={{ color: 'white' }}
                  iconType="line"
                />
                
                {/* Zero reference line */}
                <ReferenceLine 
                  y={0} 
                  stroke="white" 
                  strokeDasharray="5 5" 
                  strokeWidth={1}
                />
                
                {/* Horizontal dashed line for third currency's last date yield rate */}
                {thirdCurrencyLastYield !== null && (
                  <ReferenceLine 
                    y={thirdCurrencyLastYield} 
                    stroke="#9ca3af" 
                    strokeDasharray="5 5" 
                    strokeWidth={1}
                  />
                )}
                
                {/* Vertical click line */}
                {clickPosition && (
                  <ReferenceLine 
                    x={displayChartData.find(d => d.timestamp === clickPosition.timestamp)?.date} 
                    stroke="white" 
                    strokeDasharray="3 3" 
                    strokeWidth={1}
                  />
                )}
                
                {displayVisibleCurrencies.map((currency, index) => (
                  <Line
                    key={currency}
                    type="linear"
                    dataKey={`${currency}_yield`}
                    stroke={getCurrencyColor(currency, index)}
                    strokeWidth={1}
                    dot={false}
                    connectNulls={true}
                    animationDuration={0}
                    name={currency}
                  />
                ))}
                
                {/* Average line */}
                {showAverageLine && displayVisibleCurrencies.length === 3 && (
                  <Line
                    type="linear"
                    dataKey="average_yield"
                    stroke="#ffffff"
                    strokeWidth={1}
                    dot={false}
                    connectNulls={true}
                    animationDuration={0}
                    name="平均收益率"
                  />
                )}
                
                {/* ETH-BTC Average line */}
                {showEthBtcAverageLine && (
                  <Line
                    type="linear"
                    dataKey="eth_btc_average_yield"
                    stroke="#ef4444"
                    strokeWidth={1}
                    dot={false}
                    connectNulls={true}
                    animationDuration={0}
                    name="ETH-BTC平均收益率"
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Custom Tooltip - Always visible by default at top-left */}
          {tooltip && (
            <div
              className="absolute bg-black/90 text-white p-3 rounded-lg border border-white/20 min-w-[200px] cursor-move"
              style={{ left: tooltip.x, top: tooltip.y, transform: 'translate3d(0,0,0)', willChange: 'transform' }}
              onMouseDown={() => setIsDragging(true)}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="font-semibold">{tooltip.data.date}</span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setTooltip(null)}
                  className="h-6 w-6 p-0 text-white hover:bg-white/20 btn-3d-ghost"
                >
                  <X className="w-3 h-3" />
                </Button>
              </div>
              <div className="space-y-1">
                {tooltip.data.currencies.map((currency) => (
                  <div key={currency.name} className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <div 
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: currency.color }}
                      />
                      <span>{currency.name}</span>
                    </div>
                    <div className="text-right">
                      <div>{currency.yieldRate.toFixed(2)}%</div>
                      {currency.price > 0 && (
                        <div className="text-xs text-gray-400">${currency.price.toFixed(2)}</div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
