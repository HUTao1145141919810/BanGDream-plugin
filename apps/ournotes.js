import fs from 'node:fs'
import { writeConfig } from '../model/api.js'
import {
  OurNotesClient,
  getOurNotesConfig,
  normalizeOurNotesBackendUrl,
  normalizeOurNotesServers,
  ournotesServerName,
  parseOurNotesServer,
} from '../model/ournotes.js'
import { renderHelpImage } from '../model/help.js'
import { normalizeBandQuery, normalizeSearchQuery } from '../model/aliases.js'

const PREFIX = '#?新邦'

const DIFF = {
  ez: 0, easy: 0,
  nm: 1, normal: 1,
  hd: 2, hard: 2,
  ex: 3, expert: 3,
}

const CARD_KIND = {
  member: 'member', 角色卡: 'member', 成员卡: 'member', 成员: 'member',
  support: 'support', 支援卡: 'support', 留影: 'support',
  auto: 'auto', 自动: 'auto',
}

function parseTokens(raw, options = {}) {
  const tokens = String(raw ?? '').trim().split(/\s+/).filter(Boolean)
  const textTokens = []
  const servers = []
  let difficultyId = 3
  let mirror = false
  let noteSpeed
  let cardType = 'auto'

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]
    const lower = token.toLowerCase()

    if (options.mirror && ['mirror', '镜像', '反转', '-m'].includes(lower)) {
      mirror = true
      continue
    }

    if (options.difficulty) {
      if (lower === 'sp' || lower === 'special') {
        return { error: '新邦没有 SP 难度，可选 EZ / NM / HD / EX' }
      }
      if (DIFF[lower] !== undefined) {
        difficultyId = DIFF[lower]
        continue
      }
    }

    if (options.speed) {
      const glued = /^(?:速度|流速|speed)(\d+(?:\.\d+)?)$/i.exec(token)
      if (glued) {
        const value = Number(glued[1])
        if (!(value >= 1 && value <= 12)) return { error: '谱面流速范围是 1~12，例如：速度7.5' }
        noteSpeed = value
        continue
      }
      if (['速度', '流速', 'speed'].includes(lower) && /^\d+(?:\.\d+)?$/.test(tokens[i + 1] || '')) {
        const value = Number(tokens[++i])
        if (!(value >= 1 && value <= 12)) return { error: '谱面流速范围是 1~12，例如：速度7.5' }
        noteSpeed = value
        continue
      }
    }

    if (options.cardKind) {
      const kind = CARD_KIND[lower] || CARD_KIND[token]
      if (kind) {
        cardType = kind
        continue
      }
    }

    const server = parseOurNotesServer(token)
    if (server) {
      if (!servers.includes(server)) servers.push(server)
      continue
    }

    textTokens.push(token)
  }

  return {
    text: textTokens.join(' ').trim(),
    textTokens,
    servers,
    difficultyId,
    mirror,
    noteSpeed,
    cardType,
  }
}

function argAfterPrefix(e, restPattern) {
  return e.msg
    .replace(new RegExp(`^${PREFIX}\\s*(?:${restPattern})\\s*`, 'i'), '')
    .trim()
}

export class BangDreamOurNotes extends plugin {
  constructor() {
    super({
      name: 'BangDream-ournotes',
      dsc: 'BanG Dream! Our Notes（新邦）查询',
      event: 'message',
      priority: 1,
      rule: [
        { reg: new RegExp(`^${PREFIX}\\s*(?:帮助|help)$`, 'i'), fnc: 'help' },
        { reg: new RegExp(`^${PREFIX}\\s*查曲(?:\\s+(.+))?$`, 'i'), fnc: 'searchSong' },
        { reg: new RegExp(`^${PREFIX}\\s*(?:谱面|查谱面|查谱)(?:\\s+(.+))?$`, 'i'), fnc: 'songChart' },
        { reg: new RegExp(`^${PREFIX}\\s*(?:随机曲|随机歌|随机一首)(?:\\s+(.+))?$`, 'i'), fnc: 'songRandom' },
        { reg: new RegExp(`^${PREFIX}\\s*查角色卡(?:\\s+(.+))?$`, 'i'), fnc: 'searchMemberCard' },
        { reg: new RegExp(`^${PREFIX}\\s*查(?:支援卡|留影)(?:\\s+(.+))?$`, 'i'), fnc: 'searchSupportCard' },
        { reg: new RegExp(`^${PREFIX}\\s*查卡池(?:\\s+(.+))?$`, 'i'), fnc: 'searchGacha' },
        { reg: new RegExp(`^${PREFIX}\\s*查卡(?:\\s+(.+))?$`, 'i'), fnc: 'searchCard' },
        { reg: new RegExp(`^${PREFIX}\\s*查角色(?:\\s+(.+))?$`, 'i'), fnc: 'searchCharacter' },
        { reg: new RegExp(`^${PREFIX}\\s*查乐团(?:\\s+(.+))?$`, 'i'), fnc: 'searchBand' },
        { reg: new RegExp(`^${PREFIX}\\s*(?:卡面|查卡面)(?:\\s+(.+))?$`, 'i'), fnc: 'cardIllustration' },
        { reg: new RegExp(`^${PREFIX}\\s*查活动(?:\\s+(.+))?$`, 'i'), fnc: 'searchEvent' },
        { reg: new RegExp(`^${PREFIX}\\s*(?:抽卡模拟|卡池模拟|抽卡)(?:\\s+(.+))?$`, 'i'), fnc: 'gachaSimulate' },
        { reg: new RegExp(`^${PREFIX}\\s*ycxall(?:\\s+(.+))?$`, 'i'), fnc: 'cutoffAll' },
        { reg: new RegExp(`^${PREFIX}\\s*ycx(?:\\s+(.+))?$`, 'i'), fnc: 'cutoffDetail' },
        { reg: new RegExp(`^${PREFIX}\\s*公告(?:\\s+(.+))?$`, 'i'), fnc: 'announcement' },
        { reg: new RegExp(`^${PREFIX}\\s*(?:歌榜|活动歌榜)(?:\\s+(.+))?$`, 'i'), fnc: 'eventSongRanking' },
        { reg: new RegExp(`^${PREFIX}\\s*(?:单曲榜|单曲排行)(?:\\s+(.+))?$`, 'i'), fnc: 'songRanking' },
        { reg: new RegExp(`^${PREFIX}\\s*(?:曲表|活动推荐)(?:\\s+(.+))?$`, 'i'), fnc: 'songTable' },
        { reg: new RegExp(`^${PREFIX}\\s*(?:查贴纸|贴纸)(?:\\s+(.+))?$`, 'i'), fnc: 'stampSearch' },
        { reg: new RegExp(`^${PREFIX}\\s*状态$`, 'i'), fnc: 'status' },
        { reg: new RegExp(`^${PREFIX}\\s*设置(?:\\s+(.+))?$`, 'i'), fnc: 'setting' },
      ],
    })
  }

  async replyError(e, label, err) {
    logger.error(`[BanGDream] 新邦${label}失败: ${err.message}`)
    return e.reply(`${label}失败：${err.message}`)
  }

  async help(e) {
    try {
      const img = await renderHelpImage('ournotes')
      await e.reply(segment.image(img))
      try { fs.unlinkSync(img) } catch {}
      return true
    } catch (err) {
      logger.error('[BanGDream] 生成帮助图失败:', err)
      return e.reply('帮助图生成失败，控制台看报错')
    }
  }

  async searchSong(e) {
    const parsed = parseTokens(argAfterPrefix(e, '查曲'))
    if (!parsed.text) return e.reply('用法：#新邦查曲 <歌名/ID> [服务器]')
    const api = new OurNotesClient()
    try {
      const res = await api.call('/searchSong', {
        id: normalizeSearchQuery(parsed.text),
        displayedServerList: api.pickServers(parsed.servers),
        compress: api.compress,
      })
      return api.flush(e, res)
    } catch (err) {
      return this.replyError(e, '查曲', err)
    }
  }

  async songChart(e) {
    const parsed = parseTokens(argAfterPrefix(e, '谱面|查谱面|查谱'), {
      difficulty: true,
      mirror: true,
      speed: true,
    })
    if (parsed.error) return e.reply(parsed.error)
    if (!parsed.text) {
      return e.reply('用法：#新邦谱面 <歌名/ID> [EZ|NM|HD|EX] [镜像] [速度7.5] [服务器]')
    }
    const api = new OurNotesClient()
    const body = {
      id: normalizeSearchQuery(parsed.text),
      displayedServerList: api.pickServers(parsed.servers),
      difficultyId: parsed.difficultyId,
      mirror: parsed.mirror,
      compress: api.compress,
    }
    if (parsed.noteSpeed !== undefined) body.noteSpeed = parsed.noteSpeed
    try {
      const res = await api.call('/songChart', body)
      return api.flush(e, res)
    } catch (err) {
      return this.replyError(e, '查谱面', err)
    }
  }

  async songRandom(e) {
    const parsed = parseTokens(argAfterPrefix(e, '随机曲|随机歌|随机一首'))
    const api = new OurNotesClient()
    const body = {
      displayedServerList: api.pickServers(parsed.servers),
      compress: api.compress,
    }
    if (parsed.text) body.id = normalizeSearchQuery(parsed.text)
    try {
      const res = await api.call('/songRandom', body)
      return api.flush(e, res)
    } catch (err) {
      return this.replyError(e, '随机曲', err)
    }
  }

  async searchCard(e) {
    const parsed = parseTokens(argAfterPrefix(e, '查卡'), { cardKind: true })
    if (!parsed.text) return e.reply('用法：#新邦查卡 <角色名/卡ID> [角色卡|支援卡] [服务器]')
    const api = new OurNotesClient()
    const body = {
      id: normalizeSearchQuery(parsed.text),
      displayedServerList: api.pickServers(parsed.servers),
      compress: api.compress,
    }
    if (parsed.cardType && parsed.cardType !== 'auto') body.cardType = parsed.cardType
    try {
      const res = await api.call('/searchCard', body)
      return api.flush(e, res)
    } catch (err) {
      return this.replyError(e, '查卡', err)
    }
  }

  async searchMemberCard(e) {
    const parsed = parseTokens(argAfterPrefix(e, '查角色卡'))
    if (!parsed.text) return e.reply('用法：#新邦查角色卡 <角色名/卡ID> [服务器]')
    const api = new OurNotesClient()
    try {
      const res = await api.call('/searchMemberCard', {
        id: normalizeSearchQuery(parsed.text),
        displayedServerList: api.pickServers(parsed.servers),
        compress: api.compress,
      })
      return api.flush(e, res)
    } catch (err) {
      return this.replyError(e, '查角色卡', err)
    }
  }

  async searchSupportCard(e) {
    const parsed = parseTokens(argAfterPrefix(e, '查(?:支援卡|留影)'))
    if (!parsed.text) return e.reply('用法：#新邦查支援卡 <角色名/卡ID> [服务器]')
    const api = new OurNotesClient()
    try {
      const res = await api.call('/searchSupportCard', {
        id: normalizeSearchQuery(parsed.text),
        displayedServerList: api.pickServers(parsed.servers),
        compress: api.compress,
      })
      return api.flush(e, res)
    } catch (err) {
      return this.replyError(e, '查支援卡', err)
    }
  }

  async searchCharacter(e) {
    const parsed = parseTokens(argAfterPrefix(e, '查角色'))
    if (!parsed.text) return e.reply('用法：#新邦查角色 <角色名/ID> [服务器]')
    const api = new OurNotesClient()
    try {
      const res = await api.call('/searchCharacter', {
        id: normalizeSearchQuery(parsed.text),
        displayedServerList: api.pickServers(parsed.servers),
        compress: api.compress,
      })
      return api.flush(e, res)
    } catch (err) {
      return this.replyError(e, '查角色', err)
    }
  }

  async searchBand(e) {
    const parsed = parseTokens(argAfterPrefix(e, '查乐团'))
    if (!parsed.text) return e.reply('用法：#新邦查乐团 <乐团名/ID> [服务器]')
    const api = new OurNotesClient()
    try {
      const res = await api.call('/searchBand', {
        id: normalizeBandQuery(parsed.text),
        displayedServerList: api.pickServers(parsed.servers),
        compress: api.compress,
      })
      return api.flush(e, res)
    } catch (err) {
      return this.replyError(e, '查乐团', err)
    }
  }

  async cardIllustration(e) {
    const raw = argAfterPrefix(e, '卡面|查卡面')
    const m = raw.match(/^[<＜]?\s*(\d+)\s*[>＞]?(?:\s+(.*))?$/)
    if (!m) return e.reply('用法：#新邦卡面 <卡ID> [角色卡|支援卡] [服务器]')
    const cardId = parseInt(m[1], 10)
    const parsed = parseTokens(m[2] || '', { cardKind: true })
    const api = new OurNotesClient()
    const body = {
      cardId,
      displayedServerList: api.pickServers(parsed.servers),
      compress: api.compress,
    }
    if (parsed.cardType && parsed.cardType !== 'auto') body.cardType = parsed.cardType
    try {
      const res = await api.call('/getCardIllustration', body)
      return api.flush(e, res)
    } catch (err) {
      return this.replyError(e, '卡面查询', err)
    }
  }

  async searchEvent(e) {
    const parsed = parseTokens(argAfterPrefix(e, '查活动'))
    const api = new OurNotesClient()
    try {
      const res = await api.call('/searchEvent', {
        id: parsed.text ? normalizeSearchQuery(parsed.text) : '最新',
        displayedServerList: api.pickServers(parsed.servers),
        compress: api.compress,
      })
      return api.flush(e, res)
    } catch (err) {
      return this.replyError(e, '查活动', err)
    }
  }

  async searchGacha(e) {
    const parsed = parseTokens(argAfterPrefix(e, '查卡池'))
    if (!parsed.text) {
      return e.reply('用法：#新邦查卡池 <卡池ID/名字> [服务器]\n可以先 #新邦查活动 看当前活动')
    }
    const api = new OurNotesClient()
    try {
      const res = await api.call('/searchGacha', {
        id: normalizeSearchQuery(parsed.text),
        displayedServerList: api.pickServers(parsed.servers),
        compress: api.compress,
      })
      return api.flush(e, res)
    } catch (err) {
      return this.replyError(e, '查卡池', err)
    }
  }

  async gachaSimulate(e) {
    const raw = argAfterPrefix(e, '抽卡模拟|卡池模拟|抽卡')
    const tokens = raw.split(/\s+/).filter(Boolean)
    let times = 10
    if (tokens.length && /^\d+$/.test(tokens[0])) {
      times = parseInt(tokens.shift(), 10)
      if (times < 1 || times > 10000) return e.reply('抽卡次数范围是 1~10000')
    }
    const parsed = parseTokens(tokens.join(' '))
    const api = new OurNotesClient()
    const body = {
      displayedServerList: [api.pickSingleServer(parsed.servers)],
      times,
      compress: api.compress,
    }
    if (parsed.text) body.id = normalizeSearchQuery(parsed.text)
    try {
      const res = await api.call('/gachaSimulate', body)
      return api.flush(e, res)
    } catch (err) {
      return this.replyError(e, '抽卡', err)
    }
  }

  async cutoffDetail(e) {
    const parsed = parseTokens(argAfterPrefix(e, 'ycx'))
    if (parsed.error) return e.reply(parsed.error)
    const tokens = [...parsed.textTokens]
    let rank = 100
    if (tokens.length && /^\d+$/.test(tokens[0])) {
      rank = parseInt(tokens.shift(), 10)
    }
    const id = tokens.join(' ').trim()
    const api = new OurNotesClient()
    const body = {
      displayedServerList: [api.pickSingleServer(parsed.servers)],
      rank,
      compress: api.compress,
    }
    if (id) body.id = id
    try {
      const res = await api.call('/cutoffAll', body)
      return api.flush(e, res)
    } catch (err) {
      return this.replyError(e, '查榜线', err)
    }
  }

  async cutoffAll(e) {
    const parsed = parseTokens(argAfterPrefix(e, 'ycxall'))
    const api = new OurNotesClient()
    const body = {
      displayedServerList: [api.pickSingleServer(parsed.servers)],
      compress: api.compress,
    }
    if (parsed.text) body.id = parsed.text
    try {
      const res = await api.call('/cutoffAll', body)
      return api.flush(e, res)
    } catch (err) {
      return this.replyError(e, '查全档位榜线', err)
    }
  }

  async announcement(e) {
    const parsed = parseTokens(argAfterPrefix(e, '公告'))
    const tokens = parsed.textTokens
    const arg = (tokens[0] || '').toLowerCase()
    const api = new OurNotesClient()
    const body = {
      displayedServerList: [api.pickSingleServer(parsed.servers)],
      compress: api.compress,
    }
    if (['最新', 'new', 'latest', '-1'].includes(arg)) {
      body.id = -1
    } else if (/^-?\d+$/.test(arg)) {
      body.id = Number(arg)
    } else if (!arg || ['all', '列表', '全部'].includes(arg)) {
      // 不带 id 出公告列表
    } else {
      return e.reply('用法：#新邦公告 [最新|all|公告ID] [服务器]')
    }
    try {
      const res = await api.call('/announcements', body)
      return api.flush(e, res)
    } catch (err) {
      return this.replyError(e, '查公告', err)
    }
  }

  async eventSongRanking(e) {
    const parsed = parseTokens(argAfterPrefix(e, '歌榜|活动歌榜'))
    const tokens = [...parsed.textTokens]
    let rank
    if (tokens.length && /^\d+$/.test(tokens[0])) {
      rank = Number(tokens.shift())
      if (!Number.isFinite(rank) || rank < 1) return e.reply('名次要填正整数，例如：#新邦歌榜 100 活动9 jp')
    }
    const eventText = tokens.join(' ').trim()
    const api = new OurNotesClient()
    const body = {
      id: eventText ? normalizeSearchQuery(eventText) : '最新',
      displayedServerList: [api.pickSingleServer(parsed.servers)],
      compress: api.compress,
    }
    if (rank !== undefined) body.rank = rank
    try {
      const res = await api.call('/eventSongRanking', body)
      return api.flush(e, res)
    } catch (err) {
      return this.replyError(e, '查歌榜', err)
    }
  }

  async songRanking(e) {
    const parsed = parseTokens(argAfterPrefix(e, '单曲榜|单曲排行'))
    if (!parsed.text) {
      return e.reply('用法：#新邦单曲榜 <歌名/ID> [服务器]\n例如：#新邦单曲榜 100122 jp')
    }
    const api = new OurNotesClient()
    const body = {
      id: /^\d+$/.test(parsed.text) ? Number(parsed.text) : normalizeSearchQuery(parsed.text),
      displayedServerList: [api.pickSingleServer(parsed.servers)],
      compress: api.compress,
    }
    try {
      const res = await api.call('/songRanking', body)
      return api.flush(e, res)
    } catch (err) {
      return this.replyError(e, '查单曲榜', err)
    }
  }

  async songTable(e) {
    const parsed = parseTokens(argAfterPrefix(e, '曲表|活动推荐'))
    const tokens = [...parsed.textTokens]
    const api = new OurNotesClient()
    const first = (tokens[0] || '').toLowerCase()

    if (['效率', '效率排行', '效率榜', 'efficiency'].includes(first)) {
      if (tokens.length > 1) return e.reply('用法：#新邦曲表 效率 [服务器]')
      try {
        const res = await api.call('/songMeta', {
          displayedServerList: api.pickServers(parsed.servers),
          compress: api.compress,
        })
        return api.flush(e, res)
      } catch (err) {
        return this.replyError(e, '查曲表效率排行', err)
      }
    }

    const eventText = tokens.join(' ').trim()
    const body = {
      id: eventText
        ? (/^\d+$/.test(eventText) ? Number(eventText) : normalizeSearchQuery(eventText))
        : '最新',
      displayedServerList: api.pickServers(parsed.servers),
      compress: api.compress,
    }
    try {
      const res = await api.call('/eventRecommend', body)
      return api.flush(e, res)
    } catch (err) {
      return this.replyError(e, '查活动推荐曲', err)
    }
  }

  async stampSearch(e) {
    const parsed = parseTokens(argAfterPrefix(e, '查贴纸|贴纸'))
    const tokens = [...parsed.textTokens]
    const scopeMap = {
      角色: 'character',
      角色贴纸: 'character',
      character: 'character',
      成员: 'character',
      团体: 'band',
      乐团: 'band',
      乐队: 'band',
      band: 'band',
    }
    let stampType = 'all'
    const scopeIndex = tokens.findIndex(token => scopeMap[token.toLowerCase()] || scopeMap[token])
    if (scopeIndex !== -1) {
      stampType = scopeMap[tokens[scopeIndex].toLowerCase()] || scopeMap[tokens[scopeIndex]]
      tokens.splice(scopeIndex, 1)
    }
    const text = tokens.join(' ').trim()
    const api = new OurNotesClient()
    const body = {
      displayedServerList: api.pickServers(parsed.servers),
      compress: api.compress,
    }
    if (stampType !== 'all') body.stampType = stampType
    if (text && !['全部', 'all'].includes(text.toLowerCase())) {
      if (/^\d+$/.test(text)) body.id = Number(text)
      else body.text = normalizeSearchQuery(text)
    }
    try {
      const res = await api.call('/getStampImage', body)
      return api.flush(e, res)
    } catch (err) {
      return this.replyError(e, '查贴纸', err)
    }
  }

  async status(e) {
    const cfg = getOurNotesConfig()
    const api = new OurNotesClient(cfg)
    const pong = await api.ping()
    const lines = [
      '【新邦（Our Notes）状态】',
      `后端地址：${cfg.backendUrl} — ${pong.ok ? `正常（${pong.ms}ms）` : `连不上${pong.error ? `：${pong.error}` : ''}`}`,
      `默认服务器：${cfg.defaultServers.map(ournotesServerName).join('、')}`,
      `压缩图片：${cfg.compress ? '开' : '关'}`,
      `缓存天数：${cfg.cacheDays} 天`,
    ]
    if (pong.ok && pong.info) {
      if (pong.info.defaultServer) lines.push(`后端默认服：${ournotesServerName(pong.info.defaultServer)}`)
      if (Array.isArray(pong.info.servers)) {
        lines.push(`后端可用服：${pong.info.servers.map(ournotesServerName).join('、')}`)
      }
      if (pong.info.webPlatform) {
        lines.push(`网页账号包：${pong.info.webPlatform.connected ? '已接入' : '未接入'}`)
      }
    }
    return e.reply(lines.join('\n'))
  }

  async setting(e) {
    if (!e.isMaster) return e.reply('这个命令只有机器人主人能用；也可以到锅巴面板修改新邦配置')
    const raw = argAfterPrefix(e, '设置')
    const cfg = getOurNotesConfig()

    if (!raw) {
      return e.reply([
        '【新邦（Our Notes）配置】',
        `后端地址：${cfg.backendUrl}`,
        `默认服务器：${cfg.defaultServers.join(' ')}（${cfg.defaultServers.map(ournotesServerName).join('、')}）`,
        `压缩图片：${cfg.compress ? '开' : '关'}`,
        `缓存天数：${cfg.cacheDays} 天`,
        '',
        '修改示例：',
        '#新邦设置 backendUrl http://127.0.0.1:3002',
        '#新邦设置 defaultServer tw jp',
        '#新邦设置 compress 开',
        '#新邦设置 cacheDays 7',
        '也可以直接在锅巴面板的「新邦（Our Notes / Tomori 后端）」分组修改，保存后立即生效。',
      ].join('\n'))
    }

    const sp = raw.split(/\s+/)
    const key = sp[0]
    const value = sp.slice(1).join(' ').trim()

    switch (key) {
      case 'backendUrl':
      case 'ournotesBackendUrl': {
        if (!value) return e.reply('用法：#新邦设置 backendUrl http://127.0.0.1:3002')
        const url = normalizeOurNotesBackendUrl(value)
        writeConfig({ ournotesBackendUrl: url })
        return e.reply(`新邦后端地址已设为：${url}\n已立即生效，无需重启。`)
      }
      case 'defaultServer':
      case 'ournotesDefaultServer': {
        const list = normalizeOurNotesServers(value.split(/\s+/).filter(Boolean))
        if (!list.length) return e.reply('用法：#新邦设置 defaultServer tw jp\n可选：tw / jp / kr / en（没有国服 cn）')
        writeConfig({ ournotesDefaultServer: list })
        return e.reply(`新邦默认服务器已设为：${list.join(' ')}（${list.map(ournotesServerName).join('、')}）\n已立即生效。`)
      }
      case 'compress':
      case 'ournotesCompress': {
        if (!value) return e.reply('用法：#新邦设置 compress 开|关')
        const v = /^(true|1|on|开|启用)$/i.test(value)
        writeConfig({ ournotesCompress: v })
        return e.reply(`新邦图片压缩已设为：${v ? '开' : '关'}\n已立即生效。`)
      }
      case 'cacheDays':
      case 'ournotesCacheDays': {
        const days = parseInt(value, 10)
        if (isNaN(days) || days < 0) return e.reply('缓存天数要填非负整数，0 表示不缓存')
        writeConfig({ ournotesCacheDays: days })
        return e.reply(`新邦缓存天数已设为：${days} 天\n已立即生效。`)
      }
      default:
        return e.reply(`未知新邦配置项：${key}\n支持：backendUrl / defaultServer / compress / cacheDays`)
    }
  }
}