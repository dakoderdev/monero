import js from '@eslint/js';
import globals from 'globals';
import { moneroPlugin } from './scripts/no-comments.mjs';

const globalsSharedBetweenScriptsBySourceFile = {
  'ajustes.js': ['Ajustes'],
  'calendario.js': ['Calendario'],
  'leer.js': ['Leer'],
  'extracto.js': ['table', 'xlsx', 'pdf', 'money', 'movements', 'tarjeta', 'movimientosTarjeta'],
  'importe.js': [
    'DOT',
    'ponerTotal',
    'dots',
    'cifraComun',
    'braille',
    'luzEn',
    'grano',
    'NUCLEO_NITIDO',
    'ALCANCE_DEL_RESPLANDOR',
    'SEGUNDOS_POR_RESPIRO',
    'LUZ_MINIMA_AL_RESPIRAR',
    'formatAmountAsTyped',
  ],
  'trama.js': ['barras', 'hoja'],
  'portada.js': ['portada'],
  'cuaderno.js': ['Cuaderno'],
  'vista-de-ajustes.js': ['anchoDeImporte', 'importeGrande', 'importeDePregunta', 'PASO_DE_LETRA'],
  'festejo.js': ['festejo', 'COMO_EMPEZAR', 'SUBIR_RESUMEN', 'ANOTAR_ALGO'],
  'vendor/pdfjs': ['pdfjsLib'],
};

const globalsSharedBetweenScripts = Object.fromEntries(
  Object.values(globalsSharedBetweenScriptsBySourceFile)
    .flat()
    .map((name) => [name, 'readonly']),
);

const testFiles = ['tests/**/*.prueba.cjs'];

export default [
  { ignores: ['node_modules/', 'vendor/', 'test-results/', 'playwright-report/'] },
  js.configs.recommended,
  {
    files: ['js/**/*.js'],
    languageOptions: {
      sourceType: 'script',
      globals: {
        ...globals.browser,
        ...globalsSharedBetweenScripts,
        module: 'readonly',
        require: 'readonly',
      },
    },
    rules: {
      'no-unused-vars': ['error', { vars: 'local' }],
      'no-redeclare': ['error', { builtinGlobals: false }],
    },
  },
  {
    files: ['scripts/**/*.mjs'],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    files: ['**/*.cjs'],
    languageOptions: { sourceType: 'commonjs', globals: { ...globals.node } },
  },
  {
    files: ['tests/navegador/**/*.cjs'],
    languageOptions: { globals: { ...globals.browser, Calendario: 'readonly' } },
  },
  {
    files: ['tests/leer.prueba.cjs'],
    rules: { 'no-sparse-arrays': 'off' },
  },
  {
    files: ['**/*.js', '**/*.cjs', '**/*.mjs'],
    plugins: { monero: moneroPlugin },
    rules: { 'monero/no-comments': 'error' },
  },
  {
    files: testFiles,
    rules: { 'monero/no-comments': ['error', { isTestFile: true }] },
  },
];
