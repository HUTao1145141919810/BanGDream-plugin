import fs from 'node:fs'
import path from 'node:path'
import { readConfig, serverIdToName, normalizeServers } from './api.js'
import { getOurNotesConfig, ournotesServerName } from './ournotes.js'
import { withPage } from './browser.js'
import { PLUGIN_ROOT, TEMP_DIR } from './paths.js'

export async function renderSettingImage() {
  const outDir = TEMP_DIR
  fs.mkdirSync(outDir, { recursive: true })
  const outFile = path.join(outDir, `setting_${Date.now()}.png`)

  const cfg = readConfig()

  // 背景图
  let bgCss = '#fff5f9'
  if (cfg.helpBg) {
    const bgPath = path.isAbsolute(cfg.helpBg)
      ? cfg.helpBg
      : path.join(PLUGIN_ROOT, cfg.helpBg)
    if (fs.existsSync(bgPath)) {
      const ext = path.extname(bgPath).slice(1).toLowerCase()
      const mime = ext === 'jpg' ? 'jpeg' : ext
      bgCss = `url(data:image/${mime};base64,${fs.readFileSync(bgPath).toString('base64')})`
    }
  }

  const servers = normalizeServers(cfg.defaultServer).map(serverIdToName).join('、') || '未设置'
  const backends = (cfg.backendUrls || [cfg.backendUrl || 'http://tsugubot.com:8080']).join('\n')
  const ournotes = getOurNotesConfig()
  const rows = [
    ['老邦后端地址', backends],
    ['老邦默认服务器', servers],
    ['简易背景', cfg.useEasyBG ? '开' : '关'],
    ['压缩图片', cfg.compress ? '开' : '关'],
    ['帮助图背景', cfg.helpBg || '纯色'],
    ['缓存天数', `${cfg.cacheDays ?? 7} 天`],
    ['新邦后端地址', ournotes.backendUrl],
    ['新邦默认服务器', ournotes.defaultServers.map(ournotesServerName).join('、')],
    ['新邦压缩图片', ournotes.compress ? '开' : '关'],
    ['新邦缓存天数', `${ournotes.cacheDays} 天`],
  ].map(([k, v]) => `<div class="row"><span class="k">${k}</span><span class="v">${v}</span></div>`).join('')

  let tpl = fs.readFileSync(path.join(PLUGIN_ROOT, 'resources', 'html', 'setting.html'), 'utf8')
  tpl = tpl.replace('{{bgImage}}', bgCss).replace('{{rows}}', rows)

  return withPage(async page => {
    await page.setViewport({ width: 600, height: 800 })
    await page.setContent(tpl, { waitUntil: 'networkidle0' })
    await page.waitForSelector('.container')
    const h = await page.evaluate(() => document.querySelector('.container').offsetHeight)
    await page.setViewport({ width: 600, height: h + 40 })
    await page.screenshot({ type: 'png', fullPage: true, path: outFile })
    return outFile
  })
}
