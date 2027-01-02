// v1.70.0 test-harness fix — Headless Chrome uses the real Windows ClipCursor
// path when a page
// takes Pointer Lock. That traps the user's physical cursor inside the hidden
// test window and warps it on lock/unlock. Give tests a page-local lock instead:
// game logic still observes pointerLockElement and pointerlockchange, but the
// operating-system cursor is never captured or moved.
export async function installVirtualPointerLock(context) {
  await context.addInitScript(() => {
    let lockedElement = null;
    const pointerLockDescriptor = Object.getOwnPropertyDescriptor(Document.prototype, 'pointerLockElement');
    try {
      Object.defineProperty(document, 'pointerLockElement', {
        configurable: true,
        enumerable: true,
        get: () => lockedElement,
      });
    } catch {
      if (pointerLockDescriptor?.get) {
        Object.defineProperty(Document.prototype, 'pointerLockElement', {
          configurable: true,
          enumerable: true,
          get: () => lockedElement,
        });
      }
    }
    const announce = () => queueMicrotask(() => {
      document.dispatchEvent(new Event('pointerlockchange'));
    });
    const nativeRequest = Element.prototype.requestPointerLock;
    Element.prototype.requestPointerLock = function requestPointerLock() {
      if (!(this instanceof HTMLCanvasElement)) {
        return nativeRequest
          ? nativeRequest.call(this)
          : Promise.reject(new DOMException('Pointer Lock requires a canvas', 'NotAllowedError'));
      }
      lockedElement = this;
      announce();
      return Promise.resolve();
    };
    Document.prototype.exitPointerLock = function exitPointerLock() {
      if (!lockedElement) return;
      lockedElement = null;
      announce();
    };
  });
}
