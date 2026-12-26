/// <reference types="pdfkit" />
// PDFKit's font fallback and bulk-map layout use these stable runtime members, which the
// upstream declarations do not expose. Keep this adapter small rather than weakening documents.
declare namespace PDFKit {
  interface FontMetrics { ascender: number; descender: number; lineGap: number }
  interface EmbeddedImage { width: number; height: number }
  interface PDFDocument {
    _font: FontMetrics;
    _fontSize: number;
    _lineGap: number;
    openImage(source: Mixins.ImageSrc): EmbeddedImage;
  }
  namespace Mixins {
    interface PDFImage {
      image(source: EmbeddedImage | ImageSrc, x?: number, y?: number, options?: ImageOption): this;
      image(source: EmbeddedImage | ImageSrc, options?: ImageOption): this;
    }
  }
}
