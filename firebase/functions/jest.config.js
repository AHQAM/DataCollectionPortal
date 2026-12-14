module.exports = {
  preset: "ts-jest",
  testEnvironment: "node",
  testMatch: ["**/__tests__/**/*.test.ts"],
  moduleFileExtensions: ["ts", "js", "json", "node"],
  transform: {
    "^.+\\.[tj]sx?$": ["ts-jest", { diagnostics: { ignoreCodes: [151002] } }],
  },
  transformIgnorePatterns: ["/node_modules/(?!(jose)/)"],
  testPathIgnorePatterns: [
    "firestore\\.rules\\.test\\.ts",
    "storage\\.rules\\.test\\.ts",
  ],
};
