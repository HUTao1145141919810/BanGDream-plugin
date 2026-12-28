import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

export const PLUGIN_ROOT = path.resolve(__dirname, '..')
export const YUNZAI_ROOT = path.resolve(PLUGIN_ROOT, '..', '..')
export const TEMP_DIR = path.join(YUNZAI_ROOT, 'temp', 'BangDream-plugin')

function readPackageVersion() {
  try {
    return JSON.parse(fs.readFileSync(path.join(PLUGIN_ROOT, 'package.json'), 'utf8')).version || 'unknown'
  } catch {
    return 'unknown'
  }
}

export const PLUGIN_VERSION = readPackageVersion()