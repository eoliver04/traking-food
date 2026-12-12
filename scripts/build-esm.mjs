// Empaqueta el build ESM (dist-esm/) en un único módulo ES para Amplify.
//
// Por qué existe: NestJS 12 es ESM y el runtime de Node de Amplify desactiva
// require() de módulos ES. El build normal (CommonJS) arranca en local pero no
// allí. Aquí el código propio queda como ESM y las dependencias siguen externas.
//
// Excepción: @nestjs/throttler aún se publica en CommonJS y hace require() de
// @nestjs/common. Se incluye en el bundle y sus require('@nestjs/*') se
// convierten en imports ESM mediante un módulo puente.
import { build } from 'esbuild';

/** Paquetes CommonJS que hacen require() de paquetes ESM: se empaquetan. */
const BUNDLED_CJS_PACKAGES = ['@nestjs/throttler'];

const isBundled = (path) =>
  BUNDLED_CJS_PACKAGES.some((pkg) => path === pkg || path.startsWith(`${pkg}/`));

const requireEsmAsImport = {
  name: 'require-esm-as-import',
  setup(b) {
    // Solo especificadores de paquete (no rutas relativas ni absolutas).
    b.onResolve({ filter: /^[^./]/ }, (args) => {
      if (isBundled(args.path)) return undefined;
      if (args.kind === 'require-call' && args.path.startsWith('@nestjs/')) {
        return { path: args.path, namespace: 'esm-bridge' };
      }
      return { path: args.path, external: true };
    });
    b.onLoad({ filter: /.*/, namespace: 'esm-bridge' }, (args) => ({
      contents: `export * from ${JSON.stringify(args.path)};`,
      resolveDir: process.cwd(),
    }));
  },
};

await build({
  entryPoints: ['dist-esm/main.js'],
  outfile: 'dist-esm/server.mjs',
  bundle: true,
  format: 'esm',
  platform: 'node',
  target: 'node24',
  plugins: [requireEsmAsImport],
  // require() real para las dependencias CommonJS externas del código empaquetado.
  banner: {
    js: "import { createRequire as __createRequire } from 'node:module';\nconst require = __createRequire(import.meta.url);",
  },
  logLevel: 'info',
});
