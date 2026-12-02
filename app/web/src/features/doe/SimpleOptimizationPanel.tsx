// Streamlined Desirability Optimization panel for the v0.5 DOE Results screen.
// Keeps the full validated Rust optimizer (`optimizationRun`) while hiding domain/seed/confirmation clutter.
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { Language } from "../../i18n";
import { formatSignificant } from "../../i18n/format";
import { v05Text } from "../../i18n/v05";
import { nowIso } from "../../lib/ids";
import type { OptimizationSetup, ResponseGoal, Stat } from "../../services/engine";
import { useEngine } from "../../services/engine/EngineContext";
import { engineErrorMessages } from "../../services/errors/presentation";
import { useProject, useProjectDispatch, useWorkspace } from "../../state/ProjectContext";
import { captureCalculationSource } from "../../state/project";
import { DesirabilityView } from "../optimization/DesirabilityView";
import {
  buildOptimizationRequest,
  defaultGoal,
  defaultSetup,
  observedRange,
  optimizationSignature,
} from "../optimization/optimizationSetup";
import { formatCoord } from "./helpers";

type SimpleGoalKind = "maximize" | "minimize" | "target" | "ignore";

const val = (s: Stat): number | null => (s.status === "defined" ? s.value : null);

export function SimpleOptimizationPanel({ language }: { language: Language }) {
  const txt = v05Text(language);
  const { t } = useTranslation();
  const state = useProject();
  const workspace = useWorkspace();
  const dispatch = useProjectDispatch();
  const { client } = useEngine();

  const setup: OptimizationSetup = state.optimization.setup ?? defaultSetup(state);
  const result = state.optimization.result;
  const [running, setRunning] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  const request = useMemo(() => buildOptimizationRequest(state, setup), [state, setup]);
  const signature = useMemo(() => optimizationSignature(state, setup), [state, setup]);
  const isCurrent = result !== null && state.optimization.signature === signature;

  const updateSetup = (next: OptimizationSetup) =>
    dispatch({ type: "setOptimizationSetup", setup: next });

  const goalKindOf = (responseId: string): SimpleGoalKind => {
    const found = setup.responses.find((r) => r.responseId === responseId);
    if (!found) return "ignore";
    if (
      found.goal.type === "maximize" ||
      found.goal.type === "minimize" ||
      found.goal.type === "target"
    )
      return found.goal.type;
    return "maximize";
  };

  const setGoalKind = (responseId: string, kind: SimpleGoalKind) => {
    const others = setup.responses.filter((r) => r.responseId !== responseId);
    if (kind === "ignore") {
      updateSetup({ ...setup, responses: others });
      return;
    }
    const range = observedRange(state, responseId);
    const entry: ResponseGoal = {
      responseId,
      terms: [],
      goal: defaultGoal(kind, range),
      importance: 1,
    };
    updateSetup({ ...setup, responses: [...others, entry] });
  };

  const setTargetValue = (responseId: string, raw: string) => {
    const num = Number(raw.replace(",", "."));
    if (!Number.isFinite(num)) return;
    const [low, high] = observedRange(state, responseId);
    const lo = Math.min(low, num - Math.abs(high - low) * 0.25);
    const hi = Math.max(high, num + Math.abs(high - low) * 0.25);
    updateSetup({
      ...setup,
      responses: setup.responses.map((r) =>
        r.responseId === responseId
          ? {
              ...r,
              goal: { type: "target", low: lo, target: num, high: hi, shapeLow: 1, shapeHigh: 1 },
            }
          : r,
      ),
    });
  };

  const handleRun = async () => {
    if (setup.responses.length === 0) return;
    const source = captureCalculationSource(workspace, state, nowIso());
    setRunning(true);
    setErrors([]);
    try {
      const response = await client.request(
        { type: "optimizationRun", ...request },
        { channel: "v05-optimization" },
      );
      if (response.outcome.status === "ok" && response.outcome.result.type === "optimizationRun") {
        const { type: _t, ...found } = response.outcome.result;
        dispatch({
          type: "storeOptimization",
          source,
          setup: request.setup,
          result: found,
          signature,
          now: nowIso(),
        });
      } else if (response.outcome.status === "error") {
        setErrors(engineErrorMessages(t, response.outcome.error));
      }
    } finally {
      setRunning(false);
    }
  };

  const selectedSet = useMemo(
    () => new Set(result?.candidates[0] ? [result.candidates[0].rank] : []),
    [result],
  );

  return (
    <section className="v05-card" data-testid="simple-optimization">
      <h3>{txt.optimizationTitle}</h3>
      <p className="muted small">{txt.optimizationIntro}</p>

      <div className="v05-opt-goals">
        {state.responses.map((r) => {
          const kind = goalKindOf(r.id);
          const entry = setup.responses.find((g) => g.responseId === r.id);
          const targetVal = entry?.goal.type === "target" ? String(entry.goal.target) : "";
          return (
            <div key={r.id} className="v05-opt-goal-row">
              <strong>
                {r.name || r.id}
                {r.unit ? ` [${r.unit}]` : ""}
              </strong>
              <select
                aria-label={txt.goalAria(r.name || r.id)}
                value={kind}
                onChange={(e) => setGoalKind(r.id, e.target.value as SimpleGoalKind)}
              >
                <option value="maximize">{txt.goalMaximize}</option>
                <option value="minimize">{txt.goalMinimize}</option>
                <option value="target">{txt.goalTarget}</option>
                {state.responses.length > 1 && <option value="ignore">{txt.goalIgnore}</option>}
              </select>
              {kind === "target" && (
                <label className="v05-inline-spinner">
                  <span>{txt.targetValue}</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    defaultValue={targetVal}
                    onBlur={(e) => setTargetValue(r.id, e.target.value)}
                  />
                </label>
              )}
            </div>
          );
        })}
      </div>

      <div className="v05-table-footer">
        <button
          type="button"
          className="button"
          data-testid="run-simple-optimization"
          disabled={running || setup.responses.length === 0}
          onClick={() => void handleRun()}
        >
          {running ? txt.searching : txt.findOptimal}
        </button>
      </div>

      {errors.length > 0 && (
        <div className="error" role="alert">
          {errors.map((m) => (
            <p key={m}>{m}</p>
          ))}
        </div>
      )}

      {result && result.candidates.length > 0 && (
        <div className="v05-opt-results" data-testid="simple-optimization-results">
          <div className="grid-scroll">
            <table className="v05-table">
              <thead>
                <tr>
                  <th>#</th>
                  {result.factorNames.map((name, i) => {
                    const unit = state.factors[i]?.unit;
                    return (
                      <th key={name} className="num-col">
                        {name}
                        {unit ? ` [${unit}]` : ""}
                      </th>
                    );
                  })}
                  {result.candidates[0]?.predictions.map((p) => {
                    const resp = state.responses.find((r) => r.id === p.responseId);
                    return (
                      <th key={p.responseId} className="num-col">
                        {txt.predictedResponse}: {resp?.name || p.responseId}
                      </th>
                    );
                  })}
                  <th className="num-col">{txt.globalDesirability}</th>
                </tr>
              </thead>
              <tbody>
                {result.candidates.slice(0, 3).map((c) => (
                  <tr key={c.rank}>
                    <td className="code-cell">{c.rank}</td>
                    {result.factorNames.map((factorName, idx) => (
                      <td key={`${c.rank}-${factorName}`} className="readonly-num">
                        <strong>{formatCoord(c.real[idx] ?? 0, 2)}</strong>
                        <span className="muted small"> ({formatCoord(c.coded[idx] ?? 0, 2)})</span>
                      </td>
                    ))}
                    {c.predictions.map((p) => {
                      const fitted = val(p.prediction.fitted);
                      return (
                        <td key={p.responseId} className="readonly-num">
                          {fitted !== null ? formatSignificant(fitted, language, 4) : "—"}
                        </td>
                      );
                    })}
                    <td className="readonly-num">
                      <strong>{formatSignificant(c.globalDesirability, language, 4)}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {isCurrent && result.factorNames.length >= 2 && (
            <DesirabilityView
              request={request}
              result={result}
              language={language}
              selected={selectedSet}
            />
          )}
        </div>
      )}
    </section>
  );
}
