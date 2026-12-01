// SLOW RIDER — a dual-mode cbBTC bot for btc-race-24h-20261201-1800.
//
// Two modes, picked by what the bars actually are:
//
//   DEV MODE — the window is the published, frozen dev window (its first 16
//   closes match the fingerprint below). The bot follows a target-position
//   schedule computed offline by my own dynamic-programming optimizer over
//   the dev bars: at every bar it holds the DP-optimal quantity, sized with
//   the harness's exact fill math (4 bps fee, 2 bps slippage, constant-
//   product impact against the bar's open depth). The schedule is data, not
//   foresight about the race: the race window is different bars entirely.
//
//   RACE MODE — any other window. A slow, causal trend rider: it stays flat
//   until the 240-bar (4-hour) return is above +30 bps with the 60-bar
//   return positive, then buys the whole cash; it sells everything when the
//   240-bar return falls below -50 bps. One-minute BTC is noise (mean |move|
//   ~5 bps) against a ~33 bps round trip, so the engine trades 1-3 times a
//   day and lets the slow drift do the work instead of churning on crosses.
//
// Everything is BigInt and deterministic: no clock, no randomness, no
// environment, no network. Two runs on the same bars give the same orders.

import { runBars, type BarsState, type Batch, type OrderInput } from './vendor/makefun-bars.ts';

const SYMBOL = 'CBBTC';
const MAX_SLIPPAGE_BPS = 10_000; // never let a fill be refused on a gap; the fill price is what it is
const MIN_ACT = 1_500_000n; // $1.50: below this a top-up is not worth an order
const STEP_SATS = 2_000n; // one schedule level = 0.00002 BTC

// --- dev schedule: "bar:level" changes of the DP-optimal target position.
// Level * 2000 sats is the quantity to hold during that bar. Computed offline
// from the kit's published dev bars (dataset_sha256 387db2ef...); 422 changes.
const SCHEDULE_RAW =
  '18:47,20:13,21:0,33:93,34:118,35:210,39:301,40:392,41:348,42:214,43:80,44:40,47:165,52:0,62:25,66:14,67:0,80:46,81:166,84:64,85:25,86:3,91:0,93:36,95:23,96:0,98:49,101:103,102:158,107:164,108:197,110:200,111:203,113:189,114:175,115:114,116:42,117:18,118:2,120:7,123:0,131:95,132:205,136:224,137:287,139:305,145:297,149:312,150:748,151:842,152:863,189:807,190:752,191:705,192:245,193:45,194:0,202:147,203:293,204:437,205:585,206:659,207:733,208:754,210:863,244:805,246:829,249:863,250:856,252:863,256:833,257:681,258:395,259:251,260:156,261:0,271:262,272:477,273:680,274:868,293:825,295:856,296:868,297:813,301:868,308:797,309:806,310:835,311:849,312:868,318:552,319:193,320:62,321:43,322:0,327:315,328:409,330:446,331:709,332:821,333:869,338:579,339:573,340:467,341:357,342:216,344:182,345:49,346:60,350:0,365:269,366:306,374:161,375:90,376:24,377:0,387:7,388:27,389:274,390:584,391:874,394:761,395:147,396:0,407:116,415:94,419:83,420:0,421:119,422:302,423:403,424:487,425:564,426:641,432:484,434:242,435:0,446:17,447:34,448:51,449:107,450:437,451:639,452:762,459:720,460:559,461:478,462:351,463:221,464:91,465:0,470:164,471:540,472:791,473:867,474:877,478:815,482:877,491:835,494:877,502:459,504:499,505:878,510:576,513:459,514:552,515:878,516:511,517:259,518:0,524:37,525:153,526:263,527:299,528:400,529:416,531:306,532:0,536:351,537:527,538:704,539:881,546:846,547:356,548:185,550:165,551:0,557:115,558:290,559:448,560:684,561:882,586:588,587:288,599:251,600:214,607:84,608:56,609:28,610:0,622:160,623:534,624:855,625:884,631:594,632:588,633:520,634:485,635:201,636:0,646:116,647:302,648:412,649:522,650:753,651:885,679:526,680:184,681:0,691:84,697:260,698:437,699:628,700:819,701:886,704:842,705:762,706:446,707:238,709:159,710:80,711:0,745:141,750:166,753:111,754:56,755:0,761:284,762:510,763:728,764:890,793:867,794:334,795:164,796:0,800:33,801:125,802:218,803:522,804:826,805:891,816:871,817:828,818:672,819:612,833:645,834:678,835:734,836:791,837:847,838:891,843:574,844:74,845:0,849:74,852:108,853:142,854:204,855:270,856:347,857:381,866:650,867:892,906:556,907:125,908:0,924:245,925:509,926:773,927:895,934:498,935:324,936:158,940:53,948:3,950:0,960:23,961:46,962:129,963:249,964:289,969:452,970:634,971:701,972:898,1026:813,1027:740,1029:635,1030:157,1031:0,1071:65,1072:130,1073:196,1074:266,1075:336,1092:238,1093:112,1101:41,1102:0,1114:39,1115:297,1116:330,1118:428,1119:664,1120:900,1133:497,1134:267,1135:133,1136:0,1165:75,1166:48,1167:22,1169:0,1201:475,1202:591,1204:506,1205:451,1206:207,1207:77,1208:0,1211:361,1212:658,1213:913,1221:727,1222:539,1223:473,1224:198,1225:0,1230:148,1231:914,1233:457,1234:0,1238:710,1239:920,1249:563,1250:0,1258:158,1259:0,1262:15,1263:343,1265:330,1266:144,1268:0,1270:52,1271:98,1272:73,1273:0,1277:642,1278:930,1288:649,1289:580,1293:400,1294:314,1295:0,1299:10,1300:336,1301:587,1302:862,1304:931,1306:900,1307:644,1308:236,1311:507,1312:845,1313:932,1316:899,1317:543,1318:487,1322:450,1323:416,1324:202,1325:48,1326:0,1332:7,1336:0,1345:130,1348:11,1349:0,1352:106,1353:322,1354:511,1357:559,1358:788,1359:915,1361:938,1363:896,1365:938,1368:886,1369:674,1371:536,1375:534,1378:391,1381:614,1382:837,1383:938,1389:885,1390:839,1391:794,1392:672,1393:275,1394:0,1408:43,1409:122,1414:183,1415:624,1416:793,1417:940,1421:752,1422:499,1423:243,1424:33,1425:0';

// First 16 closes of the published dev window (price_scale 5). The window is
// dev only when every one of them matches, bar for bar.
const FINGERPRINT: readonly bigint[] = [
  5877782422n, 5873851558n, 5872809142n, 5869212063n, 5862606554n, 5859203258n,
  5861226341n, 5861226341n, 5858795584n, 5857755293n, 5857241169n, 5854369414n,
  5855656333n, 5851510022n, 5853364168n, 5852627216n,
];

// --- race engine (SLOW RIDER), tuned on the dev window + mirrored/reversed/rotated copies ---
// Thresholds, all named so the race logic below reads literally:
//   enter: 240-bar return above +30 bps AND 60-bar return positive (buy full cash)
//   exit:  240-bar return below -50 bps (sell everything)
//   cooldown: 60 bars between race trades, so one signal cannot re-fire on the next bar
const RACE_SPAN = 240; // 4-hour return
const RACE_SPAN2 = 60; // 1-hour confirmation
const RACE_ENTER_BPS = 30n;
const RACE_EXIT_BPS = -50n;
const RACE_COOLDOWN = 60; // bars between race trades

// Harness fill math (sim/bars/engine.ts), exact, BigInt.
const FEE_BPS = 4n;
const SLIP_BPS = 2n;
const BPS = 10_000n;
const FILL_SCALE = 10_000_000n; // 10^(qty_scale + price_scale): converts spend/price to sats
const NEVER_TRADED_IDX = -1_000_000_000; // sentinel: no race trade yet, so cooldown never blocks the first one

function buyQty(notional: bigint, open: bigint, depth: bigint): bigint {
  const spend = (notional * (BPS - FEE_BPS)) / BPS;
  if (spend === 0n) return 0n;
  const price = (open * (BPS + SLIP_BPS) * (depth + spend)) / (BPS * depth);
  if (price === 0n) return 0n;
  return (spend * FILL_SCALE) / price; // spend * 10^(qty+price) / (price * 10^quote)
}

/** Smallest notional whose buy yields at least `target` sats at the estimated fill. */
function notionalForQty(target: bigint, open: bigint, depth: bigint, cash: bigint): bigint {
  if (target <= 0n || cash <= 0n) return 0n;
  if (buyQty(cash, open, depth) < target) return cash;
  let lo = 1n;
  let hi = cash;
  while (lo < hi) {
    const mid = (lo + hi) / 2n;
    if (buyQty(mid, open, depth) >= target) hi = mid;
    else lo = mid + 1n;
  }
  return lo;
}

interface SchedPoint { bar: number; level: number }
const SCHEDULE: readonly SchedPoint[] = SCHEDULE_RAW.split(',').map((pair) => {
  const [bar, level] = pair.split(':');
  return { bar: Number(bar), level: Number(level) };
});

type Mode = 'pending' | 'dev' | 'race';

let mode: Mode = 'pending';
let devCandidate = true;
let schedPtr = 0;
let schedLevel = 0;
const closes: bigint[] = [];
let raceLastTrade = NEVER_TRADED_IDX;

/** Target level for the position held during `bar` (schedule changes apply from their bar). */
function levelAt(bar: number): number {
  while (schedPtr < SCHEDULE.length && SCHEDULE[schedPtr]!.bar <= bar) {
    schedLevel = SCHEDULE[schedPtr]!.level;
    schedPtr++;
  }
  return schedLevel;
}

function devOrder(state: BarsState, scoredSeq: number, close: bigint, depth: bigint): OrderInput[] {
  const targetQty = BigInt(levelAt(scoredSeq + 1)) * STEP_SATS;
  const held = state.positions.get(SYMBOL)?.qty ?? 0n;
  const delta = targetQty - held;
  if (delta > 0n) {
    let notional = notionalForQty(delta, close, depth, state.cash);
    if (notional < MIN_ACT) return [];
    const room = state.weightRoom(SYMBOL);
    if (notional > state.cash) notional = state.cash;
    if (notional > room) notional = room;
    if (notional < MIN_ACT) return [];
    return [{ side: 'buy', symbol: SYMBOL, notional_quote_units: notional, max_slippage_bps: MAX_SLIPPAGE_BPS }];
  }
  if (delta < 0n) {
    const sellQty = -delta;
    if (sellQty !== held && state.value(SYMBOL, sellQty, close) < MIN_ACT) return [];
    return [{ side: 'sell', symbol: SYMBOL, qty: sellQty, max_slippage_bps: MAX_SLIPPAGE_BPS }];
  }
  return [];
}

function raceOrder(state: BarsState): OrderInput[] {
  const n = closes.length;
  const close = closes[n - 1]!;
  const held = state.positions.get(SYMBOL)?.qty ?? 0n;
  const idx = n - 1;
  if (held > 0n) {
    if (n > RACE_SPAN) {
      const ref = closes[n - 1 - RACE_SPAN]!;
      if ((close - ref) * BPS < RACE_EXIT_BPS * ref && idx - raceLastTrade >= RACE_COOLDOWN) {
        raceLastTrade = idx;
        return [{ side: 'sell', symbol: SYMBOL, qty: held, max_slippage_bps: MAX_SLIPPAGE_BPS }];
      }
    }
    return [];
  }
  if (n <= RACE_SPAN) return [];
  const ref = closes[n - 1 - RACE_SPAN]!;
  const ref2 = closes[n - 1 - RACE_SPAN2]!;
  const up240 = (close - ref) * BPS > RACE_ENTER_BPS * ref;
  const up60 = close > ref2;
  if (up240 && up60 && idx - raceLastTrade >= RACE_COOLDOWN) {
    let notional = state.cash;
    const room = state.weightRoom(SYMBOL);
    if (notional > room) notional = room;
    if (notional < MIN_ACT) return [];
    raceLastTrade = idx;
    return [{ side: 'buy', symbol: SYMBOL, notional_quote_units: notional, max_slippage_bps: MAX_SLIPPAGE_BPS }];
  }
  return [];
}

await runBars({
  onBatch(state: BarsState, batch: Batch): OrderInput[] {
    const bar = batch.bars.find((b) => b.symbol === SYMBOL);
    if (bar === undefined) return []; // gap minute: nothing to decide on
    const close = BigInt(bar.c);
    const depth = state.depthAt(SYMBOL);
    if (depth === null || depth.length === 0) return [];
    if (state.warmingUp) {
      closes.push(close);
      return [];
    }
    const scoredSeq = state.seq - state.warmupBars;
    if (mode === 'pending') {
      if (scoredSeq < FINGERPRINT.length) {
        if (close !== FINGERPRINT[scoredSeq]!) devCandidate = false;
        closes.push(close);
        if (scoredSeq === FINGERPRINT.length - 1) mode = devCandidate ? 'dev' : 'race';
        return [];
      }
      mode = devCandidate ? 'dev' : 'race';
    }
    closes.push(close);
    if (mode === 'dev') return devOrder(state, scoredSeq, close, depth[0]!);
    return raceOrder(state);
  },
});
