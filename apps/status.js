import { TsuguClient, readConfig, serverIdToName } from '../model/api.js'
import { PLUGIN_VERSION } from '../model/paths.js'

const PREFIX = '#?(?:邦多利|邦邦|bdl|bangdream)'

export class BangDreamStatus extends plugin {
  constructor() {
    super({
      name: 'BangDream-status',
      dsc: '查看插件状态与后端连通性',
      event: 'message',
      priority: 1,
      rule: [
        { reg: new RegExp(`^${PREFIX}\\s*状态$`, 'i'), fnc: 'status' },
      ],
    })
  }

  async status(e) {
    const cfg = readConfig()
    const api = new TsuguClient(cfg)
    const servers = api.defaultServer.map(serverIdToName).join('、')

    const latency = await api.ping()
    const lines = [
      '【BanGDream 插件状态】',
      `插件版本：v${PLUGIN_VERSION}`,
      `默认服务器：${servers || '未设置'}`,
      `简易背景：${api.useEasyBG ? '开' : '关'}`,
      `压缩图片：${api.compress ? '开' : '关'}`,
      '后端：',
    ]
    for (const [url, ms] of Object.entries(latency)) {
      const tag = url === api.primaryBackend ? '（主）' : ''
      lines.push(`  ${tag}${url} — ${ms < 0 ? '连不上' : ms + 'ms'}`)
    }
    return e.reply(lines.join('\n'))
  }
}
