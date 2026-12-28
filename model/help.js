import fs from 'node:fs'
import path from 'node:path'
import yaml from 'yaml'
import { readConfig } from './api.js'
import { withPage } from './browser.js'
import { PLUGIN_ROOT, YUNZAI_ROOT, TEMP_DIR } from './paths.js'

export async function renderHelpImage(section = 'old') {
  const outDir = TEMP_DIR
  fs.mkdirSync(outDir, { recursive: true })
  const outFile = path.join(outDir, `help_${Date.now()}.png`)

  const helpYaml = yaml.parse(
    fs.readFileSync(path.join(PLUGIN_ROOT, 'configs', 'defaults', 'help.yaml'), 'utf8')
  )
  const cfg = readConfig()
  const groups = (helpYaml.groups || []).filter(g =>
    section === 'ournotes'
      ? String(g.groupTitle || '').startsWith('新邦')
      : !String(g.groupTitle || '').startsWith('新邦')
  )

  let tpl = fs.readFileSync(path.join(PLUGIN_ROOT, 'resources', 'html', 'help.html'), 'utf8')

  // 背景图相对插件目录解析，绝对路径直接使用
  let bgCss = '#fff5f9'
  if (cfg.helpBg) {
    const bgPath = path.isAbsolute(cfg.helpBg)
      ? cfg.helpBg
      : path.join(PLUGIN_ROOT, cfg.helpBg)
    if (fs.existsSync(bgPath)) {
      const ext = path.extname(bgPath).slice(1).toLowerCase()
      const mime = ext === 'jpg' ? 'jpeg' : ext
      const b64 = fs.readFileSync(bgPath).toString('base64')
      bgCss = `url(data:image/${mime};base64,${b64})`
    }
  }
  tpl = tpl.replace('{{bgImage}}', bgCss)

  // 版本号
  let yzVersion = 'unknown'
  try {
    yzVersion = JSON.parse(fs.readFileSync(path.join(YUNZAI_ROOT, 'package.json'), 'utf8')).version || 'unknown'
  } catch {}
  let pluginVersion = '0.1.0'
  try {
    pluginVersion = JSON.parse(fs.readFileSync(path.join(PLUGIN_ROOT, 'package.json'), 'utf8')).version || '0.1.0'
  } catch {}
  tpl = tpl.replace('{{version}}', `云崽 v${yzVersion} · 插件 v${pluginVersion}`)

  tpl = tpl.replace('{{title}}', section === 'ournotes' ? '新邦 Our Notes 帮助' : helpYaml.title)
           .replace('{{subtitle}}', section === 'ournotes' ? 'BanG Dream! Our Notes × Tomori 后端' : helpYaml.subtitle || '')
           .replace('{{credit}}', helpYaml.credit || '')
           .replace('{{prefixNote}}', section === 'ournotes' ? '新邦指令前缀：#新邦 · 支持中文全名/简称/罗马音/日文原名' : '老邦指令前缀：#邦多利  #邦邦  #bdl  #bangdream（新邦请用 #新邦帮助）')
           .replace('{{footer}}', helpYaml.footer)

  const groupTpl = tpl.match(/\{\{#groups\}\}([\s\S]*?)\{\{\/groups\}\}/)?.[1] || ''
  const cmdTpl = groupTpl.match(/\{\{#commands\}\}([\s\S]*?)\{\{\/commands\}\}/)?.[1] || ''

  const groupsHtml = groups.map(g => {
    const cmds = g.commands.map(c =>
      cmdTpl.replaceAll('{{command}}', c.command).replaceAll('{{description}}', c.description)
    ).join('')
    return groupTpl
      .replace('{{groupTitle}}', g.groupTitle)
      .replace(/\{\{#commands\}\}[\s\S]*?\{\{\/commands\}\}/, cmds)
  }).join('')

  tpl = tpl.replace(/\{\{#groups\}\}[\s\S]*?\{\{\/groups\}\}/, groupsHtml)

  return withPage(async page => {
    await page.setViewport({ width: 680, height: 1000 })
    await page.setContent(tpl, { waitUntil: 'networkidle0' })
    await page.waitForSelector('.container')
    const h = await page.evaluate(() => document.querySelector('.container').offsetHeight)
    await page.setViewport({ width: 680, height: h + 40 })
    await page.screenshot({ type: 'png', fullPage: true, path: outFile })
    return outFile
  })
}
