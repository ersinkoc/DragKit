import reactHooks from 'eslint-plugin-react-hooks'
import { oxogConfig } from './eslint.base.mjs'

export default [
  // Browser globals: sensors, drag and drop managers and the adapters work on the DOM.
  ...oxogConfig({ browser: true }),
  {
    // The classic hooks rules (rules-of-hooks, exhaustive-deps) for the React adapter
    files: [
      'src/adapters/react/**/*.{ts,tsx}',
      'tests/react/**/*.{ts,tsx}',
      'tests/regression/react.test.tsx',
    ],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
    },
  },
]
