// react-test-renderer 19 prints a deprecation notice on every render; keep test output readable.
const original = console.error;
console.error = (...args: unknown[]) => {
  if (typeof args[0] === "string" && args[0].includes("react-test-renderer is deprecated")) return;
  original(...args);
};
