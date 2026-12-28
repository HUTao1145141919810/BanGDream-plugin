import { readConfig, writeConfig } from '../model/api.js'
import { renderSettingImage } from '../model/setting.js'
import fs from 'node:fs'

const PREFIX = '#?(?:邦多利|邦邦|bdl|bangdream)'

export class BangDreamSetting extends plugin {
  constructor() {
    super({
      name: 'BangDream-setting',
      dsc: '插件配置（仅主人）',
      event: 'message',
      priority: 1,
      rule: [
        { reg: new RegExp(`^${PREFIX}\\s*设置(?:\\s+(.+))?$`, 'i'), fnc: 'setting' },
      ],
    })
  }

  async setting(e) {
    if (!e.isMaster) {
      return e.reply('这个命令只有机器人主人能用，要改配置请到锅巴面板里调')
    }
    const cfg = readConfig()
    const raw = (e.msg.match(new RegExp(`^${PREFIX}\\s*设置\\s*(.*)$`, 'i'))?.[1] || '').trim()

    if (!raw) {
      try {
        const img = await renderSettingImage()
        await e.reply(segment.image(img))
        fs.unlinkSync(img)
      } catch (err) {
        logger.error('[BanGDream] 渲染设置图失败:', err)
        const lines = [
          '【BanGDream 插件配置】',
          `后端地址：${(cfg.backendUrls || []).join('、')}`,
          `默认服务器：${(cfg.defaultServer || []).join(' ')}`,
          `简易背景：${cfg.useEasyBG ? '开' : '关'}`,
          `压缩图片：${cfg.compress ? '开' : '关'}`,
          `帮助图背景：${cfg.helpBg || '纯色'}`,
          `缓存天数：${cfg.cacheDays ?? 7}`,
        ]
        await e.reply(lines.join('\n'))
      }
      return true
    }

    const sp = raw.split(/\s+/)
    const key = sp[0]
    const value = sp.slice(1).join(' ')

    switch (key) {
      case 'backendUrl':
      case 'backendUrls': {
        const urls = value.split(/\s+/).filter(u => /^https?:\/\//i.test(u)).map(u => u.replace(/\/+$/, ''))
        if (!urls.length) return e.reply('用法：#邦多利设置 backendUrls http://主后端 http://备用后端\n第一个是主用，后面自动备用')
        writeConfig({ backendUrls: urls, backendUrl: undefined })
        return e.reply(`后端地址已设为：\n${urls.map((u, i) => `  ${i + 1}. ${u}`).join('\n')}`)
      }
      case 'backendAdd': {
        if (!/^https?:\/\//i.test(value)) return e.reply('地址要以 http:// 或 https:// 开头')
        const urls = [...(cfg.backendUrls || [])]
        const clean = value.replace(/\/+$/, '')
        if (!urls.includes(clean)) urls.push(clean)
        writeConfig({ backendUrls: urls, backendUrl: undefined })
        return e.reply(`已添加后端：${clean}\n当前：${urls.join('、')}`)
      }
      case 'backendRemove': {
        const urls = (cfg.backendUrls || []).filter(u => !u.includes(value))
        if (urls.length === (cfg.backendUrls || []).length) return e.reply('没找到这个后端地址')
        writeConfig({ backendUrls: urls, backendUrl: undefined })
        return e.reply(`已移除，当前后端：${urls.join('、') || '（空，用默认）'}`)
      }
      case 'defaultServer': {
        const list = value.split(/\s+/).filter(Boolean)
        if (!list.length) return e.reply('用法：#邦多利设置 defaultServer cn jp')
        writeConfig({ defaultServer: list })
        return e.reply(`默认服务器已改为：${list.join(' ')}`)
      }
      case 'useEasyBG':
      case 'compress': {
        const v = /^(true|1|on|开)$/i.test(value)
        writeConfig({ [key]: v })
        return e.reply(`${key} 已设为：${v}`)
      }
      case 'helpBg':
        writeConfig({ helpBg: value })
        return e.reply(`帮助图背景已设为：${value || '（纯色）'}`)
      case 'cacheDays': {
        const v = parseInt(value, 10)
        if (isNaN(v) || v < 0) return e.reply('缓存天数要填非负整数，0 表示不缓存')
        writeConfig({ cacheDays: v })
        return e.reply(`缓存天数已设为：${v} 天`)
      }
      default:
        return e.reply(`未知配置项：${key}\n支持：backendUrls / backendAdd / backendRemove / defaultServer / useEasyBG / compress / helpBg / cacheDays`)
    }
  }
}
