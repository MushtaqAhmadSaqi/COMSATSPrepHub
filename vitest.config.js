import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: ['tests/security/**/*.test.{js,jsx,mjs}', 'tests/ui-foundation.test.jsx', 'tests/ui-navigation.test.jsx', 'tests/ui-home.test.jsx', 'tests/ui-papers.test.jsx', 'tests/ui-quiz.test.jsx', 'tests/ui-gpa.test.jsx', 'tests/ui-study.test.jsx', 'tests/ui-perf.test.jsx'],
    globals: false
  }
});
