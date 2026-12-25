Bản tiếng Anh: [`README.en.md`](README.en.md). Hai bản khớp từng mục; sửa bản nào thì sửa luôn bản kia trong cùng commit.

# Hợp đồng và dữ liệu dùng chung

Thư mục này giữ kiểu dữ liệu, bảng giá và hợp đồng API dùng chung giữa trang mua vé trên iPad, api-gateway, payment và các phần khác của Cumulus Corner.

## Cấu trúc

- `schemas/` — gốc kiểu dữ liệu (JSON Schema 2020-12). `common.schema.json`: `Text`, `Lang`. `package.schema.json`: `Package`, `Catalog`. `pos.schema.json`: hợp đồng trang mua vé. `staff.schema.json`: hợp đồng bảng nhân viên. `upload.schema.json`: phiên gửi ảnh nền và file slot. `print.schema.json`: lệnh in và máy in.
- `data/` — dữ liệu dùng chung, ví dụ `packages.json` (năm gói chụp; mô tả đầy đủ ở mục 8.7 kế hoạch trang mua vé).
- `api/` — hợp đồng API theo từng trang. Trang mua vé: [`api/pos.md`](api/pos.md) (tiếng Việt), [`api/pos.en.md`](api/pos.en.md) (tiếng Anh), OpenAPI [`api/pos.openapi.yaml`](api/pos.openapi.yaml). Bảng nhân viên: [`api/staff.md`](api/staff.md), [`api/staff.en.md`](api/staff.en.md), OpenAPI [`api/staff.openapi.yaml`](api/staff.openapi.yaml). Trang gửi ảnh nền: [`api/upload.md`](api/upload.md), [`api/upload.en.md`](api/upload.en.md), OpenAPI [`api/upload.openapi.yaml`](api/upload.openapi.yaml). Trang tải ảnh: [`api/download.md`](api/download.md), [`api/download.en.md`](api/download.en.md), OpenAPI [`api/download.openapi.yaml`](api/download.openapi.yaml). Ảnh số từ buồng lên cloud: [`api/media.md`](api/media.md), [`api/media.en.md`](api/media.en.md), OpenAPI [`api/media.openapi.yaml`](api/media.openapi.yaml). Phần in: [`api/print.md`](api/print.md), [`api/print.en.md`](api/print.en.md), OpenAPI [`api/print.openapi.yaml`](api/print.openapi.yaml). Gateway shop: [`api/gateway.md`](api/gateway.md), [`api/gateway.en.md`](api/gateway.en.md).

Tọa độ khung ảnh nằm ở `layout/` (theo docx mục 4.5), không đặt trong thư mục này.