# Trang mua vé (POS)

Khách tự chọn gói và thanh toán trên iPad đặt ở cửa tiệm. Tệp này mô tả khung dự án (giai đoạn 2); hướng dẫn chạy đầy đủ sẽ bổ sung ở giai đoạn 9.

## Chạy thử

Cần Node 22.12 trở lên.

```bash
npm install
npm run dev          # http://localhost:5173
npm run check        # typecheck, lint, test, build, size
```

## Số bản đã cài (ghi khi scaffold)

| Gói | Phiên bản |
|-----|-----------|
| React | 19.3.1 |
| Vite | 8.4.2 |
| TypeScript | 5.9.3 |
| Playwright (`@playwright/test`) | 1.66.0 |

Chưa có `icons` trong `manifest.webmanifest` vì chưa có logo (theo kế hoạch).