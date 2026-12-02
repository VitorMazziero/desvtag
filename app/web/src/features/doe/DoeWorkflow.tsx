// Streamlined 4-Step DOE Workflow (flat horizontal stepper, zero sidebars).
import { useState } from "react";
import type { Language } from "../../i18n";
import { v05Text } from "../../i18n/v05";
import { useProject } from "../../state/ProjectContext";
import { DoeDataStep } from "./DoeDataStep";
import { DoeMethodologyStep } from "./DoeMethodologyStep";
import { DoeResultsStep } from "./DoeResultsStep";
import { DoeVariablesStep } from "./DoeVariablesStep";
import { readFactorBounds } from "./helpers";

export type DoeStep = "variables" | "methodology" | "experiments" | "results";

export function DoeWorkflow({ language }: { language: Language }) {
  const txt = v05Text(language);
  const state = useProject();

  const hasResponses = state.rows.some((r) => r.responses.some((c) => c.trim() !== ""));
  const hasMatrix = state.rows.length > 0;
  const varsValid =
    state.factors.length >= 2 &&
    state.factors.every(
      (f, i) => f.name.trim() !== "" && readFactorBounds(f, i, state.design, state.rows).valid,
    ) &&
    state.responses.length >= 1 &&
    state.responses.every((r) => r.name.trim() !== "");

  // When opening a completed experiment or example, jump straight to Results (or Data if matrix exists).
  const [step, setStep] = useState<DoeStep>(() =>
    hasResponses && state.result ? "results" : hasMatrix ? "experiments" : "variables",
  );

  const tabs: Array<{ id: DoeStep; label: string; enabled: boolean }> = [
    { id: "variables", label: txt.step1, enabled: true },
    { id: "methodology", label: txt.step2, enabled: varsValid },
    {
      id: "experiments",
      label: txt.step3,
      enabled: varsValid && (hasMatrix || state.design !== null),
    },
    { id: "results", label: txt.step4, enabled: varsValid && hasResponses },
  ];

  return (
    <div className="v05-workflow" data-testid="doe-workflow">
      <nav className="v05-stepper" aria-label="DOE steps" data-print-hide>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`v05-step-tab ${step === tab.id ? "active" : ""}`}
            data-testid={`doe-tab-${tab.id}`}
            disabled={!tab.enabled}
            aria-current={step === tab.id ? "step" : undefined}
            onClick={() => setStep(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {step === "variables" && (
        <DoeVariablesStep language={language} onNext={() => setStep("methodology")} />
      )}
      {step === "methodology" && (
        <DoeMethodologyStep
          language={language}
          onBack={() => setStep("variables")}
          onNext={() => setStep("experiments")}
        />
      )}
      {step === "experiments" && (
        <DoeDataStep
          language={language}
          onBack={() => setStep("methodology")}
          onNext={() => setStep("results")}
        />
      )}
      {step === "results" && (
        <DoeResultsStep language={language} onBack={() => setStep("experiments")} />
      )}
    </div>
  );
}
