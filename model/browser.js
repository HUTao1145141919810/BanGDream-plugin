import fs from 'node:fs/promises'
import path from 'node:path'
import puppeteer from 'puppeteer'
import { TEMP_DIR } from './paths.js'

const PROFILE_DIR = path.join(TEMP_DIR, 'chrome')

// 复用同一个浏览器，避免频繁启动占用端口或留下残留进程
let browserPromise = null

function launchOptions() {
  return {
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
    userDataDir: PROFILE_DIR,
  }
}

async function launch() {
  // 上次异常退出可能留下锁文件，启动前先清理
  await fs.mkdir(TEMP_DIR, { recursive: true }).catch(() => {})
  await fs.rm(PROFILE_DIR, { recursive: true, force: true }).catch(() => {})
  try {
    return await puppeteer.launch(launchOptions())
  } catch (err) {
    if (!/already running|EBUSY|lockfile/i.test(String(err && err.message)))
      throw err
    await fs.rm(PROFILE_DIR, { recursive: true, force: true }).catch(() => {})
    return await puppeteer.launch(launchOptions())
  }
}

export function getBrowser() {
  if (!browserPromise) {
    browserPromise = launch()
      .then(browser => {
        browser.on('disconnected', () => {
          browserPromise = null
        })
        return browser
      })
      .catch(err => {
        browserPromise = null
        throw err
      })
  }
  return browserPromise
}

// 借一个标签页渲染，完成后只关闭标签页
export async function withPage(fn) {
  const browser = await getBrowser()
  const page = await browser.newPage()
  try {
    return await fn(page)
  } finally {
    await page.close().catch(() => {})
  }
}
