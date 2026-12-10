import createClient from "openapi-fetch";
import type { paths } from "../generated/mailpit";

export const API = process.env.MPW_MAILPIT_API ?? "http://127.0.0.1:8025";
export const API_CHAOS = process.env.MPW_MAILPIT_API_CHAOS ?? "http://127.0.0.1:8125";

export function mailpitClient(baseUrl = API) {
  return createClient<paths>({ baseUrl });
}

export async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`GET ${url} -> ${response.status} ${await response.text()}`);
  }
  return (await response.json()) as T;
}

export async function getText(url: string): Promise<{ status: number; body: string }> {
  const response = await fetch(url);
  return { status: response.status, body: await response.text() };
}
