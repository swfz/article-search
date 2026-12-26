import type { NextApiRequest, NextApiResponse } from "next";
import handler from "../pages/api/hello";

describe("api/hello", () => {
  it("200 と固定の名前を返す", () => {
    const json = vi.fn();
    const status = vi.fn(() => ({ json }));

    handler({} as NextApiRequest, { status } as unknown as NextApiResponse);

    expect(status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith({ name: "John Doe" });
  });
});
