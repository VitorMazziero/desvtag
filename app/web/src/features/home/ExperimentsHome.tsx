// Home screen ("My Experiments"): flat experiment list + 3 curated starter examples.
import { useEffect, useState } from "react";
import type { Language } from "../../i18n";
import { v05Text } from "../../i18n/v05";
import {
  deleteLibraryExperiment,
  listLibraryExperiments,
  type SavedExperimentEntry,
} from "../../services/storage/library";
import { availableExamples, type ExampleEntry } from "../examples/catalog";

interface Props {
  language: Language;
  busy: boolean;
  onNewDoe: () => void;
  onNewTukey: () => void;
  onOpenFile: () => void;
  onOpenSaved: (entry: SavedExperimentEntry) => void;
  onOpenExample: (example: ExampleEntry) => Promise<void>;
}

export function ExperimentsHome({
  language,
  busy,
  onNewDoe,
  onNewTukey,
  onOpenFile,
  onOpenSaved,
  onOpenExample,
}: Props) {
  const txt = v05Text(language);
  const [items, setItems] = useState<SavedExperimentEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const examples = availableExamples();

  useEffect(() => {
    let live = true;
    listLibraryExperiments()
      .then((list) => {
        if (live) setItems(list);
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, []);

  const handleDelete = async (entry: SavedExperimentEntry) => {
    if (!window.confirm(txt.confirmRemove)) return;
    await deleteLibraryExperiment(entry.projectId);
    setItems((prev) => prev.filter((item) => item.projectId !== entry.projectId));
  };

  const exampleMeta = (id: ExampleEntry["id"]) =>
    id === "03"
      ? { title: txt.example03Title, desc: txt.example03Desc, badge: txt.doeBadge }
      : id === "02"
        ? { title: txt.example02Title, desc: txt.example02Desc, badge: txt.doeBadge }
        : { title: txt.example01Title, desc: txt.example01Desc, badge: txt.tukeyBadge };

  return (
    <div className="v05-home" data-testid="experiments-home">
      <section className="v05-card">
        <div className="v05-home-head">
          <div>
            <h2>{txt.myExperiments}</h2>
            <p className="muted">{txt.homeSubtitle}</p>
          </div>
          <div className="v05-actions">
            <button
              type="button"
              className="button"
              data-testid="new-doe-button"
              disabled={busy}
              onClick={onNewDoe}
            >
              + {txt.newDoe}
            </button>
            <button
              type="button"
              className="button secondary"
              data-testid="new-tukey-button"
              disabled={busy}
              onClick={onNewTukey}
            >
              + {txt.newTukey}
            </button>
            <button
              type="button"
              className="button secondary"
              data-testid="open-file-button"
              disabled={busy}
              onClick={onOpenFile}
            >
              {txt.openFile}
            </button>
          </div>
        </div>

        {!loading && items.length === 0 && <p className="muted v05-empty">{txt.noExperiments}</p>}

        {items.length > 0 && (
          <ul className="v05-exp-list" data-testid="saved-experiments-list">
            {items.map((item) => (
              <li key={item.projectId} className="v05-exp-item">
                <button type="button" className="v05-exp-open" onClick={() => onOpenSaved(item)}>
                  <span className="v05-exp-title">
                    <strong>{item.name}</strong>
                    <span className={`v05-badge ${item.mode === "tukey" ? "alt" : ""}`}>
                      {item.mode === "tukey" ? txt.tukeyBadge : txt.doeBadge}
                    </span>
                  </span>
                  <span className="muted small">
                    {txt.summaryCounts(item.factorCount, item.responseCount, item.rowCount)}
                  </span>
                </button>
                <button
                  type="button"
                  className="v05-link-danger"
                  onClick={() => void handleDelete(item)}
                >
                  {txt.remove}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="v05-card">
        <h3>{txt.starterExamples}</h3>
        <div className="v05-examples-grid">
          {examples.map((ex) => {
            const meta = exampleMeta(ex.id);
            return (
              <div key={ex.id} className="v05-example-card">
                <span className={`v05-badge ${ex.id === "01" ? "alt" : ""}`}>{meta.badge}</span>
                <h4>{meta.title}</h4>
                <p className="muted small">{meta.desc}</p>
                <button
                  type="button"
                  className="button secondary small"
                  disabled={busy}
                  data-testid={`open-example-${ex.id}`}
                  onClick={() => void onOpenExample(ex)}
                >
                  {txt.openExample}
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
