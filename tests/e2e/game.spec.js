import { test, expect } from "@playwright/test";

// Helpers -----------------------------------------------------------------

const sq = (page, name) => page.locator(`.square[data-square='${name}']`);
const pieceAt = (page, name) => sq(page, name).locator("img.piece");

/** Wait until the engine has replied and White is on move again. */
async function waitForBlackReply(page) {
  await expect(page.locator("#status")).toHaveText(
    /Your turn|You are in check/,
    {
      timeout: 15000,
    }
  );
}

async function clickMove(page, from, to) {
  await sq(page, from).click();
  await sq(page, to).click();
}

/**
 * Drag from one square to another with real pointer events.
 * Playwright's `dragTo` only emits mouse events, which a pointer-based drag
 * handler never sees -- this presses, moves past the drag threshold, and
 * releases over the target square.
 */
async function dragSquare(page, from, to) {
  const a = await sq(page, from).boundingBox();
  const b = await sq(page, to).boundingBox();
  const mid = (box) => ({
    x: box.x + box.width / 2,
    y: box.y + box.height / 2,
  });
  const start = mid(a);
  const end = mid(b);

  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 12, start.y - 12, { steps: 3 });
  await page.mouse.move(end.x, end.y, { steps: 10 });
  await page.mouse.up();
}

/** Load the app on a known starting position (clears saved games). */
async function openFresh(page) {
  await page.goto("/");
  await page.evaluate(() => window.ChessApp.newGameToStart());
  await page.evaluate(() =>
    window.ChessApp.renderBoard(document.getElementById("board"))
  );
}

/**
 * On phone viewports the rail is a closed drawer, so its controls are off
 * screen until #menuBtn is tapped. Desktop keeps the rail inline.
 */
async function openDrawerIfMobile(page) {
  const viewport = page.viewportSize();
  if (viewport && viewport.width <= 959) {
    await page.click("#menuBtn");
  }
}

/**
 * Tab into the board's roving tab stop. On phone the Menu button sits first
 * in the tab order; on desktop it is hidden.
 */
async function tabToBoard(page) {
  await page.keyboard.press("Tab");
  const viewport = page.viewportSize();
  if (viewport && viewport.width <= 959) {
    await page.keyboard.press("Tab");
  }
}

async function closeDrawerIfMobile(page) {
  const viewport = page.viewportSize();
  if (
    viewport &&
    viewport.width <= 959 &&
    (await page
      .locator("#sideRail")
      .evaluate((el) => el.classList.contains("open")))
  ) {
    await page.keyboard.press("Escape");
  }
}

// Tests -------------------------------------------------------------------

test.describe("drag and drop", () => {
  test("legal drag moves the piece", async ({ page }) => {
    await openFresh(page);
    await expect(pieceAt(page, "e2")).toHaveAttribute("src", /\/wP\.svg$/);
    await dragSquare(page, "e2", "e4");
    await expect(pieceAt(page, "e4")).toHaveAttribute("src", /\/wP\.svg$/);
    await expect(pieceAt(page, "e2")).toHaveCount(0);
  });

  test("illegal drag snaps back", async ({ page }) => {
    await openFresh(page);
    // e2 -> e5 is not a legal pawn move.
    await dragSquare(page, "e2", "e5");
    await expect(pieceAt(page, "e2")).toHaveAttribute("src", /\/wP\.svg$/);
    await expect(pieceAt(page, "e5")).toHaveCount(0);
    // Selection is cleared and the turn must not have passed.
    expect(
      await page.evaluate(() => window.ChessApp.state.selected)
    ).toBeNull();
    await expect(page.locator("#status")).toHaveText("Your turn");
  });
});

test.describe("persistence", () => {
  test("undo restores the previous FEN", async ({ page }) => {
    await openFresh(page);
    const startFen = await page.evaluate(() =>
      window.ChessApp.state.game.fen()
    );

    await clickMove(page, "e2", "e4");
    await waitForBlackReply(page);

    await openDrawerIfMobile(page);
    await page.locator("#undoBtn").click();
    const afterUndo = await page.evaluate(() =>
      window.ChessApp.state.game.fen()
    );
    expect(afterUndo).toBe(startFen);
    await expect(pieceAt(page, "e2")).toHaveAttribute("src", /\/wP\.svg$/);
    await expect(page.locator("#status")).toHaveText("Your turn");
  });

  test("sound preference persists across reload", async ({ page }) => {
    await openFresh(page);
    await openDrawerIfMobile(page);
    const btn = page.locator("#soundToggleBtn");
    await expect(btn).toHaveText("Sound: On");
    await btn.click();
    await expect(btn).toHaveText("Sound: Off");
    expect(await page.evaluate(() => localStorage.getItem("chess-sound"))).toBe(
      "off"
    );

    await page.reload();
    await expect(page.locator("#soundToggleBtn")).toHaveText("Sound: Off");
  });

  test("difficulty persists across reload", async ({ page }) => {
    await openFresh(page);
    await page.locator("#depthSelect").selectOption("1");
    expect(
      await page.evaluate(() => localStorage.getItem("chess-difficulty"))
    ).toBe("1");

    await page.reload();
    await expect(page.locator("#depthSelect")).toHaveValue("1");
  });
});

test.describe("promotion", () => {
  test("promotion modal opens and promotes to a queen", async ({ page }) => {
    // White promotes on rank 8: pawn on a7, a8 empty, both kings out of the
    // way. a7-a8 is a legal move and must ask which piece to promote to.
    await page.addInitScript(() => {
      localStorage.setItem("chess-fen", "7k/P7/8/8/8/8/8/7K w - - 0 1");
    });

    await page.goto("/");
    await expect(pieceAt(page, "a7")).toHaveAttribute("src", /\/wP\.svg$/);

    await clickMove(page, "a7", "a8");
    const modal = page.locator("#promoModal");
    await expect(modal).toHaveClass(/active/);

    const choices = page.locator(".promo-choice");
    await expect(choices).toHaveCount(4);

    await choices.first().click();
    await expect(modal).not.toHaveClass(/active/);
    await expect(pieceAt(page, "a8")).toHaveAttribute("src", /\/wQ\.svg$/);
  });

  test("dialog traps focus and Escape cancels the move", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("chess-fen", "7k/P7/8/8/8/8/8/7K w - - 0 1");
    });
    await page.goto("/");
    await clickMove(page, "a7", "a8");

    const modal = page.locator("#promoModal");
    await expect(modal).toHaveClass(/active/);
    const choices = page.locator(".promo-choice");
    await expect(choices.first()).toBeFocused();

    // Tab past the last choice wraps back to the first.
    for (let i = 0; i < 4; i++) await page.keyboard.press("Tab");
    await expect(choices.first()).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(modal).not.toHaveClass(/active/);
    expect(
      await page.evaluate(() => window.ChessApp.state.pendingPromotion)
    ).toBeNull();
    // The pawn never left a7, and focus went back to the board.
    await expect(pieceAt(page, "a7")).toHaveAttribute("src", /\/wP\.svg$/);
    await expect(sq(page, "a8")).toBeFocused();
  });
});

test.describe("engine worker", () => {
  test("AI replies within the budget and moves a black piece", async ({
    page,
  }) => {
    await openFresh(page);
    const ready = await page.evaluate(() => window.ChessApp.aiWorkerReady());
    expect(ready).toBe(true);

    await clickMove(page, "e2", "e4");
    await waitForBlackReply(page);

    const fen = await page.evaluate(() => window.ChessApp.state.game.fen());
    // White ply played, black replied, full move counter advanced to 2.
    expect(fen.split(" ")[1]).toBe("w");
    expect(fen.split(" ")[5]).toBe("2");
  });

  test("new game cancels an in-flight search", async ({ page }) => {
    await openFresh(page);
    await openDrawerIfMobile(page);
    await page.locator("#depthSelect").selectOption("3");
    await closeDrawerIfMobile(page);
    await clickMove(page, "e2", "e4");
    await openDrawerIfMobile(page);
    await page.locator("#newGameBtn").click();
    await expect(page.locator("#status")).toHaveText("Your turn");
    await expect(pieceAt(page, "e2")).toHaveAttribute("src", /\/wP\.svg$/);
  });
});

test.describe("board polish", () => {
  test("flip reverses the rendered order", async ({ page }) => {
    await openFresh(page);
    const firstBefore = await page
      .locator("#board .square")
      .first()
      .getAttribute("data-square");
    await openDrawerIfMobile(page);
    await page.locator("#flipBtn").click();
    const firstAfter = await page
      .locator("#board .square")
      .first()
      .getAttribute("data-square");
    expect(firstBefore).toBe("a8");
    expect(firstAfter).toBe("h1");
    // The visual flip must also move the pieces, not just the square names.
    await expect(pieceAt(page, "h1")).toHaveAttribute("src", /\/wR\.svg$/);
    await openDrawerIfMobile(page);
    await page.locator("#flipBtn").click();
  });

  test("every piece image actually loads", async ({ page }) => {
    // Guards the asset path: a wrong filename still yields an <img> with the
    // expected src, so assert the bitmap decoded (naturalWidth > 0).
    await openFresh(page);
    const broken = await page.evaluate(() =>
      Array.from(document.querySelectorAll("img.piece"))
        .filter((img) => !img.complete || img.naturalWidth === 0)
        .map((img) => img.getAttribute("src"))
    );
    expect(broken).toEqual([]);
    await expect(page.locator("#board img.piece")).toHaveCount(32);
  });
});

test.describe("accessibility", () => {
  test("board exposes one ARIA grid row per rank and one tab stop", async ({
    page,
  }) => {
    await openFresh(page);
    await expect(page.locator("#board")).toHaveAttribute("role", "grid");
    await expect(page.locator("#board [role='row']")).toHaveCount(8);
    await expect(page.locator("#board [role='gridcell']")).toHaveCount(64);
    await expect(page.locator("#board [tabindex='0']")).toHaveCount(1);
    await expect(sq(page, "e4")).toHaveAttribute("aria-label", "e4, empty");
    await expect(sq(page, "e2")).toHaveAttribute(
      "aria-label",
      "e2, white pawn"
    );
  });

  test("flipping the board updates orientation label and grid indices", async ({
    page,
  }) => {
    await openFresh(page);
    await expect(page.locator("#board")).toHaveAttribute(
      "aria-label",
      "Chess board, white at the bottom"
    );
    await expect(sq(page, "a8")).toHaveAttribute("aria-rowindex", "1");
    await expect(sq(page, "a8")).toHaveAttribute("aria-colindex", "1");

    await openDrawerIfMobile(page);
    await page.locator("#flipBtn").click();

    await expect(page.locator("#board")).toHaveAttribute(
      "aria-label",
      "Chess board, black at the bottom"
    );
    // Flipped: h1 is now the top-left cell, so DOM indices move with the view.
    await expect(sq(page, "h1")).toHaveAttribute("aria-rowindex", "1");
    await expect(sq(page, "h1")).toHaveAttribute("aria-colindex", "1");
    await expect(sq(page, "a8")).toHaveAttribute("aria-rowindex", "8");
    await expect(sq(page, "a8")).toHaveAttribute("aria-colindex", "8");
  });

  test("keyboard alone plays e2-e4 and Escape clears a selection", async ({
    page,
  }) => {
    await openFresh(page);
    await tabToBoard(page);
    await expect(sq(page, "e4")).toBeFocused();

    // Down the board to e2, pick the pawn up, then up to e4 and drop it.
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await expect(sq(page, "e2")).toBeFocused();
    await page.keyboard.press("Enter");
    expect(await page.evaluate(() => window.ChessApp.state.selected)).toBe(
      "e2"
    );

    // Escape drops the selection without moving anything.
    await page.keyboard.press("Escape");
    expect(
      await page.evaluate(() => window.ChessApp.state.selected)
    ).toBeNull();

    await page.keyboard.press("Enter");
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowUp");
    await expect(sq(page, "e4")).toBeFocused();
    await page.keyboard.press("Enter");

    await expect(pieceAt(page, "e4")).toHaveAttribute("src", /\/wP\.svg$/);
    await waitForBlackReply(page);
  });

  test("flip reverses arrow key direction", async ({ page }) => {
    await openFresh(page);
    await tabToBoard(page);
    await expect(sq(page, "e4")).toBeFocused();
    await openDrawerIfMobile(page);
    await page.locator("#flipBtn").click();
    await sq(page, "e4").focus();
    // Flipped, "down" on screen is up the board (toward rank 8).
    await page.keyboard.press("ArrowDown");
    await expect(sq(page, "e5")).toBeFocused();
  });

  test("prefers-reduced-motion skips the piece slide", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openFresh(page);
    await clickMove(page, "e2", "e4");
    await expect(pieceAt(page, "e4")).toHaveAttribute("src", /\/wP\.svg$/);
    // animateMove bails out early, so the piece is never given a transition.
    expect(
      await pieceAt(page, "e4").evaluate((el) => el.style.transition)
    ).toBe("");
  });

  test("status announces and the promotion dialog is a modal dialog", async ({
    page,
  }) => {
    await openFresh(page);
    await expect(page.locator("#status")).toHaveAttribute(
      "aria-live",
      "polite"
    );
    const modal = page.locator("#promoModal");
    await expect(modal).toHaveAttribute("role", "dialog");
    await expect(modal).toHaveAttribute("aria-modal", "true");
  });
});
