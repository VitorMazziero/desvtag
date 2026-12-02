// Compact CSV + XLSX table export button pair (without CommentThread bloat).
import { useTranslation } from "react-i18next";
import type { Cell } from "../../services/export";
import { ExportButton } from "./ExportButton";
import { useTableExport } from "./useTableExport";

interface Props {
  label: string;
  suffix: string;
  sheet: string;
  header: string[];
  rows: Cell[][];
  metadata: Record<string, string> | null;
  fileBase: string;
  onDone: (message: string) => void;
}

export function TableExportButtons({
  label,
  suffix,
  sheet,
  header,
  rows,
  metadata,
  fileBase,
  onDone,
}: Props) {
  const { t } = useTranslation("results");
  const { exportCsv, exportXlsx } = useTableExport(metadata, fileBase);
  const finish = (name: string | null) =>
    onDone(
      name === null ? t("comparison.export.cancelled") : t("comparison.export.done", { name }),
    );
  const failed = () => onDone(t("comparison.export.failed"));
  const csvLabel = label.includes("(CSV)") ? label : `${label} (CSV)`;
  const xlsxLabel = csvLabel.replace("(CSV)", "(XLSX)");
  return (
    <div className="v05-actions" data-print-hide>
      <ExportButton
        label={csvLabel}
        onExport={async () => finish((await exportCsv(suffix, header, rows))?.name ?? null)}
        onError={failed}
      />
      <ExportButton
        label={xlsxLabel}
        onExport={async () => finish((await exportXlsx(suffix, sheet, header, rows))?.name ?? null)}
        onError={failed}
      />
    </div>
  );
}
