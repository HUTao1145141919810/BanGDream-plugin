import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import axios from 'axios'
import http from 'node:http'
import https from 'node:https'
import { readConfig } from './api.js'
import { TEMP_DIR } from './paths.js'

const CACHE_DIR = path.join(TEMP_DIR, 'cache-ournotes')
const DEFAULT_BACKEND_URL = 'http://127.0.0.1:3002'
const DEFAULT_SERVERS = ['tw', 'jp']
const NO_CACHE = new Set([
  '/gachaSimulate',
  '/fuzzySearch',
  '/songRandom',
  '/playerCard',
  '/eventSongRanking',
  '/eventRanking',
  '/songRanking',
])

const SERVER_NAMES = {
  tw: '港澳台服',
  jp: '日服',
  kr: '韩服',
  en: '国际服',
}

const SERVER_ALIAS = {
  tw: 'tw',
  'hk-tw-mo': 'tw',
  hk: 'tw',
  hktwmo: 'tw',
  台湾: 'tw',
  台: 'tw',
  台服: 'tw',
  繁中: 'tw',
  繁中服: 'tw',
  港台服: 'tw',
  港澳台: 'tw',
  港澳台服: 'tw',
  jp: 'jp',
  日: 'jp',
  日服: 'jp',
  日本服: 'jp',
  kr: 'kr',
  韩: 'kr',
  韩服: 'kr',
  韩国服: 'kr',
  en: 'en',
  国际: 'en',
  国际服: 'en',
  全球服: 'en',
}

const log = globalThis.logger || { warn: console.warn, error: console.error }

export function normalizeOurNotesBackendUrl(url) {
  let value = String(url ?? '').trim()
  if (!value) return DEFAULT_BACKEND_URL
  if (!/^https?:\/\//i.test(value)) value = `http://${value}`
  return value.replace(/\/+$/, '')
}

export function parseOurNotesServer(token) {
  if (token === null || token === undefined) return undefined
  const raw = String(token).trim()
  return SERVER_ALIAS[raw.toLowerCase()] || SERVER_ALIAS[raw]
}

export function normalizeOurNotesServers(input) {
  const list = Array.isArray(input) ? input : (input === undefined || input === null || input === '' ? [] : [input])
  const out = []
  for (const item of list) {
    const server = parseOurNotesServer(item)
    if (server && !out.includes(server)) out.push(server)
  }
  return out
}

export function ournotesServerName(server) {
  return SERVER_NAMES[parseOurNotesServer(server) || server] || String(server ?? '')
}

export function getOurNotesConfig() {
  const cfg = readConfig()
  const configuredServers = normalizeOurNotesServers(cfg.ournotesDefaultServer)
  const cacheDays = Number(cfg.ournotesCacheDays)
  return {
    backendUrl: normalizeOurNotesBackendUrl(cfg.ournotesBackendUrl),
    defaultServers: configuredServers.length ? configuredServers : [...DEFAULT_SERVERS],
    compress: cfg.ournotesCompress !== false,
    cacheDays: Number.isFinite(cacheDays) && cacheDays >= 0 ? cacheDays : 7,
  }
}

function fieldReasons(error) {
  if (!Array.isArray(error)) return ''
  return error
    .map(item => {
      if (!item || typeof item !== 'object') return String(item)
      const field = Array.isArray(item.path) ? item.path.join('.') : item.path
      return [field, item.msg].filter(Boolean).join(': ')
    })
    .filter(Boolean)
    .join('; ')
}

export function extractOurNotesError(body) {
  if (typeof body === 'string') return body.trim()
  if (!body || typeof body !== 'object') return ''
  const data = typeof body.data === 'string' ? body.data.trim() : ''
  const reasons = fieldReasons(body.error)
  if (data && reasons) return `${data}（${reasons}）`
  if (data) return data
  if (reasons) return `参数错误（${reasons}）`
  if (typeof body.message === 'string') return body.message.trim()
  return ''
}

const httpAgent = new http.Agent({ keepAlive: true })
const httpsAgent = new https.Agent({ keepAlive: true })
const httpClient = axios.create({
  timeout: 120000,
  httpAgent,
  httpsAgent,
  headers: { 'Content-Type': 'application/json' },
  validateStatus: () => true,
})

function cacheKey(endpoint, body, backendUrl) {
  const s = `${endpoint}|${backendUrl}|${JSON.stringify(body)}`
  return crypto.createHash('sha1').update(s).digest('hex')
}

export class OurNotesClient {
  constructor(cfg) {
    cfg = cfg || getOurNotesConfig()
    this.backendUrl = normalizeOurNotesBackendUrl(cfg.backendUrl)
    this.defaultServers = normalizeOurNotesServers(cfg.defaultServers)
    if (!this.defaultServers.length) this.defaultServers = [...DEFAULT_SERVERS]
    this.compress = cfg.compress !== false
    this.cacheDays = Number.isFinite(Number(cfg.cacheDays)) && Number(cfg.cacheDays) >= 0
      ? Number(cfg.cacheDays)
      : 7
  }

  /** 静态查询：显式服务器优先，否则使用配置默认列表 */
  pickServers(explicit) {
    const list = normalizeOurNotesServers(explicit)
    return list.length ? list : this.defaultServers
  }

  /** 单服查询：取显式服务器或默认列表首个 */
  pickSingleServer(explicit) {
    return normalizeOurNotesServers(explicit)[0] || this.defaultServers[0] || 'tw'
  }

  async call(endpoint, body = {}) {
    const payload = { ...body }
    for (const key of Object.keys(payload)) {
      if (payload[key] === null || payload[key] === undefined || payload[key] === '') delete payload[key]
    }

    const latestDynamic = '/eventRecommend' === endpoint && /^(最新|当前|最近)(活动)?$/.test(String(payload.id ?? payload.eventId ?? '').trim())
    const useCache = !NO_CACHE.has(endpoint) && !latestDynamic && this.cacheDays > 0
    let file = null
    if (useCache) {
      file = path.join(CACHE_DIR, cacheKey(endpoint, payload, this.backendUrl) + '.json')
      if (fs.existsSync(file)) {
        try {
          const st = fs.statSync(file)
          if (Date.now() - st.mtimeMs < this.cacheDays * 24 * 60 * 60 * 1000) {
            return JSON.parse(fs.readFileSync(file, 'utf8'))
          }
        } catch {}
      }
    }

    const url = `${this.backendUrl}${endpoint}`
    let res
    try {
      res = await httpClient.post(url, payload)
    } catch (err) {
      throw new Error(`连不上新邦后端（${this.backendUrl}）：${err.message}。请检查后端是否已启动，或用 #新邦设置 backendUrl 修改地址`)
    }

    if (res.status >= 400) {
      const msg = extractOurNotesError(res.data)
      throw new Error(msg || `新邦后端返回 HTTP ${res.status}`)
    }

    const data = res.data
    if (data && typeof data === 'object' && !Array.isArray(data)) {
      if (data.status === 'failed' || data.status === 'fail') {
        throw new Error(extractOurNotesError(data) || '新邦后端返回错误')
      }
    }

    if (useCache && file) {
      try {
        fs.mkdirSync(CACHE_DIR, { recursive: true })
        fs.writeFileSync(file, JSON.stringify(data), 'utf8')
      } catch (err) {
        log.warn(`[BanGDream] 写入新邦缓存失败: ${err.message}`)
      }
    }

    return data
  }

  async ping() {
    const startedAt = Date.now()
    try {
      const res = await httpClient.get(`${this.backendUrl}/health`, {
        timeout: 10000,
        validateStatus: () => true,
      })
      if (res.status >= 400) {
        return { ok: false, ms: -1, error: extractOurNotesError(res.data) || `HTTP ${res.status}` }
      }
      const info = res.data && typeof res.data === 'object' && res.data.data
        ? res.data.data
        : (res.data || {})
      return { ok: true, ms: Date.now() - startedAt, info }
    } catch (err) {
      return { ok: false, ms: -1, error: err.message }
    }
  }

  async flush(e, data) {
    if (typeof data === 'string') {
      await e.reply(data)
      return true
    }

    if (Array.isArray(data)) {
      let sent = false
      for (const item of data) {
        if (!item || typeof item !== 'object') continue
        if (item.type === 'base64' && typeof item.string === 'string' && item.string) {
          await e.reply(segment.image(Buffer.from(item.string, 'base64')))
          sent = true
        } else if (item.type === 'string' && item.string !== undefined && item.string !== null) {
          await e.reply(String(item.string))
          sent = true
        }
      }
      if (!sent) await e.reply('新邦后端没有返回可显示的内容')
      return true
    }

    if (data && typeof data === 'object') {
      if (data.status === 'success') {
        if (Array.isArray(data.data)) return this.flush(e, data.data)
        if (typeof data.data === 'string') {
          await e.reply(data.data)
          return true
        }
        if (data.data !== undefined) {
          await e.reply(JSON.stringify(data.data, null, 2))
          return true
        }
      }
      const msg = extractOurNotesError(data)
      if (msg) {
        await e.reply(msg)
        return true
      }
    }

    await e.reply('新邦后端返回了无法解析的内容')
    return true
  }
}