// Streamlined v0.5 App shell: single slim ~58px top bar + "My Experiments" home +
// 4-step DOE workflow or 3-step One-Way ANOVA + Tukey workflow.
import { useEffect, useState } from "react";
import { GroupLogo } from "../features/branding";
import { TukeyWorkflow } from "../features/compare/TukeyWorkflow";
import { DoeWorkflow } from "../features/doe/DoeWorkflow";
import type { ExampleEntry } from "../features/examples/catalog";
import { ExperimentsHome } from "../features/home/ExperimentsHome";
import { useProjectActions } from "../features/project/useProjectActions";
import type { Language } from "../i18n";
import { v05Text } from "../i18n/v05";
import { newProjectId, nowIso } from "../lib/ids";
import { useEngine } from "../services/engine/EngineContext";
import {
  experimentModeOf,
  type SavedExperimentEntry,
  saveLibraryExperiment,
} from "../services/storage/library";
import { useProjectDispatch, useWorkspace } from "../state/ProjectContext";
import type { Theme } from "../state/preferences";
import { createWorkspace } from "../state/workspace";

interface Props {
  language: Language;
  theme: Theme;
  onLanguageChange: (language: Language) => void;
  onThemeChange: (theme: Theme) => void;
}

export function App({ language, theme, onLanguageChange, onThemeChange }: Props) {
  const txt = v05Text(language);
  const workspace = useWorkspace();
  const dispatch = useProjectDispatch();
  const { client, info: engineState } = useEngine();
  const { busy, notice, open, save, loadOpened } = useProjectActions();

  const [view, setView] = useState<"home" | "editor">("home");
  const mode = experimentModeOf(workspace);

  // Auto-save active experiment to local IndexedDB library ("My Experiments").
  useEffect(() => {
    if (view !== "editor") return;
    const timer = setTimeout(() => {
      void saveLibraryExperiment(workspace, nowIso());
    }, 400);
    return () => clearTimeout(timer);
  }, [workspace, view]);

  const startNewDoe = () => {
    const now = nowIso();
    const ws = createWorkspace(newProjectId(), txt.untitled, txt.untitled, now);
    const exp = ws.experiments[0]!;
    exp.path = "plan";
    exp.factors = [
      { id: "f1", name: txt.defaultFactor1, kind: "numeric", unit: "°C", levelsText: "25; 40" },
      { id: "f2", name: "pH", kind: "numeric", unit: "", levelsText: "3; 7" },
    ];
    exp.responses = [{ id: "r1", name: txt.defaultResponse1, unit: "U/g" }];
    exp.counters = { ...exp.counters, factor: 2, response: 1 };
    exp.analysis = { ...exp.analysis, responseId: "r1" };
    dispatch({ type: "restoreWorkspace", workspace: ws });
    setView("editor");
  };

  const startNewTukey = () => {
    const now = nowIso();
    const ws = createWorkspace(newProjectId(), txt.untitled, txt.untitled, now);
    const exp = ws.experiments[0]!;
    exp.path = "compare";
    exp.factors = [{ id: "f1", name: "", kind: "categorical", unit: "", levelsText: "" }];
    exp.responses = [{ id: "r1", name: "", unit: "" }];
    exp.rows = Array.from({ length: 6 }, (_, i) => ({
      id: `o${i + 1}`,
      unitId: "",
      factors: [""],
      responses: [""],
    }));
    exp.counters = { ...exp.counters, factor: 1, response: 1, row: 6 };
    exp.analysis = { ...exp.analysis, factorId: "f1", responseId: "r1" };
    dispatch({ type: "restoreWorkspace", workspace: ws });
    setView("editor");
  };

  const openSaved = (entry: SavedExperimentEntry) => {
    dispatch({ type: "restoreWorkspace", workspace: entry.workspace });
    setView("editor");
  };

  const openFile = async () => {
    await open();
    setView("editor");
  };

  const openExample = async (example: ExampleEntry) => {
    const res = await fetch(example.url);
    if (!res.ok) return;
    const bytes = new Uint8Array(await res.arrayBuffer());
    const id = await loadOpened({ name: example.fileName, bytes });
    if (id) setView("editor");
  };

  return (
    <div className="v05-shell">
      <header className="v05-topbar" data-print-hide>
        <div className="v05-topbar-left">
          <button
            type="button"
            className="v05-brand-btn"
            aria-label="DesvTAG Home"
            onClick={() => setView("home")}
          >
            <GroupLogo />
          </button>

          {view === "editor" && (
            <>
              <button
                type="button"
                className="button secondary small"
                data-testid="back-to-home"
                onClick={() => setView("home")}
              >
                ← {txt.backToExperiments}
              </button>
              <input
                type="text"
                className="v05-title-input"
                aria-label={txt.experimentName}
                value={workspace.name}
                placeholder={txt.untitled}
                onChange={(e) => {
                  dispatch({ type: "renameProject", name: e.target.value });
                  dispatch({ type: "rename", name: e.target.value });
                }}
              />
            </>
          )}
        </div>

        <div className="v05-topbar-right">
          {view === "editor" && (
            <>
              <button
                type="button"
                className="button secondary small"
                disabled={busy}
                onClick={() => void open()}
              >
                {txt.openFile}
              </button>
              <button
                type="button"
                className="button secondary small"
                disabled={busy}
                onClick={() => void save()}
              >
                {txt.saveFile}
              </button>
              <button
                type="button"
                className="button secondary small"
                data-testid="print-pdf-btn"
                onClick={() => window.print()}
              >
                {txt.printPdf}
              </button>
            </>
          )}

          <button
            type="button"
            className="v05-pill-btn"
            data-testid="toggle-language"
            onClick={() => onLanguageChange(language === "en" ? "pt-BR" : "en")}
          >
            {language === "en" ? "PT-BR" : "EN"}
          </button>
          <button
            type="button"
            className="v05-pill-btn"
            data-testid="toggle-theme"
            onClick={() => onThemeChange(theme === "soft-light" ? "modern-dark" : "soft-light")}
          >
            {theme === "soft-light" ? `☾ ${txt.darkMode}` : `☀ ${txt.lightMode}`}
          </button>
        </div>
      </header>

      <main id="main" className="v05-main">
        {engineState.phase === "ready" && (
          <div className="sr-only" aria-hidden="true">
            <span data-testid="engine-version">{engineState.info.engineVersion}</span>
            <span data-testid="engine-environment">
              {client.kind === "tauri" ? "Tauri (native)" : "Web (WASM)"}
            </span>
            <span data-testid="engine-protocol">{engineState.info.protocolVersion}</span>
          </div>
        )}
        {notice && (
          <div
            role={notice.kind === "error" ? "alert" : "status"}
            className={`v05-callout ${notice.kind === "error" ? "warn" : "info"}`}
          >
            {notice.messages.join(" ")}
          </div>
        )}

        {view === "home" ? (
          <ExperimentsHome
            language={language}
            busy={busy}
            onNewDoe={startNewDoe}
            onNewTukey={startNewTukey}
            onOpenFile={() => void openFile()}
            onOpenSaved={openSaved}
            onOpenExample={openExample}
          />
        ) : mode === "tukey" ? (
          <TukeyWorkflow key={`${workspace.epoch}:${workspace.currentId}`} language={language} />
        ) : (
          <DoeWorkflow key={`${workspace.epoch}:${workspace.currentId}`} language={language} />
        )}
      </main>
    </div>
  );
}
