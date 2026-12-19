// Full-view Save / Share (Web Share API). Strings live here — not in i18n copy.
import type { DownloadFile } from "#lib/types";
import type { Lang } from "#lib/i18n";

type SavePhase = "hidden" | "preparing" | "ready" | "tap-again" | "error";

const copy = {
  vi: {
    save: "Lưu",
    preparing: "Đang chuẩn bị…",
    tapAgain: "Chạm Lưu lần nữa",
    failed: "Không tải được. Thử lại.",
    retry: "Thử lại",
  },
  en: {
    save: "Save",
    preparing: "Preparing…",
    tapAgain: "Tap Save again",
    failed: "Could not load file. Try again.",
    retry: "Try again",
  },
} as const;

export type FetchFileBlob = (file: DownloadFile) => Promise<Blob>;

export type SaveUiRefs = {
  saveBtn: HTMLButtonElement;
  messageEl: HTMLElement;
};

export type SaveController = {
  open(file: DownloadFile, lang: Lang, readyScreen: boolean): void;
  close(): void;
  setLang(lang: Lang): void;
  handleSaveClick(): void;
};

export function createSaveController(
  fetchBlob: FetchFileBlob,
  refs: SaveUiRefs,
): SaveController {
  let lang: Lang = "vi";
  let phase: SavePhase = "hidden";
  let target: DownloadFile | null = null;
  let prepared: File | null = null;
  let prepareGen = 0;
  let abort: AbortController | null = null;

  function strings() {
    return copy[lang];
  }

  function render() {
    const { saveBtn, messageEl } = refs;
    const s = strings();
    if (phase === "hidden") {
      saveBtn.hidden = true;
      saveBtn.disabled = true;
      messageEl.hidden = true;
      messageEl.textContent = "";
      return;
    }
    saveBtn.hidden = false;
    messageEl.hidden = phase !== "error";
    if (phase === "preparing") {
      saveBtn.disabled = true;
      saveBtn.textContent = s.preparing;
    } else if (phase === "ready") {
      saveBtn.disabled = false;
      saveBtn.textContent = s.save;
    } else if (phase === "tap-again") {
      saveBtn.disabled = false;
      saveBtn.textContent = s.tapAgain;
    } else if (phase === "error") {
      saveBtn.disabled = false;
      saveBtn.textContent = s.retry;
      messageEl.textContent = s.failed;
    }
  }

  function cancelPrepare() {
    prepareGen++;
    abort?.abort();
    abort = null;
    prepared = null;
  }

  async function runPrepare(file: DownloadFile, gen: number) {
    const controller = new AbortController();
    abort = controller;
    try {
      const blob = await fetchBlob(file);
      if (gen !== prepareGen || target?.id !== file.id) return;
      const type = blob.type || file.contentType;
      prepared = new File([blob], file.fileName, { type });
      phase = "ready";
      render();
    } catch (e) {
      if (gen !== prepareGen || target?.id !== file.id) return;
      if (controller.signal.aborted) return;
      prepared = null;
      phase = "error";
      render();
    } finally {
      if (abort === controller) abort = null;
    }
  }

  function startPrepare() {
    if (!target) return;
    cancelPrepare();
    const file = target;
    const gen = ++prepareGen;
    phase = "preparing";
    render();
    void runPrepare(file, gen);
  }

  function downloadFallback(file: File) {
    const objectUrl = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = objectUrl;
    a.download = file.name;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(objectUrl);
  }

  function shareSync(file: File) {
    const shareResult = navigator.share({ files: [file] });
    if (!shareResult || typeof shareResult.then !== "function") return;
    void shareResult.catch((err: unknown) => {
      if (isAbortError(err)) return;
      if (isNotAllowedError(err)) {
        phase = "tap-again";
        render();
        return;
      }
      phase = "error";
      render();
    });
  }

  return {
    open(file, nextLang, readyScreen) {
      lang = nextLang;
      if (!readyScreen) {
        phase = "hidden";
        target = null;
        cancelPrepare();
        render();
        return;
      }
      target = file;
      startPrepare();
    },
    close() {
      target = null;
      phase = "hidden";
      cancelPrepare();
      render();
    },
    setLang(nextLang) {
      lang = nextLang;
      if (phase !== "hidden") render();
    },
    handleSaveClick() {
      if (!target) return;
      if (phase === "error") {
        startPrepare();
        return;
      }
      if (phase === "preparing" || phase === "hidden") return;
      const file = prepared;
      if (!file) return;

      if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
        shareSync(file);
        return;
      }
      downloadFallback(file);
    },
  };
}

function isAbortError(err: unknown): boolean {
  return err instanceof DOMException && err.name === "AbortError";
}

function isNotAllowedError(err: unknown): boolean {
  return err instanceof DOMException && err.name === "NotAllowedError";
}