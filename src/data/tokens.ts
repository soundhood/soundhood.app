// A colour from the copied tokens, for the few places CSS cannot reach: the browser's own bar
// (theme-color) and the link picture (og.png).
import tokens from "../design/tokens.css?raw";

export function token(name: string): string {
  const hit = new RegExp(`${name}\\s*:\\s*([^;]+);`).exec(tokens);
  if (!hit) throw new Error(`no token ${name} in src/design/tokens.css`);
  return hit[1].trim();
}
