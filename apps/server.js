import { readConfig, writeConfig, normalizeServers, serverIdToName } from '../model/api.js'

const PREFIX = '#?(?:邦多利|邦邦|bdl|bangdream)'

const ALIAS = {
  jp: 'jp', en: 'en', tw: 'tw', cn: 'cn', kr: 'kr',
  日: 'jp', 日服: 'jp', 国际: 'en', 国际服: 'en', 台: 'tw', 台服: 'tw',
  国服: 'cn', 韩: 'kr', 韩服: 'kr',
}

export class BangDreamServer extends plugin {
  constructor() {
    super({
      name: 'BangDream-server',
      dsc: '切换默认查询服务器',
      event: 'message',
      priority: 1,
      rule: [
        { reg: new RegExp(`^${PREFIX}\\s*服务器(?:\\s+(.+))?$`, 'i'), fnc: 'switchServer' },
      ],
    })
  }

  async switchServer(e) {
    const cfg = readConfig()
    const raw = (e.msg.match(new RegExp(`^${PREFIX}\\s*服务器\\s*(.*)$`, 'i'))?.[1] || '').trim()
    if (!raw) {
      const cur = (cfg.defaultServer || []).map(s => serverIdToName(normalizeServers([s])[0])).join('、')
      return e.reply(`当前默认服务器：${cur || '未设置'}\n用法：#邦多利服务器 <服务器> [更多服务器]\n例如：#邦多利服务器 国服 日服`)
    }
    const list = raw.split(/\s+/).map(s => ALIAS[s.toLowerCase()] || ALIAS[s]).filter(Boolean)
    if (!list.length) {
      return e.reply('看不懂这个服务器名，支持：jp / en / tw / cn / kr，或 日服 / 国际服 / 台服 / 国服')
    }
    const uniq = [...new Set(list)]
    writeConfig({ defaultServer: uniq })
    const names = normalizeServers(uniq).map(serverIdToName).join('、')
    return e.reply(`默认服务器已切换为：${names}`)
  }
}
