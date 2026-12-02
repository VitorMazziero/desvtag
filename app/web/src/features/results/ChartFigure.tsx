// Streamlined chart figure wrapper: crisp SVG canvas + direct 1-click SVG/PNG export buttons.
// Removes CommentThread, FigureCustomizer, and pdfmake figure PDF bloat.
import { type ReactNode, useState } from "react";
import { addPngText, svgToPng, utf8 } from "../../services/export";
import { useStorage } from "../../services/storage/context";
import { ExportButton } from "./ExportButton";

interface Props {
  screenSvg: string;
  exportSvg: string;
  pngMetadata: string;
  fileBase: string;
  children?: ReactNode;
  testId: string;
}

export function ChartFigure({
  screenSvg,
  exportSvg,
  pngMetadata,
  fileBase,
  children,
  testId,
}: Props) {
  const storage = useStorage();
  const [status, setStatus] = useState<string | null>(null);

  return (
    <figure className="chart v05-chart" data-testid={testId}>
      <div
        className="chart-scroll"
        // biome-ignore lint/a11y/noNoninteractiveTabindex: keyboard access to scrollable figure.
        tabIndex={0}
      >
        <div
          className="chart-canvas"
          data-export-svg={exportSvg}
          // biome-ignore lint/security/noDangerouslySetInnerHtml: locally generated escaped SVG
          dangerouslySetInnerHTML={{ __html: screenSvg }}
        />
      </div>
      {children}
      <figcaption className="v05-chart-actions" data-print-hide>
        <ExportButton
          label="SVG"
          onExport={async () => {
            const saved = await storage.exportFile(utf8(exportSvg), `${fileBase}.svg`);
            if (saved) setStatus(`✓ ${saved.name}`);
          }}
          onError={() => setStatus("Export failed")}
        />
        <ExportButton
          label="PNG"
          onExport={async () => {
            const viewBox = /viewBox="0 0 (\d+) (\d+)"/.exec(exportSvg);
            const png = await svgToPng(
              exportSvg,
              Number(viewBox?.[1] ?? 640),
              Number(viewBox?.[2] ?? 380),
              2,
            );
            const saved = await storage.exportFile(
              addPngText(png, "Description", pngMetadata),
              `${fileBase}.png`,
            );
            if (saved) setStatus(`✓ ${saved.name}`);
          }}
          onError={() => setStatus("Export failed")}
        />
        {status && <span className="muted small">{status}</span>}
      </figcaption>
    </figure>
  );
}
