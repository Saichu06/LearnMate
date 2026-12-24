import { exportAndDownloadLearningPdf } from '../services/pdfDownloadService';
import type { LearningRecord, PdfExportResult } from '../types/learning';

/**
 * Convenience facade delegating PDF export to {@link exportAndDownloadLearningPdf}.
 */
export function exportLearningRecordToPdf(record: LearningRecord): Promise<PdfExportResult> {
  return exportAndDownloadLearningPdf(record);
}
