/** Checks on request bodies. Same rules as shared-contracts/schemas/media.schema.json; a test compares the two. */
import { MAX_FILE_BYTES, MAX_FILES, NAME } from "../files.ts";

const object = (properties: Record<string, object>) => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});

export const visitInfo = object({
  sessionId: { anyOf: [{ type: "string", minLength: 1, maxLength: 200 }, { type: "null" }] },
  packageId: { type: "string", minLength: 1, maxLength: 100 },
  digitalIncluded: { type: "boolean" },
  lang: { enum: ["vi", "en"] },
  shotAt: { type: "string", format: "date-time" },
});

export const completeVisit = object({
  files: {
    type: "array",
    minItems: 1,
    maxItems: MAX_FILES,
    items: object({
      name: { type: "string", pattern: NAME.source },
      bytes: { type: "integer", minimum: 1, maximum: MAX_FILE_BYTES },
    }),
  },
});

export const outbox = {
  type: "object",
  properties: { before: { type: "string", format: "date-time" } },
  additionalProperties: false,
};
