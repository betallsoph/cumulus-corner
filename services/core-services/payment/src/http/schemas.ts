/** Checks on request bodies. Same shapes as shared-contracts/schemas; a test keeps the two in line. */
const text = (maxLength: number) => ({ type: "string", minLength: 1, maxLength, pattern: "\\S" });
const nullable = (schema: object) => ({ anyOf: [schema, { type: "null" }] });
const object = (properties: Record<string, object>, required = Object.keys(properties)) => ({
  type: "object",
  properties,
  required,
  additionalProperties: false,
});
const vnd = { type: "integer", minimum: 0, maximum: 1_000_000_000_000 };

const ticketCode = { type: "string", pattern: "^[0-9]{6}$" };

export const createOrder = object(
  {
    packageId: text(100),
    people: { type: "integer", minimum: 1 },
    zaloPhone: nullable({ type: "string", pattern: "^84[0-9]{9}$" }),
    zaloConsent: { type: "boolean" },
    lang: { enum: ["vi", "en"] },
    method: { enum: ["bank", "cash"] },
    repeatCode: ticketCode,
  },
  ["packageId", "people", "zaloPhone", "zaloConsent", "lang", "method"],
);
export const repeatOffer = object({ code: ticketCode });
export const heartbeat = object({
  screen: { enum: ["idle", "package", "info", "payment", "done", "cash", "counter", "paused"] },
  lang: { enum: ["vi", "en"] },
  orderId: nullable(text(200)),
  build: text(200),
  at: { type: "string", maxLength: 64 },
});
export const note = object({ note: text(200) });
export const manualTicket = object(
  {
    packageId: text(100),
    people: { type: "integer", minimum: 1 },
    note: nullable({ type: "string", maxLength: 200 }),
    method: { enum: ["cash", "bank"] },
    repeatCode: ticketCode,
  },
  ["packageId", "people", "note"],
);
export const openShift = object({ staffName: text(100), openingAmountVnd: vnd });
export const closeShift = object({ countedAmountVnd: vnd, note: nullable({ type: "string", maxLength: 500 }) });
export const cancelAddon = object({ reason: text(200) });
export const createAddon = object(
  {
    items: {
      type: "array",
      minItems: 1,
      maxItems: 20,
      items: object({ id: text(100), quantity: { type: "integer", minimum: 1, maximum: 1000 } }),
    },
    paymentMethod: { enum: ["cash", "qr"] },
    sessionId: text(200),
  },
  ["items", "paymentMethod"],
);
export const redeemTicket = object({ code: ticketCode });
export const tickItem = object({ key: text(200), done: { type: "boolean" } });
export const skipItem = object({ key: text(200), staffName: text(100), note: nullable({ type: "string", maxLength: 200 }) });
export const finishChecklist = object({ staffName: text(100) });
export const checklistKind = object({ kind: { enum: ["opening", "closing"] } });
export const resolvePayment = object({ note: text(200), orderCode: nullable(text(50)) });
