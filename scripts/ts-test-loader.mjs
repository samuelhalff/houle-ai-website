/**
 * Node module hooks that let `node --test` run the TypeScript unit tests
 * (src/lib/*.test.ts, src/components/*.test.tsx) on Node 20, which cannot
 * strip types. Uses the TypeScript compiler already in devDependencies:
 * transpile only, no type check (`npm run typecheck` does that).
 *
 * Also resolves the "@/" path alias (tsconfig paths) and extensionless
 * relative imports, like the Next.js bundler does.
 *
 * Registered by scripts/ts-test-register.mjs:
 *   node --import ./scripts/ts-test-register.mjs --test src/lib/x.test.ts
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const EXTENSIONS = [".ts", ".tsx", ".js", ".mjs", ".json"];

function findFile(base) {
  if (existsSync(base) && statSync(base).isFile()) return base;
  for (const ext of EXTENSIONS) {
    if (existsSync(base + ext)) return base + ext;
  }
  for (const ext of EXTENSIONS) {
    const index = path.join(base, `index${ext}`);
    if (existsSync(index)) return index;
  }
  return null;
}

export async function resolve(specifier, context, nextResolve) {
  let base = null;
  if (specifier.startsWith("@/")) {
    base = path.join(ROOT, specifier.slice(2));
  } else if (
    (specifier.startsWith("./") || specifier.startsWith("../")) &&
    context.parentURL?.startsWith("file:")
  ) {
    const parent = fileURLToPath(context.parentURL);
    if (/\.(tsx?)$/.test(parent)) base = path.resolve(path.dirname(parent), specifier);
  }
  if (base) {
    const file = findFile(base);
    if (file) return { url: pathToFileURL(file).href, shortCircuit: true };
  }
  try {
    return await nextResolve(specifier, context);
  } catch (error) {
    // Package subpaths without an "exports" map (next/link, next/navigation…)
    // are resolved by the bundler with their ".js" file; do the same here.
    if (/^(@[^/]+\/)?[^./][^/]*\/[^.]+$/.test(specifier)) {
      try {
        return await nextResolve(`${specifier}.js`, context);
      } catch {}
    }
    throw error;
  }
}

export async function load(url, context, nextLoad) {
  if (url.startsWith("file:") && /\.(tsx?)$/.test(url)) {
    const filename = fileURLToPath(url);
    const source = readFileSync(filename, "utf8");
    const { outputText } = ts.transpileModule(source, {
      fileName: filename,
      compilerOptions: {
        module: ts.ModuleKind.ESNext,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
        esModuleInterop: true,
        verbatimModuleSyntax: false,
        isolatedModules: true,
      },
    });
    return { format: "module", source: outputText, shortCircuit: true };
  }
  if (url.startsWith("file:") && url.endsWith(".json") && context.importAttributes?.type !== "json") {
    const source = readFileSync(fileURLToPath(url), "utf8");
    return { format: "module", source: `export default ${source};`, shortCircuit: true };
  }
  return nextLoad(url, context);
}
