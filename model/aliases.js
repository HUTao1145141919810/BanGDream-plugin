// 新邦角色与乐团的常用别名，统一为后端识别的名称

const CHARACTER_GROUPS = [
  ['灯', ['高松灯', '高松燈', '高松 燈', 'Takamatsu Tomori', 'Tomori Takamatsu', 'Tomori', 'ともり', 'たかまつともり', '小灯', '偷摸零']],
  ['爱音', ['千早爱音', '千早愛音', '千早 愛音', 'Chihaya Anon', 'Anon Chihaya', 'Anon', 'あのん', 'ちはやあのん', '爱音酱', '愛音醬']],
  ['乐奈', ['要乐奈', '要樂奈', '要 楽奈', 'Kaname Rana', 'Rana Kaname', 'Rana', 'らな', 'かなめらな', '猫猫', '野猫']],
  ['爽世', ['长崎爽世', '長崎爽世', '長崎 そよ', 'Nagasaki Soyo', 'Soyo Nagasaki', 'Soyo', 'そよ', 'ながさきそよ', '素世', 'soy']],
  ['立希', ['椎名立希', '椎名 立希', 'Shiina Taki', 'Taki Shiina', 'Taki', 'たき', 'しいなたき']],
  ['初华', ['三角初华', '三角初華', '三角 初華', 'Misumi Uika', 'Uika Misumi', 'Uika', 'ういか', 'みすみういか', 'Doloris', 'ドロリス', 'どろりす']],
  ['睦', ['若叶睦', '若葉睦', '若葉 睦', 'Wakaba Mutsumi', 'Mutsumi Wakaba', 'Mutsumi', 'むつみ', 'わかばむつみ', '睦头人', 'Mortis', 'モーティス', 'もーてぃす']],
  ['海铃', ['八幡海铃', '八幡海鈴', '八幡 海鈴', 'Yahata Umiri', 'Umiri Yahata', 'Umiri', 'うみり', 'やはたうみり', 'Timoris', 'ティモリス', 'てぃもりす']],
  ['若麦', ['祐天寺若麦', '祐天寺若麥', '祐天寺 にゃむ', 'Yutenji Nyamu', 'Nyamu Yutenji', 'Nyamu', 'にゃむ', 'ゆうてんじにゃむ', '喵梦', '猫梦', 'Amoris', 'アモーリス', 'あもーりす']],
  ['祥子', ['丰川祥子', '豐川祥子', '豊川祥子', '豊川 祥子', 'Togawa Sakiko', 'Toyokawa Sakiko', 'Sakiko Togawa', 'Sakiko', 'さきこ', 'とがわさきこ', '大祥', '大祥老师', '小祥', '祥', 'Oblivionis', 'オブリビオニス', 'おぶりびおにす']],
  ['阿拉蕾', ['仲町阿拉蕾', '仲町 あられ', 'Nakamachi Arale', 'Arale Nakamachi', 'Arale', 'あられ', 'なかまちあられ']],
  ['野乃花', ['宫永野乃花', '宮永野乃花', '宮永 ののか', 'Miyanaga Nonoka', 'Nonoka Miyanaga', 'Nonoka', 'ののか', 'みやながののか']],
  ['律', ['峰月律', '峰月 律', 'Minetsuki Ritsu', 'Ritsu Minetsuki', 'Ritsu', 'りつ', 'みねつきりつ']],
  ['都子', ['藤都子', '藤 都子', 'Fuji Miyako', 'Miyako Fuji', 'Miyako', 'みやこ', 'ふじみやこ']],
  ['由乃', ['千石由乃', '千石 ユノ', 'Sengoku Yuno', 'Yuno Sengoku', 'Yuno', 'ゆの', 'せんごくゆの']],
  ['萤', ['汐见萤', '汐見螢', '汐見 蛍', 'Shiomi Hotaru', 'Hotaru Shiomi', 'Hotaru', 'ほたる', 'しおみほたる']],
  ['枣', ['伊泽枣', '伊澤棗', '伊沢 なつめ', 'Izawa Natsume', 'Natsume Izawa', 'Natsume', 'なつめ', 'いざわなつめ']],
  ['凪', ['琴平凪', '琴平 凪', 'Kotohira Nagi', 'Nagi Kotohira', 'Nagi', 'なぎ', 'ことひらなぎ']],
  ['茉幌', ['滨崎茉幌', '濱崎茉幌', '浜崎 まほろ', 'Hamasaki Mahoro', 'Mahoro Hamasaki', 'Mahoro', 'まほろ', 'はまさきまほろ']],
  ['朋花', ['和泉朋花', '和泉 朋花', 'Izumi Houka', 'Houka Izumi', 'Houka', 'ほうか', 'いずみほうか']],
  ['蕾叶', ['须贺蕾叶', '須賀蕾葉', '須賀 蕾叶', 'Suga Raika', 'Raika Suga', 'Raika', 'らいか', 'すがらいか']],
  ['心玖', ['马桥心玖', '馬橋心玖', '馬橋 心玖', 'Mahashi Miku', 'Miku Mahashi', 'Miku', 'みく', 'まはしみく']],
  ['蓬咲', ['矢仓蓬咲', '矢倉蓬咲', '矢倉 蓬咲', 'Yakura Yomogi', 'Yomogi Yakura', 'Yomogi', 'よもぎ', 'やくらよもぎ']],
  ['千樱梨', ['梅里千樱梨', '梅里千櫻梨', '梅里 ちえり', 'Umezato Chieri', 'Chieri Umezato', 'Chieri', 'ちえり', 'うめざとちえり']],
  ['宁月', ['四宫宁月', '四宮寧月', '四宮 寧月', 'Shinomiya Shizuku', 'Shizuku Shinomiya', 'Shizuku', 'しずく', 'しのみやしずく']],
  ['奏多', ['泽海奏多', '澤海奏多', '沢海 奏多', 'Sawami Kanata', 'Kanata Sawami', 'Kanata', 'かなた', 'さわみかなた']],
]

const BAND_GROUPS = [
  ['MyGO!!!!!', ['MyGO', 'MyGO!!!!!', 'mygo', '迷途之子', '迷子', '迷途之子!!!!!', 'マイゴ']],
  ['Ave Mujica', ['Ave Mujica', 'AveMujica', 'avemujica', '母鸡卡', '颂乐人偶', '頌樂人偶', '阿维穆吉卡', 'アヴェムジカ']],
  ['梦限大MewType', ['梦限大MewType', '夢限大MewType', '梦限大', '夢限大', 'MewType', 'Yumemita', 'みゅーたいぷ']],
  ['millsage', ['millsage', 'mill sage', 'ミルセージ']],
  ['一家Dumb Rock!', ['一家Dumb Rock!', '一家DumbRock', 'Dumb Rock', 'DumbRock', 'Ikkadumbrock', '一家']],
]

function normalizeKey(text) {
  return String(text ?? '').trim().toLowerCase().replace(/[^0-9a-z一-鿿぀-ヿ가-힯]/g, '')
}

function buildAliasMap(groups) {
  const map = new Map()
  for (const [canonical, aliases] of groups) {
    for (const alias of [canonical, ...aliases]) {
      const key = normalizeKey(alias)
      if (key) map.set(key, canonical)
    }
  }
  return map
}

const characterMap = buildAliasMap(CHARACTER_GROUPS)
const bandMap = buildAliasMap(BAND_GROUPS)

function matchAlias(text, map, options = {}) {
  const raw = String(text ?? '').trim()
  if (!raw) return raw
  const key = normalizeKey(raw)
  if (!key) return raw
  if (map.has(key)) return map.get(key)

  const minPrefix = options.minPrefix ?? 2
  if (key.length >= minPrefix) {
    const hits = new Set()
    for (const [alias, canonical] of map) {
      if (alias.startsWith(key)) hits.add(canonical)
    }
    if (hits.size === 1) return [...hits][0]
  }
  return raw
}

export function normalizeCharacterQuery(text) {
  return matchAlias(text, characterMap, { minPrefix: 2 })
}

export function normalizeBandQuery(text) {
  return matchAlias(text, bandMap, { minPrefix: 3 })
}

export function normalizeSearchQuery(text) {
  const band = matchAlias(text, bandMap, { minPrefix: 3 })
  if (band !== String(text ?? '').trim()) return band
  return matchAlias(text, characterMap, { minPrefix: 2 })
}