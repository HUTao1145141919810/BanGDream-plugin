import fs from 'node:fs'
import { renderHelpImage } from '../model/help.js'

export class BangDreamHelp extends plugin {
  constructor() {
    super({
      name: 'BangDream-help',
      dsc: '显示 BanG Dream 插件帮助',
      event: 'message',
      priority: 1,
      rule: [
        { reg: /^#?(?:邦多利|邦邦|bdl|bangdream)\s*(帮助|help)$/i, fnc: 'help' },
      ],
    })
  }

  async help(e) {
    try {
      const img = await renderHelpImage()
      await e.reply(segment.image(img))
      fs.unlinkSync(img)
      return true
    } catch (err) {
      logger.error('[BanGDream] 生成帮助图失败:', err)
      await e.reply('帮助图生成失败，控制台看报错')
      return false
    }
  }
}
