// Step 2 of the streamlined 4-step DOE flow (methodology accordion):
// CCRD, FCD, Full Factorial (2^k), Box-Behnken (k=3..5), FFD (k>=3), Plackett-Burman (k>=3), Custom.
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { Language } from "../../i18n";
import { v05Text } from "../../i18n/v05";
import { nowIso } from "../../lib/ids";
import { randomSeed } from "../../lib/seed";
import type {
  Candidate,
  DesignKind,
  DesignSpec,
  GeneratedDesign,
  RunCount,
} from "../../services/engine";
import { useEngine } from "../../services/engine/EngineContext";
import { engineErrorMessages } from "../../services/errors/presentation";
import { useProject, useProjectDispatch } from "../../state/ProjectContext";
import { rowsFromDesign } from "../design/designRows";
import { formatCoord, readFactorBounds } from "./helpers";

type MethodId = "ccrd" | "fcd" | "factorial" | "boxBehnken" | "ffd" | "pb" | "custom";

function methodFromDesign(design: DesignSpec | null, hasRows: boolean): MethodId {
  if (!design) return hasRows ? "custom" : "ccrd";
  const kind = design.kind;
  if (kind.type === "centralComposite") {
    return kind.axial.type === "faceCentered" ? "fcd" : "ccrd";
  }
  if (kind.type === "boxBehnken") return "boxBehnken";
  if (kind.type === "fractional") return "ffd";
  if (kind.type === "plackettBurman") return "pb";
  return "factorial";
}

interface Props {
  language: Language;
  onBack: () => void;
  onNext: () => void;
}

export function DoeMethodologyStep({ language, onBack, onNext }: Props) {
  const txt = v05Text(language);
  const { t } = useTranslation();
  const state = useProject();
  const dispatch = useProjectDispatch();
  const { client } = useEngine();

  const k = state.factors.length;
  const bounds = useMemo(
    () => state.factors.map((f, i) => readFactorBounds(f, i, state.design, state.rows)),
    [state.factors, state.design, state.rows],
  );
  const boundsValid = k >= 2 && bounds.every((b) => b.valid);

  const [selected, setSelected] = useState<MethodId>(() =>
    methodFromDesign(state.design, state.rows.length > 0),
  );
  const [replicates, setReplicates] = useState<number>(state.design?.replicates ?? 1);
  const [centerPoints, setCenterPoints] = useState<number>(
    state.design?.centerPoints ??
      (selected === "ccrd" || selected === "fcd" || selected === "boxBehnken" ? 3 : 3),
  );
  const [randomize, setRandomize] = useState<boolean>(state.design?.randomize ?? false);
  const [customDegree, setCustomDegree] = useState<1 | 2>(state.analysis.surface ? 2 : 2);
  const [ffdCandidates, setFfdCandidates] = useState<Candidate[]>([]);
  const [pbCandidate, setPbCandidate] = useState<Candidate | null>(null);
  const [ffdIndex, setFfdIndex] = useState(0);
  const [count, setCount] = useState<RunCount | null>(null);
  const [preview, setPreview] = useState<GeneratedDesign | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  // Fetch fractional factorial & Plackett-Burman candidates when k >= 3.
  useEffect(() => {
    if (k < 3) {
      setFfdCandidates([]);
      setPbCandidate(null);
      return;
    }
    let live = true;
    client
      .request({ type: "designRecommend", factors: k, maxRuns: null }, { channel: "doe-recommend" })
      .then((r) => {
        if (!live) return;
        if (r.outcome.status === "ok" && r.outcome.result.type === "designRecommend") {
          const all = (r.outcome.result as unknown as { candidates: Candidate[] }).candidates;
          setFfdCandidates(all.filter((c) => c.kind.type === "fractional"));
          setPbCandidate(all.find((c) => c.kind.type === "plackettBurman") ?? null);
          setFfdIndex(0);
        }
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [client, k]);

  const designKind = useMemo<DesignKind | null>(() => {
    if (selected === "custom") return null;
    if (selected === "ccrd")
      return {
        type: "centralComposite",
        axial: { type: "rotatable" },
        inscribed: false,
        generators: [],
      };
    if (selected === "fcd")
      return {
        type: "centralComposite",
        axial: { type: "faceCentered" },
        inscribed: false,
        generators: [],
      };
    if (selected === "boxBehnken") return { type: "boxBehnken" };
    if (selected === "pb") return pbCandidate ? pbCandidate.kind : null;
    if (selected === "ffd") {
      const chosen = ffdCandidates[ffdIndex];
      return chosen ? chosen.kind : null;
    }
    return { type: "fullFactorial" };
  }, [selected, ffdCandidates, ffdIndex, pbCandidate]);

  const spec = useMemo<DesignSpec | null>(() => {
    if (!boundsValid || !designKind) return null;
    return {
      kind: designKind,
      factors: state.factors.map((f, i) => ({
        id: f.id,
        name: f.name.trim() || f.id,
        low: bounds[i]!.low!,
        high: bounds[i]!.high!,
        unit: f.unit.trim() === "" ? null : f.unit.trim(),
      })),
      replicates,
      centerPoints,
      randomize,
      seed: state.design?.seed ?? randomSeed(),
    };
  }, [
    boundsValid,
    designKind,
    state.factors,
    bounds,
    replicates,
    centerPoints,
    randomize,
    state.design?.seed,
  ]);

  const specKey = JSON.stringify(spec);
  const stableSpec = useMemo<DesignSpec | null>(
    () => (specKey === "null" ? null : (JSON.parse(specKey) as DesignSpec)),
    [specKey],
  );

  // Live run count from Rust engine.
  useEffect(() => {
    if (!stableSpec) {
      setCount(null);
      setProblems([]);
      return;
    }
    let live = true;
    client
      .request({ type: "designCount", ...stableSpec }, { channel: "doe-count" })
      .then((r) => {
        if (!live) return;
        if (r.outcome.status === "ok" && r.outcome.result.type === "designCount") {
          const { type: _t, ...rest } = r.outcome.result as unknown as RunCount & { type: string };
          setCount(rest);
          setProblems([]);
        } else if (r.outcome.status === "error") {
          setCount(null);
          setProblems(engineErrorMessages(t, r.outcome.error));
        }
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [client, stableSpec, t]);

  // Axial range preview for CCRD.
  useEffect(() => {
    setPreview(null);
    if (!stableSpec || selected !== "ccrd") return;
    let live = true;
    client
      .request(
        {
          type: "designGenerate",
          ...stableSpec,
          replicates: 1,
          centerPoints: 0,
          randomize: false,
        },
        { channel: "doe-axial-preview" },
      )
      .then((r) => {
        if (live && r.outcome.status === "ok" && r.outcome.result.type === "designGenerate") {
          setPreview(r.outcome.result as unknown as GeneratedDesign);
        }
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [client, stableSpec, selected]);

  const formulaText = (): string => {
    if (!count) return "";
    const cp = txt.cpSymbol;
    if (selected === "ccrd" || selected === "fcd") {
      return `r·(2^${k} + 2·${k}) + ${cp} = ${replicates}·(${2 ** k} + ${2 * k}) + ${centerPoints} = ${count.total}`;
    }
    if (selected === "factorial") {
      return `r·2^${k} + ${cp} = ${replicates}·${2 ** k} + ${centerPoints} = ${count.total}`;
    }
    return `${replicates} × ${count.baseRuns} + ${centerPoints} = ${count.total}`;
  };

  const hasExistingResponses = state.rows.some((r) => r.responses.some((c) => c.trim() !== ""));

  const handleGenerate = async () => {
    if (selected === "custom") {
      dispatch({
        type: "setAnalysis",
        patch: { surface: customDegree === 2, designTerms: null },
      });
      if (state.rows.length === 0) {
        dispatch({ type: "addRow" });
      }
      onNext();
      return;
    }
    if (!spec) return;
    if (hasExistingResponses && !window.confirm(txt.confirmOverwriteMatrix)) return;
    setBusy(true);
    setProblems([]);
    try {
      const response = await client.request(
        { type: "designGenerate", ...spec },
        { channel: "doe-generate" },
      );
      if (response.outcome.status === "ok" && response.outcome.result.type === "designGenerate") {
        const generated = response.outcome.result as unknown as GeneratedDesign;
        const { rows, counters } = rowsFromDesign(generated, state);
        dispatch({ type: "applyDesign", design: spec, rows, counters, now: nowIso() });
        dispatch({
          type: "setAnalysis",
          patch: {
            surface: selected === "ccrd" || selected === "fcd" || selected === "boxBehnken",
            designTerms: null,
          },
        });
        onNext();
      } else if (response.outcome.status === "error") {
        setProblems(engineErrorMessages(t, response.outcome.error));
      }
    } finally {
      setBusy(false);
    }
  };

  const methods: Array<{ id: MethodId; title: string; desc: string; show: boolean }> = [
    { id: "ccrd", title: txt.ccrdTitle, desc: txt.ccrdDesc, show: k >= 2 },
    { id: "fcd", title: txt.fcdTitle, desc: txt.fcdDesc, show: k >= 2 },
    { id: "factorial", title: txt.factorialTitle, desc: txt.factorialDesc, show: k >= 2 && k <= 6 },
    {
      id: "boxBehnken",
      title: txt.boxBehnkenTitle,
      desc: txt.boxBehnkenDesc,
      show: k >= 3 && k <= 5,
    },
    { id: "ffd", title: txt.ffdTitle, desc: txt.ffdDesc, show: k >= 3 && ffdCandidates.length > 0 },
    { id: "pb", title: txt.pbTitle, desc: txt.pbDesc, show: k >= 3 && pbCandidate !== null },
    { id: "custom", title: txt.customTitle, desc: txt.customDesc, show: true },
  ];

  return (
    <div className="v05-step-stack" data-testid="doe-step-methodology">
      <section className="v05-card">
        <h3>{txt.selectMethodology}</h3>
        <div className="v05-accordion">
          {methods
            .filter((m) => m.show)
            .map((m) => {
              const open = selected === m.id;
              return (
                <div key={m.id} className={`v05-acc-item ${open ? "open" : ""}`}>
                  <button
                    type="button"
                    className="v05-acc-header"
                    data-testid={`method-${m.id}`}
                    aria-expanded={open}
                    onClick={() => setSelected(m.id)}
                  >
                    <span className="v05-acc-arrow" aria-hidden="true">
                      {open ? "▾" : "▸"}
                    </span>
                    <span>{m.title}</span>
                  </button>

                  {open && (
                    <div className="v05-acc-body">
                      <p className="muted small">{m.desc}</p>

                      {m.id === "custom" ? (
                        <label className="field" style={{ maxWidth: "24rem" }}>
                          <span>{txt.regressionDegree}</span>
                          <select
                            value={customDegree}
                            onChange={(e) => setCustomDegree(Number(e.target.value) as 1 | 2)}
                          >
                            <option value={2}>{txt.degree2}</option>
                            <option value={1}>{txt.degree1}</option>
                          </select>
                        </label>
                      ) : (
                        <>
                          {m.id === "ffd" && ffdCandidates.length > 0 && (
                            <label className="field" style={{ maxWidth: "28rem" }}>
                              <span>{txt.fractionOption}</span>
                              <select
                                value={ffdIndex}
                                onChange={(e) => setFfdIndex(Number(e.target.value))}
                              >
                                {ffdCandidates.map((c, idx) => (
                                  <option key={JSON.stringify(c.kind)} value={idx}>
                                    {c.baseRuns} runs — Res. {c.resolution ?? "—"} (
                                    {c.kind.type === "fractional"
                                      ? c.kind.generators.join(", ")
                                      : ""}
                                    )
                                  </option>
                                ))}
                              </select>
                            </label>
                          )}

                          {count && (
                            <p className="v05-formula" data-testid="doe-run-count">
                              <strong>{txt.numExperiments}</strong> <code>{formulaText()}</code>
                            </p>
                          )}

                          <div className="v05-spinners-row">
                            <label className="v05-inline-spinner">
                              <span>{txt.replicates}</span>
                              <input
                                type="number"
                                min={1}
                                max={20}
                                value={replicates}
                                onChange={(e) =>
                                  setReplicates(
                                    Math.max(1, Math.floor(Number(e.target.value) || 1)),
                                  )
                                }
                              />
                            </label>
                            <label className="v05-inline-spinner">
                              <span>{txt.centerPoints}</span>
                              <input
                                type="number"
                                min={0}
                                max={20}
                                value={centerPoints}
                                onChange={(e) =>
                                  setCenterPoints(
                                    Math.max(0, Math.floor(Number(e.target.value) || 0)),
                                  )
                                }
                              />
                            </label>
                            <label className="check">
                              <input
                                type="checkbox"
                                checked={randomize}
                                onChange={(e) => setRandomize(e.target.checked)}
                              />
                              <span>{txt.randomizeOrder}</span>
                            </label>
                          </div>

                          {m.id === "ccrd" && preview && (
                            <div className="v05-callout info">
                              <strong>
                                {txt.axialPreview} (α = {formatCoord(preview.axialDistance ?? 0, 2)}
                                )
                              </strong>
                              <ul className="v05-inline-list">
                                {preview.spec.factors.map((f, idx) => {
                                  const vals = preview.runs.map((r) => r.real[idx] ?? 0);
                                  return (
                                    <li key={f.id}>
                                      {f.name}: {formatCoord(Math.min(...vals), 2)} –{" "}
                                      {formatCoord(Math.max(...vals), 2)} {f.unit ?? ""}
                                    </li>
                                  );
                                })}
                              </ul>
                            </div>
                          )}
                        </>
                      )}

                      {problems.length > 0 && (
                        <div className="error" role="alert">
                          {problems.map((p) => (
                            <p key={p}>{p}</p>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
        </div>
      </section>

      <div className="v05-step-nav">
        <button type="button" className="button secondary" onClick={onBack}>
          {txt.back}
        </button>
        <div className="v05-actions">
          {state.rows.length > 0 && (
            <button
              type="button"
              className="button secondary"
              data-testid="doe-keep-matrix"
              onClick={onNext}
            >
              {txt.keepMatrix}
            </button>
          )}
          <button
            type="button"
            className="button"
            data-testid="doe-generate-matrix"
            disabled={busy || (selected !== "custom" && (!spec || count === null))}
            onClick={() => void handleGenerate()}
          >
            {txt.generateMatrix}
          </button>
        </div>
      </div>
    </div>
  );
}
