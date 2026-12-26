import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import type { AppProps } from "next/app";

const mocksLoaded = vi.hoisted(() => vi.fn());
vi.mock("../mocks", () => {
  mocksLoaded();
  return {};
});

// The mocking branch runs at module load, so re-import after switching the env
const importApp = async (mocking: string | undefined) => {
  vi.stubEnv("NEXT_PUBLIC_API_MOCKING", mocking);
  return (await import("../pages/_app")).default;
};

describe("_app", () => {
  beforeEach(() => {
    vi.resetModules();
    mocksLoaded.mockClear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("NEXT_PUBLIC_API_MOCKING が enabled のとき MSW を読み込みログを出す", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});

    await importApp("enabled");

    await vi.waitFor(() => expect(mocksLoaded).toHaveBeenCalledTimes(1));
    expect(info).toHaveBeenCalledTimes(1);
    expect(JSON.parse(info.mock.calls[0][0] as string)).toMatchObject({
      level: "info",
      msg: "msw enabled",
    });
  });

  it("NEXT_PUBLIC_API_MOCKING が未設定のとき MSW を読み込まない", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});

    await importApp(undefined);
    // Let a pending dynamic import settle before asserting it never happened
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(mocksLoaded).not.toHaveBeenCalled();
    expect(info).not.toHaveBeenCalled();
  });

  it("渡されたページを pageProps 付きで描画する", async () => {
    const App = await importApp(undefined);
    const Page = ({ title }: { title: string }) => <h1>{title}</h1>;
    const props = {
      Component: Page,
      pageProps: { title: "hello" },
    } as unknown as AppProps;

    render(<App {...props} />);

    expect(screen.getByRole("heading", { name: "hello" })).toBeInTheDocument();
  });
});
