/* ApolloQLabs Games — RISK: Options War Room
   Exact 42-Territory Classic RISK World Map Geometry, Adjacencies, Sea Lanes, Deck & Desks
   Coordinate space: 1600 x 900 cartographic world projection */
(function () {
  'use strict';

  var MAP_W = 1600;
  var MAP_H = 900;

  var CONTINENTS = [
    {
      id: 'na', name: 'North America', subtitle: 'Wall Street & CBOE', bonus: 5,
      tint: '#d9b56c', stroke: '#f0c96e', labelPos: [255, 118]
    },
    {
      id: 'sa', name: 'South America', subtitle: 'Commodities & FX', bonus: 2,
      tint: '#cf7e66', stroke: '#e8987e', labelPos: [425, 765]
    },
    {
      id: 'eu', name: 'Europe', subtitle: 'London & Eurex', bonus: 5,
      tint: '#6e97c2', stroke: '#93bce6', labelPos: [790, 112]
    },
    {
      id: 'af', name: 'Africa', subtitle: 'Emerging Markets', bonus: 3,
      tint: '#c99752', stroke: '#e4b36d', labelPos: [728, 742]
    },
    {
      id: 'as', name: 'Asia', subtitle: 'Tokyo & Asia-Pac', bonus: 7,
      tint: '#6ca379', stroke: '#8ec79c', labelPos: [1225, 110]
    },
    {
      id: 'au', name: 'Australia', subtitle: 'Pacific Desk', bonus: 2,
      tint: '#a6759a', stroke: '#c796bb', labelPos: [1370, 818]
    }
  ];

  // Classic 6 Risk Army Colors skinned as Rival Options Desks
  var DESKS = [
    { id: 'red',    name: 'Apex Capital',     colorName: 'Red',    fill: '#dc2626', fillSoft: 'rgba(220,38,38,0.62)',   light: '#fca5a5', dark: '#7f1d1d', text: '#ffffff', emblem: '▲' },
    { id: 'blue',   name: 'Gamma Desk',       colorName: 'Blue',   fill: '#2563eb', fillSoft: 'rgba(37,99,235,0.62)',   light: '#93c5fd', dark: '#1e3a8a', text: '#ffffff', emblem: '◆' },
    { id: 'green',  name: 'Theta Fund',       colorName: 'Green',  fill: '#16a34a', fillSoft: 'rgba(22,163,74,0.62)',   light: '#86efac', dark: '#14532d', text: '#ffffff', emblem: '●' },
    { id: 'yellow', name: 'Vega Syndicate',   colorName: 'Yellow', fill: '#eab308', fillSoft: 'rgba(234,179,8,0.66)',   light: '#fef08a', dark: '#713f12', text: '#111827', emblem: '★' },
    { id: 'black',  name: 'Delta Prime',      colorName: 'Black',  fill: '#1e293b', fillSoft: 'rgba(15,23,42,0.78)',    light: '#cbd5e1', dark: '#020617', text: '#f0b93a', emblem: '■' },
    { id: 'purple', name: 'Volatility House', colorName: 'Purple', fill: '#9333ea', fillSoft: 'rgba(147,51,234,0.62)',  light: '#d8b4fe', dark: '#581c87', text: '#ffffff', emblem: '❖' }
  ];

  // Piece types: 1 = Contract (Infantry), 5 = Spread (Cavalry), 10 = Whale (Artillery)
  var PIECE_TYPES = {
    contract: { id: 'contract', label: 'Contract', plural: 'Contracts', value: 1,  classic: 'Infantry' },
    spread:   { id: 'spread',   label: 'Spread',   plural: 'Spreads',   value: 5,  classic: 'Cavalry' },
    whale:    { id: 'whale',    label: 'Whale',    plural: 'Whales',    value: 10, classic: 'Artillery' },
    wild:     { id: 'wild',     label: 'Black Swan Wild', plural: 'Wilds', value: 0, classic: 'Wild' }
  };

  // Exact 42 Classic Risk Territories with interlocking recognizable cartographic polygons
  var TERRITORIES = [
    // ===== NORTH AMERICA (9) =====
    {
      id: 'alaska', name: 'Alaska', continent: 'na', cx: 112, cy: 196,
      poly: [[46,184],[74,154],[136,144],[164,154],[164,234],[126,246],[92,238],[56,220]],
      adj: ['northwest_territory', 'alberta', 'kamchatka']
    },
    {
      id: 'northwest_territory', name: 'Northwest Territory', continent: 'na', cx: 250, cy: 190,
      poly: [[164,154],[228,144],[306,150],[342,172],[334,226],[262,234],[164,234]],
      adj: ['alaska', 'alberta', 'ontario', 'greenland']
    },
    {
      id: 'greenland', name: 'Greenland', continent: 'na', cx: 518, cy: 146,
      poly: [[432,126],[486,88],[566,86],[604,116],[586,178],[536,214],[478,204],[444,166]],
      adj: ['northwest_territory', 'ontario', 'quebec', 'iceland']
    },
    {
      id: 'alberta', name: 'Alberta', continent: 'na', cx: 218, cy: 274,
      poly: [[148,234],[262,234],[272,312],[168,314],[144,274]],
      adj: ['alaska', 'northwest_territory', 'ontario', 'western_united_states']
    },
    {
      id: 'ontario', name: 'Ontario', continent: 'na', cx: 318, cy: 278,
      poly: [[262,234],[334,226],[368,242],[364,316],[272,312]],
      adj: ['northwest_territory', 'alberta', 'greenland', 'quebec', 'western_united_states', 'eastern_united_states']
    },
    {
      id: 'quebec', name: 'Quebec', continent: 'na', cx: 416, cy: 280,
      poly: [[368,242],[422,228],[468,252],[460,308],[416,322],[364,316]],
      adj: ['ontario', 'greenland', 'eastern_united_states']
    },
    {
      id: 'western_united_states', name: 'Western United States', continent: 'na', cx: 222, cy: 362,
      poly: [[168,314],[272,312],[288,354],[276,412],[204,408],[162,372]],
      adj: ['alberta', 'ontario', 'eastern_united_states', 'central_america']
    },
    {
      id: 'eastern_united_states', name: 'Eastern United States', continent: 'na', cx: 344, cy: 364,
      poly: [[272,312],[364,316],[416,322],[414,364],[372,416],[316,422],[276,412],[288,354]],
      adj: ['ontario', 'quebec', 'western_united_states', 'central_america']
    },
    {
      id: 'central_america', name: 'Central America', continent: 'na', cx: 278, cy: 458,
      poly: [[204,408],[276,412],[316,422],[334,474],[356,502],[318,512],[264,484],[224,446]],
      adj: ['western_united_states', 'eastern_united_states', 'venezuela']
    },

    // ===== SOUTH AMERICA (4) =====
    {
      id: 'venezuela', name: 'Venezuela', continent: 'sa', cx: 398, cy: 528,
      poly: [[346,506],[408,494],[464,518],[448,562],[364,562],[342,534]],
      adj: ['central_america', 'peru', 'brazil']
    },
    {
      id: 'peru', name: 'Peru', continent: 'sa', cx: 392, cy: 618,
      poly: [[364,562],[432,562],[448,622],[422,672],[374,648],[352,598]],
      adj: ['venezuela', 'brazil', 'argentina']
    },
    {
      id: 'brazil', name: 'Brazil', continent: 'sa', cx: 486, cy: 608,
      poly: [[448,562],[464,518],[526,544],[558,588],[536,654],[478,682],[422,672],[448,622],[432,562]],
      adj: ['venezuela', 'peru', 'argentina', 'north_africa']
    },
    {
      id: 'argentina', name: 'Argentina', continent: 'sa', cx: 444, cy: 734,
      poly: [[374,648],[422,672],[478,682],[482,732],[452,796],[424,812],[404,760],[392,702]],
      adj: ['peru', 'brazil']
    },

    // ===== EUROPE (7) =====
    {
      id: 'iceland', name: 'Iceland', continent: 'eu', cx: 644, cy: 190,
      poly: [[610,174],[654,164],[680,184],[668,210],[624,212]],
      adj: ['greenland', 'great_britain', 'scandinavia']
    },
    {
      id: 'great_britain', name: 'Great Britain', continent: 'eu', cx: 668, cy: 276,
      poly: [[644,244],[680,238],[696,274],[688,308],[652,310],[638,282]],
      adj: ['iceland', 'scandinavia', 'northern_europe', 'western_europe']
    },
    {
      id: 'scandinavia', name: 'Scandinavia', continent: 'eu', cx: 786, cy: 196,
      poly: [[732,196],[766,144],[832,134],[854,168],[832,232],[794,246],[748,240]],
      adj: ['iceland', 'great_britain', 'northern_europe', 'ukraine']
    },
    {
      id: 'northern_europe', name: 'Northern Europe', continent: 'eu', cx: 778, cy: 294,
      poly: [[726,262],[794,246],[836,266],[832,324],[752,332],[722,306]],
      adj: ['great_britain', 'scandinavia', 'ukraine', 'southern_europe', 'western_europe']
    },
    {
      id: 'western_europe', name: 'Western Europe', continent: 'eu', cx: 702, cy: 364,
      poly: [[664,332],[722,306],[752,332],[754,384],[712,412],[658,402],[654,364]],
      adj: ['great_britain', 'northern_europe', 'southern_europe', 'north_africa']
    },
    {
      id: 'southern_europe', name: 'Southern Europe', continent: 'eu', cx: 806, cy: 374,
      poly: [[752,332],[832,324],[868,354],[856,408],[804,418],[754,384]],
      adj: ['western_europe', 'northern_europe', 'ukraine', 'middle_east', 'egypt', 'north_africa']
    },
    {
      id: 'ukraine', name: 'Ukraine', continent: 'eu', cx: 902, cy: 266,
      poly: [[854,168],[928,166],[964,218],[952,314],[912,358],[868,354],[832,324],[836,266],[832,232]],
      adj: ['scandinavia', 'northern_europe', 'southern_europe', 'ural', 'afghanistan', 'middle_east']
    },

    // ===== AFRICA (6) =====
    {
      id: 'north_africa', name: 'North Africa', continent: 'af', cx: 718, cy: 504,
      poly: [[642,454],[714,434],[782,456],[794,528],[752,572],[678,566],[636,522]],
      adj: ['brazil', 'western_europe', 'southern_europe', 'egypt', 'east_africa', 'congo']
    },
    {
      id: 'egypt', name: 'Egypt', continent: 'af', cx: 836, cy: 484,
      poly: [[782,456],[868,448],[886,512],[854,536],[794,528]],
      adj: ['southern_europe', 'north_africa', 'east_africa', 'middle_east']
    },
    {
      id: 'east_africa', name: 'East Africa', continent: 'af', cx: 868, cy: 584,
      poly: [[794,528],[854,536],[886,512],[928,554],[914,638],[858,664],[822,632],[814,578]],
      adj: ['north_africa', 'egypt', 'middle_east', 'congo', 'south_africa', 'madagascar']
    },
    {
      id: 'congo', name: 'Congo', continent: 'af', cx: 786, cy: 618,
      poly: [[752,572],[794,528],[814,578],[822,632],[804,672],[754,662],[742,612]],
      adj: ['north_africa', 'east_africa', 'south_africa']
    },
    {
      id: 'south_africa', name: 'South Africa', continent: 'af', cx: 824, cy: 730,
      poly: [[754,662],[804,672],[822,632],[858,664],[884,718],[852,786],[796,784],[762,728]],
      adj: ['congo', 'east_africa', 'madagascar']
    },
    {
      id: 'madagascar', name: 'Madagascar', continent: 'af', cx: 944, cy: 724,
      poly: [[934,676],[962,684],[958,764],[928,762],[924,714]],
      adj: ['east_africa', 'south_africa']
    },

    // ===== ASIA (12) =====
    {
      id: 'ural', name: 'Ural', continent: 'as', cx: 1024, cy: 228,
      poly: [[964,218],[998,154],[1066,154],[1074,244],[1052,298],[984,306],[952,314]],
      adj: ['ukraine', 'siberia', 'afghanistan', 'china']
    },
    {
      id: 'siberia', name: 'Siberia', continent: 'as', cx: 1122, cy: 204,
      poly: [[1066,154],[1164,138],[1196,174],[1174,262],[1124,296],[1074,244]],
      adj: ['ural', 'yakutsk', 'irkutsk', 'mongolia', 'china']
    },
    {
      id: 'yakutsk', name: 'Yakutsk', continent: 'as', cx: 1244, cy: 174,
      poly: [[1164,138],[1272,130],[1318,162],[1298,224],[1218,226],[1196,174]],
      adj: ['siberia', 'kamchatka', 'irkutsk']
    },
    {
      id: 'kamchatka', name: 'Kamchatka', continent: 'as', cx: 1384, cy: 194,
      poly: [[1318,162],[1418,148],[1472,178],[1454,248],[1394,274],[1338,248],[1298,224]],
      adj: ['yakutsk', 'irkutsk', 'mongolia', 'japan', 'alaska']
    },
    {
      id: 'irkutsk', name: 'Irkutsk', continent: 'as', cx: 1244, cy: 266,
      poly: [[1174,262],[1218,226],[1298,224],[1338,248],[1314,302],[1212,306]],
      adj: ['siberia', 'yakutsk', 'kamchatka', 'mongolia']
    },
    {
      id: 'mongolia', name: 'Mongolia', continent: 'as', cx: 1266, cy: 344,
      poly: [[1174,262],[1212,306],[1314,302],[1362,324],[1354,378],[1268,386],[1196,356],[1156,314]],
      adj: ['siberia', 'irkutsk', 'kamchatka', 'japan', 'china']
    },
    {
      id: 'japan', name: 'Japan', continent: 'as', cx: 1456, cy: 356,
      poly: [[1442,304],[1476,316],[1482,366],[1454,408],[1428,392],[1438,348]],
      adj: ['kamchatka', 'mongolia']
    },
    {
      id: 'afghanistan', name: 'Afghanistan', continent: 'as', cx: 1028, cy: 362,
      poly: [[952,314],[984,306],[1052,298],[1086,336],[1082,412],[1006,422],[956,386]],
      adj: ['ukraine', 'ural', 'china', 'india', 'middle_east']
    },
    {
      id: 'china', name: 'China', continent: 'as', cx: 1222, cy: 424,
      poly: [[1052,298],[1074,244],[1124,296],[1156,314],[1196,356],[1268,386],[1354,378],[1352,448],[1286,496],[1202,486],[1138,448],[1082,412],[1086,336]],
      adj: ['ural', 'siberia', 'mongolia', 'afghanistan', 'india', 'siam']
    },
    {
      id: 'middle_east', name: 'Middle East', continent: 'as', cx: 952, cy: 462,
      poly: [[868,354],[912,358],[956,386],[1006,422],[1026,482],[978,546],[914,524],[886,464],[868,448],[856,408]],
      adj: ['southern_europe', 'ukraine', 'afghanistan', 'india', 'egypt', 'east_africa']
    },
    {
      id: 'india', name: 'India', continent: 'as', cx: 1114, cy: 504,
      poly: [[1006,422],[1082,412],[1138,448],[1176,488],[1142,572],[1098,596],[1054,538],[1026,482]],
      adj: ['middle_east', 'afghanistan', 'china', 'siam']
    },
    {
      id: 'siam', name: 'Siam', continent: 'as', cx: 1236, cy: 544,
      poly: [[1138,448],[1202,486],[1286,496],[1294,554],[1254,606],[1204,588],[1176,488]],
      adj: ['india', 'china', 'indonesia']
    },

    // ===== AUSTRALIA (4) =====
    {
      id: 'indonesia', name: 'Indonesia', continent: 'au', cx: 1272, cy: 662,
      poly: [[1208,638],[1286,626],[1332,658],[1304,692],[1228,686]],
      adj: ['siam', 'new_guinea', 'western_australia']
    },
    {
      id: 'new_guinea', name: 'New Guinea', continent: 'au', cx: 1412, cy: 646,
      poly: [[1358,626],[1438,618],[1472,652],[1446,676],[1372,668]],
      adj: ['indonesia', 'western_australia', 'eastern_australia']
    },
    {
      id: 'western_australia', name: 'Western Australia', continent: 'au', cx: 1326, cy: 760,
      poly: [[1264,728],[1334,704],[1378,718],[1376,812],[1314,824],[1262,790]],
      adj: ['indonesia', 'new_guinea', 'eastern_australia']
    },
    {
      id: 'eastern_australia', name: 'Eastern Australia', continent: 'au', cx: 1438, cy: 758,
      poly: [[1378,718],[1458,704],[1504,748],[1482,818],[1416,832],[1376,812]],
      adj: ['new_guinea', 'western_australia']
    }
  ];

  // Classic dashed sea-lane connections across oceans
  var SEA_LANES = [
    { a: 'alaska', b: 'kamchatka', wrap: true },
    { a: 'northwest_territory', b: 'greenland' },
    { a: 'ontario', b: 'greenland' },
    { a: 'quebec', b: 'greenland' },
    { a: 'greenland', b: 'iceland' },
    { a: 'iceland', b: 'great_britain' },
    { a: 'iceland', b: 'scandinavia' },
    { a: 'great_britain', b: 'scandinavia' },
    { a: 'great_britain', b: 'northern_europe' },
    { a: 'great_britain', b: 'western_europe' },
    { a: 'brazil', b: 'north_africa' },
    { a: 'western_europe', b: 'north_africa' },
    { a: 'southern_europe', b: 'north_africa' },
    { a: 'southern_europe', b: 'egypt' },
    { a: 'east_africa', b: 'middle_east' },
    { a: 'east_africa', b: 'madagascar' },
    { a: 'south_africa', b: 'madagascar' },
    { a: 'kamchatka', b: 'japan' },
    { a: 'mongolia', b: 'japan' },
    { a: 'siam', b: 'indonesia' },
    { a: 'indonesia', b: 'new_guinea' },
    { a: 'indonesia', b: 'western_australia' },
    { a: 'new_guinea', b: 'western_australia' },
    { a: 'new_guinea', b: 'eastern_australia' }
  ];

  // Lookup maps
  var BY_ID = {};
  var CONT_BY_ID = {};
  var CONT_TERRITORIES = {};
  CONTINENTS.forEach(function (c) {
    CONT_BY_ID[c.id] = c;
    CONT_TERRITORIES[c.id] = [];
  });
  TERRITORIES.forEach(function (t) {
    BY_ID[t.id] = t;
    CONT_TERRITORIES[t.continent].push(t.id);
  });

  // Classic Risk Card trade-in ladder: 4, 6, 8, 10, 12, 15, 20, 25, 30...
  function getTradeInValue(tradeIndex) {
    var ladder = [4, 6, 8, 10, 12, 15];
    if (tradeIndex < ladder.length) return ladder[tradeIndex];
    return 15 + (tradeIndex - 5) * 5;
  }

  // Create shuffled 44-card classic Risk deck (14 Contract, 14 Spread, 14 Whale + 2 Black Swan Wild)
  function createDeck() {
    var types = ['contract', 'spread', 'whale'];
    var deck = TERRITORIES.map(function (t, i) {
      return {
        id: 'card_' + t.id,
        territoryId: t.id,
        territoryName: t.name,
        continent: t.continent,
        type: types[i % 3]
      };
    });
    deck.push({ id: 'card_wild_1', territoryId: null, territoryName: 'Black Swan Wild', continent: null, type: 'wild' });
    deck.push({ id: 'card_wild_2', territoryId: null, territoryName: 'Black Swan Wild', continent: null, type: 'wild' });
    // Fisher-Yates shuffle
    for (var i = deck.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = deck[i]; deck[i] = deck[j]; deck[j] = tmp;
    }
    return deck;
  }

  // Validate a 3-card set (3 of same type, 1 of each type, or using Black Swan Wilds)
  function isValidCardSet(cards) {
    if (!cards || cards.length !== 3) return false;
    var wilds = 0;
    var nonWild = [];
    for (var i = 0; i < 3; i++) {
      if (cards[i].type === 'wild') wilds++;
      else nonWild.push(cards[i].type);
    }
    if (wilds >= 2) return true;
    if (wilds === 1) return true; // Any 2 non-wilds + 1 wild makes either 3-of-a-kind or 1-of-each!
    var a = nonWild[0], b = nonWild[1], c = nonWild[2];
    if (a === b && b === c) return true;
    if (a !== b && b !== c && a !== c) return true;
    return false;
  }

  // Find all valid 3-card index triples in a hand (preferring sets with owned-territory bonus)
  function findBestCardSet(hand, ownedMap) {
    if (!hand || hand.length < 3) return null;
    var best = null;
    var bestScore = -1;
    for (var i = 0; i < hand.length - 2; i++) {
      for (var j = i + 1; j < hand.length - 1; j++) {
        for (var k = j + 1; k < hand.length; k++) {
          var trio = [hand[i], hand[j], hand[k]];
          if (!isValidCardSet(trio)) continue;
          var sc = 0;
          if (ownedMap) {
            for (var m = 0; m < 3; m++) {
              if (trio[m].territoryId && ownedMap[trio[m].territoryId]) sc += 10;
            }
          }
          // Prefer saving wilds if another valid set exists
          var wildCount = trio.filter(function (c) { return c.type === 'wild'; }).length;
          sc -= wildCount * 3;
          if (sc > bestScore) {
            bestScore = sc;
            best = [i, j, k];
          }
        }
      }
    }
    return best;
  }

  // Break an army count into classic 10 / 5 / 1 Options pieces
  function decomposePieces(count) {
    var n = Math.max(0, Math.floor(Number(count) || 0));
    var whales = Math.floor(n / 10);
    var rem = n % 10;
    var spreads = Math.floor(rem / 5);
    var contracts = rem % 5;
    return { total: n, whales: whales, spreads: spreads, contracts: contracts };
  }

  function formatPieces(count) {
    var p = decomposePieces(count);
    var parts = [];
    if (p.whales) parts.push(p.whales + ' ' + (p.whales === 1 ? 'Whale' : 'Whales'));
    if (p.spreads) parts.push(p.spreads + ' ' + (p.spreads === 1 ? 'Spread' : 'Spreads'));
    if (p.contracts || !parts.length) parts.push(p.contracts + ' ' + (p.contracts === 1 ? 'Contract' : 'Contracts'));
    return parts.join(', ');
  }

  // Point-in-polygon hit test
  function pointInPoly(px, py, poly) {
    var inside = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var xi = poly[i][0], yi = poly[i][1];
      var xj = poly[j][0], yj = poly[j][1];
      var intersect = ((yi > py) !== (yj > py)) && (px < (xj - xi) * (py - yi) / ((yj - yi) || 1e-9) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function hitTestTerritory(px, py) {
    // First check badge proximity (generous click target for touch & desktop)
    var bestBadge = null, bestDist = 28 * 28;
    for (var i = 0; i < TERRITORIES.length; i++) {
      var t = TERRITORIES[i];
      var dx = px - t.cx, dy = py - t.cy;
      var d2 = dx * dx + dy * dy;
      if (d2 < bestDist) { bestDist = d2; bestBadge = t; }
    }
    if (bestBadge) return bestBadge;
    for (var k = 0; k < TERRITORIES.length; k++) {
      if (pointInPoly(px, py, TERRITORIES[k].poly)) return TERRITORIES[k];
    }
    return null;
  }

  // BFS connected owned territories for Fortify / Hedge phase
  function getConnectedOwned(startId, ownerId, stateById) {
    var visited = {};
    var queue = [startId];
    visited[startId] = true;
    var result = [];
    while (queue.length) {
      var cur = queue.shift();
      var t = BY_ID[cur];
      if (!t) continue;
      for (var i = 0; i < t.adj.length; i++) {
        var nb = t.adj[i];
        if (!visited[nb] && stateById[nb] && stateById[nb].owner === ownerId) {
          visited[nb] = true;
          result.push(nb);
          queue.push(nb);
        }
      }
    }
    return result;
  }

  var api = {
    MAP_W: MAP_W,
    MAP_H: MAP_H,
    CONTINENTS: CONTINENTS,
    CONT_BY_ID: CONT_BY_ID,
    CONT_TERRITORIES: CONT_TERRITORIES,
    DESKS: DESKS,
    PIECE_TYPES: PIECE_TYPES,
    TERRITORIES: TERRITORIES,
    BY_ID: BY_ID,
    SEA_LANES: SEA_LANES,
    getTradeInValue: getTradeInValue,
    createDeck: createDeck,
    isValidCardSet: isValidCardSet,
    findBestCardSet: findBestCardSet,
    decomposePieces: decomposePieces,
    formatPieces: formatPieces,
    pointInPoly: pointInPoly,
    hitTestTerritory: hitTestTerritory,
    getConnectedOwned: getConnectedOwned
  };

  if (typeof window !== 'undefined') window.AQRiskMap = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
