import type { LineRenderMap } from '../renderTypes';
const logger = require('../../config/logger').mainLogger;

const ssrModules: Record<string, typeof import('./2026')> = {
  '2026': require('./2026') as typeof import('./2026')
};

function getSSR(rule = '2026') {
  if (ssrModules[rule]) {
    return ssrModules[rule];
  }
  logger.warn(`SSR for rule ${rule} not found, falling back to 2026`);
  return ssrModules['2026'];
}

async function drawLineCanvas(map: LineRenderMap, rule = '2026') {
  return getSSR(rule).drawLineCanvas(map);
}

async function drawLinePDF(doc: PDFKit.PDFDocument, map: LineRenderMap, x: number, y: number, maxWidth: number, maxHeight: number, rule = '2026') {
  return getSSR(rule).drawLinePDF(doc, map, x, y, maxWidth, maxHeight);
}

async function generatePNG(map: LineRenderMap, rule = '2026') {
  return getSSR(rule).generatePNG(map);
}

export = {
  drawLineCanvas,
  drawLinePDF,
  generatePNG,
  getSSR
};
