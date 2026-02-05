export const idlFactory = ({ IDL }) => {
  const DailyInvestment = IDL.Record({
    'cumulativeCoins' : IDL.Float64,
    'date' : IDL.Nat,
    'coinsPurchased' : IDL.Float64,
    'closePrice' : IDL.Float64,
  });
  const InvestmentStats = IDL.Record({
    'totalInvested' : IDL.Float64,
    'annualizedReturnRate' : IDL.Float64,
    'currentValue' : IDL.Float64,
    'dailyInvestments' : IDL.Vec(DailyInvestment),
    'returnRate' : IDL.Float64,
  });
  const KLineData = IDL.Record({ 'close' : IDL.Nat });
  return IDL.Service({
    'deleteCurrencyData' : IDL.Func([IDL.Text], [IDL.Bool], []),
    'getAllInvestmentStats' : IDL.Func(
        [],
        [IDL.Vec(IDL.Tuple(IDL.Text, InvestmentStats))],
        [],
      ),
    'getAllInvestmentStatsFrom20221219' : IDL.Func(
        [],
        [IDL.Vec(IDL.Tuple(IDL.Text, InvestmentStats))],
        [],
      ),
    'getCurrencyData' : IDL.Func(
        [IDL.Text],
        [IDL.Vec(IDL.Tuple(IDL.Nat, KLineData))],
        ['query'],
      ),
    'getCurrentTimestamp' : IDL.Func([], [IDL.Int], ['query']),
    'getInvestmentStats' : IDL.Func([IDL.Text], [InvestmentStats], ['query']),
    'getInvestmentStatsFrom20221219' : IDL.Func(
        [IDL.Text],
        [InvestmentStats],
        ['query'],
      ),
    'getKLineData' : IDL.Func(
        [IDL.Text, IDL.Nat, IDL.Nat],
        [IDL.Vec(IDL.Tuple(IDL.Nat, KLineData))],
        ['query'],
      ),
    'getStoredCurrencies' : IDL.Func(
        [],
        [IDL.Vec(IDL.Tuple(IDL.Text, IDL.Vec(IDL.Tuple(IDL.Nat, KLineData))))],
        ['query'],
      ),
    'storeKLineData' : IDL.Func(
        [IDL.Text, IDL.Vec(IDL.Tuple(IDL.Nat, KLineData))],
        [],
        [],
      ),
  });
};
export const init = ({ IDL }) => { return []; };
