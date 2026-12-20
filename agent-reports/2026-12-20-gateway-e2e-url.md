# Gateway E2E URL — verification report

**Tested commit:** `4c3a25ee14e535f864f558d8f3950aa6d0f3f593`

## Gateway E2E — 10-run loop

The 10-run loop was already executed on this commit. Each run exited 0. HEAD during the loop was `4c3a25ee14e535f864f558d8f3950aa6d0f3f593`.

```
run 1: pass
run 2: pass
run 3: pass
run 4: pass
run 5: pass
run 6: pass
run 7: pass
run 8: pass
run 9: pass
run 10: pass
```

## Commands

### 1. Gateway E2E 10-run loop

**Exit code:** 0 (each of 10 runs; recorded above, not re-executed)

**Raw output:** See loop section above.

### 2. `git ls-remote --heads origin`

**Exit code:** 0

**Raw output:**

```
4c3a25ee14e535f864f558d8f3950aa6d0f3f593	refs/heads/gateway-e2e-url
4c3a25ee14e535f864f558d8f3950aa6d0f3f593	refs/heads/gateway-e2e-url-gw
6eab33d2fdfcf24343ddc7fe90c3d27824f851f4	refs/heads/main
```

### 3. `gh run list --branch gateway-e2e-url --limit 3`

**Exit code:** 0

**Raw output:**

```
completed	success	Fix gateway e2e URL key race with toHaveURL waiter	checks	gateway-e2e-url	push	50588165323	10m41s	2026-12-20T05:52:59Z
```

### 4. `git status --short`

**Exit code:** 0

**Raw output:**

```
```

*(no output)*

## What I changed

`api-gateway/e2e/flow.spec.ts` now waits with `await expect(page).not.toHaveURL(/[?&]key=/)` after the POS and staff page roots are visible. The POS and staff-portal e2e suites had no instant `key=` URL check to change.