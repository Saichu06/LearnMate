import { jsPDF } from 'jspdf';
import type {
  LearningRecord,
  PdfGenerationConfig,
} from '../types/learning';
import {
  buildPdfRelativePath,
  buildYouTubeTimestampUrl,
  extractValidHttpUrl,
  sanitizePdfText,
} from './pdfFormattingHelpers';

export const DEFAULT_PDF_CONFIG: PdfGenerationConfig = {
  pageFormat: 'a4',
  marginX: 48,
  marginTop: 64,
  marginBottom: 56,
  includeSupplementary: true,
};

export interface GeneratedPdfArtifact {
  doc: jsPDF;
  blob: Blob;
  filename: string;
  relativePath: string;
  pageCount: number;
}

const COLOR_PRIMARY: [number, number, number] = [30, 58, 138]; // Indigo 900
const COLOR_ACCENT: [number, number, number] = [79, 70, 229]; // Indigo 600
const COLOR_TEXT: [number, number, number] = [15, 23, 42]; // Slate 900
const COLOR_MUTED: [number, number, number] = [71, 85, 105]; // Slate 600
const COLOR_BORDER: [number, number, number] = [203, 213, 225]; // Slate 300
const COLOR_BG_LIGHT: [number, number, number] = [248, 250, 252]; // Slate 50
const COLOR_BG_CODE: [number, number, number] = [241, 245, 249]; // Slate 100
const COLOR_BG_WARN: [number, number, number] = [255, 251, 235]; // Amber 50
const COLOR_BORDER_WARN: [number, number, number] = [245, 158, 11]; // Amber 500
const COLOR_LINK: [number, number, number] = [37, 99, 235]; // Blue 600

/**
 * Generates a professional, multi-page educational study note PDF from a {@link LearningRecord}.
 * Supports dynamic category-specific sections, automatic page breaks, monospace code blocks,
 * clickable YouTube URLs/timestamps/references, and running headers & footers.
 */
export function generateLearningNotesPdf(
  record: LearningRecord,
  overrides: Partial<PdfGenerationConfig> = {}
): GeneratedPdfArtifact {
  if (!record || !record.title?.trim()) {
    throw new Error('Cannot generate PDF: learning record is missing a valid title.');
  }

  const config: PdfGenerationConfig = {
    ...DEFAULT_PDF_CONFIG,
    ...overrides,
  };

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: config.pageFormat,
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const contentWidth = pageWidth - config.marginX * 2;
  const maxCursorY = pageHeight - config.marginBottom;
  const usablePageHeight = maxCursorY - config.marginTop;

  let cursorY = config.marginTop;

  const addNewPage = () => {
    doc.addPage();
    cursorY = config.marginTop;
  };

  const ensureSpace = (neededHeight: number): boolean => {
    if (cursorY + neededHeight > maxCursorY) {
      addNewPage();
      return true;
    }
    return false;
  };

  const drawSectionHeading = (title: string) => {
    ensureSpace(34);
    cursorY += 8;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12.5);
    doc.setTextColor(...COLOR_PRIMARY);
    const headingLines = doc.splitTextToSize(sanitizePdfText(title), contentWidth) as string[];
    for (const hLine of headingLines) {
      ensureSpace(18);
      doc.text(hLine, config.marginX, cursorY);
      cursorY += 15;
    }
    cursorY -= 10;
    doc.setDrawColor(...COLOR_BORDER);
    doc.setLineWidth(0.75);
    doc.line(config.marginX, cursorY, pageWidth - config.marginX, cursorY);
    cursorY += 14;
  };

  const writeWrappedParagraph = (
    text: string,
    options: {
      fontSize?: number;
      fontStyle?: 'normal' | 'bold' | 'italic';
      color?: [number, number, number];
      indent?: number;
      lineHeight?: number;
      spaceAfter?: number;
    } = {}
  ) => {
    const fontSize = options.fontSize ?? 10;
    const lineHeight = options.lineHeight ?? fontSize * 1.45;
    const indent = options.indent ?? 0;
    const spaceAfter = options.spaceAfter ?? 6;
    const availableWidth = contentWidth - indent;

    doc.setFont('helvetica', options.fontStyle ?? 'normal');
    doc.setFontSize(fontSize);
    doc.setTextColor(...(options.color ?? COLOR_TEXT));

    const lines = doc.splitTextToSize(sanitizePdfText(text), availableWidth) as string[];
    for (const line of lines) {
      ensureSpace(lineHeight + 2);
      doc.text(line, config.marginX + indent, cursorY);
      cursorY += lineHeight;
    }
    cursorY += spaceAfter;
  };

  const writeBulletList = (items: string[], indent: number = 12) => {
    const lineHeight = 14;
    for (const item of items) {
      const clean = sanitizePdfText(item);
      if (!clean.trim()) continue;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.8);
      doc.setTextColor(...COLOR_TEXT);
      const lines = doc.splitTextToSize(clean, contentWidth - indent - 10) as string[];
      ensureSpace(Math.min(lines.length, 2) * lineHeight + 4);
      doc.setFillColor(...COLOR_ACCENT);
      doc.circle(config.marginX + indent - 5, cursorY - 3, 1.8, 'F');
      for (const line of lines) {
        ensureSpace(lineHeight + 2);
        doc.text(line, config.marginX + indent + 4, cursorY);
        cursorY += lineHeight;
      }
      cursorY += 3;
    }
  };

  const drawCalloutCard = (params: {
    heading: string;
    body: string;
    footer?: string;
    fillColor: [number, number, number];
    borderColor: [number, number, number];
    headingColor: [number, number, number];
    footerColor?: [number, number, number];
  }) => {
    const padX = 10;
    const innerWidth = contentWidth - padX * 2;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    const headingLines = doc.splitTextToSize(sanitizePdfText(params.heading), innerWidth) as string[];

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    const bodyLines = doc.splitTextToSize(sanitizePdfText(params.body), innerWidth) as string[];

    let footerLines: string[] = [];
    if (params.footer) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8);
      footerLines = doc.splitTextToSize(sanitizePdfText(params.footer), innerWidth) as string[];
    }

    const totalHeight =
      14 +
      headingLines.length * 13.5 +
      4 +
      bodyLines.length * 13.5 +
      (footerLines.length > 0 ? 4 + footerLines.length * 11 : 0) +
      8;

    // If card fits on a single page, keep it intact without overflowing the footer
    if (totalHeight <= usablePageHeight) {
      ensureSpace(totalHeight + 6);
      doc.setFillColor(...params.fillColor);
      doc.setDrawColor(...params.borderColor);
      doc.setLineWidth(0.75);
      doc.roundedRect(config.marginX, cursorY - 4, contentWidth, totalHeight, 4, 4, 'FD');

      let cy = cursorY + 11;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(...params.headingColor);
      for (const hLine of headingLines) {
        doc.text(hLine, config.marginX + padX, cy);
        cy += 13.5;
      }

      cy += 2;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(...COLOR_TEXT);
      for (const bLine of bodyLines) {
        doc.text(bLine, config.marginX + padX, cy);
        cy += 13.5;
      }

      if (footerLines.length > 0) {
        cy += 2;
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(8);
        doc.setTextColor(...(params.footerColor ?? COLOR_MUTED));
        for (const fLine of footerLines) {
          doc.text(fLine, config.marginX + padX, cy);
          cy += 11;
        }
      }

      cursorY += totalHeight + 6;
      return;
    }

    // Fallback for exceptionally long cards (> 1 full page): render cleanly across pages
    writeWrappedParagraph(params.heading, {
      fontSize: 10,
      fontStyle: 'bold',
      color: params.headingColor,
      indent: 6,
      spaceAfter: 3,
    });
    writeWrappedParagraph(params.body, {
      fontSize: 9.5,
      indent: 6,
      spaceAfter: params.footer ? 3 : 8,
    });
    if (params.footer) {
      writeWrappedParagraph(params.footer, {
        fontSize: 8,
        fontStyle: 'italic',
        color: params.footerColor ?? COLOR_MUTED,
        indent: 6,
        spaceAfter: 8,
      });
    }
  };

  // =========================================================================
  // PAGE 1: BRANDING, TITLE, METADATA CARD, AND EXECUTIVE SUMMARY
  // =========================================================================
  doc.setFillColor(...COLOR_PRIMARY);
  doc.rect(0, 0, pageWidth, 44, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(255, 255, 255);
  doc.text('LearnMate', config.marginX, 27);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(224, 231, 255);
  doc.text('Structured AI Study Notes', pageWidth - config.marginX, 27, { align: 'right' });

  cursorY = 72;

  // Document Title (Original Video Title)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(...COLOR_TEXT);
  const titleLines = doc.splitTextToSize(sanitizePdfText(record.title), contentWidth) as string[];
  for (const line of titleLines) {
    ensureSpace(24);
    doc.text(line, config.marginX, cursorY);
    cursorY += 23;
  }
  cursorY += 6;

  // Metadata Box (with exact width-aware wrapping so long URLs/values never overflow)
  const analysisDate = new Date(record.analyzedAt || record.createdAt).toLocaleString();
  const secondaryText =
    record.secondaryCategories && record.secondaryCategories.length > 0
      ? record.secondaryCategories.join(', ')
      : 'None';
  const metaRows: Array<[string, string, string | null]> = [
    ['Primary Category', record.category || 'Other', null],
    ['Subcategory', record.subcategory || 'General', null],
    ['Secondary Categories', secondaryText, null],
    ...(record.channelName ? [['Channel', record.channelName, null] as [string, string, string | null]] : []),
    ['Analysis Date', analysisDate, null],
    ...(record.analysis?.analysisMetadata
      ? [
          [
            'AI Model / Template',
            `${record.analysis.analysisMetadata.model} (${record.analysis.analysisMetadata.promptTemplate})`,
            null,
          ] as [string, string, string | null],
        ]
      : []),
    ...(record.transcriptMetadata
      ? [
          [
            'Video Duration / Words',
            `${record.transcriptMetadata.formattedDuration} - ${record.transcriptMetadata.wordCount} words`,
            null,
          ] as [string, string, string | null],
        ]
      : []),
    ['Original YouTube URL', record.url || 'N/A', record.url ? extractValidHttpUrl(record.url) : null],
  ];

  const labelWidth = 128;
  const valueMaxWidth = contentWidth - labelWidth - 12;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);

  const preparedMetaRows = metaRows.map(([label, value, linkUrl]) => {
    const wrapped = doc.splitTextToSize(sanitizePdfText(value), valueMaxWidth) as string[];
    return { label, lines: wrapped.slice(0, 2), linkUrl };
  });

  const metaLineH = 13.5;
  const totalMetaHeight =
    preparedMetaRows.reduce((sum, r) => sum + Math.max(1, r.lines.length) * metaLineH + 4, 0) + 14;

  ensureSpace(totalMetaHeight + 8);
  doc.setFillColor(...COLOR_BG_LIGHT);
  doc.setDrawColor(...COLOR_BORDER);
  doc.setLineWidth(0.75);
  doc.roundedRect(config.marginX, cursorY, contentWidth, totalMetaHeight, 6, 6, 'FD');

  let metaY = cursorY + 16;
  for (const row of preparedMetaRows) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...COLOR_MUTED);
    doc.text(`${row.label}:`, config.marginX + 12, metaY);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    for (let li = 0; li < row.lines.length; li += 1) {
      const lineText = row.lines[li];
      if (row.linkUrl) {
        doc.setTextColor(...COLOR_LINK);
        doc.textWithLink(lineText, config.marginX + labelWidth, metaY + li * metaLineH, {
          url: row.linkUrl,
        });
      } else {
        doc.setTextColor(...COLOR_TEXT);
        doc.text(lineText, config.marginX + labelWidth, metaY + li * metaLineH);
      }
    }
    metaY += Math.max(1, row.lines.length) * metaLineH + 4;
  }

  cursorY += totalMetaHeight + 14;

  // Executive Summary
  drawSectionHeading('Executive Summary');
  writeWrappedParagraph(
    record.analysis?.notes.summary || record.summary || 'No summary available.',
    { fontSize: 10.2, lineHeight: 15.5, spaceAfter: 10 }
  );

  const notes = record.analysis?.notes;

  // =========================================================================
  // SUBSEQUENT SECTIONS (DYNAMIC & CATEGORY-AWARE)
  // =========================================================================
  if (notes) {
    // 1. Key Concepts
    if (notes.keyConcepts.length > 0) {
      drawSectionHeading('Key Concepts');
      for (const concept of notes.keyConcepts) {
        drawCalloutCard({
          heading: concept.name,
          body: concept.explanation,
          fillColor: COLOR_BG_LIGHT,
          borderColor: COLOR_BORDER,
          headingColor: COLOR_PRIMARY,
        });
      }
    }

    // 2. Important Points
    if (notes.importantPoints.length > 0) {
      drawSectionHeading('Important Points');
      writeBulletList(notes.importantPoints);
    }

    // 3. Category-Specific Topic Sections (rendered dynamically; empty sections omitted)
    if (notes.topicSections.length > 0) {
      for (const section of notes.topicSections) {
        if (!section.items || section.items.length === 0) continue;
        drawSectionHeading(section.heading);
        writeBulletList(section.items);
      }
    }

    // 4. Examples & Monospace Code Snippets
    if (notes.examples.length > 0) {
      drawSectionHeading('Examples & Code Snippets');
      for (const ex of notes.examples) {
        ensureSpace(44);
        const tsLabel = ex.timestamp ? `[${sanitizePdfText(ex.timestamp)}]` : '';
        doc.setFont('courier', 'bold');
        doc.setFontSize(9);
        const tsWidth = tsLabel ? doc.getTextWidth(tsLabel) + 12 : 0;

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10.2);
        doc.setTextColor(...COLOR_TEXT);
        const exTitleLines = doc.splitTextToSize(
          sanitizePdfText(ex.title),
          contentWidth - tsWidth
        ) as string[];

        const titleStartY = cursorY;
        for (const tLine of exTitleLines) {
          ensureSpace(15);
          doc.text(tLine, config.marginX, cursorY);
          cursorY += 14;
        }

        if (ex.timestamp && tsLabel) {
          const tsUrl = buildYouTubeTimestampUrl(record.url, null, ex.timestamp);
          doc.setFont('courier', 'bold');
          doc.setFontSize(9);
          doc.setTextColor(...COLOR_LINK);
          if (tsUrl) {
            doc.textWithLink(tsLabel, pageWidth - config.marginX - doc.getTextWidth(tsLabel), titleStartY, {
              url: tsUrl,
            });
          } else {
            doc.text(tsLabel, pageWidth - config.marginX, titleStartY, { align: 'right' });
          }
        }
        cursorY += 2;

        if (ex.description) {
          writeWrappedParagraph(ex.description, { fontSize: 9.6, spaceAfter: 6 });
        }

        if (ex.codeSnippet) {
          doc.setFont('courier', 'normal');
          doc.setFontSize(8.5);
          const rawCodeLines = sanitizePdfText(ex.codeSnippet).split('\n');
          const wrappedCode: string[] = [];
          for (const rawLine of rawCodeLines) {
            const split = doc.splitTextToSize(rawLine || ' ', contentWidth - 20) as string[];
            wrappedCode.push(...split);
          }

          const codeLineH = 11.5;
          let idx = 0;
          while (idx < wrappedCode.length) {
            const remainingSpace = maxCursorY - cursorY - 16;
            if (remainingSpace < 30) {
              addNewPage();
              continue;
            }
            const maxLinesHere = Math.max(1, Math.floor(remainingSpace / codeLineH));
            const slice = wrappedCode.slice(idx, idx + maxLinesHere);
            const sliceH = slice.length * codeLineH + 14;

            doc.setFillColor(...COLOR_BG_CODE);
            doc.setDrawColor(...COLOR_BORDER);
            doc.roundedRect(config.marginX, cursorY - 2, contentWidth, sliceH, 4, 4, 'FD');

            doc.setFont('courier', 'normal');
            doc.setFontSize(8.5);
            doc.setTextColor(...COLOR_TEXT);
            let codeY = cursorY + 10;
            for (const cLine of slice) {
              doc.text(cLine, config.marginX + 10, codeY);
              codeY += codeLineH;
            }
            cursorY += sliceH + 8;
            idx += slice.length;
          }
        }
      }
    }

    // 5. Important Timestamps Table (with clickable YouTube links & repeated header on page break)
    if (notes.importantTimestamps.length > 0) {
      drawSectionHeading('Important Timestamps');

      const colTsW = 64;
      const colTopicW = 140;
      const colSummaryW = contentWidth - colTsW - colTopicW;

      const drawTimestampsTableHeader = () => {
        ensureSpace(26);
        doc.setFillColor(...COLOR_PRIMARY);
        doc.rect(config.marginX, cursorY - 4, contentWidth, 20, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(255, 255, 255);
        doc.text('Time', config.marginX + 8, cursorY + 9);
        doc.text('Topic', config.marginX + colTsW + 6, cursorY + 9);
        doc.text('Summary', config.marginX + colTsW + colTopicW + 6, cursorY + 9);
        cursorY += 20;
      };

      drawTimestampsTableHeader();

      for (let i = 0; i < notes.importantTimestamps.length; i += 1) {
        const ts = notes.importantTimestamps[i];
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.8);
        const topicLines = doc.splitTextToSize(sanitizePdfText(ts.topic), colTopicW - 10) as string[];

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.8);
        const sumLines = doc.splitTextToSize(sanitizePdfText(ts.summary), colSummaryW - 10) as string[];

        const maxLines = Math.max(1, topicLines.length, sumLines.length);
        const rHeight = maxLines * 12.5 + 10;

        const brokePage = ensureSpace(rHeight + 2);
        if (brokePage) {
          drawTimestampsTableHeader();
        }

        if (i % 2 === 1) {
          doc.setFillColor(...COLOR_BG_LIGHT);
          doc.rect(config.marginX, cursorY - 4, contentWidth, rHeight, 'F');
        }
        doc.setDrawColor(...COLOR_BORDER);
        doc.setLineWidth(0.5);
        doc.rect(config.marginX, cursorY - 4, contentWidth, rHeight, 'S');

        const tsUrl = buildYouTubeTimestampUrl(record.url, ts.startSeconds, ts.timestamp);
        doc.setFont('courier', 'bold');
        doc.setFontSize(8.8);
        if (tsUrl) {
          doc.setTextColor(...COLOR_LINK);
          doc.textWithLink(sanitizePdfText(ts.timestamp), config.marginX + 8, cursorY + 8, {
            url: tsUrl,
          });
        } else {
          doc.setTextColor(...COLOR_TEXT);
          doc.text(sanitizePdfText(ts.timestamp), config.marginX + 8, cursorY + 8);
        }

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.8);
        doc.setTextColor(...COLOR_TEXT);
        let ty = cursorY + 8;
        for (const l of topicLines) {
          doc.text(l, config.marginX + colTsW + 6, ty);
          ty += 12.5;
        }

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.8);
        doc.setTextColor(...COLOR_MUTED);
        let sy = cursorY + 8;
        for (const l of sumLines) {
          doc.text(l, config.marginX + colTsW + colTopicW + 6, sy);
          sy += 12.5;
        }

        cursorY += rHeight;
      }
      cursorY += 10;
    }

    // 6. Related References (wrapped cleanly; clickable only when valid HTTP/HTTPS URLs exist)
    if (notes.relatedReferences.length > 0) {
      drawSectionHeading('Related References');
      for (const ref of notes.relatedReferences) {
        const clean = sanitizePdfText(ref);
        const validUrl = extractValidHttpUrl(ref);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.5);
        const wrappedRef = doc.splitTextToSize(`- ${clean}`, contentWidth - 8) as string[];
        if (validUrl) {
          doc.setTextColor(...COLOR_LINK);
          for (const rLine of wrappedRef) {
            ensureSpace(15);
            doc.textWithLink(rLine, config.marginX + 6, cursorY, { url: validUrl });
            cursorY += 14;
          }
          cursorY += 2;
        } else {
          writeWrappedParagraph(`- ${clean}`, { fontSize: 9.5, indent: 6, spaceAfter: 3 });
        }
      }
      cursorY += 6;
    }

    // 7. Revision Questions
    if (notes.revisionQuestions.length > 0) {
      drawSectionHeading('Revision Questions');
      for (let i = 0; i < notes.revisionQuestions.length; i += 1) {
        const rq = notes.revisionQuestions[i];
        writeWrappedParagraph(`Q${i + 1}. ${rq.question}`, {
          fontSize: 9.8,
          fontStyle: 'bold',
          spaceAfter: 2,
        });
        if (rq.answerHint) {
          writeWrappedParagraph(`Hint: ${rq.answerHint}`, {
            fontSize: 9.2,
            fontStyle: 'italic',
            color: COLOR_MUTED,
            indent: 14,
            spaceAfter: 7,
          });
        }
      }
    }

    // 8. Supplementary AI Explanations (explicitly separated)
    if (config.includeSupplementary && notes.supplementaryExplanations.length > 0) {
      drawSectionHeading('Supplementary AI Explanations');
      for (const sup of notes.supplementaryExplanations) {
        drawCalloutCard({
          heading: sup.topic,
          body: sup.explanation,
          footer: sup.disclaimer,
          fillColor: COLOR_BG_WARN,
          borderColor: COLOR_BORDER_WARN,
          headingColor: [146, 64, 14],
          footerColor: [180, 83, 9],
        });
      }
    }
  }

  // =========================================================================
  // STAMP RUNNING HEADERS (PAGES 2+) AND PAGE NUMBERS / FOOTERS (ALL PAGES)
  // =========================================================================
  const totalPages = doc.getNumberOfPages();
  const shortTitle = sanitizePdfText(record.title).slice(0, 62);

  for (let page = 1; page <= totalPages; page += 1) {
    doc.setPage(page);

    if (page > 1) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(...COLOR_MUTED);
      doc.text(shortTitle, config.marginX, 34);
      doc.text(sanitizePdfText(record.category || 'Other'), pageWidth - config.marginX, 34, {
        align: 'right',
      });
      doc.setDrawColor(...COLOR_BORDER);
      doc.setLineWidth(0.5);
      doc.line(config.marginX, 40, pageWidth - config.marginX, 40);
    }

    doc.setDrawColor(...COLOR_BORDER);
    doc.setLineWidth(0.5);
    doc.line(config.marginX, pageHeight - 38, pageWidth - config.marginX, pageHeight - 38);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...COLOR_MUTED);
    doc.text('Generated by LearnMate', config.marginX, pageHeight - 24);
    doc.text(`Page ${page} of ${totalPages}`, pageWidth - config.marginX, pageHeight - 24, {
      align: 'right',
    });
  }

  const pathInfo = buildPdfRelativePath({
    title: record.title,
    category: record.category,
    subcategory: record.subcategory,
  });

  const blob = doc.output('blob');

  return {
    doc,
    blob,
    filename: pathInfo.filename,
    relativePath: pathInfo.relativePath,
    pageCount: totalPages,
  };
}
