/** Interior colors: catalog defaults and the inspector swatches come from one set */
export const INTERIOR = {
  // neutrals & woods
  white: "#f4f1ea",
  cream: "#e9dcc3",
  sand: "#d8c7a8",
  greige: "#b8ada0",
  stone: "#8e8a85",
  charcoal: "#2f2f33",
  oak: "#c9955c",
  brass: "#c9a45c",
  walnut: "#6b4a2f",
  soil: "#4a3426",
  // warm
  warmLight: "#fff1c1",
  butter: "#f2d57e",
  mustard: "#d9a441",
  apricot: "#e8a87c",
  terracotta: "#c7714d",
  rust: "#a4523a",
  blush: "#f2c4c4",
  pink: "#f075aa",
  fuchsia: "#ee7cdd",
  burgundy: "#7a2e3a",
  // cool
  lilac: "#eec7fe",
  lavender: "#b9a7d6",
  plum: "#6d4c7d",
  dustyBlue: "#9db4c0",
  denim: "#4f6d8a",
  navy: "#2c3e55",
  teal: "#3f7f7a",
  sage: "#8fa88a",
  leaf: "#5f8f4e",
  darkLeaf: "#3f6b3a",
} as const;

/** Inspector swatches, 3 rows of 10 in declaration order: neutrals, warm, cool */
export const SWATCHES: readonly string[] = Object.values(INTERIOR);
