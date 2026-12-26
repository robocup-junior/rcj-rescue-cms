import qr = require('qr-image');
import defs = require('./scoreSheetUtil');

/**
 * Draws a checkbox with text
 * @param doc The document to draw the checkbox in
 * @param pos_x absolute x-position
 * @param pos_y absolute y-position
 * @param size size of the checkbox
 * @param text text to be shown next to the checkbox (no text if empty string)
 * @param dir direction of the checkbox where the text should be shown
 * @param color
 */

export const drawText = function (doc: PDFKit.PDFDocument, pos_x: number, pos_y: number, text: string | number, size: number, color: PDFKit.Mixins.ColorValue) {
  doc.fontSize(size).fillColor(color).text(String(text), pos_x, pos_y);
};

export const drawTextWithAlign = function (
  doc: PDFKit.PDFDocument,
  pos_x: number,
  pos_y: number,
  text: string | number,
  size: number,
  color: PDFKit.Mixins.ColorValue,
  width: number,
  align: 'left' | 'center' | 'right'
) {
  doc
    .fontSize(size)
    .fillColor(color)
    .text(String(text), pos_x, pos_y, { width, align });
};

export const drawImage = function (
  doc: PDFKit.PDFDocument,
  pos_x: number,
  pos_y: number,
  uri: PDFKit.Mixins.ImageSrc | PDFKit.EmbeddedImage,
  width: number,
  height: number,
  align: 'center' | 'right',
  rot = 0
) {
  doc
    .rotate(rot, { origin: [pos_x + width / 2, pos_y + height / 2] })
    .image(uri, pos_x, pos_y, { fit: [width, height], align });
  doc.rotate(-rot, { origin: [pos_x + width / 2, pos_y + height / 2] });
};

export const drawRectangle = function (doc: PDFKit.PDFDocument, pos_x: number, pos_y: number, width: number, height: number) {
  doc.rect(pos_x, pos_y, width, height).lineWidth(0.3).stroke();
};
