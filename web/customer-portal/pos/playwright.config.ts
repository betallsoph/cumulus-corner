import { defineConfig } from '@playwright/test'

// Cấu hình đầy đủ cho kiểm thử e2e sẽ làm ở giai đoạn 8.
export default defineConfig({
  testDir: './e2e',
})