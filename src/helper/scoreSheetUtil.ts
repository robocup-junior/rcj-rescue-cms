/**
 * Defines four orientations
 * @type {Readonly<{RIGHT: number, BOTTOM: number, LEFT: number, TOP: number}>}
 */
export const DirsEnum = Object.freeze({ RIGHT: 1, BOTTOM: 2, LEFT: 3, TOP: 4 });


export const InputTypeEnum = Object.freeze({
  FIELD: 'fld',
  FIELDTILE: 'fldtl',
  POSMARK: 'pos',
  CHECKBOX: 'cb',
  TEXT: 'txt',
  MATRIXROW: 'mrow',
  MATRIX: 'm',
  MATRIXTEXT: 'mt',
  QR: 'qr',
});
