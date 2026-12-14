// Bản tạm giai đoạn 2: chỉ in dung lượng các tệp trong dist/; giới hạn gzip làm ở giai đoạn 9.
import { readdir, stat } from 'node:fs/promises'
import { join } from 'node:path'

const distDir = new URL('../dist', import.meta.url).pathname

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true })
  const files = []
  for (const entry of entries) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) {
      files.push(...(await walk(path)))
    } else {
      files.push(path)
    }
  }
  return files
}

try {
  const files = await walk(distDir)
  if (files.length === 0) {
    console.log('dist/: (trống)')
    process.exit(0)
  }
  console.log('dist/:')
  for (const file of files.sort()) {
    const { size } = await stat(file)
    const rel = file.slice(distDir.length + 1)
    console.log(`  ${rel}\t${size} byte`)
  }
} catch (err) {
  if (err && typeof err === 'object' && 'code' in err && err.code === 'ENOENT') {
    console.error('Chưa có thư mục dist/. Chạy npm run build trước.')
    process.exit(1)
  }
  throw err
}