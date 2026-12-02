// Lightweight 3-step Treatment Comparison workflow (One-Way ANOVA + Tukey with letters a, b, c).
import { type ClipboardEvent, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { Language } from "../../i18n";
import { formatP, formatSignificant } from "../../i18n/format";
import { v05Text } from "../../i18n/v05";
import { nowIso } from "../../lib/ids";
import { boxChart, meansChart, scatterChart } from "../../services/charts";
import type { OneWayResult, Stat } from "../../services/engine";
import { useEngine } from "../../services/engine/EngineContext";
import { engineErrorMessages } from "../../services/errors/presentation";
import { useProject, useProjectDispatch, useWorkspace } from "../../state/ProjectContext";
import { blankRow, captureCalculationSource, setCellText } from "../../state/project";
import { buildDataset, inputSignature } from "../analysis/buildRequest";
import { DataExportButtons } from "../data";
import { parseClipboard, parseNumberCell } from "../data/editing";
import { ImportButton } from "../import";
import { ChartFigure } from "../results/ChartFigure";
import { AnovaTable, GroupTable, PairTable } from "../results/ComparisonTables";
import {
  ANOVA_HEADER,
  anovaRows,
  GROUP_HEADER,
  groupRows,
  PAIR_HEADER,
  pairRows,
} from "../results/comparisonRows";
import { TableExportButtons } from "../results/TableExportButtons";
import { useFigureFormat } from "../results/useFigureFormat";

type TukeyStep = "setup" | "data" | "results";
type Uncertainty = "ci" | "sd" | "se";

const val = (s: Stat): number | null => (s.status === "defined" ? s.value : null);

function slug(text: string): string {
  return (
    text
      .normalize("NFKD")
      .replace(/[^\w\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-")
      .toLowerCase() || "tukey"
  );
}

export function TukeyWorkflow({ language }: { language: Language }) {
  const txt = v05Text(language);
  const { t } = useTranslation();
  const { t: tr } = useTranslation("results");
  const state = useProject();
  const workspace = useWorkspace();
  const dispatch = useProjectDispatch();
  const { client } = useEngine();
  const fmt = useFigureFormat(language);

  const factor = state.factors[0];
  const response = state.responses[0];
  const factorId = factor?.id ?? null;
  const responseId = response?.id ?? null;

  const hasData =
    state.rows.filter(
      (r) => (r.factors[0] ?? "").trim() !== "" && (r.responses[0] ?? "").trim() !== "",
    ).length >= 3;
  const setupValid = Boolean(factor?.name.trim() && response?.name.trim());

  const [step, setStep] = useState<TukeyStep>(() =>
    hasData && state.result?.kind === "oneWay" ? "results" : hasData ? "data" : "setup",
  );
  const [uncertainty, setUncertainty] = useState<Uncertainty>("ci");
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  const effectiveState = useMemo(
    () => ({
      ...state,
      path: "compare" as const,
      analysis: {
        ...state.analysis,
        factorId,
        responseId,
        procedure: null,
        factorial: null,
      },
    }),
    [state, factorId, responseId],
  );

  const expectedSig = useMemo(() => inputSignature(effectiveState), [effectiveState]);
  const oneWayResult: OneWayResult | null =
    state.result?.kind === "oneWay" && state.result.signature === expectedSig
      ? state.result.result
      : null;

  const lastRequested = useRef<string | null>(null);

  useEffect(() => {
    if (step !== "results" || !factorId || !responseId) return;
    if (oneWayResult || lastRequested.current === expectedSig) return;
    const { dataset, cellErrors } = buildDataset(effectiveState);
    if (cellErrors.length > 0) return;

    lastRequested.current = expectedSig;
    let live = true;
    const source = captureCalculationSource(workspace, effectiveState, nowIso());
    setBusy(true);
    setErrors([]);

    client
      .request(
        {
          type: "comparisonOneWay",
          dataset,
          responseId,
          factorId,
          alpha: state.analysis.alpha,
        },
        { channel: "tukey-auto" },
      )
      .then((res) => {
        if (!live) return;
        if (res.outcome.status === "ok" && res.outcome.result.type === "comparisonOneWay") {
          const { type: _t, ...payload } = res.outcome.result;
          dispatch({
            type: "storeResult",
            source,
            result: { signature: expectedSig, kind: "oneWay", result: payload },
            now: nowIso(),
          });
        } else if (res.outcome.status === "error") {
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
  }, [
    client,
    dispatch,
    effectiveState,
    expectedSig,
    factorId,
    oneWayResult,
    responseId,
    state.analysis.alpha,
    step,
    t,
    workspace,
  ]);

  const handlePaste = (
    event: ClipboardEvent<HTMLInputElement>,
    startRow: number,
    startCol: number,
  ) => {
    const raw = event.clipboardData.getData("text/plain");
    if (!raw.includes("\t") && !raw.includes("\n")) return;
    event.preventDefault();
    const matrix = parseClipboard(raw);
    const rows = state.rows.map((r) => ({
      ...r,
      factors: [...r.factors],
      responses: [...r.responses],
    }));
    let counters = state.counters;
    while (rows.length < startRow + matrix.length) {
      const [blank, nextCounters] = blankRow({
        factors: state.factors,
        responses: state.responses,
        counters,
        rows,
      });
      rows.push(blank);
      counters = nextCounters;
    }
    matrix.forEach((line, rOff) => {
      const rIdx = startRow + rOff;
      line.forEach((cell, cOff) => {
        const col = startCol + cOff;
        if (col < 1 || col > 2) return;
        rows[rIdx] = setCellText(rows[rIdx]!, col, 1, cell);
      });
    });
    dispatch({ type: "setRows", rows, counters });
  };

  const responseName = response?.name || "Y";
  const factorName = factor?.name || "Treatment";
  const unit = response?.unit ?? "";
  const fileBase = `${slug(workspace.name || state.name)}-${slug(responseName)}`;

  const meansSpec = useMemo(() => {
    if (!oneWayResult) return null;
    const rawValues = (label: string) =>
      state.rows.flatMap((row) => {
        if ((row.factors[0] ?? "").trim() !== label) return [];
        const parsed = parseNumberCell(row.responses[0] ?? "");
        return parsed.ok && parsed.value !== null ? [{ value: parsed.value, id: row.id }] : [];
      });
    const levelPercent = formatSignificant((1 - oneWayResult.alpha) * 100, language, 4);
    return {
      id: "tukey-means",
      title: tr("comparison.charts.meansTitle", { response: responseName, factor: factorName }),
      description: tr("comparison.charts.meansDescription"),
      yLabel: unit ? `${responseName} [${unit}]` : responseName,
      rawPointsLabel: tr("figure.rawPoints"),
      uncertaintyName:
        uncertainty === "ci"
          ? tr("comparison.charts.uncertaintyCi", { level: levelPercent })
          : uncertainty === "sd"
            ? tr("comparison.charts.uncertaintySd")
            : tr("comparison.charts.uncertaintySe"),
      lettersLegend: oneWayResult.letters
        ? tr("comparison.charts.lettersLegend", {
            alpha: formatSignificant(oneWayResult.alpha, language, 4),
          })
        : "",
      groups: oneWayResult.groups.map((g, i) => {
        const [lower, upper] =
          uncertainty === "ci"
            ? [val(g.ciLower), val(g.ciUpper)]
            : uncertainty === "sd"
              ? [val(g.sdLower), val(g.sdUpper)]
              : [val(g.seLower), val(g.seUpper)];
        return {
          label: g.label,
          n: g.n,
          values: rawValues(g.label),
          mean: val(g.mean),
          lower,
          upper,
          letters: oneWayResult.letters?.letters[i] ?? "",
        };
      }),
    };
  }, [oneWayResult, uncertainty, language, responseName, factorName, unit, tr, state.rows]);

  const boxSpec = useMemo(() => {
    if (!oneWayResult) return null;
    const rawValues = (label: string) =>
      state.rows.flatMap((row) => {
        if ((row.factors[0] ?? "").trim() !== label) return [];
        const parsed = parseNumberCell(row.responses[0] ?? "");
        return parsed.ok && parsed.value !== null ? [{ value: parsed.value, id: row.id }] : [];
      });
    return {
      id: "tukey-box",
      title: tr("comparison.charts.boxTitle", { response: responseName, factor: factorName }),
      description: tr("comparison.charts.boxDescription"),
      yLabel: unit ? `${responseName} [${unit}]` : responseName,
      legend: tr("comparison.charts.boxLegend"),
      rawPointsLabel: tr("figure.rawPoints"),
      groups: oneWayResult.groups.map((g) => ({
        label: g.label,
        n: g.n,
        values: rawValues(g.label),
        box: g.boxplot,
      })),
    };
  }, [oneWayResult, responseName, factorName, unit, tr, state.rows]);

  const residualPoints =
    oneWayResult?.diagnostics.residuals.flatMap((r) =>
      r.standardized.status === "defined"
        ? [{ x: r.fitted, y: r.standardized.value, label: r.observationId }]
        : [],
    ) ?? [];

  const tabs: Array<{ id: TukeyStep; label: string; enabled: boolean }> = [
    { id: "setup", label: txt.tukeyStep1, enabled: true },
    { id: "data", label: txt.tukeyStep2, enabled: setupValid },
    { id: "results", label: txt.tukeyStep3, enabled: setupValid && hasData },
  ];

  return (
    <div className="v05-workflow" data-testid="tukey-workflow">
      <nav className="v05-stepper" aria-label="ANOVA + Tukey steps" data-print-hide>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`v05-step-tab ${step === tab.id ? "active" : ""}`}
            data-testid={`tukey-tab-${tab.id}`}
            disabled={!tab.enabled}
            aria-current={step === tab.id ? "step" : undefined}
            onClick={() => setStep(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {step === "setup" && (
        <div className="v05-step-stack" data-testid="tukey-step-setup">
          <section className="v05-card">
            <div className="v05-form-grid">
              {factor && (
                <label className="field">
                  <span>{txt.treatmentFactorName}</span>
                  <input
                    type="text"
                    value={factor.name}
                    placeholder={txt.treatmentFactorPlaceholder}
                    onChange={(e) =>
                      dispatch({
                        type: "updateFactor",
                        id: factor.id,
                        patch: { name: e.target.value, kind: "categorical" },
                      })
                    }
                  />
                </label>
              )}
              {response && (
                <>
                  <label className="field">
                    <span>{txt.responseName}</span>
                    <input
                      type="text"
                      value={response.name}
                      placeholder={txt.responsePlaceholder}
                      onChange={(e) =>
                        dispatch({
                          type: "updateResponse",
                          id: response.id,
                          patch: { name: e.target.value },
                        })
                      }
                    />
                  </label>
                  <label className="field">
                    <span>{txt.units}</span>
                    <input
                      type="text"
                      value={response.unit}
                      placeholder={txt.unitPlaceholder}
                      onChange={(e) =>
                        dispatch({
                          type: "updateResponse",
                          id: response.id,
                          patch: { unit: e.target.value },
                        })
                      }
                    />
                  </label>
                </>
              )}
            </div>
          </section>
          <div className="v05-step-nav">
            <span />
            <button
              type="button"
              className="button"
              data-testid="tukey-next-data"
              disabled={!setupValid}
              onClick={() => setStep("data")}
            >
              {txt.nextData}
            </button>
          </div>
        </div>
      )}

      {step === "data" && (
        <div className="v05-step-stack" data-testid="tukey-step-data">
          <section className="v05-card">
            <div className="v05-section-head">
              <div>
                <h3>{txt.fillDataTitle}</h3>
                <p className="muted small">{txt.tukeyDataTip}</p>
              </div>
              <ImportButton />
            </div>

            <div className="grid-scroll">
              <table className="v05-table v05-data-table" data-testid="tukey-data-table">
                <thead>
                  <tr>
                    <th className="narrow">#</th>
                    <th>{factor?.name || txt.treatmentCol}</th>
                    <th className="num-col resp-col">
                      {response?.name || "Y"}
                      {response?.unit ? ` [${response.unit}]` : ""}
                    </th>
                    <th className="narrow" />
                  </tr>
                </thead>
                <tbody>
                  {state.rows.map((row, idx) => (
                    <tr key={row.id}>
                      <td className="code-cell">{idx + 1}</td>
                      <td>
                        <input
                          type="text"
                          value={row.factors[0] ?? ""}
                          placeholder="Control, T1…"
                          onPaste={(e) => handlePaste(e, idx, 1)}
                          onChange={(e) =>
                            dispatch({
                              type: "setCell",
                              row: idx,
                              column: 1,
                              value: e.target.value,
                            })
                          }
                        />
                      </td>
                      <td className="resp-cell">
                        <input
                          type="text"
                          inputMode="decimal"
                          className="num-input"
                          value={row.responses[0] ?? ""}
                          onPaste={(e) => handlePaste(e, idx, 2)}
                          onChange={(e) =>
                            dispatch({
                              type: "setCell",
                              row: idx,
                              column: 2,
                              value: e.target.value,
                            })
                          }
                        />
                      </td>
                      <td>
                        <button
                          type="button"
                          className="v05-icon-btn"
                          title={txt.remove}
                          onClick={() => dispatch({ type: "removeRow", row: idx })}
                        >
                          ×
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="v05-table-footer">
              <div className="v05-actions">
                <button
                  type="button"
                  className="button secondary small"
                  onClick={() => dispatch({ type: "addRow" })}
                >
                  {txt.addRow}
                </button>
                <DataExportButtons />
              </div>
            </div>
          </section>

          <div className="v05-step-nav">
            <button type="button" className="button secondary" onClick={() => setStep("setup")}>
              {txt.back}
            </button>
            <button
              type="button"
              className="button"
              data-testid="tukey-view-results"
              disabled={!hasData}
              onClick={() => setStep("results")}
            >
              {txt.viewResults}
            </button>
          </div>
        </div>
      )}

      {step === "results" && (
        <div className="v05-step-stack" data-testid="tukey-step-results">
          <section className="v05-card v05-results-bar" data-print-hide>
            <div className="v05-results-controls">
              <label className="v05-inline-spinner">
                <span>{txt.alphaLabel}</span>
                <select
                  value={String(state.analysis.alpha)}
                  onChange={(e) => {
                    lastRequested.current = null;
                    dispatch({ type: "setAnalysis", patch: { alpha: Number(e.target.value) } });
                  }}
                >
                  <option value="0.1">α = 10%</option>
                  <option value="0.05">α = 5%</option>
                  <option value="0.01">α = 1%</option>
                </select>
              </label>
              <label className="v05-inline-spinner">
                <span>{txt.errorBars}</span>
                <select
                  value={uncertainty}
                  onChange={(e) => setUncertainty(e.target.value as Uncertainty)}
                >
                  <option value="ci">{txt.ci95}</option>
                  <option value="sd">{txt.sdLabel}</option>
                  <option value="se">{txt.seLabel}</option>
                </select>
              </label>
            </div>
          </section>

          {busy && !oneWayResult && (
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

          {oneWayResult && meansSpec && (
            <>
              <section className="v05-card">
                <ChartFigure
                  testId="tukey-means-chart"
                  screenSvg={meansChart(meansSpec, "css", fmt)}
                  exportSvg={meansChart(meansSpec, "static", fmt)}
                  pngMetadata=""
                  fileBase={`${fileBase}-tukey-means`}
                />
              </section>

              <section className="v05-card">
                <h3>{txt.groupSummaryTitle}</h3>
                <GroupTable result={oneWayResult} factorName={factorName} language={language} />
                <AnovaTable result={oneWayResult} responseName={responseName} language={language} />
                {oneWayResult.tukey && (
                  <>
                    <h4 style={{ marginTop: "1rem" }}>{txt.pairwiseTitle}</h4>
                    <PairTable result={oneWayResult} language={language} />
                  </>
                )}
                <div className="v05-table-footer" data-print-hide>
                  <div className="v05-actions">
                    <TableExportButtons
                      label="ANOVA"
                      suffix="anova"
                      sheet="ANOVA"
                      header={ANOVA_HEADER}
                      rows={anovaRows(oneWayResult)}
                      metadata={null}
                      fileBase={fileBase}
                      onDone={setNotice}
                    />
                    <TableExportButtons
                      label={txt.treatmentCol}
                      suffix="grupos"
                      sheet="Groups"
                      header={GROUP_HEADER}
                      rows={groupRows(oneWayResult)}
                      metadata={null}
                      fileBase={fileBase}
                      onDone={setNotice}
                    />
                    {oneWayResult.tukey && (
                      <TableExportButtons
                        label="Tukey"
                        suffix="tukey"
                        sheet="Tukey"
                        header={PAIR_HEADER}
                        rows={pairRows(oneWayResult)}
                        metadata={null}
                        fileBase={fileBase}
                        onDone={setNotice}
                      />
                    )}
                  </div>
                  {notice && <span className="muted small">{notice}</span>}
                </div>
              </section>

              <section className="v05-card">
                <details className="v05-details">
                  <summary>{txt.diagnosticsToggle}</summary>
                  <div className="v05-step-stack" style={{ marginTop: "0.75rem" }}>
                    {oneWayResult.diagnostics.brownForsythe.f.status === "defined" &&
                      oneWayResult.diagnostics.brownForsythe.pValue.status === "defined" && (
                        <p className="small">
                          <strong>Brown–Forsythe:</strong> F ={" "}
                          {formatSignificant(
                            oneWayResult.diagnostics.brownForsythe.f.value,
                            language,
                            4,
                          )}
                          , p ={" "}
                          {formatP(oneWayResult.diagnostics.brownForsythe.pValue.value, language)}
                        </p>
                      )}
                    {boxSpec && (
                      <ChartFigure
                        testId="tukey-box-chart"
                        screenSvg={boxChart(boxSpec, "css", fmt)}
                        exportSvg={boxChart(boxSpec, "static", fmt)}
                        pngMetadata=""
                        fileBase={`${fileBase}-boxplot`}
                      />
                    )}
                    {residualPoints.length > 0 && (
                      <ChartFigure
                        testId="tukey-residuals-chart"
                        screenSvg={scatterChart(
                          {
                            id: "tukey-residuals",
                            title: tr("comparison.charts.residualsTitle"),
                            description: tr("comparison.charts.residualsDescription"),
                            xLabel: tr("comparison.charts.residualsX"),
                            yLabel: tr("comparison.charts.residualsY"),
                            points: residualPoints,
                            reference: "zero",
                            legend: tr("comparison.charts.residualsLegend"),
                          },
                          "css",
                          fmt,
                        )}
                        exportSvg={scatterChart(
                          {
                            id: "tukey-residuals",
                            title: tr("comparison.charts.residualsTitle"),
                            description: tr("comparison.charts.residualsDescription"),
                            xLabel: tr("comparison.charts.residualsX"),
                            yLabel: tr("comparison.charts.residualsY"),
                            points: residualPoints,
                            reference: "zero",
                            legend: tr("comparison.charts.residualsLegend"),
                          },
                          "static",
                          fmt,
                        )}
                        pngMetadata=""
                        fileBase={`${fileBase}-residuals`}
                      />
                    )}
                  </div>
                </details>
              </section>
            </>
          )}

          <div className="v05-step-nav" data-print-hide>
            <button type="button" className="button secondary" onClick={() => setStep("data")}>
              {txt.back}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
