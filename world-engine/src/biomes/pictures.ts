/** The picture of a habitat, or of one of its other lands, drawn by the engine's tools/habitats.mjs: 384 × 240 pixels. */
export function habitatPicture(biome: string, land?: string | null) {
  const file = land ? `${biome}__${land}` : biome;
  return new URL(`./pictures/${file}.webp`, import.meta.url).href;
}
