// Khai báo tối thiểu cho jsdom (devDependency chưa kèm @types/jsdom) — chỉ dùng ở test.
declare module "jsdom" {
  export class VirtualConsole {
    constructor();
  }

  export interface JSDOMOptions {
    runScripts?: "dangerously" | "outside-only";
    pretendToBeVisual?: boolean;
    url?: string;
    virtualConsole?: VirtualConsole;
  }

  export class JSDOM {
    constructor(html?: string, options?: JSDOMOptions);
    readonly window: Window & typeof globalThis;
  }
}
