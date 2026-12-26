import type { MazeRenderMap } from '../renderTypes';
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

async function drawMazeCanvas(map: MazeRenderMap, rule = '2026') {
  return getSSR(rule).drawMazeCanvas(map);
}

async function drawMazePDF(doc: PDFKit.PDFDocument, map: MazeRenderMap, x: number, y: number, maxWidth: number, maxHeight: number, rule = '2026') {
  return getSSR(rule).drawMazePDF(doc, map, x, y, maxWidth, maxHeight);
}

async function generatePNG(map: MazeRenderMap, rule = '2026') {
  return getSSR(rule).generatePNG(map);
}

async function generateSVG(map: MazeRenderMap, rule = '2026') {
  return getSSR(rule).generateSVG(map);
}

export = {
  drawMazeCanvas,
  drawMazePDF,
  generatePNG,
  generateSVG,
  getSSR
};
