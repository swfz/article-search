import { handlers } from "../mocks/handler";

const { setupWorker, start } = vi.hoisted(() => {
  const start = vi.fn();
  return { start, setupWorker: vi.fn(() => ({ start })) };
});
// setupWorker throws outside a real browser, so replace it under jsdom
vi.mock("msw/browser", () => ({ setupWorker }));

describe("initMocks (browser)", () => {
  it("window がある環境では handlers を渡した worker を start する", async () => {
    await import("../mocks");

    await vi.waitFor(() => expect(start).toHaveBeenCalledTimes(1));
    expect(setupWorker).toHaveBeenCalledWith(...handlers);
  });
});
