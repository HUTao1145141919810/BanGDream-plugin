import { TsuguClient, readConfig, normalizeServers } from '../model/api.js'

const PREFIX = '#?(?:邦多利|邦邦|bdl|bangdream)'

function pickServer(text) {
  const m = text.match(/^(.*?)\s+(jp|en|tw|cn|kr|日|国际|台|国服|韩)\s*$/i)
  if (!m) return { rest: text.trim(), server: null }
  const map = { jp: 'jp', en: 'en', tw: 'tw', cn: 'cn', kr: 'kr', 日: 'jp', 国际: 'en', 台: 'tw', 国服: 'cn', 韩: 'kr' }
  return { rest: m[1].trim(), server: map[m[2].toLowerCase()] }
}

export class BangDreamCutoff extends plugin {
  constructor() {
    super({
      name: 'BangDream-cutoff',
      dsc: '活动预测线 ycx',
      event: 'message',
      priority: 1,
      rule: [
        { reg: new RegExp(`^${PREFIX}\\s*ycx\\s+(.+)$`, 'i'), fnc: 'cutoffDetail' },
        { reg: new RegExp(`^${PREFIX}\\s*ycxall(?:\\s+(.+))?$`, 'i'), fnc: 'cutoffAll' },
      ],
    })
  }

  async cutoffDetail(e) {
    const cfg = readConfig()
    const api = new TsuguClient(cfg)
    const raw = e.msg.replace(new RegExp(`^${PREFIX}\\s*ycx\\s*`, 'i'), '').trim()
    const parts = raw.split(/\s+/).filter(Boolean)
    if (!parts.length || !/^\d+$/.test(parts[0])) {
      return e.reply('用法：#邦多利 ycx <档位> [活动ID] [服务器]\n例如：#邦多利 ycx 100 或 #邦多利 ycx 1000 177 cn')
    }
    const tier = parseInt(parts[0], 10)
    const rest = parts.slice(1).join(' ')
    const { rest: r2, server } = pickServer(rest)
    const eventId = r2 && /^\d+$/.test(r2) ? parseInt(r2, 10) : null
    const mainServer = server ? normalizeServers([server])[0] : api.defaultServer[0]
    try {
      const res = await api.call('/cutoffDetail', {
        mainServer,
        tier,
        eventId,
        compress: api.compress,
      })
      return api.flush(e, res)
    } catch (err) {
      logger.error('[BanGDream] ycx 失败:', err.message)
      return e.reply('查询预测线失败：' + err.message)
    }
  }

  async cutoffAll(e) {
    const cfg = readConfig()
    const api = new TsuguClient(cfg)
    const raw = (e.msg.match(new RegExp(`^${PREFIX}\\s*ycxall\\s*(.*)$`, 'i'))?.[1] || '').trim()
    const { rest, server } = pickServer(raw)
    const eventId = rest && /^\d+$/.test(rest) ? parseInt(rest, 10) : null
    const mainServer = server ? normalizeServers([server])[0] : api.defaultServer[0]
    try {
      const res = await api.call('/cutoffAll', {
        mainServer,
        eventId,
        compress: api.compress,
      })
      return api.flush(e, res)
    } catch (err) {
      logger.error('[BanGDream] ycxall 失败:', err.message)
      return e.reply('查询全档位预测线失败：' + err.message)
    }
  }
}
