// Step 4 of the streamlined 4-step DOE flow:
// Auto-runs analysis immediately (no Step 4 Analysis wall!), puts inline term checkboxes
// directly on the Regression table, shows Pareto + Observed vs Predicted side-by-side for
// BOTH screening and surface designs, unifies Lack of Fit & Pure Error inside ONE ANOVA table,
// and reveals Contour + 3D Surface + Desirability Optimization cleanly underneath.
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { Language } from "../../i18n";
import { formatP, formatSignificant } from "../../i18n/format";
import { v05Text } from "../../i18n/v05";
import { nowIso } from "../../lib/ids";
import { effectsChart, paretoChart, scatterChart } from "../../services/charts";
import type {
  DesignAnalysisResult,
  SelectionResult,
  Stat,
  SurfaceResult,
} from "../../services/engine";
import { useEngine } from "../../services/engine/EngineContext";
import { engineErrorMessages } from "../../services/errors/presentation";
import { useProject, useProjectDispatch, useWorkspace } from "../../state/ProjectContext";
import { captureCalculationSource } from "../../state/project";
import {
  buildDataset,
  buildOperation,
  buildSurfaceRequest,
  inputSignature,
  surfaceFactors,
} from "../analysis/buildRequest";
import { allSurfaceTerms, termIdsFromSpecs, termKey, termLabel } from "../analysis/surfaceTerms";
import { ChartFigure } from "../results/ChartFigure";
import { SurfaceView } from "../results/SurfaceView";
import { formatEquation } from "../results/surfaceEquation";
import { TableExportButtons } from "../results/TableExportButtons";
import { useFigureFormat } from "../results/useFigureFormat";
import { isSurfaceMode, subscript } from "./helpers";
import { SimpleOptimizationPanel } from "./SimpleOptimizationPanel";

const val = (s: Stat): number | null => (s.status === "defined" ? s.value : null);

function allTwoLevelTerms(ids: string[]): string[][] {
  return [...ids.map((id) => [id]), ...ids.flatMap((a, i) => ids.slice(i + 1).map((b) => [a, b]))];
}

function slug(text: string): string {
  return (
    text
      .normalize("NFKD")
      .replace(/[^\w\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-")
      .toLowerCase() || "desvtag"
  );
}

interface Props {
  language: Language;
  onBack: () => void;
}

export function DoeResultsStep({ language, onBack }: Props) {
  const txt = v05Text(language);
  const { t } = useTranslation();
  const { t: tr } = useTranslation("results");
  const state = useProject();
  const workspace = useWorkspace();
  const dispatch = useProjectDispatch();
  const { client } = useEngine();
  const fmt = useFigureFormat(language);

  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [showCharts, setShowCharts] = useState(false);
  const [showExcludedInteractions, setShowExcludedInteractions] = useState(false);
  const [copiedWhich, setCopiedWhich] = useState<"coded" | "real" | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const surfaceMode = isSurfaceMode(state.design, state.analysis.surface);
  const responseId = state.analysis.responseId ?? state.responses[0]?.id ?? null;
  const response = state.responses.find((r) => r.id === responseId);
  const responseName = response?.name || responseId || "Y";
  const responseUnit = response?.unit ?? "";
  const alpha = state.analysis.alpha;

  // Compute the current state signature so we auto-run whenever inputs/terms/alpha/response change.
  const effectiveState = useMemo(() => {
    return {
      ...state,
      path: "plan" as const,
      analysis: {
        ...state.analysis,
        responseId,
        surface: surfaceMode,
      },
    };
  }, [state, responseId, surfaceMode]);

  const expectedSig = useMemo(() => inputSignature(effectiveState), [effectiveState]);
  const currentResult =
    state.result &&
    state.result.signature === expectedSig &&
    (state.result.kind === "surface" || state.result.kind === "design")
      ? state.result
      : null;

  const lastRequestedSig = useRef<string | null>(null);

  // Auto-calculate when entering Step 4 or when response/alpha/terms/data change!
  useEffect(() => {
    if (!responseId) return;
    if (currentResult) return;
    if (lastRequestedSig.current === expectedSig) return;
    const { dataset, cellErrors } = buildDataset(effectiveState);
    if (cellErrors.length > 0) return;
    const operation = buildOperation(effectiveState, dataset);
    if (!operation) return;

    lastRequestedSig.current = expectedSig;
    let live = true;
    const source = captureCalculationSource(workspace, effectiveState, nowIso());
    setBusy(true);
    setErrors([]);

    client
      .request(operation, { channel: "doe-auto-results" })
      .then((res) => {
        if (!live) return;
        if (res.outcome.status === "ok") {
          if (res.outcome.result.type === "surfaceAnalyze") {
            const { type: _t, ...payload } = res.outcome.result;
            dispatch({
              type: "storeResult",
              source,
              result: { signature: expectedSig, kind: "surface", result: payload },
              now: nowIso(),
            });
          } else if (res.outcome.result.type === "designAnalyze") {
            const { type: _t, ...payload } = res.outcome.result;
            dispatch({
              type: "storeResult",
              source,
              result: { signature: expectedSig, kind: "design", result: payload },
              now: nowIso(),
            });
          }
        } else {
          setErrors(engineErrorMessages(t, res.outcome.error));
        }
      })
      .catch(() => {
        if (live) setErrors([t("engine.unavailable", { ns: "diagnostics" })]);
      })
      .finally(() => {
        if (live) setBusy(false);
      });

    return () => {
      live = false;
    };
  }, [client, currentResult, dispatch, effectiveState, expectedSig, responseId, t, workspace]);

  // Factor list and full candidate term list.
  const factors = useMemo(() => surfaceFactors(effectiveState), [effectiveState]);
  const factorIds = useMemo(() => factors.map((f) => f.id), [factors]);

  const allTerms = useMemo(
    () => (surfaceMode ? allSurfaceTerms(factorIds) : allTwoLevelTerms(factorIds)),
    [surfaceMode, factorIds],
  );

  // Active term list currently included in the fitted model.
  const activeTerms = useMemo<string[][]>(() => {
    if (state.analysis.designTerms) return state.analysis.designTerms;
    if (surfaceMode) return allTerms;
    // Default for 2-level design: main effects (matching engine default) or all 2-level if already fitted.
    return factorIds.map((id) => [id]);
  }, [state.analysis.designTerms, surfaceMode, allTerms, factorIds]);

  const activeKeys = useMemo(() => new Set(activeTerms.map(termKey)), [activeTerms]);

  const applyTerms = (next: string[][] | null) => {
    lastRequestedSig.current = null;
    dispatch({ type: "setAnalysis", patch: { designTerms: next } });
  };

  const toggleTerm = (term: string[], on: boolean) => {
    const next = allTerms.filter((item) =>
      termKey(item) === termKey(term) ? on : activeKeys.has(termKey(item)),
    );
    if (next.length === 0) return;
    applyTerms(surfaceMode && next.length === allTerms.length ? null : next);
  };

  // One-click "Remove non-significant" using Rust backward elimination (`surfaceSelectModel` / `designSelectModel`).
  const handlePruneNonSignificant = async () => {
    if (!responseId) return;
    const { dataset } = buildDataset(effectiveState);
    setBusy(true);
    setErrors([]);
    try {
      const req = surfaceMode
        ? ({
            type: "surfaceSelectModel",
            ...buildSurfaceRequest(effectiveState, dataset, responseId),
          } as const)
        : (() => {
            const op = buildOperation(effectiveState, dataset);
            return op?.type === "designAnalyze"
              ? ({ ...op, type: "designSelectModel" } as const)
              : null;
          })();
      if (!req) return;
      const res = await client.request(req, { channel: "doe-prune" });
      if (
        res.outcome.status === "ok" &&
        (res.outcome.result.type === "surfaceSelectModel" ||
          res.outcome.result.type === "designSelectModel")
      ) {
        const selection = res.outcome.result as unknown as SelectionResult;
        const best = selection.steps[selection.steps.length - 1]?.metrics;
        if (best) {
          const recommended = termIdsFromSpecs(best.terms);
          applyTerms(surfaceMode && recommended.length === allTerms.length ? null : recommended);
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const copyText = async (text: string, which: "coded" | "real") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedWhich(which);
      setTimeout(() => setCopiedWhich(null), 1600);
    } catch {
      // Clipboard unavailable.
    }
  };

  const surfaceResult: SurfaceResult | null =
    currentResult?.kind === "surface" ? currentResult.result : null;
  const designResult: DesignAnalysisResult | null =
    currentResult?.kind === "design" ? currentResult.result : null;

  // Build SurfaceRequest for SurfaceView when surfaceResult is present.
  const surfaceRequest = useMemo(() => {
    if (!surfaceResult || !responseId) return null;
    const { dataset } = buildDataset(effectiveState);
    const req = buildSurfaceRequest(effectiveState, dataset, responseId);
    req.alpha = surfaceResult.alpha;
    return req;
  }, [effectiveState, responseId, surfaceResult]);

  // Unified regression rows for the interactive checkbox table.
  const regressionRows = useMemo(() => {
    const labelOf = (id: string) => factors.find((f) => f.id === id)?.name ?? id;
    if (surfaceResult) {
      return allTerms.map((term) => {
        const k = termKey(term);
        const on = activeKeys.has(k);
        const idx = on ? activeTerms.findIndex((tItem) => termKey(tItem) === k) : -1;
        const row = idx >= 0 ? surfaceResult.terms[idx] : undefined;
        return {
          term,
          key: k,
          label: termLabel(term, labelOf),
          on,
          coeff: row ? val(row.estimate) : null,
          effect: null as number | null,
          se: row ? val(row.stdError) : null,
          tVal: row ? val(row.tValue) : null,
          pVal: row ? val(row.pValue) : null,
        };
      });
    }
    if (designResult) {
      return allTerms.map((term) => {
        const k = termKey(term);
        const on = activeKeys.has(k);
        const idx = on ? activeTerms.findIndex((tItem) => termKey(tItem) === k) : -1;
        const row = idx >= 0 ? designResult.effects[idx] : undefined;
        return {
          term,
          key: k,
          label: termLabel(term, labelOf),
          on,
          coeff: row ? val(row.coefficient) : null,
          effect: row ? val(row.effect) : null,
          se: row ? val(row.stdError) : null,
          tVal: row ? val(row.tValue) : null,
          pVal: row ? val(row.pValue) : null,
        };
      });
    }
    return [];
  }, [surfaceResult, designResult, allTerms, activeKeys, activeTerms, factors]);

  // Pareto chart specification — works for BOTH 2-level screening AND second-order surface designs!
  const paretoSpec = useMemo(() => {
    if (designResult && designResult.pareto.bars.length > 0) {
      return {
        id: "pareto",
        title: txt.paretoTitle,
        description: txt.paretoTitle,
        axisLabel: "|t|",
        referenceLabel: designResult.pareto.reference !== null ? `t crit (α=${alpha})` : null,
        reference: designResult.pareto.reference,
        legend: `α = ${alpha * 100}%`,
        bars: designResult.pareto.bars.map((b) => ({
          label: b.label,
          value: b.value,
          significant: b.significant,
        })),
      };
    }
    if (surfaceResult && surfaceResult.terms.length > 0) {
      const bars = surfaceResult.terms
        .map((row) => {
          const tv = val(row.tValue);
          const pv = val(row.pValue);
          return {
            label: row.label,
            value: tv !== null ? Math.abs(tv) : 0,
            significant: pv !== null ? pv < surfaceResult.alpha : null,
          };
        })
        .sort((a, b) => b.value - a.value);
      return {
        id: "pareto-surface",
        title: txt.paretoTitle,
        description: txt.paretoTitle,
        axisLabel: "|t|",
        referenceLabel: null,
        reference: null,
        legend: `α = ${surfaceResult.alpha * 100}%`,
        bars,
      };
    }
    return null;
  }, [designResult, surfaceResult, alpha, txt.paretoTitle]);

  // Experimental vs Predicted scatter spec.
  const obsPredSpec = useMemo(() => {
    const unitTag = responseUnit ? ` [${responseUnit}]` : "";
    const points = surfaceResult
      ? surfaceResult.fitPoints.map((p) => ({
          x: p.observed,
          y: p.predicted,
          label: p.observationId,
        }))
      : designResult
        ? designResult.observedVsPredicted.map((p) => ({
            x: p.observed,
            y: p.predicted,
            label: p.observationId,
          }))
        : [];
    if (points.length < 2) return null;
    return {
      id: "obs-pred",
      title: txt.expVsPredTitle,
      description: txt.expVsPredTitle,
      xLabel: `Experimental — ${responseName}${unitTag}`,
      yLabel: `Predicted — ${responseName}${unitTag}`,
      points,
      reference: "identity" as const,
      legend: "y = x",
    };
  }, [surfaceResult, designResult, responseName, responseUnit, txt.expVsPredTitle]);

  // Unified ANOVA table rows (Regression, Residuals, Lack of Fit, Pure Error, Total).
  const anova = surfaceResult?.anova ?? designResult?.anova ?? null;
  const lof = surfaceResult?.lackOfFit ?? designResult?.lackOfFit ?? null;
  const r2 = anova ? val(anova.rSquared) : null;
  const adjR2 = anova ? val(anova.adjustedRSquared) : null;
  const regP = anova ? val(anova.pValue) : null;
  const lofP = lof ? val(lof.pValue) : null;

  const anovaBanner =
    regP === null
      ? null
      : regP >= alpha
        ? { kind: "warn", text: txt.anovaWeakWarn }
        : lofP !== null && lofP < alpha
          ? { kind: "warn", text: txt.anovaLofWarn }
          : { kind: "ok", text: txt.anovaGood };

  // Coded & real equations for surface results.
  const codedEq = useMemo(() => {
    if (!surfaceResult) return null;
    const symbols = surfaceResult.factorNames.map((_, i) => `x${subscript(i + 1)}`);
    return formatEquation(surfaceResult.equation.coded, symbols, language, responseName);
  }, [surfaceResult, language, responseName]);

  const realEq = useMemo(() => {
    if (!surfaceResult?.equation.real) return null;
    return formatEquation(
      surfaceResult.equation.real,
      surfaceResult.factorNames,
      language,
      responseName,
    );
  }, [surfaceResult, language, responseName]);

  const fileBase = `${slug(workspace.name || state.name)}-${slug(responseName)}`;

  // Export data builders.
  const anovaExportRows = () => {
    if (!anova) return [];
    const rows: (string | number | null)[][] = [
      [
        txt.regRow,
        val(anova.model.sumSquares),
        anova.model.df,
        val(anova.model.meanSquare),
        val(anova.f),
        val(anova.pValue),
      ],
      [
        txt.resRow,
        val(anova.residual.sumSquares),
        anova.residual.df,
        val(anova.residual.meanSquare),
        null,
        null,
      ],
    ];
    if (lof) {
      const ssLof = val(lof.ssLackOfFit);
      const msLof = ssLof !== null && lof.dfLackOfFit > 0 ? ssLof / lof.dfLackOfFit : null;
      const msPure = lof.dfPureError > 0 ? lof.ssPureError / lof.dfPureError : null;
      rows.push([txt.lofRow, ssLof, lof.dfLackOfFit, msLof, val(lof.f), val(lof.pValue)]);
      rows.push([txt.pureErrRow, lof.ssPureError, lof.dfPureError, msPure, null, null]);
    }
    rows.push([txt.totalRow, val(anova.total.sumSquares), anova.total.df, null, null, null]);
    return rows;
  };

  const coeffExportRows = () =>
    regressionRows.filter((r) => r.on).map((r) => [r.label, r.coeff, r.se, r.tVal, r.pVal]);

  // Main effects & interaction specs for 2-level designs.
  const mainEffectsSpec = useMemo(() => {
    if (!designResult) return null;
    return {
      id: "main-effects",
      title: tr("design.charts.mainTitle", { response: responseName }),
      description: tr("design.charts.mainDescription"),
      yLabel: responseUnit ? `${responseName} [${responseUnit}]` : responseName,
      lowLabel: "-1",
      highLabel: "+1",
      centerLabel: "0",
      legend: tr("design.charts.mainLegend"),
      panels: designResult.mainEffects.map((m) => ({
        title: designResult.factorNames[m.factor] ?? String(m.factor),
        lowLabel: state.design?.factors[m.factor] ? fmt(state.design.factors[m.factor]!.low) : "-1",
        highLabel: state.design?.factors[m.factor]
          ? fmt(state.design.factors[m.factor]!.high)
          : "+1",
        series: [
          {
            name: designResult.factorNames[m.factor] ?? "",
            low: val(m.lowMean),
            high: val(m.highMean),
          },
        ],
        center: m.centerMean,
      })),
    };
  }, [designResult, fmt, responseName, responseUnit, state.design?.factors, tr]);

  return (
    <div className="v05-step-stack" data-testid="doe-step-results">
      {/* Compact Results Controls Bar */}
      <section className="v05-card v05-results-bar" data-print-hide>
        <div className="v05-results-controls">
          {state.responses.length > 1 && (
            <label className="v05-inline-spinner">
              <span>{txt.responseLabel}</span>
              <select
                data-testid="results-response-select"
                value={responseId ?? ""}
                onChange={(e) => {
                  const nextId = e.target.value;
                  lastRequestedSig.current = null;
                  dispatch({
                    type: "setAnalysis",
                    patch: {
                      responseId: nextId,
                      designTerms: state.analysis.responseModels[nextId] ?? null,
                    },
                  });
                }}
              >
                {state.responses.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name || r.id}
                    {r.unit ? ` [${r.unit}]` : ""}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="v05-inline-spinner">
            <span>{txt.alphaLabel}</span>
            <select
              data-testid="results-alpha-select"
              value={String(alpha)}
              onChange={(e) => {
                lastRequestedSig.current = null;
                dispatch({ type: "setAnalysis", patch: { alpha: Number(e.target.value) } });
              }}
            >
              <option value="0.1">α = 10%</option>
              <option value="0.05">α = 5%</option>
              <option value="0.01">α = 1%</option>
            </select>
          </label>
        </div>

        <div className="v05-actions">
          <button
            type="button"
            className="button secondary small"
            data-testid="prune-nonsig-btn"
            disabled={busy || !currentResult}
            onClick={() => void handlePruneNonSignificant()}
          >
            {txt.pruneNonSig}
          </button>
          <button
            type="button"
            className="button secondary small"
            data-testid="restore-full-btn"
            disabled={
              busy ||
              (activeTerms.length === allTerms.length && !surfaceMode
                ? false
                : activeTerms.length === allTerms.length)
            }
            onClick={() => applyTerms(surfaceMode ? null : allTerms)}
          >
            {txt.restoreFull}
          </button>
        </div>
      </section>

      {busy && !currentResult && (
        <section className="v05-card">
          <p className="muted" role="status">
            {txt.calculating}
          </p>
        </section>
      )}

      {errors.length > 0 && (
        <section className="v05-card error" role="alert">
          {errors.map((m) => (
            <p key={m}>{m}</p>
          ))}
        </section>
      )}

      {currentResult && (
        <>
          {/* Card 1: Interactive Regression Table WITH Inline Checkboxes */}
          <section className="v05-card" data-testid="regression-card">
            <div className="v05-section-head">
              <h3>
                {txt.regressionTitle} — {responseName}
                {responseUnit ? ` [${responseUnit}]` : ""}
              </h3>
              <div data-print-hide>
                <TableExportButtons
                  label={txt.exportCoeffs}
                  suffix="coeficientes"
                  sheet="Regression"
                  header={["term", "coefficient", "std_error", "t", "p_value"]}
                  rows={coeffExportRows()}
                  metadata={null}
                  fileBase={fileBase}
                  onDone={setExportNotice}
                />
              </div>
            </div>

            <div className="grid-scroll">
              <table className="v05-table v05-reg-table" data-testid="doe-regression-table">
                <thead>
                  <tr>
                    <th className="narrow" aria-label={txt.includeCol} />
                    <th>{txt.termCol}</th>
                    <th className="num-col">{txt.coeffCol}</th>
                    {designResult && <th className="num-col">{txt.effectCol}</th>}
                    <th className="num-col">{txt.seCol}</th>
                    <th className="num-col">{txt.tCol}</th>
                    <th className="num-col">{txt.pCol}</th>
                  </tr>
                </thead>
                <tbody>
                  {/* Intercept row (always included) */}
                  <tr>
                    <td className="check-cell">
                      <input type="checkbox" checked disabled aria-label={txt.meanIntercept} />
                    </td>
                    <td>
                      <strong>{txt.meanIntercept}</strong>
                    </td>
                    <td className="readonly-num">
                      {formatSignificant(
                        val(
                          surfaceResult
                            ? surfaceResult.intercept.estimate
                            : designResult!.intercept,
                        ) ?? 0,
                        language,
                        4,
                      )}
                    </td>
                    {designResult && <td className="readonly-num">—</td>}
                    <td className="readonly-num">
                      {(() => {
                        const se = val(
                          surfaceResult
                            ? surfaceResult.intercept.stdError
                            : designResult!.interceptStdError,
                        );
                        return se !== null ? formatSignificant(se, language, 4) : "—";
                      })()}
                    </td>
                    <td className="readonly-num">
                      {surfaceResult && val(surfaceResult.intercept.tValue) !== null
                        ? formatSignificant(val(surfaceResult.intercept.tValue)!, language, 4)
                        : "—"}
                    </td>
                    <td className="readonly-num">
                      {surfaceResult && val(surfaceResult.intercept.pValue) !== null
                        ? formatP(val(surfaceResult.intercept.pValue)!, language)
                        : "—"}
                    </td>
                  </tr>

                  {/* Optional Curvature row for 2-level designs with center points */}
                  {designResult?.curvature && val(designResult.curvature.difference) !== null && (
                    <tr
                      className={
                        val(designResult.curvature.pValue) !== null &&
                        val(designResult.curvature.pValue)! < alpha
                          ? "sig-row"
                          : ""
                      }
                    >
                      <td className="check-cell">
                        <input
                          type="checkbox"
                          checked={state.analysis.includeCurvature}
                          onChange={(e) => {
                            lastRequestedSig.current = null;
                            dispatch({
                              type: "setAnalysis",
                              patch: { includeCurvature: e.target.checked },
                            });
                          }}
                          aria-label={txt.curvatureTerm}
                        />
                      </td>
                      <td>{txt.curvatureTerm}</td>
                      <td className="readonly-num">
                        {formatSignificant(val(designResult.curvature.difference)!, language, 4)}
                      </td>
                      <td className="readonly-num">—</td>
                      <td className="readonly-num">—</td>
                      <td className="readonly-num">
                        {val(designResult.curvature.tValue) !== null
                          ? formatSignificant(val(designResult.curvature.tValue)!, language, 4)
                          : "—"}
                      </td>
                      <td className="readonly-num">
                        {val(designResult.curvature.pValue) !== null
                          ? formatP(val(designResult.curvature.pValue)!, language)
                          : "—"}
                      </td>
                    </tr>
                  )}

                  {/* Interactive model term rows (fold unchecked 2-factor interactions in 2-level screening) */}
                  {regressionRows
                    .filter(
                      (row) =>
                        surfaceMode || showExcludedInteractions || row.on || row.term.length === 1,
                    )
                    .map((row) => {
                      const isSig = row.on && row.pVal !== null && row.pVal < alpha;
                      const isNonSig = row.on && row.pVal !== null && row.pVal >= alpha;
                      return (
                        <tr
                          key={row.key}
                          className={
                            !row.on ? "off-row" : isSig ? "sig-row" : isNonSig ? "nonsig-row" : ""
                          }
                        >
                          <td className="check-cell">
                            <input
                              type="checkbox"
                              checked={row.on}
                              disabled={busy}
                              data-testid={`term-check-${row.key}`}
                              aria-label={row.label}
                              onChange={(e) => toggleTerm(row.term, e.target.checked)}
                            />
                          </td>
                          <td>{row.label}</td>
                          <td className="readonly-num">
                            {row.coeff !== null ? formatSignificant(row.coeff, language, 4) : "—"}
                          </td>
                          {designResult && (
                            <td className="readonly-num">
                              {row.effect !== null
                                ? formatSignificant(row.effect, language, 4)
                                : "—"}
                            </td>
                          )}
                          <td className="readonly-num">
                            {row.se !== null ? formatSignificant(row.se, language, 4) : "—"}
                          </td>
                          <td className="readonly-num">
                            {row.tVal !== null ? formatSignificant(row.tVal, language, 4) : "—"}
                          </td>
                          <td className="readonly-num">
                            {row.pVal !== null ? formatP(row.pVal, language) : "—"}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>

            {!surfaceMode && regressionRows.some((r) => !r.on && r.term.length > 1) && (
              <div className="v05-table-footer" data-print-hide>
                <button
                  type="button"
                  className="button secondary small"
                  onClick={() => setShowExcludedInteractions((v) => !v)}
                >
                  {showExcludedInteractions
                    ? txt.hideExcludedInteractions
                    : txt.showExcludedInteractions(
                        regressionRows.filter((r) => !r.on && r.term.length > 1).length,
                      )}
                </button>
              </div>
            )}

            <p className="v05-callout info" data-print-hide>
              {txt.reparamTip}
            </p>

            {/* Equations right underneath Regression table */}
            {codedEq && (
              <div className="v05-equations">
                <div className="v05-eq-line">
                  <div>
                    <span className="muted small">{txt.codedEq}</span>
                    <div className="v05-eq-text">{codedEq}</div>
                  </div>
                  <button
                    type="button"
                    className="button secondary small"
                    data-print-hide
                    onClick={() => void copyText(codedEq, "coded")}
                  >
                    {copiedWhich === "coded" ? txt.copied : txt.copyEq}
                  </button>
                </div>
                {realEq && (
                  <div className="v05-eq-line">
                    <div>
                      <span className="muted small">{txt.realEq}</span>
                      <div className="v05-eq-text">{realEq}</div>
                    </div>
                    <button
                      type="button"
                      className="button secondary small"
                      data-print-hide
                      onClick={() => void copyText(realEq, "real")}
                    >
                      {copiedWhich === "real" ? txt.copied : txt.copyEq}
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Card 2: Side-by-Side Pareto Chart + Experimental vs Predicted */}
          {(paretoSpec || obsPredSpec) && (
            <div className="v05-charts-pair">
              {paretoSpec && (
                <section className="v05-card">
                  <ChartFigure
                    testId="doe-pareto-chart"
                    screenSvg={paretoChart(paretoSpec, "css", fmt)}
                    exportSvg={paretoChart(paretoSpec, "static", fmt)}
                    pngMetadata=""
                    fileBase={`${fileBase}-pareto`}
                  />
                </section>
              )}
              {obsPredSpec && (
                <section className="v05-card">
                  <ChartFigure
                    testId="doe-obs-pred-chart"
                    screenSvg={scatterChart(obsPredSpec, "css", fmt)}
                    exportSvg={scatterChart(obsPredSpec, "static", fmt)}
                    pngMetadata=""
                    fileBase={`${fileBase}-exp-vs-pred`}
                  />
                </section>
              )}
            </div>
          )}

          {/* Card 3: Unified ANOVA Table (Regression + Residuals + Lack of Fit + Pure Error + Total) */}
          {anova && (
            <section className="v05-card" data-testid="unified-anova-card">
              <div className="v05-section-head">
                <h3>{txt.anovaTitle}</h3>
                <div data-print-hide>
                  <TableExportButtons
                    label={txt.exportAnova}
                    suffix="anova"
                    sheet="ANOVA"
                    header={["source", "ss", "df", "ms", "f", "p_value"]}
                    rows={anovaExportRows()}
                    metadata={null}
                    fileBase={fileBase}
                    onDone={setExportNotice}
                  />
                </div>
              </div>

              <div className="grid-scroll">
                <table className="v05-table" data-testid="doe-anova-table">
                  <thead>
                    <tr>
                      <th>{txt.sourceCol}</th>
                      <th className="num-col">{txt.ssCol}</th>
                      <th className="num-col">{txt.dfCol}</th>
                      <th className="num-col">{txt.msCol}</th>
                      <th className="num-col">{txt.fCol}</th>
                      <th className="num-col">{txt.pCol}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>
                        <strong>{txt.regRow}</strong>
                      </td>
                      <td className="readonly-num">
                        {val(anova.model.sumSquares) !== null
                          ? formatSignificant(val(anova.model.sumSquares)!, language, 5)
                          : "—"}
                      </td>
                      <td className="readonly-num">{anova.model.df}</td>
                      <td className="readonly-num">
                        {val(anova.model.meanSquare) !== null
                          ? formatSignificant(val(anova.model.meanSquare)!, language, 5)
                          : "—"}
                      </td>
                      <td className="readonly-num">
                        {val(anova.f) !== null
                          ? formatSignificant(val(anova.f)!, language, 4)
                          : "—"}
                      </td>
                      <td className="readonly-num">
                        {val(anova.pValue) !== null ? formatP(val(anova.pValue)!, language) : "—"}
                      </td>
                    </tr>
                    <tr>
                      <td>{txt.resRow}</td>
                      <td className="readonly-num">
                        {val(anova.residual.sumSquares) !== null
                          ? formatSignificant(val(anova.residual.sumSquares)!, language, 5)
                          : "—"}
                      </td>
                      <td className="readonly-num">{anova.residual.df}</td>
                      <td className="readonly-num">
                        {val(anova.residual.meanSquare) !== null
                          ? formatSignificant(val(anova.residual.meanSquare)!, language, 5)
                          : "—"}
                      </td>
                      <td className="readonly-num" />
                      <td className="readonly-num" />
                    </tr>
                    {lof && (
                      <>
                        <tr className="sub-row">
                          <td>↳ {txt.lofRow}</td>
                          <td className="readonly-num">
                            {val(lof.ssLackOfFit) !== null
                              ? formatSignificant(val(lof.ssLackOfFit)!, language, 5)
                              : "—"}
                          </td>
                          <td className="readonly-num">{lof.dfLackOfFit}</td>
                          <td className="readonly-num">
                            {val(lof.ssLackOfFit) !== null && lof.dfLackOfFit > 0
                              ? formatSignificant(
                                  val(lof.ssLackOfFit)! / lof.dfLackOfFit,
                                  language,
                                  5,
                                )
                              : "—"}
                          </td>
                          <td className="readonly-num">
                            {val(lof.f) !== null
                              ? formatSignificant(val(lof.f)!, language, 4)
                              : "—"}
                          </td>
                          <td className="readonly-num">
                            {val(lof.pValue) !== null ? formatP(val(lof.pValue)!, language) : "—"}
                          </td>
                        </tr>
                        <tr className="sub-row">
                          <td>↳ {txt.pureErrRow}</td>
                          <td className="readonly-num">
                            {formatSignificant(lof.ssPureError, language, 5)}
                          </td>
                          <td className="readonly-num">{lof.dfPureError}</td>
                          <td className="readonly-num">
                            {lof.dfPureError > 0
                              ? formatSignificant(lof.ssPureError / lof.dfPureError, language, 5)
                              : "—"}
                          </td>
                          <td className="readonly-num" />
                          <td className="readonly-num" />
                        </tr>
                      </>
                    )}
                    <tr className="total-row">
                      <td>
                        <strong>{txt.totalRow}</strong>
                      </td>
                      <td className="readonly-num">
                        {val(anova.total.sumSquares) !== null
                          ? formatSignificant(val(anova.total.sumSquares)!, language, 5)
                          : "—"}
                      </td>
                      <td className="readonly-num">{anova.total.df}</td>
                      <td className="readonly-num" />
                      <td className="readonly-num" />
                      <td className="readonly-num" />
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="v05-r2-strip">
                <strong>
                  {txt.r2Label} ={" "}
                  {r2 !== null ? `${formatSignificant(r2 * 100, language, 4)}%` : "—"}
                </strong>
                {adjR2 !== null && (
                  <span className="muted">
                    ({txt.adjR2Label} = {formatSignificant(adjR2 * 100, language, 4)}%)
                  </span>
                )}
                {exportNotice && <span className="muted small">{exportNotice}</span>}
              </div>

              {anovaBanner && (
                <p className={`v05-callout ${anovaBanner.kind}`}>{anovaBanner.text}</p>
              )}

              {/* Progressive disclosure CTA for surface/contour plots */}
              {surfaceResult && (
                <div className="v05-cta-row" data-print-hide>
                  <button
                    type="button"
                    className="button"
                    data-testid="toggle-surface-charts-btn"
                    onClick={() => setShowCharts((v) => !v)}
                  >
                    {showCharts ? txt.hideSurfaceCta : txt.showSurfaceCta}
                  </button>
                </div>
              )}
            </section>
          )}

          {/* Card 4: Contour + 3D Surface + Desirability Optimization (Surface mode) */}
          {surfaceResult && surfaceRequest && showCharts && (
            <div className="v05-step-stack" data-testid="surface-and-opt-section">
              <section className="v05-card">
                <SurfaceView
                  surfaceRequest={surfaceRequest}
                  result={surfaceResult}
                  responseName={responseName}
                  responseUnit={responseUnit}
                  language={language}
                  metadataText=""
                  fileBase={fileBase}
                  csvMetadata={{}}
                />
              </section>
              <SimpleOptimizationPanel language={language} />
            </div>
          )}

          {/* Card 4b: Main Effects chart for 2-level screening designs */}
          {designResult && mainEffectsSpec && (
            <section className="v05-card">
              <h3>{txt.effectsChartsTitle}</h3>
              <ChartFigure
                testId="doe-main-effects-chart"
                screenSvg={effectsChart(mainEffectsSpec, "css", fmt)}
                exportSvg={effectsChart(mainEffectsSpec, "static", fmt)}
                pngMetadata=""
                fileBase={`${fileBase}-main-effects`}
              />
            </section>
          )}
        </>
      )}

      <div className="v05-step-nav" data-print-hide>
        <button type="button" className="button secondary" onClick={onBack}>
          {txt.back}
        </button>
      </div>
    </div>
  );
}
