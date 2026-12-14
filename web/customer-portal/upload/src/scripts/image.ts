// Đọc ảnh khách chọn, xoay đúng chiều, thu nhỏ và nén lại thành JPEG ngay trên điện thoại.
// Nén lại bằng canvas cũng bỏ luôn thông tin EXIF, trong đó có vị trí chụp.

export const MAX_EDGE = 3840; // cạnh dài tối đa, đủ cho nền phía sau người ở mọi cỡ in
export const QUALITY = 0.88;
export const THUMB_EDGE = 360;
export const MAX_INPUT_BYTES = 60 * 1024 * 1024; // tệp gốc lớn hơn mức này thì từ chối luôn

export class ImageError extends Error {
  constructor(public kind: "notImage" | "decode" | "tooBig") {
    super(kind);
  }
}

export function looksLikeImage(file: File): boolean {
  return file.type.startsWith("image/") || /\.(heic|heif|jpe?g|png|webp|avif)$/i.test(file.name);
}

type Source = { draw: CanvasImageSource; width: number; height: number; release: () => void };

async function decode(file: File): Promise<Source> {
  if ("createImageBitmap" in window) {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { draw: bmp, width: bmp.width, height: bmp.height, release: () => bmp.close() };
    } catch {
      // trình duyệt cũ hoặc định dạng lạ: thử cách thứ hai bên dưới
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return { draw: img, width: img.naturalWidth, height: img.naturalHeight, release: () => URL.revokeObjectURL(url) };
  } catch {
    URL.revokeObjectURL(url);
    throw new ImageError("decode");
  }
}

function render(src: Source, maxEdge: number, quality: number): Promise<Blob> {
  const scale = Math.min(1, maxEdge / Math.max(src.width, src.height));
  const w = Math.max(1, Math.round(src.width * scale));
  const h = Math.max(1, Math.round(src.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.reject(new ImageError("decode"));
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(src.draw, 0, 0, w, h);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => {
      // trả lại bộ nhớ của canvas ngay, điện thoại yếu rất cần
      canvas.width = 0;
      canvas.height = 0;
      b ? resolve(b) : reject(new ImageError("decode"));
    }, "image/jpeg", quality),
  );
}

export interface PreparedImage {
  blob: Blob;
  thumb: Blob;
}

export async function prepareImage(file: File): Promise<PreparedImage> {
  if (!looksLikeImage(file)) throw new ImageError("notImage");
  if (file.size > MAX_INPUT_BYTES) throw new ImageError("tooBig");
  const src = await decode(file);
  try {
    const blob = await render(src, MAX_EDGE, QUALITY);
    const thumb = await render(src, THUMB_EDGE, 0.8);
    return { blob, thumb };
  } finally {
    src.release();
  }
}
