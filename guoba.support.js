import fs from 'node:fs'
import path from 'node:path'
import yaml from 'yaml'
import { invalidateConfigCache } from './model/api.js'
import { normalizeOurNotesBackendUrl, normalizeOurNotesServers } from './model/ournotes.js'
import { PLUGIN_ROOT } from './model/paths.js'

const CONFIG_DIR = path.join(PLUGIN_ROOT, 'configs')
const DEFAULT_DIR = path.join(CONFIG_DIR, 'defaults')
const CONFIG_PATH = path.join(CONFIG_DIR, 'config.yaml')
const DEFAULT_PATH = path.join(DEFAULT_DIR, 'config.yaml')

function readYamlSafe(p) {
  try {
    if (fs.existsSync(p)) return yaml.parse(fs.readFileSync(p, 'utf8')) || {}
  } catch {}
  return {}
}

function writeYaml(p, data) {
  fs.mkdirSync(path.dirname(p), { recursive: true })
  fs.writeFileSync(p, yaml.stringify(data), 'utf8')
}

export function supportGuoba() {
  return {
    pluginInfo: {
      name: 'BangDream-plugin',
      title: 'BanG Dream! 群聊查询',
      description: '邦邦 & 新邦（Our Notes）查曲/查卡/查活动，老邦走 tsugu 后端，新邦走 Tomori 后端',
      author: 'local',
      link: 'https://github.com/Yamamoto-2/tsugu-bangdream-bot',
      isV3: true,
      isV2: false,
      showInMenu: 'auto',
      icon: 'mdi:guitar-electric',
      iconColor: '#ff6fa5',
    },

    configInfo: {
      schemas: [
        { label: '后端', component: 'SOFT_GROUP_BEGIN' },
        {
          field: 'backendUrls',
          label: '后端地址列表',
          bottomHelpMessage: '每行一个，第一个是主用，后面自动备用。主后端报错时自动切下一个',
          component: 'Textarea',
          componentProps: { placeholder: 'http://tsugubot.com:8080', rows: 4 },
        },
        {
          field: 'defaultServer',
          label: '默认服务器',
          bottomHelpMessage: '空格分隔，按顺序查询。可选 jp / en / tw / cn / kr',
          component: 'Select',
          componentProps: {
            mode: 'multiple',
            options: [
              { label: '日服 jp', value: 'jp' },
              { label: '国际服 en', value: 'en' },
              { label: '台服 tw', value: 'tw' },
              { label: '国服 cn', value: 'cn' },
              { label: '韩服 kr', value: 'kr' },
            ],
          },
        },

        { label: '画图', component: 'SOFT_GROUP_BEGIN' },
        {
          field: 'useEasyBG',
          label: '简易背景',
          bottomHelpMessage: '开启后后端画图更快、背景更朴素',
          component: 'Switch',
        },
        {
          field: 'compress',
          label: '压缩图片',
          bottomHelpMessage: '开启后传输更快，清晰度略降',
          component: 'Switch',
        },
        {
          field: 'helpBg',
          label: '帮助图背景',
          bottomHelpMessage: '帮助菜单背景图路径，相对插件目录。留空用纯色',
          component: 'Input',
          componentProps: { placeholder: 'resources/pic/helpbg.jpg' },
        },
        {
          field: 'cacheDays',
          label: '缓存天数',
          bottomHelpMessage: '相同命令的图片缓存几天，0 表示不缓存',
          component: 'InputNumber',
          componentProps: { min: 0, max: 90 },
        },

        { label: '新邦（Our Notes / Tomori 后端）', component: 'SOFT_GROUP_BEGIN' },
        {
          field: 'ournotesBackendUrl',
          label: '新邦后端地址',
          bottomHelpMessage: 'Tomori 后端地址，默认 http://127.0.0.1:3002。改完下一条指令立即生效，无需重启',
          component: 'Input',
          componentProps: { placeholder: 'http://127.0.0.1:3002' },
        },
        {
          field: 'ournotesDefaultServer',
          label: '新邦默认服务器',
          bottomHelpMessage: '按顺序优先展示。新邦只有 tw / jp / kr / en，没有国服 cn',
          component: 'Select',
          componentProps: {
            mode: 'multiple',
            options: [
              { label: '港澳台服 tw', value: 'tw' },
              { label: '日服 jp', value: 'jp' },
              { label: '韩服 kr', value: 'kr' },
              { label: '国际服 en', value: 'en' },
            ],
          },
        },
        {
          field: 'ournotesCompress',
          label: '新邦压缩图片',
          bottomHelpMessage: '开启后新邦出图为 JPEG，传输更快',
          component: 'Switch',
        },
        {
          field: 'ournotesCacheDays',
          label: '新邦缓存天数',
          bottomHelpMessage: '新邦查询结果缓存天数，0 表示不缓存',
          component: 'InputNumber',
          componentProps: { min: 0, max: 90 },
        },
      ],

      getConfigData() {
        const def = readYamlSafe(DEFAULT_PATH)
        const usr = readYamlSafe(CONFIG_PATH)
        const cfg = { ...def, ...usr }
        const urls = cfg.backendUrls || (cfg.backendUrl ? [cfg.backendUrl] : ['http://tsugubot.com:8080'])
        return {
          backendUrls: Array.isArray(urls) ? urls.join('\n') : String(urls),
          defaultServer: Array.isArray(cfg.defaultServer) ? cfg.defaultServer : ['cn', 'jp'],
          useEasyBG: !!cfg.useEasyBG,
          compress: cfg.compress !== false,
          helpBg: cfg.helpBg || '',
          cacheDays: Number(cfg.cacheDays ?? 7),
          ournotesBackendUrl: normalizeOurNotesBackendUrl(cfg.ournotesBackendUrl),
          ournotesDefaultServer: (() => {
            const servers = normalizeOurNotesServers(cfg.ournotesDefaultServer)
            return servers.length ? servers : ['tw', 'jp']
          })(),
          ournotesCompress: cfg.ournotesCompress !== false,
          ournotesCacheDays: Number(cfg.ournotesCacheDays ?? 7),
        }
      },

      setConfigData(data, { Result }) {
        try {
          const cur = { ...readYamlSafe(DEFAULT_PATH), ...readYamlSafe(CONFIG_PATH) }
          if (data.backendUrls !== undefined) {
            const urls = String(data.backendUrls).split(/\n+/).map(s => s.trim()).filter(Boolean).map(u => u.replace(/\/+$/, ''))
            cur.backendUrls = urls.length ? urls : ['http://tsugubot.com:8080']
            delete cur.backendUrl
          }
          if (data.defaultServer !== undefined) {
            cur.defaultServer = Array.isArray(data.defaultServer) ? data.defaultServer : [data.defaultServer]
          }
          if (data.useEasyBG !== undefined) cur.useEasyBG = !!data.useEasyBG
          if (data.compress !== undefined) cur.compress = !!data.compress
          if (data.helpBg !== undefined) cur.helpBg = data.helpBg || ''
          if (data.cacheDays !== undefined) cur.cacheDays = Number(data.cacheDays) || 0
          if (data.ournotesBackendUrl !== undefined) {
            cur.ournotesBackendUrl = normalizeOurNotesBackendUrl(data.ournotesBackendUrl)
          }
          if (data.ournotesDefaultServer !== undefined) {
            const servers = normalizeOurNotesServers(data.ournotesDefaultServer)
            cur.ournotesDefaultServer = servers.length ? servers : ['tw', 'jp']
          }
          if (data.ournotesCompress !== undefined) cur.ournotesCompress = !!data.ournotesCompress
          if (data.ournotesCacheDays !== undefined) {
            const days = Number(data.ournotesCacheDays)
            cur.ournotesCacheDays = Number.isFinite(days) && days >= 0 ? days : 0
          }
          writeYaml(CONFIG_PATH, cur)
          invalidateConfigCache()
          logger.mark('[BanGDream] 配置已通过锅巴面板更新，下一条指令立即生效')
          return Result.ok({}, '保存成功')
        } catch (err) {
          logger.error('[BanGDream] 锅巴保存失败:', err.message)
          return Result.error({}, '保存失败: ' + err.message)
        }
      },
    },
  }
}
