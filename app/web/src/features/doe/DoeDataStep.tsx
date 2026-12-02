// Step 3 of the streamlined 4-step DOE flow (experimental data spreadsheet):
// Clean 2-decimal real coordinates, 1-click Real/Coded toggle, direct Excel Ctrl+V paste, CSV/XLSX import/export.
import { type ClipboardEvent, useMemo, useState } from "react";
import type { Language } from "../../i18n";
import { v05Text } from "../../i18n/v05";
import { useProject, useProjectDispatch } from "../../state/ProjectContext";
import { blankRow, setCellText } from "../../state/project";
import { buildDataset } from "../analysis";
import { DataExportButtons } from "../data";
import { parseClipboard } from "../data/editing";
import { ImportButton } from "../import";
import { formatCodedCoord, formatCoord, readFactorBounds, subscript } from "./helpers";

interface Props {
  language: Language;
  onBack: () => void;
  onNext: () => void;
}

export function DoeDataStep({ language, onBack, onNext }: Props) {
  const txt = v05Text(language);
  const state = useProject();
  const dispatch = useProjectDispatch();
  const [showCoded, setShowCoded] = useState(false);

  const bounds = useMemo(
    () => state.factors.map((f, i) => readFactorBounds(f, i, state.design, state.rows)),
    [state.factors, state.design, state.rows],
  );
  const { cellErrors } = useMemo(() => buildDataset(state), [state]);
  const errorSet = new Set(cellErrors.map((e) => `${e.row}:${e.column}`));
  const isCustom = state.design === null;

  const hasResponses = state.rows.some((r) => r.responses.some((c) => c.trim() !== ""));
  const canViewResults = hasResponses && cellErrors.length === 0;

  // Multi-cell Excel paste into response (or custom factor) cells.
  const handlePaste = (
    event: ClipboardEvent<HTMLInputElement>,
    startRow: number,
    startCol: number,
  ) => {
    const raw = event.clipboardData.getData("text/plain");
    if (!raw.includes("\t") && !raw.includes("\n")) return;
    event.preventDefault();
    const matrix = parseClipboard(raw);
    const totalCols = state.factors.length + state.responses.length;
    const rows = state.rows.map((r) => ({
      ...r,
      factors: [...r.factors],
      responses: [...r.responses],
    }));
    let counters = state.counters;
    while (rows.length < startRow + matrix.length) {
      if (!isCustom) break;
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
      if (rIdx >= rows.length) return;
      line.forEach((cell, cOff) => {
        const col = startCol + cOff;
        if (col < 1 || col > totalCols) return;
        if (!isCustom && col <= state.factors.length) return;
        rows[rIdx] = setCellText(rows[rIdx]!, col, state.factors.length, cell);
      });
    });
    dispatch({ type: "setRows", rows, counters });
  };

  return (
    <div className="v05-step-stack" data-testid="doe-step-data">
      <section className="v05-card">
        <div className="v05-section-head">
          <div>
            <h3>{txt.fillDataTitle}</h3>
            <p className="muted small">{txt.pasteTip}</p>
          </div>
          <div className="v05-actions">
            <button
              type="button"
              className={`button small ${showCoded ? "" : "secondary"}`}
              data-testid="toggle-coded-real"
              onClick={() => setShowCoded((v) => !v)}
            >
              {showCoded ? txt.showingCoded : txt.showingReal}
            </button>
            <ImportButton />
          </div>
        </div>

        <div className="grid-scroll">
          <table className="v05-table v05-data-table" data-testid="doe-data-table">
            <thead>
              <tr>
                <th className="narrow">{txt.runCol}</th>
                {state.factors.map((f, i) => (
                  <th key={f.id} className="num-col">
                    <span className="col-code">X{subscript(i + 1)}</span>
                    <span className="col-sub">
                      {f.name}
                      {f.unit ? ` [${f.unit}]` : ""}
                    </span>
                  </th>
                ))}
                {state.responses.map((r, i) => (
                  <th key={r.id} className="num-col resp-col">
                    <span className="col-code">Y{subscript(i + 1)}</span>
                    <span className="col-sub">
                      {r.name}
                      {r.unit ? ` [${r.unit}]` : ""}
                    </span>
                  </th>
                ))}
                {isCustom && <th className="narrow" />}
              </tr>
            </thead>
            <tbody>
              {state.rows.map((row, rowIdx) => (
                <tr key={row.id}>
                  <td className="code-cell">{rowIdx + 1}</td>
                  {state.factors.map((f, fi) => {
                    const col = fi + 1;
                    const raw = row.factors[fi] ?? "";
                    const b = bounds[fi];
                    if (!isCustom || showCoded) {
                      return (
                        <td key={f.id} className="readonly-num">
                          {showCoded
                            ? formatCodedCoord(raw, b?.low ?? null, b?.high ?? null)
                            : formatCoord(raw, 2)}
                        </td>
                      );
                    }
                    return (
                      <td key={f.id}>
                        <input
                          type="text"
                          inputMode="decimal"
                          className={`num-input ${errorSet.has(`${rowIdx}:${col}`) ? "cell-err" : ""}`}
                          value={raw}
                          onPaste={(e) => handlePaste(e, rowIdx, col)}
                          onChange={(e) =>
                            dispatch({
                              type: "setCell",
                              row: rowIdx,
                              column: col,
                              value: e.target.value,
                            })
                          }
                        />
                      </td>
                    );
                  })}
                  {state.responses.map((r, ri) => {
                    const col = state.factors.length + 1 + ri;
                    const raw = row.responses[ri] ?? "";
                    return (
                      <td key={r.id} className="resp-cell">
                        <input
                          type="text"
                          inputMode="decimal"
                          aria-label={`${txt.runCol} ${rowIdx + 1} ${r.name || r.id}`}
                          className={`num-input ${errorSet.has(`${rowIdx}:${col}`) ? "cell-err" : ""}`}
                          value={raw}
                          onPaste={(e) => handlePaste(e, rowIdx, col)}
                          onChange={(e) =>
                            dispatch({
                              type: "setCell",
                              row: rowIdx,
                              column: col,
                              value: e.target.value,
                            })
                          }
                        />
                      </td>
                    );
                  })}
                  {isCustom && (
                    <td>
                      <button
                        type="button"
                        className="v05-icon-btn"
                        title={txt.remove}
                        onClick={() => dispatch({ type: "removeRow", row: rowIdx })}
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
          <div className="v05-actions">
            {isCustom && (
              <button
                type="button"
                className="button secondary small"
                onClick={() => dispatch({ type: "addRow" })}
              >
                {txt.addRow}
              </button>
            )}
            <DataExportButtons />
          </div>
          {!hasResponses && <span className="muted small">{txt.fillAtLeastResponses}</span>}
        </div>
      </section>

      <div className="v05-step-nav">
        <button type="button" className="button secondary" onClick={onBack}>
          {txt.back}
        </button>
        <button
          type="button"
          className="button"
          data-testid="doe-view-results"
          disabled={!canViewResults}
          onClick={onNext}
        >
          {txt.viewResults}
        </button>
      </div>
    </div>
  );
}
