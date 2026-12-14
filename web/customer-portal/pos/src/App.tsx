import { useEffect, type ReactNode } from "react";
import type { Lang } from "./i18n";

export interface AppProps {
  /** Mặc định vi để main.tsx gọi <App /> được trước khi ráp flow. */
  lang?: Lang;
  children?: ReactNode;
}

/** Giai đoạn 6: đổi ngôn ngữ trên `<html>` và chặn menu bấm giữ. Chuyển màn ráp ở giai đoạn 7. */
export default function App({ lang = "vi", children = null }: AppProps) {
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    const blockContextMenu = (event: MouseEvent) => {
      event.preventDefault();
    };
    document.addEventListener("contextmenu", blockContextMenu);
    return () => document.removeEventListener("contextmenu", blockContextMenu);
  }, []);

  return children;
}