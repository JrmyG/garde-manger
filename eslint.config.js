import vue from 'eslint-plugin-vue'
import { defineConfig, globalIgnores } from 'eslint/config'
import tseslint from 'typescript-eslint'

export default defineConfig([
  globalIgnores(['dist']),
  tseslint.configs.recommendedTypeChecked,
  vue.configs['flat/recommended'],
  {
    languageOptions: {
      parserOptions: { projectService: true, extraFileExtensions: ['.vue'] },
    },
  },
  {
    // Le plugin Vue lit le fichier, puis confie le TypeScript au bon analyseur.
    files: ['**/*.vue'],
    languageOptions: { parserOptions: { parser: tseslint.parser } },
  },
  {
    rules: {
      // Mise en forme : ces règles couperaient presque toutes les balises, sans éviter une seule erreur.
      'vue/max-attributes-per-line': 'off',
      'vue/singleline-html-element-content-newline': 'off',
      'vue/html-self-closing': 'off',
      // `_nom` : valeur écartée exprès.
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
  {
    // ESLint ne sait pas lire les types d'un composant Vue. `npm run typecheck` les vérifie déjà.
    // Les tests, eux, fabriquent exprès des données fausses.
    files: ['**/*.vue', 'src/main.ts', 'tests/**'],
    rules: {
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
    },
  },
  { files: ['tests/**'], rules: { '@typescript-eslint/no-explicit-any': 'off' } },
  {
    // Chaque écriture est couverte par `await tx.done`, qui échoue si l'une d'elles échoue.
    files: ['src/data/repository.ts'],
    rules: { '@typescript-eslint/no-floating-promises': 'off' },
  },
  {
    // Hors de tsconfig.json : pas de types à vérifier.
    files: ['**/*.{js,mjs}'],
    extends: [tseslint.configs.disableTypeChecked],
  },
])
