import fs from 'node:fs'
import path from 'node:path'
import yaml from 'yaml'
import { TsuguClient, readConfig } from '../model/api.js'
import { PLUGIN_ROOT } from '../model/paths.js'

const BIND_PATH = path.join(PLUGIN_ROOT, 'configs', 'bind.yaml')

const PREFIX = '#?(?:邦多利|邦邦|bdl|bangdream)'

function loadBind() {
  try {
    if (fs.existsSync(BIND_PATH)) return yaml.parse(fs.readFileSync(BIND_PATH, 'utf8')) || {}
  } catch {}
  return {}
}

function saveBind(data) {
  fs.mkdirSync(path.dirname(BIND_PATH), { recursive: true })
  fs.writeFileSync(BIND_PATH, yaml.stringify(data), 'utf8')
}

// 取某用户的绑定列表，返回 { list: number[], default: number }
function getBindEntry(data, userId) {
  const e = data[String(userId)]
  if (!e) return { list: [], default: null }
  if (typeof e === 'number') return { list: [e], default: e } // 兼容旧格式
  return { list: e.list || [], default: e.default ?? e.list?.[0] ?? null }
}

const TUTORIAL = [
  '【邦多利玩家 ID 绑定教程】',
  '',
  '以国服为例：',
  '1. 打开邦多利游戏，点右上角三横线菜单',
  '2. 点「个人资料」',
  '3. 点玩家名字右侧的「设定」按钮',
  '4. 点「公开设定」，全部设为公开',
  '5. 关掉公开设定，回到个人资料页',
  '6. 点左下角玩家 ID 右侧的「复制」按钮',
  '7. 回到 QQ，发：#邦多利绑定 <你复制的ID>',
  '',
  '一个号可以绑多个 ID，发 #邦多利id 查看和切换。',
].join('\n')

export class BangDreamPlayer extends plugin {
  constructor() {
    super({
      name: 'BangDream-player',
      dsc: '绑定玩家 ID 与查名片',
      event: 'message',
      priority: 1,
      rule: [
        { reg: new RegExp(`^${PREFIX}\\s*绑定\\s*[<＜]?\\s*(\\d+)\\s*[>＞]?$`, 'i'), fnc: 'bind' },
        { reg: new RegExp(`^${PREFIX}\\s*绑定教程$`, 'i'), fnc: 'tutorial' },
        { reg: new RegExp(`^${PREFIX}\\s*名片\\s*$`, 'i'), fnc: 'playerCard' },
        { reg: new RegExp(`^${PREFIX}\\s*id(?:\\s+(切换|删除|使用)\\s*[<＜]?\\s*(\\d+)\\s*[>＞]?)?$`, 'i'), fnc: 'manageIds' },
      ],
    })
  }

  async tutorial(e) {
    return e.reply(TUTORIAL)
  }

  async bind(e) {
    const playerId = Number(e.msg.match(/(\d+)/)[1])
    const data = loadBind()
    const entry = getBindEntry(data, e.user_id)

    if (entry.list.includes(playerId)) {
      return e.reply(`这个 ID 已经绑过了：${playerId}`)
    }

    entry.list.push(playerId)
    if (!entry.default) entry.default = playerId
    data[String(e.user_id)] = entry
    saveBind(data)

    return e.reply(`已绑定玩家 ID：${playerId}\n当前共 ${entry.list.length} 个，默认使用第 ${entry.list.indexOf(playerId) + 1} 个\n发 #邦多利名片 查看，#邦多利id 管理`)
  }

  async manageIds(e) {
    const data = loadBind()
    const entry = getBindEntry(data, e.user_id)
    const m = e.msg.match(new RegExp(`^${PREFIX}\\s*id\\s*(?:(切换|删除|使用)\\s*(\\d+))?`, 'i'))
    const action = m?.[1]?.toLowerCase()
    const idx = m?.[2] ? parseInt(m[2], 10) - 1 : null

    if (!action) {
      if (!entry.list.length) return e.reply('你还没绑定任何 ID。发 #邦多利绑定教程 查看怎么绑定')
      const lines = entry.list.map((id, i) =>
        `${i + 1}. ${id}${id === entry.default ? '（当前使用）' : ''}`
      ).join('\n')
      return e.reply(`【你的玩家 ID 列表】\n${lines}\n\n切换：#邦多利id 切换 <序号>\n删除：#邦多利id 删除 <序号>`)
    }

    if (idx === null || idx < 0 || idx >= entry.list.length) {
      return e.reply('序号不对，发 #邦多利id 查看列表')
    }

    if (action === '删除') {
      const removed = entry.list[idx]
      entry.list.splice(idx, 1)
      if (entry.default === removed) entry.default = entry.list[0] ?? null
      if (!entry.list.length) delete data[String(e.user_id)]
      else data[String(e.user_id)] = entry
      saveBind(data)
      return e.reply(`已删除 ID：${removed}\n${entry.list.length ? '剩余 ' + entry.list.length + ' 个 ID' : '已清空'}`)
    }

    // 切换 / 使用
    entry.default = entry.list[idx]
    data[String(e.user_id)] = entry
    saveBind(data)
    return e.reply(`已切换为：${entry.default}\n发 #邦多利名片 查看这个号的名片`)
  }

  async playerCard(e) {
    const cfg = readConfig()
    const api = new TsuguClient(cfg)
    const data = loadBind()

    let targetId = e.user_id
    if (e.atUser) targetId = e.atUser
    const entry = getBindEntry(data, targetId)
    const playerId = entry.default
    if (!playerId) {
      return e.reply(targetId === e.user_id
        ? '你还没绑定。发 #邦多利绑定教程 查看怎么绑定'
        : '这个人还没绑定玩家 ID')
    }

    try {
      const res = await api.call('/searchPlayer', {
        mainServer: api.defaultServer[0] ?? 3,
        playerId,
        displayedServerList: api.defaultServer,
        useEasyBG: api.useEasyBG,
        compress: api.compress,
      })
      return api.flush(e, res)
    } catch (err) {
      logger.error('[BanGDream] 查名片失败:', err.message)
      return e.reply('查名片失败：' + err.message)
    }
  }
}
