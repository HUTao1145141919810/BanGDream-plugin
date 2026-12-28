import fs from 'node:fs'
import path from 'node:path'
import yaml from 'yaml'
import axios from 'axios'
import http from 'node:http'
import https from 'node:https'
import crypto from 'node:crypto'
import { PLUGIN_ROOT, TEMP_DIR } from './paths.js'

const CONFIG_PATH = path.join(PLUGIN_ROOT, 'configs', 'config.yaml')
const DEFAULT_PATH = path.join(PLUGIN_ROOT, 'configs', 'defaults', 'config.yaml')
const CACHE_DIR = path.join(TEMP_DIR, 'cache')
const OURNOTES_CACHE_DIR = path.join(TEMP_DIR, 'cache-ournotes')

const NO_CACHE = new Set(['/gachaSimulate', '/fuzzySearch', '/songRandom'])
const log = globalThis.logger || { warn: console.warn, error: console.error, mark: console.log }

function loadYamlSafe(p) {
  try {
    if (fs.existsSync(p)) return yaml.parse(fs.readFileSync(p, 'utf8')) || {}
  } catch (e) {
    log.error(`[BanGDream] 读取 ${p} 失败: ${e.message}`)
  }
  return {}
}

let cfgCache = null
let cfgCacheKey = 0

/** 配置热重载：锅巴或外部改完文件后，下一次命令读取配置时立即重新加载 */
export function invalidateConfigCache() {
  cfgCache = null
  cfgCacheKey = 0
}

export function readConfig() {
  try {
    const mtDef = fs.statSync(DEFAULT_PATH).mtimeMs
    const mtUsr = fs.existsSync(CONFIG_PATH) ? fs.statSync(CONFIG_PATH).mtimeMs : 0
    const key = Math.max(mtDef, mtUsr)
    if (cfgCache && key === cfgCacheKey) return cfgCache
    cfgCache = { ...loadYamlSafe(DEFAULT_PATH), ...loadYamlSafe(CONFIG_PATH) }
    // 兼容旧 backendUrl
    if (!cfgCache.backendUrls && cfgCache.backendUrl) {
      cfgCache.backendUrls = [cfgCache.backendUrl]
    }
    if (!cfgCache.backendUrls) cfgCache.backendUrls = ['http://tsugubot.com:8080']
    cfgCacheKey = key
    return cfgCache
  } catch {
    return cfgCache || { backendUrls: ['http://tsugubot.com:8080'] }
  }
}

export function writeConfig(patch) {
  const next = { ...readConfig(), ...patch }
  fs.mkdirSync(path.dirname(CONFIG_PATH), { recursive: true })
  fs.writeFileSync(CONFIG_PATH, yaml.stringify(next), 'utf8')
  invalidateConfigCache()
  return readConfig()
}

export function cleanCache(maxDays) {
  try {
    const cutoff = Date.now() - maxDays * 24 * 60 * 60 * 1000
    for (const dir of [CACHE_DIR, OURNOTES_CACHE_DIR]) {
      if (!fs.existsSync(dir)) continue
      for (const f of fs.readdirSync(dir)) {
        const p = path.join(dir, f)
        try {
          const st = fs.statSync(p)
          if (st.isFile() && st.mtimeMs < cutoff) fs.unlinkSync(p)
        } catch {}
      }
    }
  } catch (e) {
    log.warn(`[BanGDream] 清理缓存失败: ${e.message}`)
  }
}

const SERVER_NAME_TO_ID = { jp: 0, en: 1, tw: 2, cn: 3, kr: 4 }
const SERVER_ALIAS = {
  jp: 'jp', en: 'en', tw: 'tw', cn: 'cn', kr: 'kr',
  日: 'jp', 国际: 'en', 台: 'tw', 国服: 'cn', 韩: 'kr',
}

export function normalizeServers(arr) {
  if (!Array.isArray(arr)) return []
  const out = []
  for (const s of arr) {
    const k = SERVER_ALIAS[String(s).trim().toLowerCase()]
    if (k) out.push(SERVER_NAME_TO_ID[k])
  }
  return [...new Set(out)]
}

export function serverIdToName(id) {
  return ['日服', '国际服', '台服', '国服', '韩服'][Number(id)] || String(id)
}

const httpAgent = new http.Agent({ keepAlive: true })
const httpsAgent = new https.Agent({ keepAlive: true })
const httpClient = axios.create({
  timeout: 120000,
  httpAgent,
  httpsAgent,
  headers: { 'Content-Type': 'application/json' },
})

// 记录每个后端最近成功时间，优先用最近成功的
const backendHealth = new Map()

function cacheKey(endpoint, body, backendUrl) {
  const s = endpoint + '|' + backendUrl + '|' + JSON.stringify(body)
  return crypto.createHash('sha1').update(s).digest('hex')
}

function sortedBackends(urls) {
  return [...urls].sort((a, b) => {
    const ha = backendHealth.get(a) || 0
    const hb = backendHealth.get(b) || 0
    return hb - ha
  })
}

export class TsuguClient {
  constructor(cfg) {
    cfg = cfg || readConfig()
    this.backends = (cfg.backendUrls || ['http://tsugubot.com:8080']).map(u => String(u).replace(/\/+$/, ''))
    const list = normalizeServers(cfg.defaultServer)
    this.defaultServer = list.length ? list : [3, 0]
    this.useEasyBG = !!cfg.useEasyBG
    this.compress = cfg.compress !== false
    this.cacheDays = Number(cfg.cacheDays ?? 7)
  }

  get primaryBackend() {
    return sortedBackends(this.backends)[0]
  }

  async call(endpoint, body) {
    for (const k of Object.keys(body)) {
      if (body[k] === null || body[k] === undefined) delete body[k]
    }

    const useCache = !NO_CACHE.has(endpoint) && this.cacheDays > 0
    let file = null
    if (useCache) {
      // 缓存按主后端区分
      file = path.join(CACHE_DIR, cacheKey(endpoint, body, this.primaryBackend) + '.json')
      if (fs.existsSync(file)) {
        try {
          const st = fs.statSync(file)
          if (Date.now() - st.mtimeMs < this.cacheDays * 24 * 60 * 60 * 1000) {
            return JSON.parse(fs.readFileSync(file, 'utf8'))
          }
        } catch {}
      }
    }

    const ordered = sortedBackends(this.backends)
    let lastErr = null

    for (const base of ordered) {
      const url = `${base}${endpoint}`
      try {
        const res = await httpClient.post(url, body)
        backendHealth.set(base, Date.now())
        const data = res.data

        if (useCache && file) {
          try {
            fs.mkdirSync(CACHE_DIR, { recursive: true })
            fs.writeFileSync(file, JSON.stringify(data), 'utf8')
          } catch {}
        }
        return data
      } catch (e) {
        lastErr = e
        // 5xx 或网络错误才切备用；4xx（参数错误）不切，直接抛
        if (e.response && e.response.status >= 400 && e.response.status < 500) {
          const rdata = e.response.data
          if (rdata && typeof rdata === 'object' && rdata.title) {
            throw new Error(`后端 ${e.response.status}：${rdata.title}（公共后端可能抽风，稍后再试）`)
          }
          const msg = typeof rdata === 'string' ? rdata : JSON.stringify(rdata)
          throw new Error(`后端返回 ${e.response.status}: ${msg.slice(0, 120)}`)
        }
        log.warn(`[BanGDream] 后端 ${base} 失败，尝试备用: ${e.message}`)
        continue
      }
    }

    // 所有后端都挂了
    if (lastErr.response) {
      const rdata = lastErr.response.data
      const msg = typeof rdata === 'string' ? rdata : JSON.stringify(rdata)
      throw new Error(`所有后端均失败，最后错误 ${lastErr.response.status}: ${msg.slice(0, 120)}`)
    }
    throw new Error(`所有后端均失败: ${lastErr.message}`)
  }

  async ping() {
    const result = {}
    for (const base of this.backends) {
      const start = Date.now()
      try {
        await httpClient.post(`${base}/fuzzySearch`, { text: 'ping' }, { timeout: 10000 })
        result[base] = Date.now() - start
        backendHealth.set(base, Date.now())
      } catch {
        result[base] = -1
      }
    }
    return result
  }

  async flush(e, list) {
    if (typeof list === 'string') {
      await e.reply(list)
      return true
    }
    if (!Array.isArray(list)) {
      await e.reply(String(list))
      return true
    }
    for (const item of list) {
      if (!item || typeof item !== 'object') continue
      if (item.type === 'base64') {
        await e.reply(segment.image(Buffer.from(item.string, 'base64')))
      } else if (item.type === 'string') {
        await e.reply(item.string)
      }
    }
    return true
  }
}
