import Handlebars from "handlebars";
import { createHash } from "node:crypto";

export function renderTemplate(source: string, data: Record<string, unknown>): string {
  return Handlebars.compile(source, { noEscape: false })(data);
}

export function sha256(input: string | Buffer): string {
  return createHash("sha256").update(input).digest("hex");
}
