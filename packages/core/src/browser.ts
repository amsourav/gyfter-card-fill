export type StorageArea = {
  get(keys: string | string[] | null): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
  remove(keys: string | string[]): Promise<void>;
};

export interface BrowserLike {
  runtime: {
    onInstalled: { addListener(cb: () => void): void };
    onMessage: {
      addListener(
        cb: (
          msg: unknown,
          sender: unknown,
          sendResponse: (response?: unknown) => void
        ) => void | boolean
      ): void;
    };
    openOptionsPage?: () => Promise<void> | void;
    getURL(path: string): string;
  };
  storage: {
    local: StorageArea;
    session?: StorageArea;
  };
  tabs: {
    query(info: {
      active: boolean;
      currentWindow: boolean;
    }): Promise<Array<{ id?: number }>>;
    sendMessage(tabId: number, message: unknown): Promise<unknown>;
    create(opts: { url: string }): Promise<unknown>;
  };
  contextMenus?: {
    create(opts: Record<string, unknown>): void | Promise<unknown>;
    onClicked: {
      addListener(
        cb: (info: { menuItemId: string }, tab: { id?: number }) => void
      ): void;
    };
  };
}

const globalObj = globalThis as unknown as {
  browser?: BrowserLike;
  chrome?: BrowserLike;
};

const found = globalObj.browser ?? globalObj.chrome;
if (!found) {
  throw new Error("No browser extension API available");
}

export const ext: BrowserLike = found;

export async function openOptionsPage(): Promise<void> {
  if (typeof ext.runtime.openOptionsPage === "function") {
    try {
      await ext.runtime.openOptionsPage();
      return;
    } catch {
      // Safari lacks openOptionsPage; fall through to opening a tab.
    }
  }
  await ext.tabs.create({ url: ext.runtime.getURL("options.html") });
}
