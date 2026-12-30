import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Whole journeys are played in here, often beside the tests in Rust. Nobody has to hurry for that.
    testTimeout: 30_000,
    include: ['tests/unit/**/*.test.{ts,tsx}'],
    environment: 'node',
  },
});
