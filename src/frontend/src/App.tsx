import { useState, useEffect, useRef, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { DataManagementScreen } from '@/components/DataManagementScreen';
import { YieldComparisonChart } from '@/components/YieldComparisonChart';
import { InvestmentPage } from '@/pages/InvestmentPage';
import { GainRankingPage } from '@/pages/GainRankingPage';
import { PeriodMaxGainRankingPage } from '@/pages/PeriodMaxGainRankingPage';
import { PeriodMaxGainRanking20200312To20221219Page } from '@/pages/PeriodMaxGainRanking20200312To20221219Page';
import { PeriodMaxGainRanking20221219To20250408Page } from '@/pages/PeriodMaxGainRanking20221219To20250408Page';
import { PeriodMaxGainRanking20250408ToTodayPage } from '@/pages/PeriodMaxGainRanking20250408ToTodayPage';
import { PeriodMaxGainRanking20251231ToTodayPage } from '@/pages/PeriodMaxGainRanking20251231ToTodayPage';
import { TodayGainRankingPage } from '@/pages/TodayGainRankingPage';
import { SevenDayGainRankingPage } from '@/pages/SevenDayGainRankingPage';
import { MarketCapRankingPage } from '@/pages/MarketCapRankingPage';
import { StockMarketCapRankingPage } from '@/pages/StockMarketCapRankingPage';
import { SelfSelectedListPage } from '@/pages/SelfSelectedListPage';
import { AllKLinesPage } from '@/pages/AllKLinesPage';
import { CanisterStatusIndicator } from '@/components/CanisterStatusIndicator';
import { CanisterErrorDisplay } from '@/components/CanisterErrorDisplay';
import { DonationSection } from '@/components/DonationSection';
import { useGetAllStoredData, isTemporaryError } from '@/hooks/useQueries';
import { useInternetIdentity } from '@/hooks/useInternetIdentity';
import { toast } from 'sonner';
import { TrendingUp, Plus, Trash2, Play, Pause, Target, Trophy, TrendingDown, LineChart, Loader2, Calendar, DollarSign, Languages, Star, LogIn, LogOut } from 'lucide-react';

// Translations
const translations = {
  zh: {
    title: 'MYK',
    subtitle: '专业的数字货币数据分析工具',
    languageButton: 'English',
    loginButton: '登录',
    logoutButton: '登出',
    loggingIn: '登录中...',
    yieldComparison: '收益率对比功能区',
    addCurrency: '添加',
    fillBackend: '填充后端币种列表（按涨幅从高到低排序）',
    startDate: '开始日期',
    endDate: '结束日期',
    startComparison: '确定开始对比',
    autoCompare: '自动对比（按涨幅从高到低排序）',
    stopAutoCompare: '停止自动对比',
    clearAll: '清空全部',
    showAllKLines: '显示全部K线',
    quickCompare: '快速对比',
    quickComparePlaceholder: '输入币种与BTC、ETH对比',
    confirm: '确定',
    addedCurrencies: '已添加币种',
    autoComparing: '(自动对比中)',
    sortedByGain: '按涨幅从高到低排序',
    currentCompare: '(当前对比)',
    featureNav: '功能导航',
    investment: '定投信息',
    gainRanking: '涨幅排行榜',
    periodRanking: '周期内排行榜',
    todayGainRanking: '今日涨幅排行榜',
    sevenDayGainRanking: '7日内涨幅排行榜',
    marketCapRanking: '市值排行榜',
    stockMarketCapRanking: '股票市值排行榜',
    selfSelectedList: '自选列表',
    fixedPeriodRanking: '固定周期排行榜',
    loading: '正在从后端加载币种数据...',
    canisterRestarting: '后端 canister 可能正在重启，请稍候...',
    inputCurrencyPlaceholder: '输入币种名称 (如: BTC)',
  },
  en: {
    title: 'MYK',
    subtitle: 'Professional Cryptocurrency Data Analysis Tool',
    languageButton: '中文',
    loginButton: 'Login',
    logoutButton: 'Logout',
    loggingIn: 'Logging in...',
    yieldComparison: 'Yield Comparison',
    addCurrency: 'Add',
    fillBackend: 'Fill Backend Currency List (Sorted by Gain)',
    startDate: 'Start Date',
    endDate: 'End Date',
    startComparison: 'Start Comparison',
    autoCompare: 'Auto Compare (Sorted by Gain)',
    stopAutoCompare: 'Stop Auto Compare',
    clearAll: 'Clear All',
    showAllKLines: 'Show All K-Lines',
    quickCompare: 'Quick Compare',
    quickComparePlaceholder: 'Enter currency to compare with BTC, ETH',
    confirm: 'Confirm',
    addedCurrencies: 'Added Currencies',
    autoComparing: '(Auto Comparing)',
    sortedByGain: 'Sorted by Gain (High to Low)',
    currentCompare: '(Current)',
    featureNav: 'Features',
    investment: 'Investment Info',
    gainRanking: 'Gain Ranking',
    periodRanking: 'Period Ranking',
    todayGainRanking: 'Today Gain Ranking',
    sevenDayGainRanking: '7-Day Gain Ranking',
    marketCapRanking: 'Market Cap Ranking',
    stockMarketCapRanking: 'Stock Market Cap Ranking',
    selfSelectedList: 'Self-Selected List',
    fixedPeriodRanking: 'Fixed Period Ranking',
    loading: 'Loading currency data from backend...',
    canisterRestarting: 'Backend canister may be restarting, please wait...',
    inputCurrencyPlaceholder: 'Enter currency name (e.g., BTC)',
  },
};

// Frontend utility: Calculate gain for a currency based on date range
function calculateGain(data: [bigint, bigint][], startDate: string, endDate: string): number {
  if (data.length === 0) return -Infinity;
  
  const startTimestamp = BigInt(Math.floor(new Date(startDate).getTime() / 1000));
  const endTimestamp = BigInt(Math.floor(new Date(endDate).getTime() / 1000));
  
  const filteredData = data.filter(([timestamp]) => 
    timestamp >= startTimestamp && timestamp <= endTimestamp
  );
  
  if (filteredData.length === 0) return -Infinity;
  
  const sortedData = [...filteredData].sort((a, b) => Number(a[0]) - Number(b[0]));
  const startPrice = Number(sortedData[0][1]);
  const endPrice = Number(sortedData[sortedData.length - 1][1]);
  
  if (startPrice <= 0) return -Infinity;
  
  return ((endPrice - startPrice) / startPrice) * 100;
}

export default function App() {
  // Auto-redirect to target URL with loop guard
  useEffect(() => {
    const targetUrl = 'https://tr7r6-xyaaa-aaaau-ac3ga-cai.icp0.io/';
    const currentUrl = window.location.href;
    
    // Normalize URLs for comparison (remove trailing slashes)
    const normalizeUrl = (url: string) => url.replace(/\/$/, '');
    
    // Check if we're already at the target URL (prevent redirect loop)
    if (normalizeUrl(currentUrl) !== normalizeUrl(targetUrl)) {
      // Use replace to avoid adding to browser history
      window.location.replace(targetUrl);
    }
  }, []); // Empty deps - run only once on mount

  const [language, setLanguage] = useState<'zh' | 'en'>('zh');
  const [showDataManagement, setShowDataManagement] = useState(false);
  const [showInvestmentPage, setShowInvestmentPage] = useState(false);
  const [showGainRankingPage, setShowGainRankingPage] = useState(false);
  const [showPeriodMaxGainRankingPage, setShowPeriodMaxGainRankingPage] = useState(false);
  const [showPeriodMaxGainRanking20200312To20221219Page, setShowPeriodMaxGainRanking20200312To20221219Page] = useState(false);
  const [showPeriodMaxGainRanking20221219To20250408Page, setShowPeriodMaxGainRanking20221219To20250408Page] = useState(false);
  const [showPeriodMaxGainRanking20250408ToTodayPage, setShowPeriodMaxGainRanking20250408ToTodayPage] = useState(false);
  const [showPeriodMaxGainRanking20251231ToTodayPage, setShowPeriodMaxGainRanking20251231ToTodayPage] = useState(false);
  const [showTodayGainRankingPage, setShowTodayGainRankingPage] = useState(false);
  const [showSevenDayGainRankingPage, setShowSevenDayGainRankingPage] = useState(false);
  const [showMarketCapRankingPage, setShowMarketCapRankingPage] = useState(false);
  const [showStockMarketCapRankingPage, setShowStockMarketCapRankingPage] = useState(false);
  const [showSelfSelectedListPage, setShowSelfSelectedListPage] = useState(false);
  const [showAllKLinesPage, setShowAllKLinesPage] = useState(false);
  const [selectedCurrencies, setSelectedCurrencies] = useState<string[]>([]);
  const [currentCurrency, setCurrentCurrency] = useState('');
  const [startDate, setStartDate] = useState('2022-12-19'); // Default start date
  const [endDate, setEndDate] = useState(() => {
    // Set default end date to today
    const today = new Date();
    return today.toISOString().split('T')[0];
  });
  const [showChart, setShowChart] = useState(false);
  const [quickCompareInput, setQuickCompareInput] = useState('');
  const [isAutoComparing, setIsAutoComparing] = useState(false);
  const [autoCompareIndex, setAutoCompareIndex] = useState(0);
  const [hasAutoPopulated, setHasAutoPopulated] = useState(false);

  // State for preset date ranges for fixed period buttons
  const [gainRankingPresetDates, setGainRankingPresetDates] = useState<{ start: string; end: string } | null>(null);
  const [periodMaxGainPresetDates, setPeriodMaxGainPresetDates] = useState<{ start: string; end: string } | null>(null);

  const autoCompareIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Internet Identity authentication
  const { identity, login, clear, loginStatus } = useInternetIdentity();
  const isAuthenticated = !!identity;

  const t = translations[language];

  // Fetch ALL stored data once (single source of truth) - automatically called on mount
  const { 
    data: allStoredData = [], 
    isLoading: isLoadingAllData, 
    isError: isErrorAllData,
    error: errorAllData,
    refetch: refetchAllData,
    isFetching: isFetchingAllData
  } = useGetAllStoredData();

  // Calculate sorted currencies by gain from local data
  const sortedCurrenciesByGain = useMemo<[string, number][]>(() => {
    if (allStoredData.length === 0) return [];
    
    const currenciesWithGain: [string, number][] = [];
    
    for (const [currency, data] of allStoredData) {
      const gain = calculateGain(data, startDate, endDate);
      if (gain !== -Infinity) {
        currenciesWithGain.push([currency, gain]);
      }
    }
    
    // Sort by gain descending (highest first)
    currenciesWithGain.sort((a, b) => b[1] - a[1]);
    
    return currenciesWithGain;
  }, [allStoredData, startDate, endDate]);

  // Auto-populate currencies on app load when data is available
  // This effect runs automatically when backend data is loaded
  useEffect(() => {
    // Only auto-populate once when data becomes available
    if (!hasAutoPopulated && !isLoadingAllData && !isFetchingAllData && sortedCurrenciesByGain.length > 0) {
      const sortedCurrencyNames = sortedCurrenciesByGain.map(([name]) => name);
      setSelectedCurrencies(sortedCurrencyNames);
      setHasAutoPopulated(true);
      
      // Show success message
      toast.success(
        language === 'zh' 
          ? `已自动加载 ${sortedCurrencyNames.length} 个币种（按涨幅从高到低排序）`
          : `Auto-loaded ${sortedCurrencyNames.length} currencies (sorted by gain)`,
        { duration: 3000 }
      );
      
      console.log(`[自动加载] 成功加载 ${sortedCurrencyNames.length} 个币种:`, sortedCurrencyNames);
    }
  }, [sortedCurrenciesByGain, isLoadingAllData, isFetchingAllData, hasAutoPopulated, language]);

  // Get non-BTC/ETH currencies for auto comparison (already sorted by gain descending)
  const getAutoCompareCurrencies = () => {
    return selectedCurrencies.filter(c => !['BTC', 'ETH'].includes(c));
  };

  // Start auto comparison
  const startAutoComparison = () => {
    const autoCompareCurrencies = getAutoCompareCurrencies();
    
    if (autoCompareCurrencies.length === 0) {
      toast.error(language === 'zh' ? '需要至少一个非BTC/ETH币种才能开始自动对比' : 'Need at least one non-BTC/ETH currency to start auto compare');
      return;
    }

    if (!startDate || !endDate) {
      toast.error(language === 'zh' ? '请先选择日期范围' : 'Please select date range first');
      return;
    }

    setIsAutoComparing(true);
    setAutoCompareIndex(0);
    setShowChart(true);
    
    // Set up interval for auto switching - 8 seconds
    autoCompareIntervalRef.current = setInterval(() => {
      setAutoCompareIndex(prevIndex => {
        const nextIndex = (prevIndex + 1) % autoCompareCurrencies.length;
        return nextIndex;
      });
    }, 8000);

    toast.success(language === 'zh' ? '自动对比已开始，每8秒切换一次币种（按涨幅从高到低排序）' : 'Auto compare started, switching every 8 seconds (sorted by gain)');
  };

  // Stop auto comparison
  const stopAutoComparison = () => {
    if (autoCompareIntervalRef.current) {
      clearInterval(autoCompareIntervalRef.current);
      autoCompareIntervalRef.current = null;
    }
    
    setIsAutoComparing(false);
    toast.success(language === 'zh' ? '自动对比已停止' : 'Auto compare stopped');
  };

  // Toggle auto comparison
  const toggleAutoComparison = () => {
    if (isAutoComparing) {
      stopAutoComparison();
    } else {
      startAutoComparison();
    }
  };

  // Clean up intervals on unmount
  useEffect(() => {
    return () => {
      if (autoCompareIntervalRef.current) {
        clearInterval(autoCompareIntervalRef.current);
      }
    };
  }, []);

  // Sort currencies by gain whenever they change or dates change
  const sortCurrenciesByGain = (currencies: string[]) => {
    if (sortedCurrenciesByGain.length === 0) return currencies;
    
    const gainMap = new Map(sortedCurrenciesByGain.map(([name, gain]) => [name, gain]));
    
    return [...currencies].sort((a, b) => {
      const gainA = gainMap.get(a) ?? -Infinity;
      const gainB = gainMap.get(b) ?? -Infinity;
      return gainB - gainA; // Sort descending (highest gain first)
    });
  };

  const addCurrency = () => {
    if (!currentCurrency.trim()) {
      toast.error(language === 'zh' ? '请输入币种名称' : 'Please enter currency name');
      return;
    }

    const currency = currentCurrency.trim().toUpperCase();
    if (selectedCurrencies.includes(currency)) {
      toast.error(language === 'zh' ? '该币种已添加' : 'Currency already added');
      return;
    }

    const newCurrencies = [...selectedCurrencies, currency];
    const sortedCurrencies = sortCurrenciesByGain(newCurrencies);
    setSelectedCurrencies(sortedCurrencies);
    setCurrentCurrency('');
    toast.success(language === 'zh' ? `已添加 ${currency}（列表已按涨幅从高到低重新排序）` : `Added ${currency} (list re-sorted by gain)`);
    
    // Stop auto comparison when adding currency
    if (isAutoComparing) {
      stopAutoComparison();
    }
  };

  const fillFromBackend = () => {
    if (sortedCurrenciesByGain.length === 0) {
      toast.info(language === 'zh' ? '后端暂无币种数据' : 'No currency data in backend');
      return;
    }

    const backendCurrencies = sortedCurrenciesByGain.map(([name]) => name);
    const newCurrencies = backendCurrencies.filter(currency => !selectedCurrencies.includes(currency));
    
    if (newCurrencies.length === 0) {
      toast.info(language === 'zh' ? '所有后端币种已在列表中' : 'All backend currencies already in list');
      return;
    }

    const allCurrencies = [...selectedCurrencies, ...newCurrencies];
    const sortedCurrencies = sortCurrenciesByGain(allCurrencies);
    setSelectedCurrencies(sortedCurrencies);
    toast.success(language === 'zh' ? `已添加 ${newCurrencies.length} 个币种（按涨幅从高到低排序）` : `Added ${newCurrencies.length} currencies (sorted by gain)`);
    
    // Stop auto comparison when filling from backend
    if (isAutoComparing) {
      stopAutoComparison();
    }
  };

  const removeCurrency = (currency: string) => {
    setSelectedCurrencies(selectedCurrencies.filter(c => c !== currency));
    toast.success(language === 'zh' ? `已移除 ${currency}` : `Removed ${currency}`);
    
    // Stop auto comparison when removing currency
    if (isAutoComparing) {
      stopAutoComparison();
    }
  };

  const clearAll = () => {
    setSelectedCurrencies([]);
    setShowChart(false);
    toast.success(language === 'zh' ? '已清空全部币种' : 'Cleared all currencies');
    
    // Stop auto comparison when clearing all
    if (isAutoComparing) {
      stopAutoComparison();
    }
  };

  const startComparison = () => {
    if (selectedCurrencies.length === 0) {
      toast.error(language === 'zh' ? '请至少添加一个币种' : 'Please add at least one currency');
      return;
    }

    if (!startDate || !endDate) {
      toast.error(language === 'zh' ? '请选择开始和结束日期' : 'Please select start and end dates');
      return;
    }

    setShowChart(true);
    toast.success(language === 'zh' ? '开始对比分析' : 'Starting comparison analysis');
    
    // Stop auto comparison when starting manual comparison
    if (isAutoComparing) {
      stopAutoComparison();
    }
  };

  const quickCompare = () => {
    if (!quickCompareInput.trim()) {
      toast.error(language === 'zh' ? '请输入要对比的币种' : 'Please enter currency to compare');
      return;
    }

    const currency = quickCompareInput.trim().toUpperCase();
    const quickCompareCurrencies = ['BTC', 'ETH', currency];
    
    setSelectedCurrencies(quickCompareCurrencies);
    setQuickCompareInput('');
    
    if (!startDate || !endDate) {
      toast.error(language === 'zh' ? '请先选择日期范围' : 'Please select date range first');
      return;
    }
    
    setShowChart(true);
    toast.success(`${language === 'zh' ? '快速对比' : 'Quick compare'}: BTC, ETH, ${currency}`);
    
    // Stop auto comparison when using quick compare
    if (isAutoComparing) {
      stopAutoComparison();
    }
  };

  const handleBackToControls = () => {
    setShowChart(false);
    
    // Stop auto comparison when going back
    if (isAutoComparing) {
      stopAutoComparison();
    }
  };

  // Get current auto compare currencies for highlighting
  const getCurrentAutoCompareCurrencies = () => {
    const autoCompareCurrencies = getAutoCompareCurrencies();
    if (!isAutoComparing || autoCompareCurrencies.length === 0) return [];
    
    const currentCurrency = autoCompareCurrencies[autoCompareIndex % autoCompareCurrencies.length];
    return ['BTC', 'ETH', currentCurrency].filter(c => selectedCurrencies.includes(c));
  };

  // Manual retry handler
  const handleRetry = () => {
    toast.info(language === 'zh' ? '正在重新加载数据...' : 'Reloading data...');
    refetchAllData();
  };

  // Handle navigation to fixed period pages
  const handleNavigateToFixedPeriod = (period: 'period1' | 'period2' | 'period3') => {
    setShowPeriodMaxGainRankingPage(false);
    
    if (period === 'period1') {
      setShowPeriodMaxGainRanking20200312To20221219Page(true);
    } else if (period === 'period2') {
      setShowPeriodMaxGainRanking20221219To20250408Page(true);
    } else if (period === 'period3') {
      setShowPeriodMaxGainRanking20250408ToTodayPage(true);
    }
  };

  // Handlers for fixed period buttons on main page - ALL navigate to period max gain ranking pages
  const handleFixedPeriod20200312To20221219 = () => {
    setShowPeriodMaxGainRanking20200312To20221219Page(true);
  };

  const handleFixedPeriod20221219To20250408 = () => {
    setShowPeriodMaxGainRanking20221219To20250408Page(true);
  };

  const handleFixedPeriod20250408To20251231 = () => {
    setPeriodMaxGainPresetDates({ start: '2025-04-08', end: '2025-12-31' });
    setShowPeriodMaxGainRankingPage(true);
  };

  const handleFixedPeriod20251231ToToday = () => {
    setShowPeriodMaxGainRanking20251231ToTodayPage(true);
  };

  // Toggle language
  const toggleLanguage = () => {
    setLanguage(prev => prev === 'zh' ? 'en' : 'zh');
    toast.success(language === 'zh' ? 'Language switched to English' : '语言已切换为中文');
  };

  // Handle login/logout
  const handleAuth = async () => {
    if (isAuthenticated) {
      await clear();
      toast.success(language === 'zh' ? '已登出' : 'Logged out');
    } else {
      try {
        await login();
        toast.success(language === 'zh' ? '登录成功' : 'Login successful');
      } catch (error) {
        console.error('Login error:', error);
        toast.error(language === 'zh' ? '登录失败' : 'Login failed');
      }
    }
  };

  // Check if error is temporary (canister restarting, network issues)
  const isTemporary = errorAllData ? isTemporaryError(errorAllData) : false;

  // Determine if we should show loading state
  // Show loading only when:
  // 1. Initial load (isLoadingAllData) with no cached data
  // 2. Refetching (isFetchingAllData) with no cached data AND error is temporary
  const shouldShowLoading = (isLoadingAllData && allStoredData.length === 0) || 
                           (isFetchingAllData && allStoredData.length === 0 && isTemporary);

  // Determine if we should show permanent error
  // Show error only when:
  // 1. There is an error
  // 2. Error is NOT temporary (permanent failure after all retries)
  // 3. No cached data available
  // 4. Not currently loading/fetching
  const shouldShowPermanentError = isErrorAllData && 
                                   !isTemporary && 
                                   allStoredData.length === 0 && 
                                   !isLoadingAllData && 
                                   !isFetchingAllData;

  if (showDataManagement) {
    return <DataManagementScreen onClose={() => setShowDataManagement(false)} />;
  }

  if (showInvestmentPage) {
    return <InvestmentPage onBack={() => setShowInvestmentPage(false)} />;
  }

  if (showGainRankingPage) {
    const dates = gainRankingPresetDates || { start: startDate, end: endDate };
    return (
      <GainRankingPage 
        onBack={() => {
          setShowGainRankingPage(false);
          setGainRankingPresetDates(null);
        }} 
        startDate={dates.start} 
        endDate={dates.end} 
      />
    );
  }

  if (showPeriodMaxGainRankingPage) {
    const dates = periodMaxGainPresetDates || { start: startDate, end: endDate };
    return (
      <PeriodMaxGainRankingPage 
        onBack={() => {
          setShowPeriodMaxGainRankingPage(false);
          setPeriodMaxGainPresetDates(null);
        }} 
        startDate={dates.start} 
        endDate={dates.end}
        onNavigateToFixedPeriod={handleNavigateToFixedPeriod}
      />
    );
  }

  if (showPeriodMaxGainRanking20200312To20221219Page) {
    return <PeriodMaxGainRanking20200312To20221219Page onBack={() => setShowPeriodMaxGainRanking20200312To20221219Page(false)} />;
  }

  if (showPeriodMaxGainRanking20221219To20250408Page) {
    return <PeriodMaxGainRanking20221219To20250408Page onBack={() => setShowPeriodMaxGainRanking20221219To20250408Page(false)} />;
  }

  if (showPeriodMaxGainRanking20250408ToTodayPage) {
    return <PeriodMaxGainRanking20250408ToTodayPage onBack={() => setShowPeriodMaxGainRanking20250408ToTodayPage(false)} />;
  }

  if (showPeriodMaxGainRanking20251231ToTodayPage) {
    return <PeriodMaxGainRanking20251231ToTodayPage onBack={() => setShowPeriodMaxGainRanking20251231ToTodayPage(false)} />;
  }

  if (showTodayGainRankingPage) {
    return <TodayGainRankingPage onBack={() => setShowTodayGainRankingPage(false)} />;
  }

  if (showSevenDayGainRankingPage) {
    return <SevenDayGainRankingPage onBack={() => setShowSevenDayGainRankingPage(false)} />;
  }

  if (showMarketCapRankingPage) {
    return <MarketCapRankingPage onBack={() => setShowMarketCapRankingPage(false)} />;
  }

  if (showStockMarketCapRankingPage) {
    return <StockMarketCapRankingPage onBack={() => setShowStockMarketCapRankingPage(false)} />;
  }

  if (showSelfSelectedListPage) {
    return <SelfSelectedListPage onBack={() => setShowSelfSelectedListPage(false)} />;
  }

  if (showAllKLinesPage) {
    return (
      <AllKLinesPage 
        onBack={() => setShowAllKLinesPage(false)} 
        selectedCurrencies={selectedCurrencies}
      />
    );
  }

  if (showChart && selectedCurrencies.length > 0 && startDate && endDate) {
    return (
      <div className="w-screen h-screen overflow-hidden">
        <YieldComparisonChart
          currencies={isAutoComparing ? getCurrentAutoCompareCurrencies() : selectedCurrencies}
          startDate={startDate}
          endDate={endDate}
          highlightCurrency={isAutoComparing ? getAutoCompareCurrencies()[autoCompareIndex % getAutoCompareCurrencies().length] : quickCompareInput.trim().toUpperCase() || undefined}
          onBack={handleBackToControls}
          isAutoComparing={isAutoComparing}
          onStopAutoCompare={stopAutoComparison}
          autoCompareIndex={autoCompareIndex}
          sortedCurrenciesByGain={sortedCurrenciesByGain}
          allStoredData={allStoredData}
        />
      </div>
    );
  }

  // Show full-screen error display for permanent errors without cached data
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
      <header className="border-b border-chart-border bg-chart-dark shrink-0">
        <div className="container mx-auto px-4 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-white">{t.title}</h1>
              <p className="text-gray-300 mt-2">{t.subtitle}</p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                onClick={toggleLanguage}
                variant="ghost"
                size="sm"
                className="btn-3d-ghost text-white hover:bg-chart-hover"
              >
                <Languages className="w-4 h-4 mr-2" />
                {t.languageButton}
              </Button>
              <Button
                onClick={handleAuth}
                disabled={loginStatus === 'logging-in'}
                variant="ghost"
                size="sm"
                className={`btn-3d-ghost text-white hover:bg-chart-hover ${
                  isAuthenticated ? 'bg-red-600/20 hover:bg-red-600/30' : 'bg-blue-600/20 hover:bg-blue-600/30'
                }`}
              >
                {loginStatus === 'logging-in' ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    {t.loggingIn}
                  </>
                ) : isAuthenticated ? (
                  <>
                    <LogOut className="w-4 h-4 mr-2" />
                    {t.logoutButton}
                  </>
                ) : (
                  <>
                    <LogIn className="w-4 h-4 mr-2" />
                    {t.loginButton}
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* K-line Chart Section - Using responsive flex layout like comparison page */}
      {selectedCurrencies.length > 0 && startDate && endDate && !shouldShowLoading && (
        <div className="flex-1 overflow-hidden shrink-0">
          <YieldComparisonChart
            currencies={isAutoComparing ? getCurrentAutoCompareCurrencies() : selectedCurrencies}
            startDate={startDate}
            endDate={endDate}
            highlightCurrency={isAutoComparing ? getAutoCompareCurrencies()[autoCompareIndex % getAutoCompareCurrencies().length] : quickCompareInput.trim().toUpperCase() || undefined}
            isAutoComparing={isAutoComparing}
            onStopAutoCompare={stopAutoComparison}
            autoCompareIndex={autoCompareIndex}
            sortedCurrenciesByGain={sortedCurrenciesByGain}
            allStoredData={allStoredData}
          />
        </div>
      )}

      <main className="container mx-auto px-4 py-6 flex-1 overflow-y-auto">
        {/* Canister Status Indicator */}
        <CanisterStatusIndicator />

        {/* Loading indicator during initial data fetch or temporary errors */}
        {shouldShowLoading ? (
          <div className="max-w-2xl mx-auto mb-6">
            <Card className="bg-chart-card border-chart-border">
              <CardContent className="py-6">
                <div className="flex flex-col items-center justify-center gap-3">
                  <div className="flex items-center gap-3 text-blue-400">
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span className="text-white">{t.loading}</span>
                  </div>
                  {isTemporary && (
                    <p className="text-sm text-yellow-300 text-center mt-2">
                      {t.canisterRestarting}
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        ) : null}

        {/* All other content below the chart */}
        <div className="max-w-2xl mx-auto space-y-6">
          {/* Yield Comparison Function Area */}
          <Card className="bg-chart-card border-chart-border">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-white">
                <TrendingUp className="w-5 h-5 text-blue-400" />
                {t.yieldComparison}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Currency Input */}
              <div className="flex gap-2">
                <Input
                  value={currentCurrency}
                  onChange={(e) => setCurrentCurrency(e.target.value)}
                  placeholder={t.inputCurrencyPlaceholder}
                  onKeyPress={(e) => e.key === 'Enter' && addCurrency()}
                  className="bg-chart-input border-chart-border text-white placeholder:text-gray-400"
                />
                <Button onClick={addCurrency} size="sm" className="btn-3d bg-blue-600 hover:bg-blue-700 text-white">
                  <Plus className="w-4 h-4" />
                  {t.addCurrency}
                </Button>
              </div>

              {/* Fill from Backend */}
              <Button 
                onClick={fillFromBackend}
                className="w-full btn-3d bg-blue-600 hover:bg-blue-700 text-white"
                disabled={shouldShowLoading || sortedCurrenciesByGain.length === 0}
              >
                {shouldShowLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    {language === 'zh' ? '加载中...' : 'Loading...'}
                  </>
                ) : (
                  <>{t.fillBackend}</>
                )}
              </Button>

              {/* Date Range */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label htmlFor="startDate" className="text-xs text-white">{t.startDate}</Label>
                  <Input
                    id="startDate"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="bg-chart-input border-chart-border text-white"
                  />
                </div>
                <div>
                  <Label htmlFor="endDate" className="text-xs text-white">{t.endDate}</Label>
                  <Input
                    id="endDate"
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="bg-chart-input border-chart-border text-white"
                  />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-2">
                <Button 
                  onClick={startComparison}
                  className="w-full btn-3d bg-green-600 hover:bg-green-700 text-white"
                  disabled={selectedCurrencies.length === 0 || !startDate || !endDate}
                >
                  <TrendingUp className="w-4 h-4 mr-2" />
                  {t.startComparison}
                </Button>
                
                {/* Auto Compare Button */}
                <Button 
                  onClick={toggleAutoComparison}
                  className={`w-full btn-3d ${isAutoComparing ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'} text-white`}
                  disabled={getAutoCompareCurrencies().length === 0 || !startDate || !endDate}
                >
                  {isAutoComparing ? (
                    <>
                      <Pause className="w-4 h-4 mr-2" />
                      {t.stopAutoCompare}
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 mr-2" />
                      {t.autoCompare}
                    </>
                  )}
                </Button>
                
                <Button 
                  onClick={clearAll}
                  className="w-full btn-3d bg-red-600 hover:bg-red-700 text-white"
                  disabled={selectedCurrencies.length === 0}
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  {t.clearAll}
                </Button>

                {/* New: Show All K-Lines Button */}
                <Button 
                  onClick={() => setShowAllKLinesPage(true)}
                  className="w-full btn-3d bg-blue-600 hover:bg-blue-700 text-white"
                  disabled={selectedCurrencies.length === 0}
                >
                  <LineChart className="w-4 h-4 mr-2" />
                  {t.showAllKLines}
                </Button>
              </div>

              {/* Quick Compare */}
              <div className="pt-4 border-t border-chart-border">
                <Label className="text-sm font-medium text-white">{t.quickCompare}</Label>
                <div className="flex gap-2 mt-2">
                  <Input
                    value={quickCompareInput}
                    onChange={(e) => setQuickCompareInput(e.target.value)}
                    placeholder={t.quickComparePlaceholder}
                    onKeyPress={(e) => e.key === 'Enter' && quickCompare()}
                    className="bg-chart-input border-chart-border text-white placeholder:text-gray-400"
                  />
                  <Button onClick={quickCompare} size="sm" className="btn-3d bg-blue-600 hover:bg-blue-700 text-white">
                    {t.confirm}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Currency List Section */}
          {selectedCurrencies.length > 0 && (
            <Card className="bg-chart-card border-chart-border">
              <CardHeader>
                <CardTitle className="text-lg text-white">
                  {t.addedCurrencies} ({selectedCurrencies.length})
                  {isAutoComparing && (
                    <span className="text-sm text-green-400 ml-2">
                      {t.autoComparing}
                    </span>
                  )}
                  <span className="text-xs text-gray-400 block mt-1">
                    {t.sortedByGain}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[300px] w-full">
                  <div className="space-y-2 pr-4">
                    {selectedCurrencies.map((currency) => {
                      const isCurrentAutoCompare = isAutoComparing && 
                        currency === getAutoCompareCurrencies()[autoCompareIndex % getAutoCompareCurrencies().length];
                      
                      return (
                        <div 
                          key={currency} 
                          className={`flex items-center justify-between p-2 rounded-md ${
                            isCurrentAutoCompare 
                              ? 'bg-green-900/50 border-2 border-green-500' 
                              : 'bg-chart-muted'
                          }`}
                        >
                          <span className={`font-medium text-white ${
                            isCurrentAutoCompare ? 'font-bold' : ''
                          }`}>
                            {currency}
                            {isCurrentAutoCompare && (
                              <span className="ml-2 text-xs text-green-400">
                                {t.currentCompare}
                              </span>
                            )}
                          </span>
                          <Button
                            onClick={() => removeCurrency(currency)}
                            variant="ghost"
                            size="sm"
                            className="btn-3d-ghost text-white hover:bg-chart-hover"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          )}

          {/* Feature Navigation Section */}
          <Card className="bg-chart-card border-chart-border">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-white">
                <TrendingUp className="w-5 h-5 text-blue-400" />
                {t.featureNav}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button 
                onClick={() => setShowInvestmentPage(true)}
                className="w-full btn-3d bg-blue-600 hover:bg-blue-700 text-white"
              >
                <Target className="w-4 h-4 mr-2" />
                {t.investment}
              </Button>
              <Button 
                onClick={() => setShowGainRankingPage(true)}
                className="w-full btn-3d bg-blue-600 hover:bg-blue-700 text-white"
              >
                <Trophy className="w-4 h-4 mr-2" />
                {t.gainRanking}
              </Button>
              <Button 
                onClick={() => setShowPeriodMaxGainRankingPage(true)}
                className="w-full btn-3d bg-blue-600 hover:bg-blue-700 text-white"
              >
                <TrendingDown className="w-4 h-4 mr-2" />
                {t.periodRanking}
              </Button>
              <Button 
                onClick={() => setShowTodayGainRankingPage(true)}
                className="w-full btn-3d bg-blue-600 hover:bg-blue-700 text-white"
              >
                <TrendingUp className="w-4 h-4 mr-2" />
                {t.todayGainRanking}
              </Button>
              <Button 
                onClick={() => setShowSevenDayGainRankingPage(true)}
                className="w-full btn-3d bg-blue-600 hover:bg-blue-700 text-white"
              >
                <TrendingUp className="w-4 h-4 mr-2" />
                {t.sevenDayGainRanking}
              </Button>
              <Button 
                onClick={() => setShowMarketCapRankingPage(true)}
                className="w-full btn-3d bg-blue-600 hover:bg-blue-700 text-white"
              >
                <DollarSign className="w-4 h-4 mr-2" />
                {t.marketCapRanking}
              </Button>
              <Button 
                onClick={() => setShowStockMarketCapRankingPage(true)}
                className="w-full btn-3d bg-blue-600 hover:bg-blue-700 text-white"
              >
                <DollarSign className="w-4 h-4 mr-2" />
                {t.stockMarketCapRanking}
              </Button>
              <Button 
                onClick={() => setShowSelfSelectedListPage(true)}
                className="w-full btn-3d bg-blue-600 hover:bg-blue-700 text-white"
              >
                <Star className="w-4 h-4 mr-2" />
                {t.selfSelectedList}
              </Button>
            </CardContent>
          </Card>

          {/* Fixed Period Ranking Section */}
          <Card className="bg-chart-card border-chart-border">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-white">
                <Calendar className="w-5 h-5 text-blue-400" />
                {t.fixedPeriodRanking}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button 
                onClick={handleFixedPeriod20200312To20221219}
                className="w-full btn-3d bg-blue-600 hover:bg-blue-700 text-white"
              >
                <Calendar className="w-4 h-4 mr-2" />
                20200312-20221219 {language === 'zh' ? '周期内排行榜' : 'Period Ranking'}
              </Button>
              <Button 
                onClick={handleFixedPeriod20221219To20250408}
                className="w-full btn-3d bg-blue-600 hover:bg-blue-700 text-white"
              >
                <Calendar className="w-4 h-4 mr-2" />
                20221219-20250408 {language === 'zh' ? '周期内排行榜' : 'Period Ranking'}
              </Button>
              <Button 
                onClick={handleFixedPeriod20250408To20251231}
                className="w-full btn-3d bg-blue-600 hover:bg-blue-700 text-white"
              >
                <Calendar className="w-4 h-4 mr-2" />
                20250408-20251231 {language === 'zh' ? '周期内排行榜' : 'Period Ranking'}
              </Button>
              <Button 
                onClick={handleFixedPeriod20251231ToToday}
                className="w-full btn-3d bg-blue-600 hover:bg-blue-700 text-white"
              >
                <Calendar className="w-4 h-4 mr-2" />
                20251231-{language === 'zh' ? '今天' : 'Today'} {language === 'zh' ? '周期内排行榜' : 'Period Ranking'}
              </Button>
            </CardContent>
          </Card>
        </div>
      </main>

      {/* Donation Section */}
      <DonationSection />
    </div>
  );
}
