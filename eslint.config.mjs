import coreWebVitals from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

// eslint-config-next 16 ships flat configs directly. Routing them through
// FlatCompat instead throws on a circular reference in the react plugin.
const eslintConfig = [
  ...coreWebVitals,
  ...typescript,
  { ignores: [".next/**", "node_modules/**", "scripts/**"] },
];

export default eslintConfig;
