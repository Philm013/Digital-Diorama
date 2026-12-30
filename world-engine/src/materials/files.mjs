/** Where a material's pictures are: `<id>` its colour, `<id>.maps` its relief and the rest, `<id>.thumb` a small lit one. */
export const fileOf = (name) => new URL(`./files/${name}.webp`, import.meta.url).href;
