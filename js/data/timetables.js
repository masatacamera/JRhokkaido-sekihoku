// JR北海道 2025-2026 ダイヤモデル（石北本線・宗谷本線・釧網本線）
// 各列車は停車駅と時刻を定義。停車しない中間駅の「推定通過時刻」は
// railEngine.js が駅間営業キロから自動補間して算出します。

export const TRAIN_CATEGORIES = {
  limited_express: { label: '特急', short: '特急', color: '#EF4444', bg: 'rgba(239, 68, 68, 0.18)' },
  special_rapid: { label: '特別快速', short: '特快', color: '#F59E0B', bg: 'rgba(245, 158, 11, 0.2)' },
  rapid: { label: '快速', short: '快速', color: '#38BDF8', bg: 'rgba(56, 189, 248, 0.18)' },
  local: { label: '普通', short: '普通', color: '#94A3B8', bg: 'rgba(148, 163, 184, 0.16)' }
};

export const TRAINS = [
  // ==========================================
  // 石北本線（旭川 ⇄ 網走）
  // ==========================================
  // 特急オホーツク 下り
  {
    id: 'sekihoku-71D',
    lineId: 'sekihoku',
    number: '71D',
    name: '特急オホーツク1号',
    category: 'limited_express',
    direction: 'down',
    destination: '網走',
    note: 'キハ283系・全車指定席（札幌06:52発）',
    stops: [
      { stationId: 'A28', dep: '08:31' },
      { stationId: 'A43', arr: '09:16', dep: '09:17' },
      { stationId: 'A45', arr: '09:50', dep: '09:51' },
      { stationId: 'A48', arr: '10:09', dep: '10:10' },
      { stationId: 'A50', arr: '10:28', dep: '10:31' }, // 遠軽スイッチバック
      { stationId: 'A53', arr: '10:49', dep: '10:50' },
      { stationId: 'A56', arr: '11:10', dep: '11:11' },
      { stationId: 'A60', arr: '11:30', dep: '11:32' },
      { stationId: 'A65', arr: '11:53', dep: '11:54' },
      { stationId: 'A67', arr: '12:04', dep: '12:05' },
      { stationId: 'A69', arr: '12:17' }
    ]
  },
  {
    id: 'sekihoku-73D',
    lineId: 'sekihoku',
    number: '73D',
    name: '特急オホーツク3号',
    category: 'limited_express',
    direction: 'down',
    destination: '網走',
    note: 'キハ283系・全車指定席（札幌15:30発）',
    stops: [
      { stationId: 'A28', dep: '17:08' },
      { stationId: 'A43', arr: '17:52', dep: '17:53' },
      { stationId: 'A45', arr: '18:27', dep: '18:28' },
      { stationId: 'A48', arr: '18:46', dep: '18:47' },
      { stationId: 'A50', arr: '19:05', dep: '19:08' },
      { stationId: 'A53', arr: '19:26', dep: '19:27' },
      { stationId: 'A56', arr: '19:47', dep: '19:48' },
      { stationId: 'A60', arr: '20:07', dep: '20:09' },
      { stationId: 'A65', arr: '20:29', dep: '20:30' },
      { stationId: 'A67', arr: '20:40', dep: '20:41' },
      { stationId: 'A69', arr: '20:52' }
    ]
  },
  // 特急オホーツク 上り
  {
    id: 'sekihoku-72D',
    lineId: 'sekihoku',
    number: '72D',
    name: '特急オホーツク2号',
    category: 'limited_express',
    direction: 'up',
    destination: '札幌',
    note: 'キハ283系・全車指定席（札幌12:10着）',
    stops: [
      { stationId: 'A69', dep: '06:55' },
      { stationId: 'A67', arr: '07:08', dep: '07:09' },
      { stationId: 'A65', arr: '07:19', dep: '07:20' },
      { stationId: 'A60', arr: '07:41', dep: '07:43' },
      { stationId: 'A56', arr: '08:02', dep: '08:03' },
      { stationId: 'A53', arr: '08:23', dep: '08:24' },
      { stationId: 'A50', arr: '08:41', dep: '08:44' },
      { stationId: 'A48', arr: '09:02', dep: '09:03' },
      { stationId: 'A45', arr: '09:21', dep: '09:22' },
      { stationId: 'A43', arr: '09:53', dep: '09:54' },
      { stationId: 'A28', arr: '10:33' }
    ]
  },
  {
    id: 'sekihoku-74D',
    lineId: 'sekihoku',
    number: '74D',
    name: '特急オホーツク4号',
    category: 'limited_express',
    direction: 'up',
    destination: '札幌',
    note: 'キハ283系・全車指定席（札幌20:02着）',
    stops: [
      { stationId: 'A69', dep: '14:36' },
      { stationId: 'A67', arr: '14:49', dep: '14:50' },
      { stationId: 'A65', arr: '15:00', dep: '15:01' },
      { stationId: 'A60', arr: '15:22', dep: '15:24' },
      { stationId: 'A56', arr: '15:43', dep: '15:44' },
      { stationId: 'A53', arr: '16:04', dep: '16:05' },
      { stationId: 'A50', arr: '16:22', dep: '16:25' },
      { stationId: 'A48', arr: '16:43', dep: '16:44' },
      { stationId: 'A45', arr: '17:02', dep: '17:03' },
      { stationId: 'A43', arr: '17:35', dep: '17:36' },
      { stationId: 'A28', arr: '18:15' }
    ]
  },
  // 特別快速「大雪」下り・上り（H100形・全車自由席）
  {
    id: 'sekihoku-3581D',
    lineId: 'sekihoku',
    number: '3581D',
    name: '特別快速 大雪',
    category: 'special_rapid',
    direction: 'down',
    destination: '網走',
    note: 'H100形・全車自由席（ライラック13号接続）',
    stops: [
      { stationId: 'A28', dep: '12:38' },
      { stationId: 'A35', arr: '12:57', dep: '12:58' },
      { stationId: 'A43', arr: '13:26', dep: '13:27' },
      { stationId: 'A45', arr: '14:02', dep: '14:03' },
      { stationId: 'A48', arr: '14:21', dep: '14:22' },
      { stationId: 'A50', arr: '14:40', dep: '14:44' },
      { stationId: 'A53', arr: '15:02', dep: '15:03' },
      { stationId: 'A56', arr: '15:23', dep: '15:24' },
      { stationId: 'A60', arr: '15:44', dep: '15:46' },
      { stationId: 'A65', arr: '16:08', dep: '16:09' },
      { stationId: 'A67', arr: '16:19', dep: '16:20' },
      { stationId: 'A69', arr: '16:32' }
    ]
  },
  {
    id: 'sekihoku-3583D',
    lineId: 'sekihoku',
    number: '3583D',
    name: '特別快速 大雪',
    category: 'special_rapid',
    direction: 'down',
    destination: '網走',
    note: 'H100形・全車自由席（ライラック33号接続）',
    stops: [
      { stationId: 'A28', dep: '19:05' },
      { stationId: 'A35', arr: '19:24', dep: '19:25' },
      { stationId: 'A43', arr: '19:53', dep: '19:54' },
      { stationId: 'A45', arr: '20:28', dep: '20:29' },
      { stationId: 'A48', arr: '20:47', dep: '20:48' },
      { stationId: 'A50', arr: '21:06', dep: '21:10' },
      { stationId: 'A53', arr: '21:28', dep: '21:29' },
      { stationId: 'A56', arr: '21:48', dep: '21:49' },
      { stationId: 'A60', arr: '22:08', dep: '22:10' },
      { stationId: 'A65', arr: '22:31', dep: '22:32' },
      { stationId: 'A67', arr: '22:42', dep: '22:43' },
      { stationId: 'A69', arr: '22:54' }
    ]
  },
  {
    id: 'sekihoku-3582D',
    lineId: 'sekihoku',
    number: '3582D',
    name: '特別快速 大雪',
    category: 'special_rapid',
    direction: 'up',
    destination: '旭川',
    note: 'H100形・全車自由席（ライラック20号へ接続）',
    stops: [
      { stationId: 'A69', dep: '08:04' },
      { stationId: 'A67', arr: '08:16', dep: '08:17' },
      { stationId: 'A65', arr: '08:28', dep: '08:29' },
      { stationId: 'A60', arr: '08:50', dep: '08:52' },
      { stationId: 'A56', arr: '09:12', dep: '09:13' },
      { stationId: 'A53', arr: '09:33', dep: '09:34' },
      { stationId: 'A50', arr: '09:52', dep: '09:56' },
      { stationId: 'A48', arr: '10:14', dep: '10:15' },
      { stationId: 'A45', arr: '10:33', dep: '10:34' },
      { stationId: 'A43', arr: '11:06', dep: '11:07' },
      { stationId: 'A35', arr: '11:32', dep: '11:33' },
      { stationId: 'A28', arr: '11:51' }
    ]
  },
  {
    id: 'sekihoku-3584D',
    lineId: 'sekihoku',
    number: '3584D',
    name: '特別快速 大雪',
    category: 'special_rapid',
    direction: 'up',
    destination: '旭川',
    note: 'H100形・全車自由席（ライラック46号へ接続）',
    stops: [
      { stationId: 'A69', dep: '17:49' },
      { stationId: 'A67', arr: '18:02', dep: '18:03' },
      { stationId: 'A65', arr: '18:14', dep: '18:15' },
      { stationId: 'A60', arr: '18:36', dep: '18:38' },
      { stationId: 'A56', arr: '18:59', dep: '19:00' },
      { stationId: 'A53', arr: '19:20', dep: '19:21' },
      { stationId: 'A50', arr: '19:39', dep: '19:43' },
      { stationId: 'A48', arr: '20:01', dep: '20:02' },
      { stationId: 'A45', arr: '20:20', dep: '20:21' },
      { stationId: 'A43', arr: '20:54', dep: '20:55' },
      { stationId: 'A35', arr: '21:24', dep: '21:25' },
      { stationId: 'A28', arr: '21:44' }
    ]
  },
  // 石北本線 普通列車（主要区間便）
  {
    id: 'sekihoku-4521D',
    lineId: 'sekihoku',
    number: '4521D',
    name: '普通 旭川→上川',
    category: 'local',
    direction: 'down',
    destination: '上川',
    allStops: true,
    stops: [
      { stationId: 'A28', dep: '07:15' },
      { stationId: 'A35', arr: '07:42', dep: '07:43' },
      { stationId: 'A43', arr: '08:26' }
    ]
  },
  {
    id: 'sekihoku-4653D',
    lineId: 'sekihoku',
    number: '4653D',
    name: '普通 遠軽→網走',
    category: 'local',
    direction: 'down',
    destination: '網走',
    allStops: true,
    stops: [
      { stationId: 'A50', dep: '07:22' },
      { stationId: 'A56', arr: '08:11', dep: '08:12' },
      { stationId: 'A60', arr: '08:40', dep: '08:45' },
      { stationId: 'A65', arr: '09:14', dep: '09:15' },
      { stationId: 'A69', arr: '09:49' }
    ]
  },
  {
    id: 'sekihoku-4659D',
    lineId: 'sekihoku',
    number: '4659D',
    name: '普通 北見→網走',
    category: 'local',
    direction: 'down',
    destination: '網走',
    allStops: true,
    stops: [
      { stationId: 'A60', dep: '12:55' },
      { stationId: 'A65', arr: '13:24', dep: '13:25' },
      { stationId: 'A69', arr: '13:58' }
    ]
  },
  {
    id: 'sekihoku-4665D',
    lineId: 'sekihoku',
    number: '4665D',
    name: '普通 北見→網走',
    category: 'local',
    direction: 'down',
    destination: '網走',
    allStops: true,
    stops: [
      { stationId: 'A60', dep: '17:15' },
      { stationId: 'A65', arr: '17:45', dep: '17:46' },
      { stationId: 'A69', arr: '18:20' }
    ]
  },
  {
    id: 'sekihoku-4654D',
    lineId: 'sekihoku',
    number: '4654D',
    name: '普通 網走→北見',
    category: 'local',
    direction: 'up',
    destination: '北見',
    allStops: true,
    stops: [
      { stationId: 'A69', dep: '09:12' },
      { stationId: 'A65', arr: '09:46', dep: '09:47' },
      { stationId: 'A60', arr: '10:16' }
    ]
  },
  {
    id: 'sekihoku-4662D',
    lineId: 'sekihoku',
    number: '4662D',
    name: '普通 網走→遠軽',
    category: 'local',
    direction: 'up',
    destination: '遠軽',
    allStops: true,
    stops: [
      { stationId: 'A69', dep: '15:52' },
      { stationId: 'A65', arr: '16:26', dep: '16:27' },
      { stationId: 'A60', arr: '16:58', dep: '17:04' },
      { stationId: 'A56', arr: '17:32', dep: '17:33' },
      { stationId: 'A50', arr: '18:22' }
    ]
  },

  // ==========================================
  // 宗谷本線（旭川 ⇄ 稚内）
  // ==========================================
  {
    id: 'soya-51D',
    lineId: 'soya',
    number: '51D',
    name: '特急 宗谷',
    category: 'limited_express',
    direction: 'down',
    destination: '稚内',
    note: 'キハ261系・全車指定席（札幌07:30発）',
    stops: [
      { stationId: 'A28', dep: '09:05' },
      { stationId: 'W38', arr: '09:37', dep: '09:38' },
      { stationId: 'W42', arr: '09:51', dep: '09:52' },
      { stationId: 'W48', arr: '10:08', dep: '10:10' },
      { stationId: 'W54', arr: '10:27', dep: '10:28' },
      { stationId: 'W61', arr: '10:56', dep: '10:57' },
      { stationId: 'W64', arr: '11:24', dep: '11:25' },
      { stationId: 'W72', arr: '11:55', dep: '11:56' },
      { stationId: 'W74', arr: '12:09', dep: '12:10' },
      { stationId: 'W79', arr: '12:38', dep: '12:39' },
      { stationId: 'W80', arr: '12:42' }
    ]
  },
  {
    id: 'soya-61D',
    lineId: 'soya',
    number: '61D',
    name: '特急 サロベツ1号',
    category: 'limited_express',
    direction: 'down',
    destination: '稚内',
    note: 'キハ261系・全車指定席（旭川発着）',
    stops: [
      { stationId: 'A28', dep: '13:35' },
      { stationId: 'W38', arr: '14:07', dep: '14:08' },
      { stationId: 'W42', arr: '14:21', dep: '14:22' },
      { stationId: 'W48', arr: '14:38', dep: '14:40' },
      { stationId: 'W54', arr: '14:58', dep: '14:59' },
      { stationId: 'W61', arr: '15:27', dep: '15:28' },
      { stationId: 'W64', arr: '15:55', dep: '15:56' },
      { stationId: 'W72', arr: '16:26', dep: '16:27' },
      { stationId: 'W74', arr: '16:40', dep: '16:41' },
      { stationId: 'W79', arr: '17:10', dep: '17:11' },
      { stationId: 'W80', arr: '17:15' }
    ]
  },
  {
    id: 'soya-62D',
    lineId: 'soya',
    number: '62D',
    name: '特急 サロベツ2号',
    category: 'limited_express',
    direction: 'up',
    destination: '旭川',
    note: 'キハ261系・全車指定席（旭川でライラック接続）',
    stops: [
      { stationId: 'W80', dep: '06:36' },
      { stationId: 'W79', arr: '06:39', dep: '06:40' },
      { stationId: 'W74', arr: '07:09', dep: '07:10' },
      { stationId: 'W72', arr: '07:23', dep: '07:24' },
      { stationId: 'W64', arr: '07:54', dep: '07:55' },
      { stationId: 'W61', arr: '08:23', dep: '08:24' },
      { stationId: 'W54', arr: '08:52', dep: '08:53' },
      { stationId: 'W48', arr: '09:11', dep: '09:13' },
      { stationId: 'W42', arr: '09:29', dep: '09:30' },
      { stationId: 'W38', arr: '09:44', dep: '09:45' },
      { stationId: 'A28', arr: '10:19' }
    ]
  },
  {
    id: 'soya-52D',
    lineId: 'soya',
    number: '52D',
    name: '特急 宗谷',
    category: 'limited_express',
    direction: 'up',
    destination: '札幌',
    note: 'キハ261系・全車指定席（札幌22:57着）',
    stops: [
      { stationId: 'W80', dep: '17:44' },
      { stationId: 'W79', arr: '17:47', dep: '17:48' },
      { stationId: 'W74', arr: '18:17', dep: '18:18' },
      { stationId: 'W72', arr: '18:31', dep: '18:32' },
      { stationId: 'W64', arr: '19:03', dep: '19:04' },
      { stationId: 'W61', arr: '19:31', dep: '19:32' },
      { stationId: 'W54', arr: '20:00', dep: '20:01' },
      { stationId: 'W48', arr: '20:19', dep: '20:21' },
      { stationId: 'W42', arr: '20:37', dep: '20:38' },
      { stationId: 'W38', arr: '20:52', dep: '20:53' },
      { stationId: 'A28', arr: '21:25' }
    ]
  },
  // 快速なよろ
  {
    id: 'soya-3321D',
    lineId: 'soya',
    number: '3321D',
    name: '快速 なよろ1号',
    category: 'rapid',
    direction: 'down',
    destination: '名寄',
    stops: [
      { stationId: 'A28', dep: '07:45' },
      { stationId: 'W31', arr: '07:57', dep: '07:58' },
      { stationId: 'W34', arr: '08:07', dep: '08:08' },
      { stationId: 'W38', arr: '08:29', dep: '08:30' },
      { stationId: 'W40', arr: '08:38', dep: '08:39' },
      { stationId: 'W42', arr: '08:48', dep: '08:49' },
      { stationId: 'W46', arr: '09:02', dep: '09:03' },
      { stationId: 'W47', arr: '09:09', dep: '09:10' },
      { stationId: 'W48', arr: '09:13' }
    ]
  },
  {
    id: 'soya-3324D',
    lineId: 'soya',
    number: '3324D',
    name: '快速 なよろ4号',
    category: 'rapid',
    direction: 'up',
    destination: '旭川',
    stops: [
      { stationId: 'W48', dep: '12:20' },
      { stationId: 'W47', arr: '12:23', dep: '12:24' },
      { stationId: 'W46', arr: '12:30', dep: '12:31' },
      { stationId: 'W42', arr: '12:45', dep: '12:46' },
      { stationId: 'W40', arr: '12:55', dep: '12:56' },
      { stationId: 'W38', arr: '13:05', dep: '13:06' },
      { stationId: 'W34', arr: '13:26', dep: '13:27' },
      { stationId: 'W31', arr: '13:36', dep: '13:37' },
      { stationId: 'A28', arr: '13:49' }
    ]
  },
  // 宗谷本線 普通列車（名寄〜稚内 縦断便 & 旭川〜名寄）
  {
    id: 'soya-4323D',
    lineId: 'soya',
    number: '4323D',
    name: '普通 名寄→稚内',
    category: 'local',
    direction: 'down',
    destination: '稚内',
    allStops: true,
    stops: [
      { stationId: 'W48', dep: '06:03' },
      { stationId: 'W61', arr: '07:10', dep: '07:15' },
      { stationId: 'W72', arr: '08:40', dep: '08:48' },
      { stationId: 'W80', arr: '10:08' }
    ]
  },
  {
    id: 'soya-4326D',
    lineId: 'soya',
    number: '4326D',
    name: '普通 稚内→名寄',
    category: 'local',
    direction: 'up',
    destination: '名寄',
    allStops: true,
    stops: [
      { stationId: 'W80', dep: '10:27' },
      { stationId: 'W72', arr: '11:48', dep: '11:55' },
      { stationId: 'W61', arr: '13:18', dep: '13:24' },
      { stationId: 'W48', arr: '14:32' }
    ]
  },
  {
    id: 'soya-327D',
    lineId: 'soya',
    number: '327D',
    name: '普通 旭川→名寄',
    category: 'local',
    direction: 'down',
    destination: '名寄',
    allStops: true,
    stops: [
      { stationId: 'A28', dep: '16:10' },
      { stationId: 'W42', arr: '17:20', dep: '17:22' },
      { stationId: 'W48', arr: '17:52' }
    ]
  },

  // ==========================================
  // 釧網本線（網走 ⇄ 釧路）
  // ==========================================
  {
    id: 'senmo-3727D',
    lineId: 'senmo',
    number: '3727D',
    name: 'しれとこ摩周号（普通）',
    category: 'rapid',
    direction: 'up',
    destination: '網走',
    note: '観光愛称列車・景勝区間で減速運転（冬季は原生花園・細岡通過）',
    allStops: true,
    skipSeasonal: true,
    stops: [
      { stationId: 'K53', dep: '08:52' },
      { stationId: 'B58', arr: '09:26', dep: '09:27' },
      { stationId: 'B61', arr: '09:50', dep: '09:52' },
      { stationId: 'B64', arr: '10:22', dep: '10:24' },
      { stationId: 'B66', arr: '10:42', dep: '10:43' },
      { stationId: 'B72', arr: '11:30', dep: '11:33' },
      { stationId: 'B76', arr: '12:04', dep: '12:05' },
      { stationId: 'A69', arr: '12:20' }
    ]
  },
  {
    id: 'senmo-3728D',
    lineId: 'senmo',
    number: '3728D',
    name: 'しれとこ摩周号（普通）',
    category: 'rapid',
    direction: 'down',
    destination: '釧路',
    note: '観光愛称列車・オホーツク海＆釧路湿原沿いを走行',
    allStops: true,
    skipSeasonal: true,
    stops: [
      { stationId: 'A69', dep: '12:42' },
      { stationId: 'B76', arr: '12:57', dep: '12:58' },
      { stationId: 'B72', arr: '13:30', dep: '13:33' },
      { stationId: 'B66', arr: '14:21', dep: '14:22' },
      { stationId: 'B64', arr: '14:40', dep: '14:42' },
      { stationId: 'B61', arr: '15:11', dep: '15:13' },
      { stationId: 'B58', arr: '15:36', dep: '15:37' },
      { stationId: 'K53', arr: '16:12' }
    ]
  },
  {
    id: 'senmo-4725D',
    lineId: 'senmo',
    number: '4725D',
    name: '普通 網走→釧路',
    category: 'local',
    direction: 'down',
    destination: '釧路',
    allStops: true,
    skipSeasonal: true,
    stops: [
      { stationId: 'A69', dep: '06:41' },
      { stationId: 'B72', arr: '07:28', dep: '07:32' },
      { stationId: 'B64', arr: '08:38', dep: '08:40' },
      { stationId: 'B61', arr: '09:08', dep: '09:10' },
      { stationId: 'K53', arr: '10:05' }
    ]
  },
  {
    id: 'senmo-4731D',
    lineId: 'senmo',
    number: '4731D',
    name: '普通 網走→釧路',
    category: 'local',
    direction: 'down',
    destination: '釧路',
    allStops: true,
    skipSeasonal: true,
    stops: [
      { stationId: 'A69', dep: '15:10' },
      { stationId: 'B72', arr: '15:56', dep: '16:00' },
      { stationId: 'B64', arr: '17:06', dep: '17:08' },
      { stationId: 'B61', arr: '17:36', dep: '17:38' },
      { stationId: 'K53', arr: '18:34' }
    ]
  },
  {
    id: 'senmo-4726D',
    lineId: 'senmo',
    number: '4726D',
    name: '普通 釧路→網走',
    category: 'local',
    direction: 'up',
    destination: '網走',
    allStops: true,
    skipSeasonal: true,
    stops: [
      { stationId: 'K53', dep: '06:06' },
      { stationId: 'B61', arr: '07:01', dep: '07:03' },
      { stationId: 'B64', arr: '07:31', dep: '07:33' },
      { stationId: 'B72', arr: '08:40', dep: '08:43' },
      { stationId: 'A69', arr: '09:30' }
    ]
  },
  {
    id: 'senmo-4732D',
    lineId: 'senmo',
    number: '4732D',
    name: '普通 釧路→網走',
    category: 'local',
    direction: 'up',
    destination: '網走',
    allStops: true,
    skipSeasonal: true,
    stops: [
      { stationId: 'K53', dep: '14:15' },
      { stationId: 'B61', arr: '15:10', dep: '15:12' },
      { stationId: 'B64', arr: '15:40', dep: '15:42' },
      { stationId: 'B72', arr: '16:48', dep: '16:51' },
      { stationId: 'A69', arr: '17:39' }
    ]
  },
  {
    id: 'senmo-4734D',
    lineId: 'senmo',
    number: '4734D',
    name: '普通 網走→知床斜里',
    category: 'local',
    direction: 'down',
    destination: '知床斜里',
    allStops: true,
    skipSeasonal: true,
    stops: [
      { stationId: 'A69', dep: '18:45' },
      { stationId: 'B76', arr: '19:00', dep: '19:01' },
      { stationId: 'B72', arr: '19:33' }
    ]
  }
];
