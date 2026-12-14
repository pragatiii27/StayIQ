import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // react-three-fiber mutates three.js objects inside useFrame by design (no re-render per frame).
  // The React Compiler is not enabled in this project, so this rule only applies to compiler semantics.
  { files: ["src/components/three/**/*.tsx"], rules: { "react-hooks/immutability": "off" } },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
