// Step 1 of the streamlined 4-step DOE flow:
// Inline Variables table (-1, 0 auto, +1) + inline Responses table on ONE screen.
// Experiment name is edited cleanly in the slim top bar (no duplicate field).
import type { Language } from "../../i18n";
import { v05Text } from "../../i18n/v05";
import { useProject, useProjectDispatch } from "../../state/ProjectContext";
import { encodeBoundsText, formatCoord, readFactorBounds, subscript } from "./helpers";

interface Props {
  language: Language;
  onNext: () => void;
}

export function DoeVariablesStep({ language, onNext }: Props) {
  const txt = v05Text(language);
  const state = useProject();
  const dispatch = useProjectDispatch();

  const bounds = state.factors.map((f, i) => readFactorBounds(f, i, state.design, state.rows));

  const setVariableCount = (target: number) => {
    const clamped = Math.max(2, Math.min(12, Math.floor(target) || 2));
    if (clamped > state.factors.length) {
      for (let i = state.factors.length; i < clamped; i++) dispatch({ type: "addFactor" });
    } else if (clamped < state.factors.length) {
      for (let i = state.factors.length - 1; i >= clamped; i--) {
        const f = state.factors[i];
        if (f) dispatch({ type: "removeFactor", id: f.id });
      }
    }
  };

  const setResponseCount = (target: number) => {
    const clamped = Math.max(1, Math.min(10, Math.floor(target) || 1));
    if (clamped > state.responses.length) {
      for (let i = state.responses.length; i < clamped; i++) dispatch({ type: "addResponse" });
    } else if (clamped < state.responses.length) {
      for (let i = state.responses.length - 1; i >= clamped; i--) {
        const r = state.responses[i];
        if (r) dispatch({ type: "removeResponse", id: r.id });
      }
    }
  };

  const updateBound = (id: string, index: number, which: "low" | "high", val: string) => {
    const cur = bounds[index];
    if (!cur) return;
    const lowText = which === "low" ? val : cur.lowText;
    const highText = which === "high" ? val : cur.highText;
    dispatch({
      type: "updateFactor",
      id,
      patch: { kind: "numeric", levelsText: encodeBoundsText(lowText, highText) },
    });
  };

  const allFactorsNamed =
    state.factors.length >= 2 && state.factors.every((f) => f.name.trim() !== "");
  const allBoundsValid = bounds.length >= 2 && bounds.every((b) => b.valid);
  const allResponsesNamed =
    state.responses.length >= 1 && state.responses.every((r) => r.name.trim() !== "");
  const canProceed = allFactorsNamed && allBoundsValid && allResponsesNamed;
  const canRemoveFactor = state.factors.length > 2;
  const canRemoveResponse = state.responses.length > 1;

  return (
    <div className="v05-step-stack" data-testid="doe-step-variables">
      <p className="v05-callout info top">{txt.unitsTip}</p>

      <section className="v05-card">
        <div className="v05-section-head">
          <h3>{txt.variablesTitle}</h3>
          <label className="v05-inline-spinner">
            <span>{txt.numVariables}</span>
            <input
              type="number"
              min={2}
              max={12}
              value={state.factors.length}
              onChange={(e) => setVariableCount(Number(e.target.value))}
            />
          </label>
        </div>

        <div className="grid-scroll">
          <table className="v05-table" data-testid="doe-variables-table">
            <thead>
              <tr>
                <th className="narrow">#</th>
                <th>{txt.variableName}</th>
                <th className="unit-col">{txt.units}</th>
                <th className="num-col bound-col">{txt.lowLevel}</th>
                <th className="center-col">{txt.centerLevel}</th>
                <th className="num-col bound-col">{txt.highLevel}</th>
                {canRemoveFactor && <th className="narrow" aria-label={txt.remove} />}
              </tr>
            </thead>
            <tbody>
              {state.factors.map((factor, i) => {
                const b = bounds[i]!;
                return (
                  <tr key={factor.id}>
                    <td className="code-cell">X{subscript(i + 1)}</td>
                    <td>
                      <input
                        type="text"
                        aria-label={`${txt.variableName} ${i + 1}`}
                        value={factor.name}
                        placeholder={txt.factorPlaceholder(i + 1)}
                        onChange={(e) =>
                          dispatch({
                            type: "updateFactor",
                            id: factor.id,
                            patch: { name: e.target.value, kind: "numeric" },
                          })
                        }
                      />
                    </td>
                    <td>
                      <input
                        type="text"
                        aria-label={`${txt.units} ${i + 1}`}
                        value={factor.unit}
                        placeholder="°C, g/L…"
                        onChange={(e) =>
                          dispatch({
                            type: "updateFactor",
                            id: factor.id,
                            patch: { unit: e.target.value },
                          })
                        }
                      />
                    </td>
                    <td>
                      <input
                        type="text"
                        inputMode="decimal"
                        className="num-input"
                        aria-label={`${factor.name || `X${i + 1}`} -1`}
                        value={b.lowText}
                        placeholder="25"
                        onChange={(e) => updateBound(factor.id, i, "low", e.target.value)}
                      />
                    </td>
                    <td className="center-cell">
                      {b.center !== null ? formatCoord(b.center, 2) : "—"}
                    </td>
                    <td>
                      <input
                        type="text"
                        inputMode="decimal"
                        className="num-input"
                        aria-label={`${factor.name || `X${i + 1}`} +1`}
                        value={b.highText}
                        placeholder="40"
                        onChange={(e) => updateBound(factor.id, i, "high", e.target.value)}
                      />
                    </td>
                    {canRemoveFactor && (
                      <td>
                        <button
                          type="button"
                          className="v05-icon-btn"
                          title={txt.remove}
                          onClick={() => dispatch({ type: "removeFactor", id: factor.id })}
                        >
                          ×
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="v05-table-footer">
          <button
            type="button"
            className="button secondary small"
            onClick={() => dispatch({ type: "addFactor" })}
          >
            {txt.addVariable}
          </button>
          {!allBoundsValid && bounds.some((b) => b.lowText || b.highText) && (
            <span className="error small">{txt.levelsInvalid}</span>
          )}
        </div>
      </section>

      <section className="v05-card">
        <div className="v05-section-head">
          <h3>{txt.responsesTitle}</h3>
          <label className="v05-inline-spinner">
            <span>{txt.numResponses}</span>
            <input
              type="number"
              min={1}
              max={10}
              value={state.responses.length}
              onChange={(e) => setResponseCount(Number(e.target.value))}
            />
          </label>
        </div>

        <div className="grid-scroll">
          <table className="v05-table" data-testid="doe-responses-table">
            <thead>
              <tr>
                <th className="narrow">#</th>
                <th>{txt.responseName}</th>
                <th className="unit-col">{txt.units}</th>
                {canRemoveResponse && <th className="narrow" aria-label={txt.remove} />}
              </tr>
            </thead>
            <tbody>
              {state.responses.map((resp, i) => (
                <tr key={resp.id}>
                  <td className="code-cell">Y{subscript(i + 1)}</td>
                  <td>
                    <input
                      type="text"
                      aria-label={`${txt.responseName} ${i + 1}`}
                      value={resp.name}
                      placeholder={txt.responseDefaultPlaceholder(i + 1)}
                      onChange={(e) =>
                        dispatch({
                          type: "updateResponse",
                          id: resp.id,
                          patch: { name: e.target.value },
                        })
                      }
                    />
                  </td>
                  <td>
                    <input
                      type="text"
                      aria-label={`${txt.units} Y${i + 1}`}
                      value={resp.unit}
                      placeholder="U/g, %…"
                      onChange={(e) =>
                        dispatch({
                          type: "updateResponse",
                          id: resp.id,
                          patch: { unit: e.target.value },
                        })
                      }
                    />
                  </td>
                  {canRemoveResponse && (
                    <td>
                      <button
                        type="button"
                        className="v05-icon-btn"
                        title={txt.remove}
                        onClick={() => dispatch({ type: "removeResponse", id: resp.id })}
                      >
                        ×
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="v05-table-footer">
          <button
            type="button"
            className="button secondary small"
            onClick={() => dispatch({ type: "addResponse" })}
          >
            {txt.addResponse}
          </button>
        </div>
      </section>

      <div className="v05-step-nav">
        {!canProceed ? (
          <span className="muted small">{txt.needVariablesAndResponses}</span>
        ) : (
          <span />
        )}
        <button
          type="button"
          className="button"
          data-testid="doe-next-methodology"
          disabled={!canProceed}
          onClick={onNext}
        >
          {txt.nextMethodology}
        </button>
      </div>
    </div>
  );
}
