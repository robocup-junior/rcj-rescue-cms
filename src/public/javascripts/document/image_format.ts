interface ImageBlot { domNode: HTMLElement; format(name: string, value: string | null): void; }
interface ImageBlotConstructor { new(...args: unknown[]): ImageBlot; }
interface ImageQuill { import(path: 'formats/image'): ImageBlotConstructor; register(blot: ImageBlotConstructor, overwrite: boolean): void; }
declare const Quill: ImageQuill;
declare global { interface Window { Quill?: ImageQuill; } }
// Register custom Image blot to support style and width persistence
if (window.Quill) {
  var ImageFormat = Quill.import('formats/image');
  class CustomImage extends ImageFormat {
    static formats(domNode: HTMLElement) {
      let formats: Record<string, string | null> = {};
      if (domNode.hasAttribute('style')) formats.style = domNode.getAttribute('style');
      if (domNode.hasAttribute('width')) formats.width = domNode.getAttribute('width');
      if (domNode.hasAttribute('height')) formats.height = domNode.getAttribute('height');
      return formats;
    }

    format(name: string, value: string | null) {
      if (['style', 'width', 'height'].indexOf(name) > -1) {
        if (value) {
          this.domNode.setAttribute(name, value);
        } else {
          this.domNode.removeAttribute(name);
        }
      } else {
        super.format(name, value);
      }
    }
  }
  Quill.register(CustomImage, true);
}

export {};
