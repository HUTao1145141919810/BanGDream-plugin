import fs from 'node:fs'
import path from 'node:path'
import { readConfig, cleanCache } from './model/api.js'
import { getOurNotesConfig } from './model/ournotes.js'
import { PLUGIN_ROOT, TEMP_DIR } from './model/paths.js'

async function initSegment() {
  if (global.segment) return
  try {
    global.segment = (await import('icqq')).segment
  } catch {
    try {
      global.segment = (await import('oicq')).segment
    } catch {}
  }
}

// 清理上次残留的临时文件
function cleanTemp() {
  const dir = TEMP_DIR
  try {
    if (!fs.existsSync(dir)) return
    for (const f of fs.readdirSync(dir)) {
      try { fs.unlinkSync(path.join(dir, f)) } catch {}
    }
  } catch (e) {
    logger.warn(`[BanGDream] 清理 temp 失败: ${e.message}`)
  }
}

async function loadApps() {
  const appsDir = path.join(PLUGIN_ROOT, 'apps')
  const files = fs.readdirSync(appsDir).filter(f => f.endsWith('.js'))
  const apps = {}
  for (const f of files) {
    try {
      const mod = await import(`./apps/${f}`)
      const Cls = mod[Object.keys(mod)[0]]
      if (Cls) apps[f.replace(/\.js$/, '')] = Cls
    } catch (err) {
      logger.error(`[BanGDream] 载入 ${f} 失败:`, err.message)
    }
  }
  return apps
}

await initSegment()
cleanTemp()

const cfg = readConfig()
const ocfg = getOurNotesConfig()
cleanCache(Math.max(Number(cfg.cacheDays ?? 7), ocfg.cacheDays))
logger.mark(logger.cyan('----- BanGDream-plugin -----'))
logger.mark(`[BanGDream] 后端: ${cfg.backendUrl || 'http://tsugubot.com:8080'}`)
logger.mark(`[BanGDream] 默认服务器: ${(cfg.defaultServer || []).join(' ') || 'cn jp'}`)
logger.mark(`[BanGDream] 新邦后端: ${ocfg.backendUrl}`)
logger.mark(`[BanGDream] 新邦默认服务器: ${ocfg.defaultServers.join(' ')}`)

const apps = await loadApps()
logger.mark(logger.green(`[BanGDream] 加载了 ${Object.keys(apps).length} 个命令模块`))

export { apps }
