import { jsPDF } from "jspdf";
import { formatRelativeDate } from "@/lib/utils";
import type { ResearchReport } from "@/types/research";

function sanitizeForPdf(text: string): string {
  return text
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2014/g, "--")
    .replace(/\u2013/g, "-");
}

export function buildResearchPdf(report: ResearchReport): jsPDF {
  if (!report || !report.query) {
    throw new Error("Cannot export an empty research report.");
  }

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 18;
  const marginTop = 20;
  const marginBottom = 20;
  const maxWidth = pageWidth - marginX * 2;
  let y = marginTop;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - marginBottom) {
      doc.addPage();
      y = marginTop;
    }
  };

  // Document Header
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(109, 40, 217);
  doc.text("RESEARCHIQ INTELLIGENCE REPORT", marginX, y);
  y += 7;

  // Title
  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.setTextColor(15, 23, 42);
  const titleLines = doc.splitTextToSize(
    sanitizeForPdf(report.title || report.query),
    maxWidth
  ) as string[];
  for (const line of titleLines) {
    ensureSpace(8);
    doc.text(line, marginX, y);
    y += 7.5;
  }

  // Metadata
  y += 1;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(100, 116, 139);
  const metaText = `Generated: ${formatRelativeDate(report.createdAt)}   |   Depth: ${report.depth.toUpperCase()}   |   Sources: ${report.sources.length}`;
  ensureSpace(6);
  doc.text(metaText, marginX, y);
  y += 5;

  doc.setDrawColor(203, 213, 225);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 8;

  // Body Sections (excluding references, rendered below with clickable links)
  const contentSections = report.sections.filter((s) => s.key !== "references");

  for (const section of contentSections) {
    ensureSpace(14);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12.5);
    doc.setTextColor(30, 41, 59);
    doc.text(sanitizeForPdf(section.title), marginX, y);
    y += 6;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10.5);
    doc.setTextColor(51, 65, 85);

    const paragraphs = sanitizeForPdf(section.content).split(/\r?\n/);
    for (const rawPara of paragraphs) {
      const para = rawPara.trim();
      if (!para) {
        y += 2.5;
        continue;
      }

      const wrapped = doc.splitTextToSize(para, maxWidth) as string[];
      for (const line of wrapped) {
        ensureSpace(5.5);
        doc.text(line, marginX, y);
        y += 5;
      }
      y += 1.5;
    }

    y += 4;
  }

  // References Section with Clickable URLs
  ensureSpace(16);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12.5);
  doc.setTextColor(30, 41, 59);
  doc.text("References", marginX, y);
  y += 6.5;

  if (report.sources.length === 0) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139);
    doc.text("No external references were returned for this report.", marginX, y);
  } else {
    for (const src of report.sources) {
      ensureSpace(14);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(15, 23, 42);
      const header = sanitizeForPdf(`[${src.position}] ${src.title} (${src.domain})`);
      const headerLines = doc.splitTextToSize(header, maxWidth) as string[];
      for (const line of headerLines) {
        ensureSpace(5);
        doc.text(line, marginX, y);
        y += 4.8;
      }

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(109, 40, 217);
      const displayUrl =
        src.url.length > 92 ? `${src.url.slice(0, 89)}...` : src.url;
      ensureSpace(5);
      doc.textWithLink(displayUrl, marginX + 4, y, { url: src.url });
      y += 6;
    }
  }

  // Page Numbers Footer on every page
  const totalPages = doc.getNumberOfPages();
  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    doc.setPage(pageNum);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(148, 163, 184);
    doc.text("ResearchIQ — AI Research Intelligence", marginX, pageHeight - 10);
    doc.text(
      `Page ${pageNum} of ${totalPages}`,
      pageWidth - marginX,
      pageHeight - 10,
      { align: "right" }
    );
  }

  return doc;
}

export function exportReportAsPdf(report: ResearchReport): void {
  const doc = buildResearchPdf(report);
  const slug = (report.title || report.query)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  doc.save(`researchiq-${slug || report.id}.pdf`);
}
