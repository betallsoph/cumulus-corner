// Tách sự kiện SSE từ luồng byte — dùng cho máy chủ thật và giả

export type SseEvent = { event: string; data: string };

/** Phân tích một mẩu dữ liệu (có thể cắt giữa sự kiện) */
export function createSseParser(onEvent: (ev: SseEvent) => void) {
  let buffer = "";

  return {
    feed(chunk: string) {
      buffer += chunk;
      buffer = buffer.replace(/\r\n/g, "\n");
      let sep: number;
      while ((sep = buffer.indexOf("\n\n")) >= 0) {
        const block = buffer.slice(0, sep);
        buffer = buffer.slice(sep + 2);
        const parsed = parseBlock(block);
        if (parsed) onEvent(parsed);
      }
    },
    flush() {
      if (buffer.trim()) {
        const parsed = parseBlock(buffer.replace(/\r\n/g, "\n"));
        if (parsed) onEvent(parsed);
        buffer = "";
      }
    },
  };
}

function parseBlock(block: string): SseEvent | null {
  if (!block || block.startsWith(":")) return null;
  let event = "message";
  const dataLines: string[] = [];
  for (const line of block.split("\n")) {
    if (!line || line.startsWith(":")) continue;
    if (line.startsWith("event:")) {
      event = line.slice(6).trim();
    } else if (line.startsWith("data:")) {
      dataLines.push(line.slice(5).trimStart());
    }
  }
  if (dataLines.length === 0) return null;
  return { event, data: dataLines.join("\n") };
}

export const SSE_RECONNECT_DELAYS_MS = [1000, 2000, 5000, 10000] as const;