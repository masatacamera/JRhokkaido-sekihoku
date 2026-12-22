// JR北海道 公式運行情報（webunkou）取得＆遅延解析サービス

export const DELAY_SIM_PRESETS = {
  live: { id: 'live', label: 'JR北海道公式（リアルタイム）' },
  sekihoku_18: {
    id: 'sekihoku_18',
    label: 'テスト: 石北本線 +18分遅れ（鹿と接触）',
    lineDelays: { sekihoku: 18, soya: 0, senmo: 0 },
    reason: '【テスト表示】石北本線 白滝〜丸瀬布間でエゾシカと接触した影響により、上下線の一部列車に約18分の遅れが発生しています。'
  },
  soya_25: {
    id: 'soya_25',
    label: 'テスト: 宗谷本線 +25分遅れ（大雪・除雪）',
    lineDelays: { sekihoku: 0, soya: 25, senmo: 0 },
    reason: '【テスト表示】宗谷本線 音威子府〜幌延間の大雪に伴う除雪作業のため、特急宗谷・サロベツおよび普通列車に約25分の遅れが発生しています。'
  },
  all_delay: {
    id: 'all_delay',
    label: 'テスト: 3路線遅延（石北+15 / 宗谷+22 / 釧網+12）',
    lineDelays: { sekihoku: 15, soya: 22, senmo: 12 },
    reason: '【テスト表示】道北・道東エリアの強風・雪の影響により、石北本線(+15分)・宗谷本線(+22分)・釧網本線(+12分)で遅れが発生しています。'
  }
};

function cleanHtmlText(str) {
  if (!str) return '';
  return String(str)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractDelayMinutesFromText(text) {
  if (!text) return 0;
  // 「約25分」「30分程度」「15分遅れ」「1時間20分」などを抽出
  const hourMin = text.match(/(\d+)\s*時間\s*(\d+)?\s*分/);
  if (hourMin) {
    return Number(hourMin[1]) * 60 + (hourMin[2] ? Number(hourMin[2]) : 0);
  }
  const minMatch = text.match(/(\d+)\s*分/);
  if (minMatch) {
    return Math.min(240, Math.max(5, Number(minMatch[1])));
  }
  return 0;
}

export function createEmptyDelayState() {
  return {
    mode: 'live', // 'live' | preset id
    ok: false,
    officialTime: '',
    fetchedAt: '',
    sourceUrl: 'https://www3.jrhokkaido.co.jp/webunkou/',
    lineStatus: {
      sekihoku: { status: 'normal', delayMin: 0, label: '平常運転' },
      soya: { status: 'normal', delayMin: 0, label: '平常運転' },
      senmo: { status: 'normal', delayMin: 0, label: '平常運転' }
    },
    expressStatus: 0,
    trainDelays: {}, // trainNumber or keyword -> { delayMin, isCancelled, note }
    bulletins: [],
    error: null
  };
}

/**
 * ローカルプロキシ (/api/jr-status) からJR北海道公式運行情報を取得・解析
 */
export async function fetchJrOfficialStatus() {
  const state = createEmptyDelayState();
  try {
    const res = await fetch('./api/jr-status', { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    state.ok = Boolean(data.ok);
    state.officialTime = data.officialTime || '';
    state.fetchedAt = data.fetchedAt || '';
    state.sourceUrl = data.sourceUrl || state.sourceUrl;

    if (!data.ok) {
      state.error = data.error || '運行情報の取得に失敗しました';
      return state;
    }

    const doto = data.doto || {};
    const dohoku = data.dohoku || {};
    const s4 = doto.senkuStatus || {};
    const s5 = dohoku.senkuStatus || {};

    state.expressStatus = Number(s4.express || s5.express || 0);

    // 概況メッセージ収集（重複排除）
    const seenTitles = new Set();
    const rawGaikyo = [...(dohoku.gaikyo || []), ...(doto.gaikyo || [])];
    for (const g of rawGaikyo) {
      const title = cleanHtmlText(g.title);
      const body = cleanHtmlText(g.honbun);
      if (!title && (!body || body.includes('遅れに関する情報はありません'))) continue;
      const key = `${title}|${body.slice(0, 40)}`;
      if (seenTitles.has(key)) continue;
      seenTitles.add(key);
      state.bulletins.push({
        time: cleanHtmlText(g.time),
        title: title || 'JR北海道 運行情報',
        body,
        eikyo: g.eikyo || {}
      });
    }

    // 個別遅延列車（chienTrains）と運休列車（unkyuTrains）の解析
    const allChien = [...(dohoku.chienTrains || []), ...(doto.chienTrains || [])];
    const allUnkyu = [...(dohoku.unkyuTrains || []), ...(doto.unkyuTrains || [])];

    for (const item of allChien) {
      const text = cleanHtmlText(JSON.stringify(item));
      const delayMin = extractDelayMinutesFromText(text) || 20;
      const numMatch = text.match(/\b(\d{2,4}D)\b/i);
      if (numMatch) {
        state.trainDelays[numMatch[1].toUpperCase()] = { delayMin, isCancelled: false, note: text };
      }
    }
    for (const item of allUnkyu) {
      const text = cleanHtmlText(JSON.stringify(item));
      const numMatch = text.match(/\b(\d{2,4}D)\b/i);
      if (numMatch) {
        state.trainDelays[numMatch[1].toUpperCase()] = { delayMin: 0, isCancelled: true, note: text };
      }
    }

    // 線区別のステータス設定（石北・宗谷・釧網）
    const lineMapping = [
      { id: 'sekihoku', flag: Number(s4.sekihoku || s5.sekihoku || 0), keywords: ['石北', 'オホーツク', '大雪'] },
      { id: 'soya', flag: Number(s4.soya || s5.soya || 0), keywords: ['宗谷', 'サロベツ', 'なよろ'] },
      { id: 'senmo', flag: Number(s4.senmo || s5.senmo || 0), keywords: ['釧網', 'しれとこ'] }
    ];

    const fullBulletinText = state.bulletins.map((b) => `${b.title} ${b.body}`).join(' ');

    for (const lm of lineMapping) {
      const mentioned = lm.keywords.some((kw) => fullBulletinText.includes(kw));
      if (lm.flag > 0 || mentioned) {
        // 本文に分数記載があれば採用、なければJR北海道の公表基準（概ね30分前後）を推定目安として表示
        const extracted = extractDelayMinutesFromText(fullBulletinText);
        const estDelay = extracted > 0 ? extracted : 20;
        state.lineStatus[lm.id] = {
          status: 'delay',
          delayMin: estDelay,
          label: `遅れ発生（約+${estDelay}分）`
        };
      } else {
        state.lineStatus[lm.id] = {
          status: 'normal',
          delayMin: 0,
          label: '平常運転'
        };
      }
    }

    return state;
  } catch (err) {
    state.error = err.message;
    return state;
  }
}

/**
 * シミュレーションモードが選ばれている場合は上書きした遅延状態を返す
 */
export function resolveEffectiveDelayState(officialState, simPresetId = 'live') {
  if (!simPresetId || simPresetId === 'live') {
    return { ...officialState, mode: 'live' };
  }

  const preset = DELAY_SIM_PRESETS[simPresetId];
  if (!preset) return { ...officialState, mode: 'live' };

  const lineStatus = {};
  for (const lineId of ['sekihoku', 'soya', 'senmo']) {
    const d = preset.lineDelays[lineId] || 0;
    lineStatus[lineId] =
      d > 0
        ? { status: 'delay', delayMin: d, label: `+${d}分遅れ（シミュレーション）` }
        : { status: 'normal', delayMin: 0, label: '平常運転' };
  }

  return {
    ...officialState,
    mode: simPresetId,
    lineStatus,
    bulletins: [
      {
        time: 'シミュレーション中',
        title: preset.label,
        body: preset.reason,
        isSimulated: true
      },
      ...(officialState.bulletins || [])
    ]
  };
}

/**
 * 特定列車の遅延分数・運休状態を取得
 */
export function getTrainDelayInfo(train, delayState) {
  if (!delayState) return { delayMin: 0, isDelayed: false, isCancelled: false, reason: '' };

  // 個別列車番号マッチを最優先
  const byNum = delayState.trainDelays?.[train.number?.toUpperCase()];
  if (byNum) {
    return {
      delayMin: byNum.delayMin || 0,
      isDelayed: (byNum.delayMin || 0) > 0,
      isCancelled: Boolean(byNum.isCancelled),
      reason: byNum.note || ''
    };
  }

  // 線区ステータスからの遅延反映
  const ls = delayState.lineStatus?.[train.lineId];
  if (ls && ls.delayMin > 0) {
    return {
      delayMin: ls.delayMin,
      isDelayed: true,
      isCancelled: false,
      reason: ls.label
    };
  }

  // 札幌直通特急（オホーツク・宗谷）で expressStatus > 0 の場合（道央圏の遅れ波及）
  if (
    delayState.mode === 'live' &&
    delayState.expressStatus > 0 &&
    train.category === 'limited_express' &&
    (train.name.includes('オホーツク') || train.name === '特急 宗谷')
  ) {
    const bText = (delayState.bulletins || []).map((b) => `${b.title} ${b.body}`).join(' ');
    const mins = extractDelayMinutesFromText(bText) || 15;
    return {
      delayMin: mins,
      isDelayed: true,
      isCancelled: false,
      reason: `札幌圏特急遅延波及（目安 +${mins}分）`
    };
  }

  return { delayMin: 0, isDelayed: false, isCancelled: false, reason: '' };
}
