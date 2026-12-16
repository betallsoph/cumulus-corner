import path from "node:path";
import { fileURLToPath } from "node:url";

const e2eRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

export const FIXTURES = path.join(e2eRoot, "fixtures");

export const photos = {
  a: path.join(FIXTURES, "photo-a.jpg"),
  b: path.join(FIXTURES, "photo-b.jpg"),
  c: path.join(FIXTURES, "photo-c.jpg"),
  orient6: path.join(FIXTURES, "orient6-5000x3000.jpg"),
  bad: path.join(FIXTURES, "bad.jpg"),
  notPhoto: path.join(FIXTURES, "not-photo.txt"),
};