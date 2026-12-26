import type { LineRenderMap, MazeRenderCell } from './renderTypes';
import type { Response } from 'express';
import PDFDocument = require('pdfkit');
import { applyFont } from './pdfFont';
import lineSSR = require('./lineSSR');

const PAPER_SIZES: Record<string, { width: number; height: number }> = {
  A4: { width: 595.28, height: 841.89 },
  Letter: { width: 612, height: 792 }
};

async function generateAndSendBulkMapImagesPDF(res: Response, maps: LineRenderMap[], competitionName: string, leagueName: string, paperSize = 'A4') {
  const validPaperSize = PAPER_SIZES[paperSize] ? paperSize : 'A4';
  const size = PAPER_SIZES[validPaperSize];
  const pageWidth = size.width;
  const pageHeight = size.height;

  const doc = new PDFDocument({
    autoFirstPage: false,
    size: validPaperSize,
    margin: 0
  });

  applyFont(doc, competitionName, leagueName, ...maps.map((m) => m.name));

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="bulk-maps.pdf"; filename*=UTF-8''${encodeURIComponent(`maps-${competitionName}-${leagueName}.pdf`)}`);

  doc.pipe(res);

  for (const map of maps) {
    const buffer = await lineSSR.generatePNG(map, map.rule || '2026');
    const img = doc.openImage(buffer);
    let orientation: 'landscape' | 'portrait' = img.width > img.height ? 'landscape' : 'portrait';

    doc.addPage({
      size: validPaperSize,
      layout: orientation,
      margin: 30
    });

    const currentPageWidth = orientation === 'landscape' ? pageHeight : pageWidth;
    const currentPageHeight = orientation === 'landscape' ? pageWidth : pageHeight;

    // Header
    doc.fontSize(14).text(competitionName, { align: 'center' });
    doc.fontSize(11).text(`${leagueName} - ${map.name}`, { align: 'center' });
    doc.moveDown(1);

    const availableWidth = currentPageWidth - 60;
    const availableHeight = currentPageHeight - 120;

    doc.image(img, 30, 80, { fit: [availableWidth, availableHeight], align: 'center', valign: 'center' });
  }

  doc.end();
}

export = {
  generateAndSendBulkMapImagesPDF
};
