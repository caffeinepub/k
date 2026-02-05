import OrderedMap "mo:base/OrderedMap";
import Text "mo:base/Text";
import List "mo:base/List";

module {
  public type CoinInfo = {
    totalSupply : Nat;
    circulatingSupply : Nat;
  };

  public type UserCoinList = List.List<Text>;

  public func setValueByCoinName(
    coinSupplyStorage : OrderedMap.Map<Text, CoinInfo>,
    coinName : Text,
    totalSupply : Nat,
    circulatingSupply : Nat,
  ) : OrderedMap.Map<Text, CoinInfo> {
    let textMap = OrderedMap.Make<Text>(Text.compare);
    let coinInfo : CoinInfo = {
      totalSupply;
      circulatingSupply;
    };
    textMap.put(coinSupplyStorage, coinName, coinInfo);
  };

  public func getCoinSupply(
    coinSupplyStorage : OrderedMap.Map<Text, CoinInfo>,
    coinName : Text,
  ) : ?CoinInfo {
    let textMap = OrderedMap.Make<Text>(Text.compare);
    textMap.get(coinSupplyStorage, coinName);
  };

  public func addSelfSelected(
    selfSelectedMap : OrderedMap.Map<Text, UserCoinList>,
    principalId : Text,
    coinName : Text,
  ) : OrderedMap.Map<Text, UserCoinList> {
    let textMap = OrderedMap.Make<Text>(Text.compare);
    let existingList = switch (textMap.get(selfSelectedMap, principalId)) {
      case (?list) list;
      case null List.nil<Text>();
    };
    let updatedList = List.push(coinName, existingList);
    textMap.put(selfSelectedMap, principalId, updatedList);
  };

  public func removeSelfSelected(
    selfSelectedMap : OrderedMap.Map<Text, UserCoinList>,
    principalId : Text,
    coinName : Text,
  ) : OrderedMap.Map<Text, UserCoinList> {
    let textMap = OrderedMap.Make<Text>(Text.compare);
    switch (textMap.get(selfSelectedMap, principalId)) {
      case (?list) {
        let filteredList = List.filter<Text>(
          list,
          func(item) { item != coinName },
        );
        textMap.put(selfSelectedMap, principalId, filteredList);
      };
      case null selfSelectedMap;
    };
  };

  public func getSelfSelected(
    selfSelectedMap : OrderedMap.Map<Text, UserCoinList>,
    principalId : Text,
  ) : [Text] {
    let textMap = OrderedMap.Make<Text>(Text.compare);
    switch (textMap.get(selfSelectedMap, principalId)) {
      case (?list) List.toArray(list);
      case null [];
    };
  };
};

