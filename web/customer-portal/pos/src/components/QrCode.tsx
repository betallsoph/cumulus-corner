import { useMemo } from "react";
import qrFactory from "qrcode-generator";
import { t, type Lang } from "../i18n";

export interface QrCodeProps {
  lang: Lang;
  payload: string;
  /** Mock server mode: overlay mockQr label. */
  showMockLabel: boolean;
}

export function QrCode({ lang, payload, showMockLabel }: QrCodeProps) {
  const svgMarkup = useMemo(() => {
    const qr = qrFactory(0, "M");
    qr.addData(payload);
    qr.make();
    return qr.createSvgTag({ cellSize: 4, margin: 2 });
  }, [payload]);

  return (
    <div className="pos-qr-wrap">
      <div dangerouslySetInnerHTML={{ __html: svgMarkup }} />
      {showMockLabel ? <p className="pos-qr-mock-label">{t(lang, "pay.mockQr")}</p> : null}
    </div>
  );
}