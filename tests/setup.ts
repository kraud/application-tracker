import { afterEach } from "vitest";

// Component tests run in jsdom; unmount what they rendered between tests.
afterEach(async () => {
  if (typeof document === "undefined") return;
  const { cleanup } = await import("@testing-library/react");
  cleanup();
});
