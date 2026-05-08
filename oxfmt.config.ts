import { defineConfig } from 'oxfmt'

export default defineConfig({
  singleQuote: true,
  semi: false,
  sortPackageJson: false,
  ignorePatterns: ['dist/**', '**/CHANGELOG.md', '.monoweave/**'],
}) as ReturnType<typeof defineConfig>
