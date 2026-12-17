export const MOCK_BANNER_TEXT = "Đang chạy thử bằng dữ liệu giả";

export function MockBanner() {
  return (
    <div
      className="staff-mock-banner"
      role="status"
      data-testid="mock-banner"
    >
      {MOCK_BANNER_TEXT}
    </div>
  );
}