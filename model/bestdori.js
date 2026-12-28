import axios from 'axios'
import fs from 'node:fs'
import path from 'node:path'
import yaml from 'yaml'
import { PLUGIN_ROOT } from './paths.js'

const ALIAS_PATH = path.join(PLUGIN_ROOT, 'configs', 'alias.yaml')

const SERVER_INDEX = { jp: 0, en: 1, tw: 2, cn: 3, kr: 4 }

let eventCache = null, eventCacheTime = 0
let songCache = null, songCacheTime = 0
let charCache = null, charCacheTime = 0
let aliasCache = null, aliasCacheTime = 0
const CACHE_TTL = 7 * 24 * 60 * 60 * 1000

async function fetchJson(url) {
  const { data } = await axios.get(url, { timeout: 15000 })
  return data
}

async function getSongs() {
  const now = Date.now()
  if (songCache && now - songCacheTime < CACHE_TTL) return songCache
  songCache = await fetchJson('https://bestdori.com/api/songs/all.5.json')
  songCacheTime = now
  return songCache
}

async function getCharacters() {
  const now = Date.now()
  if (charCache && now - charCacheTime < CACHE_TTL) return charCache
  charCache = await fetchJson('https://bestdori.com/api/characters/all.5.json')
  charCacheTime = now
  return charCache
}

function loadAlias() {
  const now = Date.now()
  if (aliasCache && now - aliasCacheTime < 60 * 1000) return aliasCache
  try {
    aliasCache = yaml.parse(fs.readFileSync(ALIAS_PATH, 'utf8')) || {}
  } catch { aliasCache = {} }
  aliasCacheTime = now
  return aliasCache
}

export function addAlias(type, key, value) {
  const data = loadAlias()
  if (!data[type]) data[type] = {}
  data[type][key] = value
  fs.writeFileSync(ALIAS_PATH, yaml.stringify(data), 'utf8')
  aliasCache = data
}

export function removeAlias(type, key) {
  const data = loadAlias()
  if (data[type] && data[type][key]) {
    delete data[type][key]
    fs.writeFileSync(ALIAS_PATH, yaml.stringify(data), 'utf8')
    aliasCache = data
    return true
  }
  return false
}

export function listAlias(type) {
  const data = loadAlias()
  return data[type] || {}
}

export async function getCurrentEvent(server = 'cn') {
  const now = Date.now()
  if (eventCache && now - eventCacheTime < CACHE_TTL) {
    return pickCurrentEvent(eventCache, server, now)
  }
  const data = await fetchJson('https://bestdori.com/api/events/all.5.json')
  eventCache = data
  eventCacheTime = now
  return pickCurrentEvent(data, server, now)
}

function pickCurrentEvent(data, server, now) {
  const idx = SERVER_INDEX[server] ?? 3
  for (const [id, ev] of Object.entries(data)) {
    const start = ev.startAt?.[idx]
    const end = ev.endAt?.[idx]
    if (start && end && Number(start) <= now && now <= Number(end)) {
      return { id: Number(id), name: ev.eventName?.[idx] || ev.eventName?.[3] || '' }
    }
  }
  return null
}

// 先查本地别名表，命中就替换
function resolveAlias(type, text) {
  const data = loadAlias()
  const table = data[type] || {}
  const q = text.trim()
  for (const [alias, real] of Object.entries(table)) {
    if (q === alias || q.includes(alias) || alias.includes(q)) {
      return real
    }
  }
  return null
}

export async function searchSongs(text) {
  const aliasHit = resolveAlias('song', text)
  const q = (aliasHit || text).toLowerCase().trim()
  const songs = await getSongs()
  const results = []
  for (const [id, s] of Object.entries(songs)) {
    if (!s.musicTitle) continue
    for (const t of s.musicTitle) {
      if (t && t.toLowerCase().includes(q)) {
        results.push({ id: Number(id), title: s.musicTitle[0] })
        break
      }
    }
  }
  return results
}

export async function searchCharacters(text) {
  const aliasHit = resolveAlias('character', text)
  const q = (aliasHit || text).toLowerCase().trim()
  const chars = await getCharacters()
  const results = []
  for (const [id, c] of Object.entries(chars)) {
    if (!c.characterName) continue
    for (const n of c.characterName) {
      if (n && n.toLowerCase().includes(q)) {
        results.push({ id: Number(id), name: c.characterName[3] || c.characterName[0] })
        break
      }
    }
  }
  return results
}

// 从 bestdori 本地数据读歌曲定数
export async function getSongMeta(songId) {
  const songs = await getSongs()
  const s = songs[String(songId)]
  if (!s) return null
  const diffNames = ['EZ', 'NM', 'HD', 'EX', 'SP']
  const diffObj = s.difficulty || {}
  const diffs = Object.entries(diffObj).map(([i, d]) => ({
    name: diffNames[Number(i)] || `D${i}`,
    playLevel: d.playLevel,
  })).filter(d => d.playLevel)
  return {
    id: songId,
    title: s.musicTitle?.[0] || '',
    titleCn: s.musicTitle?.[3] || s.musicTitle?.[0] || '',
    bandId: s.bandId,
    diffs,
  }
}
