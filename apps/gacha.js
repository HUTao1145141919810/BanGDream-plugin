import { TsuguClient, readConfig } from '../model/api.js'

const PREFIX = '#?(?:邦多利|邦邦|bdl|bangdream)'

export class BangDreamGacha extends plugin {
  constructor() {
    super({
      name: 'BangDream-gacha',
      dsc: '模拟抽卡',
      event: 'message',
      priority: 1,
      rule: [
        { reg: new RegExp(`^${PREFIX}\\s*抽卡(?:\\s+(\\d+))?(?:\\s+(\\d+))?\\s*$`, 'i'), fnc: 'simulate' },
      ],
    })
  }

  async simulate(e) {
    const cfg = readConfig()
    const api = new TsuguClient(cfg)
    const m = e.msg.match(new RegExp(`^${PREFIX}\\s*抽卡(?:\\s+(\\d+))?(?:\\s+(\\d+))?\\s*$`, 'i'))
    const times = m?.[1] ? parseInt(m[1], 10) : 10
    const gachaId = m?.[2] ? parseInt(m[2], 10) : null
    try {
      const res = await api.call('/gachaSimulate', {
        mainServer: api.defaultServer[0],
        times,
        gachaId,
        compress: api.compress,
      })
      return api.flush(e, res)
    } catch (err) {
      logger.error('[BanGDream] 抽卡失败:', err.message)
      return e.reply('抽卡失败：' + err.message)
    }
  }
}
