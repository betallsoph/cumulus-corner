import { readFileSync } from "node:fs";
import path from "node:path";
import { Ajv2020 } from "ajv/dist/2020.js";
import addFormatsModule from "ajv-formats";

const contracts = path.resolve(import.meta.dirname, "../../../../shared-contracts");
export const contractPath = (file: string) => path.join(contracts, file);

const ajv = new Ajv2020({ strict: false, allErrors: true });
(addFormatsModule as unknown as (a: Ajv2020) => void)(ajv);
for (const name of ["common", "package", "pos", "download", "media"]) {
  ajv.addSchema(JSON.parse(readFileSync(contractPath(`schemas/${name}.schema.json`), "utf8")));
}

/** What is wrong with `data` by shared-contracts, or null. `type` looks like "media.VisitState". */
export function checkShape(type: string, data: unknown): string | null {
  const [file, name] = type.split(".");
  const check = ajv.getSchema(`${file}.schema.json#/$defs/${name}`);
  if (!check) throw new Error(`no schema ${type}`);
  return check(data) ? null : `${type}: ${ajv.errorsText(check.errors)}\n${JSON.stringify(data, null, 2)}`;
}

export function assertShape(type: string, data: unknown): void {
  const problem = checkShape(type, data);
  if (problem) throw new Error(problem);
}
