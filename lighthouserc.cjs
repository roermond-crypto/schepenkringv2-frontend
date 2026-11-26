const port = process.env.PLATFORM_BRAND === "schepenkring" ? 4316 : 4314;
module.exports = {
  ci: {
    collect: {
      startServerCommand: `npm run start -- --hostname 127.0.0.1 --port ${port}`,
      startServerReadyPattern: "Ready",
      url: [`http://127.0.0.1:${port}/nl`, `http://127.0.0.1:${port}/nl/auth`],
      numberOfRuns: 3,
      settings: process.env.LIGHTHOUSE_DESKTOP === "1" ? { preset: "desktop" } : {},
    },
    assert: { assertMatrix: [{ assertions: {
      "categories:performance": ["error", { minScore: 0.9, aggregationMethod: "median" }],
      "categories:accessibility": ["error", { minScore: 0.9, aggregationMethod: "median" }],
      "categories:best-practices": ["error", { minScore: 0.9, aggregationMethod: "median" }],
    } }, { matchingUrlPattern: "/nl$", assertions: {
      "categories:seo": ["error", { minScore: 0.9, aggregationMethod: "median" }],
    } }] },
    upload: { target: "filesystem", outputDir: ".lighthouseci/reports" },
  },
};
