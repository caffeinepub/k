import OrderedMap "mo:base/OrderedMap";
import Text "mo:base/Text";
import Nat "mo:base/Nat";
import Nat64 "mo:base/Nat64";
import Iter "mo:base/Iter";
import Array "mo:base/Array";
import List "mo:base/List";
import Principal "mo:base/Principal";
import AccessControl "authorization/access-control";
import Debug "mo:base/Debug";




actor CurrencyKLineStorage {
  transient let textMap = OrderedMap.Make<Text>(Text.compare);
  transient let natMap = OrderedMap.Make<Nat>(Nat.compare);
  transient let principalMap = OrderedMap.Make<Principal>(Principal.compare);

  type CoinInfo = {
    totalSupply : Nat;
    circulatingSupply : Nat;
  };

  type UserCoinList = List.List<Text>;

  type UserProfile = {
    name : Text;
  };

  var priceStorage : OrderedMap.Map<Text, OrderedMap.Map<Nat, Nat>> = textMap.empty();
  var coinSupplyStorage : OrderedMap.Map<Text, CoinInfo> = textMap.empty();
  var selfSelectedMap_principal : OrderedMap.Map<Principal, UserCoinList> = principalMap.empty();
  var userProfiles = principalMap.empty<UserProfile>();

  // Initialize the access control state
  let accessControlState = AccessControl.initState();

  // Authentication and authorization functions
  public shared ({ caller }) func initializeAccessControl() : async () {
    AccessControl.initialize(accessControlState, caller);
  };

  public query ({ caller }) func getCallerUserRole() : async AccessControl.UserRole {
    AccessControl.getUserRole(accessControlState, caller);
  };

  public shared ({ caller }) func assignCallerUserRole(user : Principal, role : AccessControl.UserRole) : async () {
    AccessControl.assignRole(accessControlState, caller, user, role);
  };

  public query ({ caller }) func isCallerAdmin() : async Bool {
    AccessControl.isAdmin(accessControlState, caller);
  };

  public query ({ caller }) func getCallerUserProfile() : async ?UserProfile {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Debug.trap("Unauthorized: Only users can access profiles");
    };
    principalMap.get(userProfiles, caller);
  };

  public query ({ caller }) func getUserProfile(user : Principal) : async ?UserProfile {
    if (caller != user and not AccessControl.isAdmin(accessControlState, caller)) {
      Debug.trap("Unauthorized: Can only view your own profile");
    };
    principalMap.get(userProfiles, user);
  };

  public shared ({ caller }) func saveCallerUserProfile(profile : UserProfile) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Debug.trap("Unauthorized: Only users can save profiles");
    };
    userProfiles := principalMap.put(userProfiles, caller, profile);
  };

  // Data storage functions - require user permission
  public shared ({ caller }) func storeCurrencyData(currency : Text, data : [(Nat64, Nat64, Nat64)]) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Debug.trap("Unauthorized: Only users can store currency data");
    };
    let convertedData = Array.map<(Nat64, Nat64, Nat64), (Nat, Nat)>(
      data,
      func(x) {
        let numerator : Nat = Nat64.toNat(x.1);
        let denominator : Nat = Nat64.toNat(x.2);
        let dividedValue = if (denominator == 0) 0 else numerator / denominator;
        (Nat64.toNat(x.0), dividedValue);
      },
    );
    await storeKLineData(currency, convertedData);
  };

  public shared ({ caller }) func storeKLineData(currency : Text, data : [(Nat, Nat)]) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Debug.trap("Unauthorized: Only users can store K-line data");
    };
    let existingData = switch (textMap.get(priceStorage, currency)) {
      case (?d) d;
      case null natMap.empty();
    };

    let newData = natMap.fromIter<Nat>(Iter.fromArray(data));

    var mergedData = existingData;
    for ((date, close) in natMap.entries(newData)) {
      mergedData := natMap.put(mergedData, date, close);
    };

    priceStorage := textMap.put(priceStorage, currency, mergedData);
  };

  // Delete function - admin only
  public shared ({ caller }) func deleteCurrencyData(currency : Text) : async Bool {
    if (not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
      Debug.trap("Unauthorized: Only admins can delete currency data");
    };
    let (newStorage, removedValue) = textMap.remove(priceStorage, currency);
    priceStorage := newStorage;
    switch (removedValue) {
      case (?_) true;
      case null false;
    };
  };

  // Public query functions - no authentication required for read-only access
  public query func getCurrencyData(currency : Text) : async [(Nat, Nat)] {
    switch (textMap.get(priceStorage, currency)) {
      case (?data) Iter.toArray(natMap.entries(data));
      case null [];
    };
  };

  public query func getKLineData(currency : Text, startDate : Nat, endDate : Nat) : async [(Nat, Nat)] {
    switch (textMap.get(priceStorage, currency)) {
      case (?data) {
        let filteredEntries = Iter.filter<(Nat, Nat)>(
          natMap.entries(data),
          func((date, _close)) { date >= startDate and date <= endDate },
        );
        Iter.toArray(filteredEntries);
      };
      case null [];
    };
  };

  public query func getAllData() : async [(Text, [(Nat, Nat)])] {
    let entries = textMap.entries(priceStorage);
    Iter.toArray(
      Iter.map<(Text, OrderedMap.Map<Nat, Nat>), (Text, [(Nat, Nat)])>(
        entries,
        func((currency, data)) { (currency, Iter.toArray(natMap.entries(data))) },
      )
    );
  };

  public query func getStoredCurrencies() : async [(Text, [(Nat, Nat)])] {
    let entries = textMap.entries(priceStorage);
    Iter.toArray(
      Iter.map<(Text, OrderedMap.Map<Nat, Nat>), (Text, [(Nat, Nat)])>(
        entries,
        func((currency, data)) { (currency, Iter.toArray(natMap.entries(data))) },
      )
    );
  };

  public query func getCurrencyAllPrices(currency : Text) : async [(Nat, Nat)] {
    switch (textMap.get(priceStorage, currency)) {
      case (?data) Iter.toArray(natMap.entries(data));
      case null [];
    };
  };

  // Coin supply functions - require user permission to modify
  public shared ({ caller }) func setValueByCoinName(coinName : Text, totalSupply : Nat, circulatingSupply : Nat) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Debug.trap("Unauthorized: Only users can set coin supply data");
    };
    let coinInfo : CoinInfo = {
      totalSupply;
      circulatingSupply;
    };
    coinSupplyStorage := textMap.put(coinSupplyStorage, coinName, coinInfo);
  };

  public query func getCoinSupply(coinName : Text) : async ?CoinInfo {
    textMap.get(coinSupplyStorage, coinName);
  };

  public query func getAllCoinSupplies() : async [(Text, CoinInfo)] {
    let entries = textMap.entries(coinSupplyStorage);
    Iter.toArray(entries);
  };

  // Admin-only function to view all users
  public query ({ caller }) func getAllUsers() : async [(Principal, [Text])] {
    if (not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
      Debug.trap("Unauthorized: Only admins can view all users");
    };
    var resultList = List.nil<(Principal, [Text])>();

    for ((principalId, coinList) in principalMap.entries(selfSelectedMap_principal)) {
      let coinArray = List.toArray(coinList);
      resultList := List.push((principalId, coinArray), resultList);
    };

    List.toArray(resultList);
  };

  // User-specific functions - automatically use caller principal
  public shared ({ caller }) func addSelfSelected(coinName : Text) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Debug.trap("Unauthorized: Only users can manage their selections");
    };
    let existingList = switch (principalMap.get(selfSelectedMap_principal, caller)) {
      case (?list) list;
      case null List.nil<Text>();
    };
    let updatedList = List.push(coinName, existingList);
    selfSelectedMap_principal := principalMap.put(selfSelectedMap_principal, caller, updatedList);
  };

  public shared ({ caller }) func removeSelfSelected(coinName : Text) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Debug.trap("Unauthorized: Only users can manage their selections");
    };
    switch (principalMap.get(selfSelectedMap_principal, caller)) {
      case (?list) {
        let filteredList = List.filter<Text>(
          list,
          func(item) { item != coinName },
        );
        selfSelectedMap_principal := principalMap.put(selfSelectedMap_principal, caller, filteredList);
      };
      case null {};
    };
  };

  public query ({ caller }) func getSelfSelected() : async [Text] {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Debug.trap("Unauthorized: Only users can view their selections");
    };
    switch (principalMap.get(selfSelectedMap_principal, caller)) {
      case (?list) List.toArray(list);
      case null [];
    };
  };

  // Public function to view other users' selections (read-only, no auth required)
  public query func getUserSelfSelected(user : Principal) : async [Text] {
    switch (principalMap.get(selfSelectedMap_principal, user)) {
      case (?list) List.toArray(list);
      case null [];
    };
  };
};

