// @vitest-environment node
// Streamlined v0.5 WASM parity tests: surface & two-level model selection against statsmodels,
// plus verification that gated advanced operations return `engine.feature_disabled`.
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { type EngineResponse, type Operation, PROTOCOL_VERSION } from "./contracts.generated";
import { handleRequest, initSync } from "./wasm/desvtag_wasm.js";

const cases = resolve(__dirname, "../../../../../validation/cases");

beforeAll(() => {
  initSync({ module: readFileSync(resolve(__dirname, "wasm/desvtag_wasm_bg.wasm")) });
});

// biome-ignore lint/suspicious/noExplicitAny: reference JSON cases
type Json = Record<string, any>;
const read = (path: string): Json => JSON.parse(readFileSync(join(cases, path), "utf8")) as Json;

function rawCall(operation: unknown): EngineResponse {
  const request = {
    protocolVersion: PROTOCOL_VERSION,
    taskId: "t",
    operation: operation as Operation,
  };
  return JSON.parse(handleRequest(JSON.stringify(request))) as EngineResponse;
}

function call(operation: unknown): Json {
  const response = rawCall(operation);
  if (response.outcome.status !== "ok") throw new Error(JSON.stringify(response.outcome));
  return response.outcome.result as unknown as Json;
}

const val = (s: Json): number => s.value as number;
const close = (got: number, want: number, rel: number, abs: number) =>
  expect(Math.abs(got - want)).toBeLessThanOrEqual(abs + rel * Math.abs(want));

describe("v0.5 core DOE model selection & feature gating in WebAssembly", () => {
  it("surface model selection reproduces the statsmodels backward sequence", () => {
    for (const c of read("surface_model_selection/selection.json").cases as Json[]) {
      const factors = Array.from({ length: c.k as number }, (_, i) => ({
        id: `f${i + 1}`,
        name: `x${i + 1}`,
        low: c.low[i],
        high: c.high[i],
        unit: null,
      }));
      const dataset = {
        factors: factors.map((f) => ({
          id: f.id,
          name: f.name,
          kind: "numeric",
          unit: null,
          levels: [],
        })),
        responses: [{ id: "y", name: "y", unit: null }],
        observations: (c.real as number[][]).map((row, i) => ({
          id: `o${i + 1}`,
          unitId: null,
          factors: row,
          responses: [c.y[i]],
        })),
      };
      const result = call({
        type: "surfaceSelectModel",
        dataset,
        responseId: "y",
        factors,
        terms: [],
        alpha: c.alpha,
      });
      expect(result.steps.length).toBe(c.steps.length);
      result.steps.forEach((s: Json, i: number) => {
        close(val(s.metrics.aic), c.steps[i].metrics.aic, 1e-10, 1e-8);
        close(val(s.metrics.press), c.steps[i].metrics.press, 1e-8, 1e-10);
      });
      expect(result.stoppedBecause).toBe(c.stopped);
    }
  });

  it("two-level model selection reproduces the statsmodels backward sequence", () => {
    for (const c of read("two_level_model_selection/selection.json").cases as Json[]) {
      const factors = Array.from({ length: c.k as number }, (_, i) => ({
        id: `f${i + 1}`,
        name: `x${i + 1}`,
        low: c.low[i],
        high: c.high[i],
        unit: null,
      }));
      const dataset = {
        factors: factors.map((f) => ({
          id: f.id,
          name: f.name,
          kind: "numeric",
          unit: null,
          levels: [],
        })),
        responses: [{ id: "y", name: "y", unit: null }],
        observations: (c.real as number[][]).map((row, i) => ({
          id: `o${i + 1}`,
          unitId: null,
          factors: row,
          responses: [c.y[i]],
        })),
      };
      const result = call({
        type: "designSelectModel",
        dataset,
        responseId: "y",
        spec: {
          kind:
            c.kind?.type === "fractional"
              ? { type: "fractional", generators: c.kind.generators }
              : c.kind?.type === "plackett_burman"
                ? { type: "plackettBurman", runs: c.kind.runs }
                : { type: "fullFactorial" },
          factors,
          replicates: 1,
          centerPoints: 0,
          randomize: false,
          seed: 1,
        },
        terms: ((c.start ?? []) as [string, number, number?][]).map(([type, a, b]) =>
          type === "main"
            ? { type: "main", factorId: `f${a + 1}` }
            : { type: "interaction", factorIds: [`f${a + 1}`, `f${(b as number) + 1}`] },
        ),
        alpha: c.alpha,
        includeCurvature: c.curvature,
      });
      expect(result.steps.length).toBe(c.steps.length);
      result.steps.forEach((s: Json, i: number) => {
        close(val(s.metrics.aic), c.steps[i].metrics.aic, 1e-10, 1e-8);
        if (c.steps[i].metrics.press === null) expect(s.metrics.press.status).toBe("undefined");
        else close(val(s.metrics.press), c.steps[i].metrics.press, 1e-8, 1e-10);
      });
      expect(result.stoppedBecause).toBe(c.stopped);
    }
  });

  it("gates advanced operations cleanly when built without `--features advanced`", () => {
    const res = rawCall({
      type: "designRcbdGenerate",
      factorId: "f1",
      factorName: "Fator",
      levels: ["A", "B"],
      blockName: "Bloco",
      blocks: ["B1", "B2"],
      randomize: false,
      seed: 1,
    });
    expect(res.outcome.status).toBe("error");
    if (res.outcome.status === "error") {
      expect(res.outcome.error.issues[0]?.code).toBe("engine.feature_disabled");
    }
  });
});
