import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

export const PLUGIN_ROOT = path.resolve(__dirname, '..')
export const YUNZAI_ROOT = path.resolve(PLUGIN_ROOT, '..', '..')
export const TEMP_DIR = path.join(YUNZAI_ROOT, 'temp', 'BangDream-plugin')