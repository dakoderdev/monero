import js from '@eslint/js';
import globals from 'globals';

// Lo que cada script deja a la vista de los demás (el orden está en borrador/index.html)
const compartido = Object.fromEntries(
  [
    'Calendario', // calendario.js
    'Leer', // leer.js
    'table',
    'xlsx',
    'pdf',
    'money',
    'movements',
    'tarjeta',
    'movimientosTarjeta', // extracto.js
    'DOT',
    'ponerTotal',
    'dots',
    'braille',
    'luzEn',
    'grano',
    'NUCLEO',
    'ALCANCE',
    'RITMO',
    'MINIMO', // importe.js
    'barras', // trama.js
    'portada', // portada.js
    'Cuaderno', // cuaderno.js
    'pdfjsLib', // vendor/pdfjs, cargado a pedido
  ].map((name) => [name, 'readonly']),
);

export default [
  { ignores: ['node_modules/', 'borrador/vendor/'] },
  js.configs.recommended,
  {
    // Los scripts de la app: se cargan con <script> en borrador/index.html
    files: ['borrador/**/*.js'],
    languageOptions: {
      sourceType: 'script',
      globals: { ...globals.browser, ...compartido, module: 'readonly', require: 'readonly' },
    },
    rules: {
      // Lo de arriba de todo se comparte entre scripts: solo se revisa lo local
      'no-unused-vars': ['error', { vars: 'local' }],
      'no-redeclare': ['error', { builtinGlobals: false }],
    },
  },
  {
    // Pruebas y herramientas que corren con Node
    files: ['**/*.cjs'],
    languageOptions: { sourceType: 'commonjs', globals: { ...globals.node } },
  },
  {
    // La tabla de frases deja huecos a propósito: [rubro, importe, , marca]
    files: ['borrador/leer.prueba.cjs'],
    rules: { 'no-sparse-arrays': 'off' },
  },
];
