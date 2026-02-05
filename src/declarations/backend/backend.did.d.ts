import type { Principal } from '@dfinity/principal';
import type { ActorMethod } from '@dfinity/agent';
import type { IDL } from '@dfinity/candid';

export interface DailyInvestment {
  'cumulativeCoins' : number,
  'date' : bigint,
  'coinsPurchased' : number,
  'closePrice' : number,
}
export interface InvestmentStats {
  'totalInvested' : number,
  'annualizedReturnRate' : number,
  'currentValue' : number,
  'dailyInvestments' : Array<DailyInvestment>,
  'returnRate' : number,
}
export interface KLineData { 'close' : bigint }
export interface _SERVICE {
  'deleteCurrencyData' : ActorMethod<[string], boolean>,
  'getAllInvestmentStats' : ActorMethod<[], Array<[string, InvestmentStats]>>,
  'getAllInvestmentStatsFrom20221219' : ActorMethod<
    [],
    Array<[string, InvestmentStats]>
  >,
  'getCurrencyData' : ActorMethod<[string], Array<[bigint, KLineData]>>,
  'getCurrentTimestamp' : ActorMethod<[], bigint>,
  'getInvestmentStats' : ActorMethod<[string], InvestmentStats>,
  'getInvestmentStatsFrom20221219' : ActorMethod<[string], InvestmentStats>,
  'getKLineData' : ActorMethod<
    [string, bigint, bigint],
    Array<[bigint, KLineData]>
  >,
  'getStoredCurrencies' : ActorMethod<
    [],
    Array<[string, Array<[bigint, KLineData]>]>
  >,
  'storeKLineData' : ActorMethod<
    [string, Array<[bigint, KLineData]>],
    undefined
  >,
}
export declare const idlFactory: IDL.InterfaceFactory;
export declare const init: (args: { IDL: typeof IDL }) => IDL.Type[];
