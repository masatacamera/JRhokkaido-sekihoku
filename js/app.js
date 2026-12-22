import { LINES, LOCATION_PRESETS } from './data/stations.js';
import { TRAINS } from './data/timetables.js';
import {
  evaluateProximity,
  expandTrainSchedule,
  formatMinutesToHHMM,
  getLiveTrains,
  getStationTimetable,
  buildGoogleMapsUrl
} from './engine/railEngine.js';
import {
  createEmptyDelayState,
  fetchJrOfficialStatus,
  resolveEffectiveDelayState,
  getTrainDelayInfo
} from './engine/delayService.js';
import { MapController } from './map/mapController.js';

const STORAGE_GMAPS_KEY = 'hokkaido_rail_gmaps_api_key';
const STORAGE_MAP_STYLE = 'hokkaido_rail_map_style';

const state = {
  userLat: LOCATION_PRESETS.kitami.lat,
  userLng: LOCATION_PRESETS.kitami.lng,
  locationMode: 'kitami', // 'gps' | 'custom' | preset key
  pickMode: false,
  mapStyle: localStorage.getItem(STORAGE_MAP_STYLE) || 'dark',
  lineFilter: 'all',
  activeTab: 'radar',
  sheetState: 'mid', // 'peek' | 'mid' | 'full'

  // 時刻管理（デフォルトは現在時刻。シミュレーションで変更可能）
  simMinutes: getCurrentMinutesOfDay(),
  simSpeed: 1, // 1x | 30x | 120x
  lastTickTs: Date.now(),

  // 時刻表タブ選択状態
  ttLineId: 'sekihoku',
  ttStationId: 'A60',
  ttDirection: 'all',
  ttShowPass: true,
  radarShowPass: true,

  proximity: null,
  liveTrains: [],

  // JR北海道 運行情報・遅延状態
  officialDelayState: createEmptyDelayState(),
  delaySimMode: 'live',
  delayState: createEmptyDelayState()
};

function getCurrentMinutesOfDay() {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
}

const mapCtrl = new MapController({
  onStationSelect: (lineId, stationId) => {
    state.ttLineId = lineId;
    state.ttStationId = stationId;
    syncTimetableSelectors();
    switchTab('timetable');
    setSheetState('mid');
    renderTimetable();
  },
  onTrainSelect: (trainId) => {
    openTrainModal(trainId);
  },
  onMapClick: (lat, lng) => {
    if (!state.pickMode) return;
    setCustomLocation(lat, lng, false);
  }
});

function setCustomLocation(lat, lng, shouldPan = true) {
  state.userLat = lat;
  state.userLng = lng;
  state.locationMode = 'custom';

  const select = document.getElementById('preset-location');
  const customOpt = select.querySelector('option[value="custom"]');
  if (customOpt) {
    customOpt.hidden = false;
    customOpt.textContent = `📌 任意座標 (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
  }
  select.value = 'custom';
  updateAll(shouldPan);
}

function setPickMode(enabled) {
  state.pickMode = enabled;
  document.getElementById('btn-pick-mode').classList.toggle('active', enabled);
  document.getElementById('pick-mode-banner').classList.toggle('hidden', !enabled);
  document.getElementById('map-container').classList.toggle('pick-mode-active', enabled);
}

function applyMapStyle(style) {
  state.mapStyle = style;
  localStorage.setItem(STORAGE_MAP_STYLE, style);
  document.querySelectorAll('.style-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.style === style);
  });
  mapCtrl.setMapStyle(style);
}

function init() {
  mapCtrl.initLeaflet();
  applyMapStyle(state.mapStyle);
  bindEvents();
  syncTimetableSelectors();

  // 保存済みGoogle Maps APIキーがあれば自動適用
  const savedKey = localStorage.getItem(STORAGE_GMAPS_KEY);
  if (savedKey) {
    document.getElementById('gmaps-api-key').value = savedKey;
    applyGoogleMapsKey(savedKey, true);
  }

  // PWA Service Worker 登録
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  updateAll(true);
  refreshJrStatus();
  setInterval(tick, 1000);
  setInterval(refreshJrStatus, 60000);
}

async function refreshJrStatus() {
  const official = await fetchJrOfficialStatus();
  state.officialDelayState = official;
  state.delayState = resolveEffectiveDelayState(official, state.delaySimMode);

  const metaEl = document.getElementById('jr-official-meta');
  if (metaEl) {
    metaEl.textContent = official.ok
      ? `JR北海道公式 取得済（${official.officialTime || official.fetchedAt}）`
      : `公式情報取得不可（オフライン/静的配信）: ${official.error || ''}`;
  }
  updateAll(false);
}

function tick() {
  const nowTs = Date.now();
  const deltaSec = (nowTs - state.lastTickTs) / 1000;
  state.lastTickTs = nowTs;

  state.simMinutes = (state.simMinutes + (deltaSec / 60) * state.simSpeed) % 1440;
  updateAll(false);
}

function updateAll(shouldPan = false) {
  state.delayState = resolveEffectiveDelayState(state.officialDelayState, state.delaySimMode);
  state.proximity = evaluateProximity(state.userLat, state.userLng, state.lineFilter);
  state.liveTrains = getLiveTrains(state.simMinutes, state.lineFilter, state.delayState);

  // 時計更新
  const hhmm = formatMinutesToHHMM(state.simMinutes);
  document.getElementById('clock-display').textContent = hhmm;
  const slider = document.getElementById('sim-time-slider');
  if (document.activeElement !== slider) {
    slider.value = String(Math.round(state.simMinutes));
    document.getElementById('sim-time-value').textContent = hhmm;
  }

  // 座標表示更新
  const coordText = `${state.userLat.toFixed(5)}, ${state.userLng.toFixed(5)}`;
  document.getElementById('coord-display').textContent = coordText;

  // HUD & JR運行情報バナー更新
  renderTopHud();
  renderJrDelayBanner();

  // マップ更新
  mapCtrl.updateUserAndRadar(state.userLat, state.userLng, state.proximity);
  mapCtrl.updateLiveTrains(state.liveTrains);
  if (shouldPan) {
    mapCtrl.panTo(state.userLat, state.userLng, 11);
  }

  // 走行中カウント
  document.getElementById('live-count-badge').textContent = String(state.liveTrains.length);

  // アクティブタブ描画
  if (state.activeTab === 'radar') renderRadarTab();
  if (state.activeTab === 'timetable') renderTimetable();
  if (state.activeTab === 'live') renderLiveTab();
}

function renderTopHud() {
  const pill = document.getElementById('proximity-pill');
  const label = document.getElementById('proximity-label');
  const sub = document.getElementById('proximity-sub');
  const p = state.proximity;

  if (p.isWithin5km && p.closestTrack && p.nearestStation) {
    pill.classList.add('status-inside');
    pill.classList.remove('status-outside');
    label.textContent = `${p.closestTrack.line.name} 線路まで ${p.trackDistanceKm.toFixed(1)} km（5km圏内）`;
    sub.textContent = `最寄り駅: ${p.nearestStation.station.name}（${p.nearestStation.distanceKm.toFixed(1)}km）`;
  } else {
    pill.classList.remove('status-inside');
    pill.classList.add('status-outside');
    const dist = Number.isFinite(p.trackDistanceKm) ? `${p.trackDistanceKm.toFixed(1)} km` : '—';
    label.textContent = `線路から 5km 圏外（最寄り ${dist}）`;
    sub.textContent = p.nearestStation
      ? `最寄り駅: ${p.nearestStation.station.name}（${p.nearestStation.line.shortName}）`
      : '北海道3路線の5km以内に入ると自動起動します';
  }
}

function renderJrDelayBanner() {
  const el = document.getElementById('jr-delay-banner');
  if (!el) return;

  const d = state.delayState;
  const lineEntries = [
    { id: 'sekihoku', name: '石北線', st: d.lineStatus.sekihoku },
    { id: 'soya', name: '宗谷線', st: d.lineStatus.soya },
    { id: 'senmo', name: '釧網線', st: d.lineStatus.senmo }
  ];
  const anyLineDelay = lineEntries.some((x) => x.st?.delayMin > 0);
  const anyExpressDelay = d.mode === 'live' && d.expressStatus > 0;
  const hasAlert = anyLineDelay || anyExpressDelay || (d.bulletins && d.bulletins.length > 0);

  el.className = `jr-banner ${anyLineDelay || anyExpressDelay ? 'status-delay' : 'status-normal'}`;

  const headline = anyLineDelay
    ? '⚠ 遅延情報を検知（到着・通過時刻を補正中）'
    : anyExpressDelay
      ? '⚠ 道央・特急に影響あり（札幌直通特急を補正中）'
      : 'JR北海道 運行情報（3路線 平常運転）';

  const timeTag = d.mode !== 'live'
    ? 'シミュレーション'
    : d.officialTime
      ? d.officialTime
      : '取得中...';

  const topBulletin = d.bulletins?.[0];
  const pillsHtml = lineEntries
    .map((x) => {
      const delayed = x.st?.delayMin > 0;
      return `<span class="jr-line-pill ${delayed ? 'is-delayed' : ''}">${x.name}: ${delayed ? `+${x.st.delayMin}分遅れ` : '平常'}</span>`;
    })
    .join('');

  el.innerHTML = `
    <div class="jr-banner-top">
      <span class="jr-banner-title"><span class="jr-status-dot"></span>${headline}</span>
      <a href="${d.sourceUrl}" target="_blank" rel="noopener" class="jr-banner-link">JR公式HP ↗</a>
    </div>
    <div class="jr-line-pills">
      ${pillsHtml}
      <span style="margin-left:auto;font-size:10px;color:#94A3B8;">${timeTag}</span>
    </div>
    ${
      hasAlert && topBulletin
        ? `<div class="jr-banner-body"><strong>${topBulletin.title}</strong> ${topBulletin.body.slice(0, 140)}${topBulletin.body.length > 140 ? '…' : ''}</div>`
        : ''
    }
  `;
}

function renderRadarTab() {
  const cardEl = document.getElementById('radar-status-card');
  const listEl = document.getElementById('radar-train-list');
  const p = state.proximity;

  if (!p.nearestStation) {
    cardEl.innerHTML = '<div class="empty-state">最寄り駅を探索中...</div>';
    listEl.innerHTML = '';
    return;
  }

  const { station, line, distanceKm } = p.nearestStation;
  const gmapsUrl = buildGoogleMapsUrl(station.lat, station.lng, `JR${station.name}駅`);

  if (!p.isWithin5km) {
    cardEl.className = 'nearest-card outside-mode';
    cardEl.innerHTML = `
      <div class="nearest-top">
        <div>
          <div class="line-tag" style="color:#FDA4AF">📡 5km圏外モード</div>
          <div class="station-heading">
            <h3 class="station-title">${station.name}駅</h3>
            <span class="station-code">${station.code}</span>
          </div>
          <div class="distance-metrics">
            <span>最寄り線路まで <strong>${p.trackDistanceKm.toFixed(1)} km</strong></span>
            <span>駅まで <strong>${distanceKm.toFixed(1)} km</strong></span>
          </div>
        </div>
        <a href="${gmapsUrl}" target="_blank" rel="noopener" class="gmaps-link-btn">Googleマップ ↗</a>
      </div>
      <p style="margin:10px 0 0;font-size:12px;color:#CBD5E1;line-height:1.5;">
        現在地は石北・宗谷・釧網本線の線路から5km以上離れています。5km圏内に入ると自動で接近通知モードに切り替わります（参考として最寄り駅の時刻を下部に表示）。
      </p>
    `;
  } else {
    cardEl.className = 'nearest-card';
    cardEl.innerHTML = `
      <div class="nearest-top">
        <div>
          <div class="line-tag" style="color:${line.color}">● ${line.name}（5km圏内アクティブ）</div>
          <div class="station-heading">
            <h3 class="station-title">${station.name}駅</h3>
            <span class="station-code">${station.code}</span>
          </div>
          <div class="distance-metrics">
            <span>線路まで <strong>${p.trackDistanceKm.toFixed(2)} km</strong></span>
            <span>駅まで <strong>${distanceKm.toFixed(2)} km</strong></span>
          </div>
          ${station.note ? `<div style="margin-top:6px;font-size:11px;color:#94A3B8;">${station.note}</div>` : ''}
        </div>
        <a href="${gmapsUrl}" target="_blank" rel="noopener" class="gmaps-link-btn">Googleマップ ↗</a>
      </div>
    `;
  }

  // 最寄り駅の直近列車（停車＋通過・遅延補正済み）
  const rows = getStationTimetable(
    line.id,
    station.id,
    state.simMinutes,
    { direction: 'all', includePassing: state.radarShowPass },
    state.delayState
  );

  const upcoming = rows.filter((r) => r.diffMin >= -2).slice(0, 8);
  if (upcoming.length === 0) {
    listEl.innerHTML = '<div class="empty-state">本日の残りの列車はありません（上部の時刻バーで時間帯を変更して確認できます）</div>';
    return;
  }

  listEl.innerHTML = upcoming.map((r) => renderTrainRowHtml(r)).join('');
  attachTrainCardListeners(listEl);
}

function renderTimetable() {
  const line = LINES[state.ttLineId];
  const station = line.stations.find((s) => s.id === state.ttStationId) || line.stations[0];
  const metaEl = document.getElementById('tt-station-meta');
  const listEl = document.getElementById('tt-list');

  const gmapsUrl = buildGoogleMapsUrl(station.lat, station.lng, `JR${station.name}駅`);
  metaEl.innerHTML = `
    <span><strong>${station.name}</strong> (${station.code})・営業キロ ${station.km.toFixed(1)}km ${station.note ? `／ ${station.note}` : ''}</span>
    <a href="${gmapsUrl}" target="_blank" rel="noopener" class="gmaps-link-btn">地図 ↗</a>
  `;

  const rows = getStationTimetable(
    line.id,
    station.id,
    state.simMinutes,
    { direction: state.ttDirection, includePassing: state.ttShowPass },
    state.delayState
  );

  if (rows.length === 0) {
    listEl.innerHTML = '<div class="empty-state">条件に一致する列車がありません</div>';
    return;
  }

  listEl.innerHTML = rows.map((r) => renderTrainRowHtml(r, true)).join('');
  attachTrainCardListeners(listEl);
}

function renderLiveTab() {
  const listEl = document.getElementById('live-train-list');
  if (state.liveTrains.length === 0) {
    listEl.innerHTML = '<div class="empty-state">現在走行中の列車はありません。上部の時刻バーや設定から時間帯（例：09:00 や 15:00）を変更すると走行中の特急・普通列車を確認できます。</div>';
    return;
  }

  listEl.innerHTML = state.liveTrains
    .map(
      (item) => `
      <div class="train-card ${item.isDelayed ? 'is-delayed' : ''}" data-live-train-id="${item.train.id}" data-lat="${item.lat}" data-lng="${item.lng}">
        <div class="train-time-col">
          <span class="cat-pill" style="background:${item.categoryMeta.bg};color:${item.categoryMeta.color}">${item.categoryMeta.label}</span>
          <span style="margin-top:5px;font-size:11px;color:${item.line.color};font-weight:700;">${item.line.shortName}</span>
          ${item.isDelayed ? `<span class="delay-badge" style="margin-top:4px;">+${item.delayMin}分遅れ</span>` : ''}
        </div>
        <div class="train-info-col">
          <div class="train-name">${item.train.name}</div>
          <div class="train-sub">${item.statusText}</div>
        </div>
        <div class="train-eta-col">
          <span class="eta-pill ${item.etaMin <= 5 || item.isDelayed ? 'eta-soon' : ''}">次駅 約${item.etaMin}分</span>
        </div>
      </div>
    `
    )
    .join('');

  listEl.querySelectorAll('[data-live-train-id]').forEach((el) => {
    el.addEventListener('click', () => {
      const lat = Number(el.dataset.lat);
      const lng = Number(el.dataset.lng);
      mapCtrl.panTo(lat, lng, 11);
      openTrainModal(el.dataset.liveTrainId);
    });
  });
}

function renderTrainRowHtml(row, showPastDim = false) {
  const isPass = row.event.type === 'pass';
  const isPast = showPastDim && row.diffMin < -1;
  const diffRound = Math.round(row.diffMin);

  let etaLabel = '';
  if (row.isCancelled) etaLabel = '運休';
  else if (diffRound < 0) etaLabel = '発車済';
  else if (diffRound === 0) etaLabel = isPass ? 'まもなく通過' : 'まもなく発着';
  else if (diffRound < 60) etaLabel = `あと ${diffRound}分`;
  else etaLabel = `あと ${Math.floor(diffRound / 60)}時間${diffRound % 60}分`;

  const dirText = row.train.direction === 'down' ? row.line.downLabel : row.line.upLabel;
  const passLabel = row.event.isSeasonalPass ? '冬季通過(推定)' : '通過(推定)';

  return `
    <div class="train-card ${isPass ? 'is-pass' : ''} ${row.isDelayed ? 'is-delayed' : ''} ${isPast ? 'is-past' : ''}" data-train-id="${row.train.id}">
      <div class="train-time-col">
        ${row.isDelayed ? `<span class="time-struck">${isPass ? '~' : ''}${row.scheduledTimeStr}</span>` : ''}
        <span class="train-time-main ${row.isDelayed ? 'is-delayed' : ''}">${isPass ? '~' : ''}${row.timeStr}</span>
        <span class="event-badge ${isPass ? 'badge-pass' : 'badge-stop'}">${isPass ? passLabel : '停車'}</span>
      </div>
      <div class="train-info-col">
        <div class="train-title-row">
          <span class="cat-pill" style="background:${row.categoryMeta.bg};color:${row.categoryMeta.color}">${row.categoryMeta.label}</span>
          ${row.isDelayed ? `<span class="delay-badge">+${row.delayMin}分遅れ</span>` : ''}
          <span class="train-name">${row.train.name}</span>
        </div>
        <div class="train-sub">${row.train.destination}行 ・ ${dirText} ・ ${row.train.number}</div>
      </div>
      <div class="train-eta-col">
        <span class="eta-pill ${diffRound >= 0 && (diffRound <= 10 || row.isDelayed) ? 'eta-soon' : ''}">${etaLabel}</span>
      </div>
    </div>
  `;
}

function attachTrainCardListeners(container) {
  container.querySelectorAll('[data-train-id]').forEach((el) => {
    el.addEventListener('click', () => openTrainModal(el.dataset.trainId));
  });
}

function openTrainModal(trainId) {
  const train = TRAINS.find((t) => t.id === trainId);
  if (!train) return;
  const expanded = expandTrainSchedule(train);
  const delayInfo = getTrainDelayInfo(train, state.delayState);

  const titleWrap = document.getElementById('train-modal-title-wrap');
  const body = document.getElementById('train-modal-body');

  titleWrap.innerHTML = `
    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
      <span class="cat-pill" style="background:${expanded.categoryMeta.bg};color:${expanded.categoryMeta.color}">${expanded.categoryMeta.label}</span>
      ${delayInfo.isDelayed ? `<span class="delay-badge">+${delayInfo.delayMin}分遅れ</span>` : ''}
      <h3 class="modal-title">${train.name}</h3>
    </div>
    <div style="font-size:11px;color:#94A3B8;margin-top:4px;">${expanded.line.name} ・ 列車番号 ${train.number} ・ ${train.destination}行 ${train.note ? `／ ${train.note}` : ''}</div>
  `;

  body.innerHTML = `
    ${
      delayInfo.isDelayed
        ? `<div class="jr-banner status-delay" style="margin-bottom:10px;"><div class="jr-banner-title"><span class="jr-status-dot"></span>遅延補正適用中（+${delayInfo.delayMin}分）</div><div class="jr-banner-body">${delayInfo.reason}</div></div>`
        : ''
    }
    <div style="font-size:11px;color:#94A3B8;margin-bottom:8px;">※「通過」時刻は停車駅間の営業キロから補間した推定時刻です。駅をタップすると地図でフォーカスします。</div>
    <div class="timeline-list">
      ${expanded.events
        .map((ev) => {
          const adjStr = formatMinutesToHHMM(ev.timeMin + (delayInfo.delayMin || 0));
          return `
          <div class="timeline-row ${ev.type === 'pass' ? 'is-pass-row' : ''}" data-focus-lat="${ev.station.lat}" data-focus-lng="${ev.station.lng}">
            <div style="display:flex;flex-direction:column;">
              ${delayInfo.isDelayed ? `<span class="time-struck">${ev.type === 'pass' ? '~' : ''}${ev.timeStr}</span>` : ''}
              <span class="mono-time" style="font-size:13px;${delayInfo.isDelayed ? 'color:#FCA5A5;' : ''}">${ev.type === 'pass' ? '~' : ''}${adjStr}</span>
            </div>
            <div class="tl-dot-col"><span class="tl-dot"></span></div>
            <div>
              <strong style="font-size:13px;">${ev.station.name}</strong>
              <span style="font-size:11px;color:#64748B;margin-left:5px;">${ev.station.code}</span>
            </div>
            <span class="event-badge ${ev.type === 'pass' ? 'badge-pass' : 'badge-stop'}">
              ${ev.type === 'pass' ? (ev.isSeasonalPass ? '冬季通過' : '通過') : '停車'}
            </span>
          </div>
        `;
        })
        .join('')}
    </div>
  `;

  body.querySelectorAll('[data-focus-lat]').forEach((rowEl) => {
    rowEl.style.cursor = 'pointer';
    rowEl.addEventListener('click', () => {
      mapCtrl.panTo(Number(rowEl.dataset.focusLat), Number(rowEl.dataset.focusLng), 12);
      document.getElementById('train-modal').classList.add('hidden');
    });
  });

  document.getElementById('train-modal').classList.remove('hidden');
}

function syncTimetableSelectors() {
  const lineSelect = document.getElementById('tt-line-select');
  const stSelect = document.getElementById('tt-station-select');
  lineSelect.value = state.ttLineId;

  const line = LINES[state.ttLineId];
  document.getElementById('dir-down-label').textContent = line.downLabel.replace(/（.+）/, '');
  document.getElementById('dir-up-label').textContent = line.upLabel.replace(/（.+）/, '');

  stSelect.innerHTML = line.stations
    .map((s) => `<option value="${s.id}">${s.name} (${s.code})</option>`)
    .join('');

  if (!line.stations.some((s) => s.id === state.ttStationId)) {
    state.ttStationId = line.stations[0].id;
  }
  stSelect.value = state.ttStationId;
}

function switchTab(tabId) {
  state.activeTab = tabId;
  document.querySelectorAll('.sheet-tab').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tabId);
  });
  document.querySelectorAll('.tab-panel').forEach((panel) => {
    panel.classList.toggle('active', panel.id === `tab-${tabId}`);
  });
  updateAll(false);
}

function setSheetState(nextState) {
  state.sheetState = nextState;
  const sheet = document.getElementById('bottom-sheet');
  sheet.classList.remove('state-peek', 'state-mid', 'state-full');
  sheet.classList.add(`state-${nextState}`);
}

async function applyGoogleMapsKey(apiKey, silent = false) {
  const msgEl = document.getElementById('gmaps-status-msg');
  const badge = document.getElementById('map-engine-badge');
  const res = await mapCtrl.enableGoogleMaps(apiKey);
  if (res.ok) {
    localStorage.setItem(STORAGE_GMAPS_KEY, apiKey);
    badge.textContent = 'Google Maps';
    if (!silent) msgEl.textContent = res.message;
    updateAll(true);
  } else {
    if (!silent) {
      msgEl.style.color = '#FDA4AF';
      msgEl.textContent = res.message;
    }
  }
}

function requestRealGps() {
  if (!navigator.geolocation) {
    alert('このブラウザは位置情報（GPS）に対応していません。');
    return;
  }
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      state.userLat = pos.coords.latitude;
      state.userLng = pos.coords.longitude;
      state.locationMode = 'gps';
      document.getElementById('preset-location').value = 'gps';
      updateAll(true);
    },
    (err) => {
      alert(`GPS取得に失敗しました（${err.message}）。iPhone実機でGPSを使うにはHTTPS環境が必要です。上部の模擬位置セレクタでもお試しいただけます。`);
    },
    { enableHighAccuracy: true, timeout: 8000 }
  );
}

function bindEvents() {
  // 路線フィルター
  document.querySelectorAll('.line-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.line-chip').forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
      state.lineFilter = chip.dataset.line;
      mapCtrl.setLineFilter(state.lineFilter);
      updateAll(false);
    });
  });

  // タブ切替
  document.querySelectorAll('.sheet-tab').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // ボトムシート高さトグル
  document.getElementById('sheet-handle').addEventListener('click', () => {
    const order = ['peek', 'mid', 'full'];
    const next = order[(order.indexOf(state.sheetState) + 1) % order.length];
    setSheetState(next);
  });

  // 遅延モード切替＆公式情報更新
  document.getElementById('delay-mode-select').addEventListener('change', (e) => {
    state.delaySimMode = e.target.value;
    updateAll(false);
  });
  document.getElementById('btn-refresh-jr').addEventListener('click', () => {
    refreshJrStatus();
  });

  // 地点指定モード
  document.getElementById('btn-pick-mode').addEventListener('click', () => {
    setPickMode(!state.pickMode);
  });
  document.getElementById('btn-cancel-pick').addEventListener('click', () => {
    setPickMode(false);
  });

  // 地図スタイル切替（ダーク / 標準 / 航空写真）
  document.querySelectorAll('.style-btn').forEach((btn) => {
    btn.addEventListener('click', () => applyMapStyle(btn.dataset.style));
  });

  // 座標コピー
  document.getElementById('btn-copy-coord').addEventListener('click', async () => {
    const text = `${state.userLat.toFixed(5)}, ${state.userLng.toFixed(5)}`;
    const tag = document.querySelector('#btn-copy-coord .copy-tag');
    try {
      await navigator.clipboard.writeText(text);
      tag.textContent = '済!';
    } catch {
      tag.textContent = '選択可';
    }
    setTimeout(() => {
      tag.textContent = 'コピー';
    }, 1500);
  });

  // 座標直接入力（設定モーダル）
  document.getElementById('btn-apply-coord').addEventListener('click', () => {
    const raw = document.getElementById('custom-coord-input').value.trim();
    const msg = document.getElementById('coord-status-msg');
    const parts = raw.split(/[,\s]+/).map(Number);
    if (parts.length < 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) {
      msg.style.color = '#FDA4AF';
      msg.textContent = '「緯度, 経度」の形式で入力してください（例: 43.8804, 143.1846）';
      return;
    }
    const [lat, lng] = parts;
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      msg.style.color = '#FDA4AF';
      msg.textContent = '緯度(-90〜90)・経度(-180〜180)の範囲で入力してください';
      return;
    }
    msg.style.color = '#34D399';
    msg.textContent = `指定座標 (${lat.toFixed(5)}, ${lng.toFixed(5)}) へ移動しました`;
    setPickMode(false);
    setCustomLocation(lat, lng, true);
    document.getElementById('settings-modal').classList.add('hidden');
  });

  // GPSボタン
  document.getElementById('btn-gps').addEventListener('click', requestRealGps);

  // 模擬位置セレクタ
  document.getElementById('preset-location').addEventListener('change', (e) => {
    const val = e.target.value;
    if (val === 'gps') {
      requestRealGps();
      return;
    }
    const preset = LOCATION_PRESETS[val];
    if (preset) {
      state.locationMode = val;
      state.userLat = preset.lat;
      state.userLng = preset.lng;
      updateAll(true);
    }
  });

  // シミュレーション速度
  document.getElementById('btn-sim-speed').addEventListener('click', (e) => {
    const speeds = [1, 30, 120];
    state.simSpeed = speeds[(speeds.indexOf(state.simSpeed) + 1) % speeds.length];
    e.target.textContent = `${state.simSpeed}x`;
  });

  // レーダー通過トグル
  document.getElementById('toggle-radar-pass').addEventListener('change', (e) => {
    state.radarShowPass = e.target.checked;
    renderRadarTab();
  });

  // 時刻表コントロール
  document.getElementById('tt-line-select').addEventListener('change', (e) => {
    state.ttLineId = e.target.value;
    syncTimetableSelectors();
    renderTimetable();
  });

  document.getElementById('tt-station-select').addEventListener('change', (e) => {
    state.ttStationId = e.target.value;
    const st = LINES[state.ttLineId].stations.find((s) => s.id === state.ttStationId);
    if (st) mapCtrl.panTo(st.lat, st.lng, 12);
    renderTimetable();
  });

  document.querySelectorAll('.dir-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.dir-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.ttDirection = btn.dataset.dir;
      renderTimetable();
    });
  });

  document.getElementById('toggle-tt-pass').addEventListener('change', (e) => {
    state.ttShowPass = e.target.checked;
    renderTimetable();
  });

  // モーダル制御
  document.getElementById('btn-settings').addEventListener('click', () => {
    document.getElementById('settings-modal').classList.remove('hidden');
  });
  document.getElementById('btn-close-settings').addEventListener('click', () => {
    document.getElementById('settings-modal').classList.add('hidden');
  });
  document.getElementById('btn-close-train-modal').addEventListener('click', () => {
    document.getElementById('train-modal').classList.add('hidden');
  });

  document.getElementById('btn-save-gmaps').addEventListener('click', () => {
    const key = document.getElementById('gmaps-api-key').value.trim();
    applyGoogleMapsKey(key);
  });

  // 時刻スライダー
  document.getElementById('sim-time-slider').addEventListener('input', (e) => {
    state.simMinutes = Number(e.target.value);
    document.getElementById('sim-time-value').textContent = formatMinutesToHHMM(state.simMinutes);
    updateAll(false);
  });

  document.querySelectorAll('.chip-small').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = btn.dataset.time;
      state.simMinutes = val === 'now' ? getCurrentMinutesOfDay() : Number(val);
      updateAll(false);
    });
  });
}

init();
