/** An asset's picture, drawn by the engine's tools/assets.mjs: 192 pixels square, on nothing. */
export function thumbOf(id: string) {
  const file = id.replace(/\//g, '__');
  return new URL(`./thumbs/${file}.webp`, import.meta.url).href;
}
