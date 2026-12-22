import { LINES, LINE_LIST } from '../data/stations.js';
import { TRACK_GEOMETRY } from '../data/trackGeometry.js';
import { TRAINS, TRAIN_CATEGORIES } from '../data/timetables.js';
import { getTrainDelayInfo } from './delayService.js';

const EARTH_RADIUS_KM = 6371.0;

export function parseTimeToMinutes(hhmm) {
  if (!hhmm) return null;
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function formatMinutesToHHMM(totalMinutes) {
  const wrapped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// 点(pLat, pLng)から線分(a -> b)への最短距離(km)と垂線の足を算出
export function pointToSegmentDistanceKm(pLat, pLng, aLat, aLng, bLat, bLng) {
  const cosLat = Math.cos((pLat * Math.PI) / 180);
  const kmPerDegLat = 111.32;
  const kmPerDegLng = 111.32 * cosLat;

  const px = (pLng - aLng) * kmPerDegLng;
  const py = (pLat - aLat) * kmPerDegLat;
  const bx = (bLng - aLng) * kmPerDegLng;
  const by = (bLat - aLat) * kmPerDegLat;

  const segLenSq = bx * bx + by * by;
  let t = 0;
  if (segLenSq > 1e-9) {
    t = Math.max(0, Math.min(1, (px * bx + py * by) / segLenSq));
  }

  const projLat = aLat + t * (bLat - aLat);
  const projLng = aLng + t * (bLng - aLng);
  const distanceKm = haversineKm(pLat, pLng, projLat, projLng);

  return { distanceKm, lat: projLat, lng: projLng, t };
}

// ============================================================
// 高精度実線路（OSMトレース）の弧長インデックス＆駅スナップ
// ============================================================
const trackIndexCache = new Map();

function buildTrackIndex(lineId) {
  if (trackIndexCache.has(lineId)) return trackIndexCache.get(lineId);

  const line = LINES[lineId];
  const rawPts =
    TRACK_GEOMETRY[lineId] && TRACK_GEOMETRY[lineId].length >= 2
      ? TRACK_GEOMETRY[lineId]
      : line.stations.map((s) => [s.lat, s.lng]);

  // 累積距離(km)を算出
  const cumKm = new Float64Array(rawPts.length);
  cumKm[0] = 0;
  for (let i = 1; i < rawPts.length; i++) {
    cumKm[i] =
      cumKm[i - 1] +
      haversineKm(rawPts[i - 1][0], rawPts[i - 1][1], rawPts[i][0], rawPts[i][1]);
  }
  const totalKm = cumKm[rawPts.length - 1] || 1;

  // 各駅を実線路ポリライン上の最短点へスナップ（単調増加を保証）
  const stationTrackKm = new Map();
  let searchStartIdx = 0;

  for (const st of line.stations) {
    let bestKm = 0;
    let bestDist = Infinity;
    let bestIdx = searchStartIdx;

    // 前回位置から前方優先で探索（遠軽スイッチバック等の折り返しも考慮し少し広めに探索）
    const startIdx = Math.max(0, searchStartIdx - 8);
    for (let i = startIdx; i < rawPts.length - 1; i++) {
      const seg = pointToSegmentDistanceKm(
        st.lat,
        st.lng,
        rawPts[i][0],
        rawPts[i][1],
        rawPts[i + 1][0],
        rawPts[i + 1][1]
      );
      if (seg.distanceKm < bestDist) {
        bestDist = seg.distanceKm;
        const segLen = cumKm[i + 1] - cumKm[i];
        bestKm = cumKm[i] + segLen * seg.t;
        bestIdx = i;
      }
      // 十分近い点を通過後に離れ始めたら打ち切り（ただし3km以内の最良点を見つけた場合）
      if (bestDist < 0.8 && i > bestIdx + 35) break;
    }

    stationTrackKm.set(st.id, bestKm);
    searchStartIdx = bestIdx;
  }

  const index = { points: rawPts, cumKm, totalKm, stationTrackKm };
  trackIndexCache.set(lineId, index);
  return index;
}

export function getTrackPoints(lineId) {
  return buildTrackIndex(lineId).points;
}

/**
 * 実線路ポリライン上の指定距離(targetKm)にある正確な緯度経度を補間
 */
function interpolatePointOnTrack(lineId, targetKm) {
  const { points, cumKm, totalKm } = buildTrackIndex(lineId);
  const clamped = Math.max(0, Math.min(totalKm, targetKm));

  // 二分探索
  let lo = 0;
  let hi = cumKm.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (cumKm[mid] <= clamped) lo = mid;
    else hi = mid;
  }

  const segLen = cumKm[hi] - cumKm[lo];
  const ratio = segLen > 1e-6 ? (clamped - cumKm[lo]) / segLen : 0;
  const lat = points[lo][0] + (points[hi][0] - points[lo][0]) * ratio;
  const lng = points[lo][1] + (points[hi][1] - points[lo][1]) * ratio;
  return { lat, lng };
}

/**
 * ユーザーの現在地から全3路線の実線路ポリラインまでの最短距離を判定（5km圏内チェック）
 */
export function evaluateProximity(userLat, userLng, lineFilter = 'all') {
  const targetLines = lineFilter === 'all' ? LINE_LIST : [LINES[lineFilter]].filter(Boolean);

  let bestTrack = null;
  let bestStation = null;

  for (const line of targetLines) {
    // 1) 最寄り駅の算出
    for (const st of line.stations) {
      const stDist = haversineKm(userLat, userLng, st.lat, st.lng);
      if (!bestStation || stDist < bestStation.distanceKm) {
        bestStation = { station: st, line, distanceKm: stDist };
      }
    }

    // 2) 高精細実線路ポリラインの全線分との最短距離を算出
    const pts = getTrackPoints(line.id);
    for (let i = 0; i < pts.length - 1; i++) {
      const seg = pointToSegmentDistanceKm(
        userLat,
        userLng,
        pts[i][0],
        pts[i][1],
        pts[i + 1][0],
        pts[i + 1][1]
      );
      if (!bestTrack || seg.distanceKm < bestTrack.distanceKm) {
        bestTrack = {
          line,
          distanceKm: seg.distanceKm,
          point: { lat: seg.lat, lng: seg.lng }
        };
      }
    }
  }

  // 最寄り線路上の最寄り駅を特定
  let nearestStationOnClosestLine = bestStation;
  if (bestTrack) {
    let minD = Infinity;
    for (const st of bestTrack.line.stations) {
      const d = haversineKm(userLat, userLng, st.lat, st.lng);
      if (d < minD) {
        minD = d;
        nearestStationOnClosestLine = { station: st, line: bestTrack.line, distanceKm: d };
      }
    }
  }

  const trackDistanceKm = bestTrack ? bestTrack.distanceKm : Infinity;
  return {
    isWithin5km: trackDistanceKm <= 5.0,
    trackDistanceKm,
    closestTrack: bestTrack,
    nearestStation: nearestStationOnClosestLine
  };
}

// 展開済み列車スケジュールのキャッシュ
const expandedScheduleCache = new Map();

/**
 * 列車の全駅スケジュールを展開（停車駅＋中間駅の推定通過時刻を自動補間）
 */
export function expandTrainSchedule(train) {
  if (expandedScheduleCache.has(train.id)) {
    return expandedScheduleCache.get(train.id);
  }

  const line = LINES[train.lineId];
  const stationList = line.stations;
  const indexById = new Map(stationList.map((s, idx) => [s.id, idx]));

  const anchorStops = train.stops
    .map((st) => ({
      ...st,
      stationIndex: indexById.get(st.stationId),
      arrMin: parseTimeToMinutes(st.arr || st.dep),
      depMin: parseTimeToMinutes(st.dep || st.arr)
    }))
    .filter((st) => st.stationIndex !== undefined);

  const events = [];

  for (let i = 0; i < anchorStops.length; i++) {
    const curr = anchorStops[i];
    const currStation = stationList[curr.stationIndex];

    events.push({
      stationId: currStation.id,
      station: currStation,
      type: 'stop',
      arrMin: curr.arrMin,
      depMin: curr.depMin,
      timeMin: curr.depMin ?? curr.arrMin,
      timeStr: formatMinutesToHHMM(curr.depMin ?? curr.arrMin),
      isEstimated: false,
      isOrigin: i === 0,
      isTerminus: i === anchorStops.length - 1
    });

    if (i < anchorStops.length - 1) {
      const next = anchorStops[i + 1];
      const step = next.stationIndex > curr.stationIndex ? 1 : -1;
      const totalKm = Math.abs(
        stationList[next.stationIndex].km - stationList[curr.stationIndex].km
      );
      const totalMin = next.arrMin - curr.depMin;

      for (let idx = curr.stationIndex + step; idx !== next.stationIndex; idx += step) {
        const midStation = stationList[idx];
        const ratio =
          totalKm > 0
            ? Math.abs(midStation.km - currStation.km) / totalKm
            : 0.5;
        const estMin = curr.depMin + totalMin * ratio;
        const isSeasonalPass = Boolean(train.skipSeasonal && midStation.seasonal);
        const isStop = Boolean(train.allStops && !isSeasonalPass);

        events.push({
          stationId: midStation.id,
          station: midStation,
          type: isStop ? 'stop' : 'pass',
          arrMin: estMin,
          depMin: isStop ? estMin + 0.5 : estMin,
          timeMin: estMin,
          timeStr: formatMinutesToHHMM(estMin),
          isEstimated: true,
          isSeasonalPass
        });
      }
    }
  }

  const expanded = {
    train,
    line,
    categoryMeta: TRAIN_CATEGORIES[train.category] || TRAIN_CATEGORIES.local,
    startMin: events[0]?.timeMin ?? 0,
    endMin: events[events.length - 1]?.timeMin ?? 0,
    events
  };

  expandedScheduleCache.set(train.id, expanded);
  return expanded;
}

/**
 * 指定時刻(nowMinutes)に走行中の全列車を実線路カーブ上で高精度補間（遅延補正込み）
 */
export function getLiveTrains(nowMinutes, lineFilter = 'all', delayState = null) {
  const results = [];

  for (const train of TRAINS) {
    if (lineFilter !== 'all' && train.lineId !== lineFilter) continue;

    const delayInfo = getTrainDelayInfo(train, delayState);
    if (delayInfo.isCancelled) continue;

    const expanded = expandTrainSchedule(train);
    const delayMin = delayInfo.delayMin || 0;
    // 遅延時は定刻より delayMin 分だけ後ろの時刻表位置を走行している
    const effectiveNow = nowMinutes - delayMin;

    if (effectiveNow < expanded.startMin || effectiveNow > expanded.endMin) continue;

    const trackIndex = buildTrackIndex(train.lineId);
    const events = expanded.events;
    let currentPos = null;
    let prevEv = events[0];
    let nextEv = events[events.length - 1];
    let statusText = '走行中';

    for (let i = 0; i < events.length - 1; i++) {
      const a = events[i];
      const b = events[i + 1];

      // 駅停車中
      if (a.type === 'stop' && effectiveNow >= a.arrMin && effectiveNow <= a.depMin) {
        currentPos = { lat: a.station.lat, lng: a.station.lng };
        prevEv = a;
        nextEv = b;
        statusText = `${a.station.name} 停車中`;
        break;
      }

      // 駅間走行中（実線路ポリラインの弧長に沿って高精度補間）
      if (effectiveNow >= a.depMin && effectiveNow <= b.arrMin) {
        const span = Math.max(0.01, b.arrMin - a.depMin);
        const ratio = Math.max(0, Math.min(1, (effectiveNow - a.depMin) / span));

        const kmA = trackIndex.stationTrackKm.get(a.stationId);
        const kmB = trackIndex.stationTrackKm.get(b.stationId);
        if (kmA !== undefined && kmB !== undefined) {
          const targetKm = kmA + (kmB - kmA) * ratio;
          currentPos = interpolatePointOnTrack(train.lineId, targetKm);
        } else {
          currentPos = {
            lat: a.station.lat + (b.station.lat - a.station.lat) * ratio,
            lng: a.station.lng + (b.station.lng - a.station.lng) * ratio
          };
        }

        prevEv = a;
        nextEv = b;
        const action = b.type === 'stop' ? '停車' : '通過';
        statusText = `${a.station.name} → ${b.station.name}（次${action}）`;
        break;
      }
    }

    if (!currentPos) {
      const last = events[events.length - 1];
      currentPos = { lat: last.station.lat, lng: last.station.lng };
      statusText = `${last.station.name} 到着`;
    }

    const etaMin = Math.max(0, Math.round(nextEv.arrMin + delayMin - nowMinutes));

    results.push({
      ...expanded,
      lat: currentPos.lat,
      lng: currentPos.lng,
      prevEvent: prevEv,
      nextEvent: nextEv,
      etaMin,
      statusText,
      delayMin,
      isDelayed: delayInfo.isDelayed,
      delayReason: delayInfo.reason
    });
  }

  return results;
}

/**
 * 指定駅の時刻表（停車＆通過・遅延補正済み）を時刻順に取得
 */
export function getStationTimetable(lineId, stationId, nowMinutes, options = {}, delayState = null) {
  const { direction = 'all', includePassing = true } = options;
  const rows = [];

  for (const train of TRAINS) {
    if (train.lineId !== lineId) continue;
    if (direction !== 'all' && train.direction !== direction) continue;

    const expanded = expandTrainSchedule(train);
    const ev = expanded.events.find((e) => e.stationId === stationId);
    if (!ev) continue;
    if (!includePassing && ev.type === 'pass') continue;

    const delayInfo = getTrainDelayInfo(train, delayState);
    const delayMin = delayInfo.delayMin || 0;
    const actualTimeMin = ev.timeMin + delayMin;
    const diffMin = actualTimeMin - nowMinutes;

    rows.push({
      train,
      line: expanded.line,
      categoryMeta: expanded.categoryMeta,
      event: ev,
      scheduledTimeMin: ev.timeMin,
      scheduledTimeStr: ev.timeStr,
      timeMin: actualTimeMin,
      timeStr: formatMinutesToHHMM(actualTimeMin),
      delayMin,
      isDelayed: delayInfo.isDelayed,
      isCancelled: delayInfo.isCancelled,
      delayReason: delayInfo.reason,
      diffMin,
      isUpcoming: diffMin >= -1
    });
  }

  rows.sort((a, b) => a.timeMin - b.timeMin);
  return rows;
}

/**
 * Google Maps アプリ / Web で駅や地点を開くディープリンクURL
 */
export function buildGoogleMapsUrl(lat, lng, label = '') {
  const q = label ? `${lat.toFixed(5)},${lng.toFixed(5)} (${label})` : `${lat.toFixed(5)},${lng.toFixed(5)}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}
