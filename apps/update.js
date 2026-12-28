import fs from 'node:fs'
import path from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { PLUGIN_ROOT } from '../model/paths.js'

const execFileP = promisify(execFile)
const PREFIX = '#?(?:邦多利|邦邦|bdl|bangdream)'

let updating = false

function firstLine(err) {
  const text = String(err?.stderr || err?.message || err || '').trim()
  return text.split('\n').filter(Boolean).slice(0, 2).join(' / ').slice(0, 200)
}

export class BangDreamUpdate extends plugin {
  constructor() {
    super({
      name: 'BangDream-update',
      dsc: '更新插件（仅主人）',
      event: 'message',
      priority: 1,
      rule: [
        { reg: new RegExp(`^${PREFIX}\\s*(强制)?更新$`, 'i'), fnc: 'update' },
      ],
    })
  }

  async update(e) {
    if (!e.isMaster) {
      await e.reply('只有主人可以更新插件')
      return true
    }
    if (updating) {
      await e.reply('正在更新，请稍候再试')
      return true
    }

    const force = /强制更新/.test(e.msg) || /强制\s*更新/.test(e.msg)
    const dir = PLUGIN_ROOT
    if (!fs.existsSync(path.join(dir, '.git'))) {
      await e.reply(
        '当前不是 git 安装（目录里没有 .git），指令更新用不了。\n' +
        '可以删除插件目录后重新 git clone，或手动下载仓库最新文件覆盖，注意不要覆盖 configs/ 里的个人配置。'
      )
      return true
    }

    const run = async (args, timeout = 90_000) =>
      await execFileP('git', args, {
        cwd: dir,
        timeout,
        windowsHide: true,
        maxBuffer: 2 * 1024 * 1024,
      })

    let before = ''
    try {
      before = (await run(['rev-parse', '--short', 'HEAD'])).stdout.trim()
    } catch (err) {
      await e.reply(`读取 git 信息失败：${firstLine(err)}\n请检查本机是否安装了 git，以及目录是否完整。`)
      return true
    }

    updating = true
    await e.reply(force ? '正在强制更新（本地未提交的改动会被丢弃）…' : '正在拉取更新…')

    try {
      const branch = (await run(['rev-parse', '--abbrev-ref', 'HEAD'])).stdout.trim()
      await run(['fetch', '--all', '--prune'])

      let remoteRef = `origin/${branch}`
      const hasRef = await run(['rev-parse', '--verify', '--quiet', remoteRef])
        .then(() => true)
        .catch(() => false)
      if (!hasRef) {
        const headRef = await run(['symbolic-ref', '--short', 'refs/remotes/origin/HEAD'])
          .then(r => r.stdout.trim())
          .catch(() => '')
        if (headRef) remoteRef = headRef
      }

      if (force) {
        await run(['reset', '--hard', remoteRef])
      } else {
        await run(['merge', '--ff-only', remoteRef])
      }
    } catch (err) {
      const msg = firstLine(err)
      const detail = String((err?.stderr || '') + (err?.stdout || '') + msg)
      const conflict = /fast-forward|diverged|would be overwritten|local changes|uncommitted/i.test(detail)
      const network = /could not resolve|connection refused|timed out|failed to connect|unable to access|rpc failed|early eof|ssl/i.test(detail)
      await e.reply(
        `更新失败：${msg}\n` +
        (conflict
          ? '本地有改动或提交比远端新。确认不需要这些改动后，再发 #邦多利强制更新。'
          : network
            ? '看起来是网络问题，检查到 GitHub 的连通性（或给 git 配代理）后重试。'
            : '可以稍后重试；反复失败就把这段发给管理员看。')
      )
      return true
    } finally {
      updating = false
    }

    const after = await run(['rev-parse', '--short', 'HEAD']).then(r => r.stdout.trim()).catch(() => '')
    if (!after || after === before) {
      await e.reply(`已是最新版本（${after || before}），没有可拉取的提交`)
      return true
    }

    let log = ''
    try {
      log = (await run(['log', '--oneline', '-5'])).stdout.trim()
    } catch {}

    await e.reply(
      `插件已更新：${before} → ${after}\n` +
      (log ? log + '\n' : '') +
      '代码或指令改动需要重启云崽后生效，发送 #重启 即可。'
    )
    return true
  }
}