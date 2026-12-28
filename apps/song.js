import { TsuguClient, readConfig, normalizeServers } from '../model/api.js'
import { searchSongs, getSongMeta } from '../model/bestdori.js'

const PREFIX = '#?(?:邦多利|邦邦|bdl|bangdream)'

function pickTrailingServers(text) {
  const m = text.match(/^(.*?)\s+((?:jp|en|tw|cn|kr|日|国际|台|国服|韩)(?:\s+(?:jp|en|tw|cn|kr|日|国际|台|国服|韩))*)\s*$/i)
  if (!m) return { rest: text.trim(), servers: [] }
  const map = { jp: 'jp', en: 'en', tw: 'tw', cn: 'cn', kr: 'kr', 日: 'jp', 国际: 'en', 台: 'tw', 国服: 'cn', 韩: 'kr' }
  const servers = m[2].split(/\s+/).map(s => map[s.toLowerCase()]).filter(Boolean)
  return { rest: m[1].trim(), servers: [...new Set(servers)] }
}

const DIFF = { ez: 0, easy: 0, nm: 1, normal: 1, hd: 2, hard: 2, ex: 3, expert: 3, sp: 4, special: 4 }

export class BangDreamSong extends plugin {
  constructor() {
    super({
      name: 'BangDream-song',
      dsc: '查曲、谱面、随机曲、定数表',
      event: 'message',
      priority: 1,
      rule: [
        { reg: new RegExp(`^${PREFIX}\\s*查曲\\s+(.+)$`, 'i'), fnc: 'searchSong' },
        { reg: new RegExp(`^${PREFIX}\\s*谱面\\s+(.+)$`, 'i'), fnc: 'songChart' },
        { reg: new RegExp(`^${PREFIX}\\s*(?:随机曲|随机歌|随机一首)$`, 'i'), fnc: 'songRandom' },
        { reg: new RegExp(`^${PREFIX}\\s*定数\\s+(.+)$`, 'i'), fnc: 'songMeta' },
      ],
    })
  }

  async searchSong(e) {
    const cfg = readConfig()
    const api = new TsuguClient(cfg)
    const raw = e.msg.replace(new RegExp(`^${PREFIX}\\s*查曲\\s*`, 'i'), '').trim()
    if (!raw) return e.reply('用法：#邦多利查曲 <歌名/ID> [服务器]')

    const { rest, servers } = pickTrailingServers(raw)
    const displayList = servers.length ? normalizeServers(servers) : api.defaultServer

    let query = rest
    let localHits = null
    if (!/^\d+$/.test(rest)) {
      try {
        localHits = await searchSongs(rest)
        if (localHits.length === 1) {
          query = String(localHits[0].id)
        } else if (localHits.length > 1) {
          const list = localHits.slice(0, 10).map(h => `  ${h.id}. ${h.title}`).join('\n')
          return e.reply(`搜到 ${localHits.length} 首歌，用 ID 查具体的：\n${list}\n例如：#邦多利查曲 ${localHits[0].id}`)
        }
      } catch (err) {
        logger.warn('[BanGDream] 本地搜歌失败，fallback 到后端:', err.message)
      }
    }

    try {
      const res = await api.call('/searchSong', {
        displayedServerList: displayList,
        text: query,
        compress: api.compress,
      })
      if (localHits && localHits.length === 0 && Array.isArray(res)) {
        const onlyText = res.filter(i => i.type !== 'base64').map(i => i.string).join('')
        if (onlyText.includes('没有搜索到') || onlyText.includes('错误')) {
          return e.reply(`没搜到「${rest}」。试试日文原名或英文名，比如：#邦多利查曲 だれかの心臓`)
        }
      }
      return api.flush(e, res)
    } catch (err) {
      logger.error('[BanGDream] 查曲失败:', err.message)
      return e.reply('查曲失败：' + err.message)
    }
  }

  async songChart(e) {
    const cfg = readConfig()
    const api = new TsuguClient(cfg)
    const raw = e.msg.replace(new RegExp(`^${PREFIX}\\s*谱面\\s*`, 'i'), '').trim()
    const parts = raw.split(/\s+/).filter(Boolean)
    if (!parts.length || !/^\d+$/.test(parts[0])) {
      if (parts.length) {
        try {
          const hits = await searchSongs(parts[0])
          if (hits.length === 1) parts[0] = String(hits[0].id)
          else if (hits.length > 1) {
            const list = hits.slice(0, 10).map(h => `  ${h.id}. ${h.title}`).join('\n')
            return e.reply(`搜到 ${hits.length} 首歌，用 ID 查谱面：\n${list}`)
          }
        } catch {}
      }
      if (!/^\d+$/.test(parts[0])) {
        return e.reply('用法：#邦多利谱面 <歌曲ID> [EZ|NM|HD|EX|SP] [服务器]\n先 #邦多利查曲 搜到歌，图上有歌曲 ID')
      }
    }
    const songId = parseInt(parts[0], 10)
    let difficultyId = 3
    let mirror = false
    const extra = parts.slice(1).filter(p => {
      const lower = p.toLowerCase()
      if (DIFF[lower] !== undefined) { difficultyId = DIFF[lower]; return false }
      if (['mirror', '镜像', '反转'].includes(lower)) { mirror = true; return false }
      return true
    })
    const { rest, servers } = pickTrailingServers(extra.join(' '))
    const displayList = servers.length ? normalizeServers(servers) : api.defaultServer
    try {
      const res = await api.call('/songChart', {
        displayedServerList: displayList, songId, difficultyId, mirror, compress: api.compress,
      })
      return api.flush(e, res)
    } catch (err) {
      logger.error('[BanGDream] 谱面失败:', err.message)
      return e.reply('查谱面失败：' + err.message)
    }
  }

  async songRandom(e) {
    const cfg = readConfig()
    const api = new TsuguClient(cfg)
    try {
      const res = await api.call('/songRandom', {
        mainServer: api.defaultServer[0] ?? 0,
        compress: api.compress,
      })
      return api.flush(e, res)
    } catch (err) {
      logger.error('[BanGDream] 随机曲失败:', err.message)
      return e.reply('随机曲失败：' + err.message)
    }
  }

  async songMeta(e) {
    const cfg = readConfig()
    const api = new TsuguClient(cfg)
    const raw = e.msg.replace(new RegExp(`^${PREFIX}\\s*定数\\s*`, 'i'), '').trim()
    if (!raw) return e.reply('用法：#邦多利定数 <歌名/ID>')

    let songId = null
    if (/^\d+$/.test(raw)) {
      songId = parseInt(raw, 10)
    } else {
      try {
        const hits = await searchSongs(raw)
        if (hits.length === 1) songId = hits[0].id
        else if (hits.length > 1) {
          const list = hits.slice(0, 10).map(h => `  ${h.id}. ${h.title}`).join('\n')
          return e.reply(`搜到 ${hits.length} 首歌，用 ID 查定数：\n${list}`)
        } else {
          return e.reply(`没搜到「${raw}」。试试日文原名，比如：#邦多利定数 だれかの心臓`)
        }
      } catch (err) {
        logger.error('[BanGDream] 搜索失败:', err.message)
        return e.reply('搜索失败：' + err.message)
      }
    }

    try {
      const meta = await getSongMeta(songId)
      if (!meta) return e.reply(`没找到歌曲 ID ${songId}`)
      const lines = [
        `【${meta.title}】`,
        `ID: ${meta.id}`,
        ...meta.diffs.map(d => `  ${d.name}: ${d.playLevel}`),
      ]
      return e.reply(lines.join('\n'))
    } catch (err) {
      logger.error('[BanGDream] 定数查询失败:', err.message)
      return e.reply('定数查询失败：' + err.message)
    }
  }
}
