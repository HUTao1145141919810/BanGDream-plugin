import { TsuguClient, readConfig } from '../model/api.js'
import { getCurrentEvent } from '../model/bestdori.js'

const PREFIX = '#?(?:邦多利|邦邦|bdl|bangdream)'

export class BangDreamEvent extends plugin {
  constructor() {
    super({
      name: 'BangDream-event',
      dsc: '查活动与查卡池',
      event: 'message',
      priority: 1,
      rule: [
        { reg: new RegExp(`^${PREFIX}\\s*查活动(?:\\s+(.+))?$`, 'i'), fnc: 'searchEvent' },
        { reg: new RegExp(`^${PREFIX}\\s*查卡池(?:\\s+(\\d+))?$`, 'i'), fnc: 'searchGacha' },
      ],
    })
  }

  async searchEvent(e) {
    const cfg = readConfig()
    const api = new TsuguClient(cfg)
    let text = (e.msg.match(new RegExp(`^${PREFIX}\\s*查活动\\s*(.*)$`, 'i'))?.[1] || '').trim()

    // 不带参数：查当前进行中的活动
    if (!text) {
      try {
        const cur = await getCurrentEvent('cn')
        if (!cur) return e.reply('没查到当前进行中的活动，可以直接输入活动名或 ID 查询')
        text = String(cur.id)
        await e.reply(`当前进行中：${cur.name}（活动 ID: ${cur.id}）`)
      } catch (err) {
        logger.error('[BanGDream] 获取当前活动失败:', err.message)
        return e.reply('获取当前活动失败，请直接输入活动名或 ID')
      }
    }

    try {
      const res = await api.call('/searchEvent', {
        displayedServerList: api.defaultServer,
        text,
        useEasyBG: api.useEasyBG,
        compress: api.compress,
      })
      return api.flush(e, res)
    } catch (err) {
      logger.error('[BanGDream] 查活动失败:', err.message)
      return e.reply('查活动失败：' + err.message)
    }
  }

  async searchGacha(e) {
    const cfg = readConfig()
    const api = new TsuguClient(cfg)
    const m = e.msg.match(new RegExp(`^${PREFIX}\\s*查卡池(?:\\s+(\\d+))?\\s*$`, 'i'))
    const gachaId = m?.[1] ? parseInt(m[1], 10) : null
    if (!gachaId) {
      return e.reply('用法：#邦多利查卡池 <卡池ID>\n先 #邦多利查活动 看当前活动，活动详情图上会标注卡池 ID')
    }
    try {
      const res = await api.call('/searchGacha', {
        displayedServerList: api.defaultServer,
        gachaId,
        useEasyBG: api.useEasyBG,
        compress: api.compress,
      })
      return api.flush(e, res)
    } catch (err) {
      logger.error('[BanGDream] 查卡池失败:', err.message)
      return e.reply('查卡池失败：' + err.message)
    }
  }
}
