// Curated starter examples bundled as static URLs (CSP-safe in Tauri & browser).
import { EXAMPLE_IDS, type ExampleId } from "./ids";

const urls = import.meta.glob<string>(
  [
    "../../../../../examples/01-enzimas-quatro-condicoes/*.enzitag",
    "../../../../../examples/02-triagem-meio-cultivo/*.enzitag",
    "../../../../../examples/03-superficie-meio-cultivo/*.enzitag",
  ],
  { query: "?url&no-inline", import: "default", eager: true },
);

export interface ExampleEntry {
  id: ExampleId;
  fileName: string;
  url: string;
}

export function availableExamples(): ExampleEntry[] {
  const entries: ExampleEntry[] = [];
  for (const id of EXAMPLE_IDS) {
    const key = Object.keys(urls).find((path) => path.split("/").at(-2)?.startsWith(`${id}-`));
    const url = key ? urls[key] : undefined;
    if (key && url) entries.push({ id, fileName: key.split("/").at(-1) ?? `${id}.enzitag`, url });
  }
  return entries;
}
