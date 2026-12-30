// @vitest-environment node
import { server } from "../mocks/server";

describe("initMocks (node)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("window が無い環境では server.listen を呼ぶ", async () => {
    const listen = vi.spyOn(server, "listen").mockImplementation(() => {});

    await import("../mocks");

    await vi.waitFor(() => expect(listen).toHaveBeenCalledTimes(1));
  });
});
