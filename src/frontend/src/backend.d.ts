import type { Principal } from "@icp-sdk/core/principal";
export interface Some<T> {
    __kind__: "Some";
    value: T;
}
export interface None {
    __kind__: "None";
}
export type Option<T> = Some<T> | None;
export interface UserProfile {
    name: string;
}
export interface CoinInfo {
    circulatingSupply: bigint;
    totalSupply: bigint;
}
export enum UserRole {
    admin = "admin",
    user = "user",
    guest = "guest"
}
export interface backendInterface {
    addSelfSelected(coinName: string): Promise<void>;
    assignCallerUserRole(user: Principal, role: UserRole): Promise<void>;
    deleteCurrencyData(currency: string): Promise<boolean>;
    getAllCoinSupplies(): Promise<Array<[string, CoinInfo]>>;
    getAllData(): Promise<Array<[string, Array<[bigint, bigint]>]>>;
    getAllUsers(): Promise<Array<[Principal, Array<string>]>>;
    getCallerUserProfile(): Promise<UserProfile | null>;
    getCallerUserRole(): Promise<UserRole>;
    getCoinSupply(coinName: string): Promise<CoinInfo | null>;
    getCurrencyAllPrices(currency: string): Promise<Array<[bigint, bigint]>>;
    getCurrencyData(currency: string): Promise<Array<[bigint, bigint]>>;
    getKLineData(currency: string, startDate: bigint, endDate: bigint): Promise<Array<[bigint, bigint]>>;
    getSelfSelected(): Promise<Array<string>>;
    getStoredCurrencies(): Promise<Array<[string, Array<[bigint, bigint]>]>>;
    getUserProfile(user: Principal): Promise<UserProfile | null>;
    getUserSelfSelected(user: Principal): Promise<Array<string>>;
    initializeAccessControl(): Promise<void>;
    isCallerAdmin(): Promise<boolean>;
    removeSelfSelected(coinName: string): Promise<void>;
    saveCallerUserProfile(profile: UserProfile): Promise<void>;
    setValueByCoinName(coinName: string, totalSupply: bigint, circulatingSupply: bigint): Promise<void>;
    storeCurrencyData(currency: string, data: Array<[bigint, bigint, bigint]>): Promise<void>;
    storeKLineData(currency: string, data: Array<[bigint, bigint]>): Promise<void>;
}
