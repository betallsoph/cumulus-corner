<script lang="ts">
  import qrFactory from "qrcode-generator";
  import { copy } from "../copy.ts";

  interface Props {
    payload: string;
  }

  let { payload }: Props = $props();

  /** Bank apps need a white edge of 4 squares around the code. */
  const EDGE = 4;

  const code = $derived.by(() => {
    const qr = qrFactory(0, "M");
    qr.addData(payload);
    qr.make();
    const size = qr.getModuleCount();
    let squares = "";
    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        if (qr.isDark(row, col)) squares += `M${col} ${row}h1v1h-1z`;
      }
    }
    return { squares, size: size + 2 * EDGE };
  });
</script>

<svg
  class="staff-qr"
  viewBox={`${-EDGE} ${-EDGE} ${code.size} ${code.size}`}
  role="img"
  aria-label={copy.transferQrLabel}
  shape-rendering="crispEdges"
  data-testid="transfer-qr"
>
  <path d={code.squares} />
</svg>
