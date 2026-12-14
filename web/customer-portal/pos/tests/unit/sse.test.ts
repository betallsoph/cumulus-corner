import { describe, expect, it } from "vitest";
import { createSseParser, type SseEvent } from "../../src/api/sse.ts";

const fullPayload =
  'event: order\ndata: {"id":"o1"}\n\n: ping\n\nevent: status\ndata: {"ok":true}\ndata: {"extra":1}\n\n';

function feedRandomChunks(text: string, seed: number): SseEvent[] {
  const events: SseEvent[] = [];
  const parser = createSseParser((ev) => events.push(ev));
  let i = 0;
  let s = seed;
  while (i < text.length) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    const len = 1 + (s % Math.max(1, text.length - i));
    parser.feed(text.slice(i, i + len));
    i += len;
  }
  parser.flush();
  return events;
}

describe("createSseParser", () => {
  it("tách sự kiện khi dữ liệu cắt ngẫu nhiên", () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const events = feedRandomChunks(fullPayload.replace(/\n/g, "\r\n"), seed);
      expect(events.map((e) => e.event)).toEqual(["order", "status"]);
      expect(JSON.parse(events[0].data)).toEqual({ id: "o1" });
      expect(JSON.parse(events[1].data)).toContain('"ok":true');
    }
  });

  it("bỏ qua dòng chú thích và ghép nhiều data:", () => {
    const events: SseEvent[] = [];
    const parser = createSseParser((ev) => events.push(ev));
    parser.feed(': keepalive\n\nevent: catalog\ndata: {}\n\n');
    expect(events).toEqual([{ event: "catalog", data: "{}" }]);
  });
});