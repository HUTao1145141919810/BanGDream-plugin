import { TsuguClient, readConfig } from '../model/api.js'
import { searchCharacters } from '../model/bestdori.js'

const PREFIX = '#?(?:邦多利|邦邦|bdl|bangdream)'

export class BangDreamCard extends plugin {
  constructor() {
    super({
      name: 'BangDream-card',
      dsc: '查卡、查角色、卡面立绘',
      event: 'message',
      priority: 1,
      rule: [
        { reg: new RegExp(`^${PREFIX}\\s*查卡\\s+(.+)$`, 'i'), fnc: 'searchCard' },
        { reg: new RegExp(`^${PREFIX}\\s*查角色\\s+(.+)$`, 'i'), fnc: 'searchCharacter' },
        { reg: new RegExp(`^${PREFIX}\\s*卡面\\s*[<＜]?\\s*(\\d+)\\s*[>＞]?$`, 'i'), fnc: 'cardIllustration' },
      ],
    })
  }

  async searchCard(e) {
    const cfg = readConfig()
    const api = new TsuguClient(cfg)
    const text = e.msg.replace(new RegExp(`^${PREFIX}\\s*查卡\\s*`, 'i'), '').trim()
    if (!text) return e.reply('用法：#邦多利查卡 <角色名/卡ID>')

    try {
      const res = await api.call('/searchCard', {
        displayedServerList: api.defaultServer,
        text,
        useEasyBG: api.useEasyBG,
        compress: api.compress,
      })
      return api.flush(e, res)
    } catch (err) {
      logger.error('[BanGDream] 查卡失败:', err.message)
      return e.reply('查卡失败：' + err.message)
    }
  }

  async searchCharacter(e) {
    const cfg = readConfig()
    const api = new TsuguClient(cfg)
    const text = e.msg.replace(new RegExp(`^${PREFIX}\\s*查角色\\s*`, 'i'), '').trim()
    if (!text) return e.reply('用法：#邦多利查角色 <角色名>')

    let query = text
    if (!/^\d+$/.test(text)) {
      try {
        const hits = await searchCharacters(text)
        if (hits.length === 1) {
          query = String(hits[0].id)
        } else if (hits.length > 1) {
          const list = hits.slice(0, 10).map(h => `  ${h.id}. ${h.name}`).join('\n')
          return e.reply(`搜到 ${hits.length} 个角色，用 ID 查：\n${list}`)
        }
      } catch (err) {
        logger.warn('[BanGDream] 本地搜角色失败，fallback:', err.message)
      }
    }

    try {
      const res = await api.call('/searchCharacter', {
        displayedServerList: api.defaultServer,
        text: query,
        compress: api.compress,
      })
      return api.flush(e, res)
    } catch (err) {
      logger.error('[BanGDream] 查角色失败:', err.message)
      return e.reply('查角色失败：' + err.message)
    }
  }

  async cardIllustration(e) {
    const cfg = readConfig()
    const api = new TsuguClient(cfg)
    const cardId = parseInt(e.msg.match(/(\d+)/)[1], 10)
    try {
      const res = await api.call('/getCardIllustration', {
        cardId,
        useEasyBG: api.useEasyBG,
        compress: api.compress,
      })
      return api.flush(e, res)
    } catch (err) {
      logger.error('[BanGDream] 卡面查询失败:', err.message)
      return e.reply('卡面查询失败：' + err.message)
    }
  }
}
