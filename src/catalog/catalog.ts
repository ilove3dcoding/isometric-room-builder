export type FurnitureCategory = "furniture" | "decor";

/**
 * floor   — stands on the floor, collides with other floor items
 * flat    — lies on the floor (rug), other items can stand on it
 * wall    — hangs on a wall, slides along it (and around the corner), no rotation
 * surface — sits on a support item (table, commode), moves together with it
 */
export type Placement = "floor" | "flat" | "wall" | "surface";

/**
 * A recolorable part of a model: one or more meshes sharing a color and a label.
 * Meshes not listed in any slot become their own slot (label = mesh name).
 * NB: GLTFLoader sanitizes node names — dots are stripped ("soil.001" -> "soil001").
 */
export interface PartSlot {
  label: string;
  color: string;
  meshes: readonly string[];
}

export interface FurnitureDef {
  id: string;
  label: string;
  category: FurnitureCategory;
  placement: Placement;
  /** Path to the .glb relative to the public dir */
  model: string;
  /** Override for the gallery thumbnail (default: furniture/gallery/<id>.png, see `npm run thumbnails`) */
  thumbnail?: string;
  /** Recolorable parts with their default colors, in inspector order */
  slots?: Record<string, PartSlot>;
  /** Mesh whose XZ bounding box defines the fake contact shadow */
  shadowMesh?: string;
  /** Surface items can be placed on top of it (top = bounding box max Y) */
  support?: boolean;
  /** Window: a stylized glass pane is generated inside this frame mesh */
  glassFrame?: string;
  /** Painting: an artwork canvas is generated inside this frame mesh, frame adapts to the image */
  artworkFrame?: string;
  /** Not offered in the gallery (e.g. model is being reworked) */
  hidden?: boolean;
}

export const DEFAULT_COLOR = "#D2691E";

/** Shared palette so the defaults look like one interior */
const C = {
  oak: "#c9955c",
  walnut: "#6b4a2f",
  white: "#f4f1ea",
  cream: "#e9dcc3",
  sage: "#8fa88a",
  mustard: "#d9a441",
  dustyBlue: "#9db4c0",
  terracotta: "#c7714d",
  charcoal: "#2f2f33",
  brass: "#c9a45c",
  leaf: "#5f8f4e",
  darkLeaf: "#3f6b3a",
  soil: "#4a3426",
  pink: "#f075aa",
  warmLight: "#fff1c1",
} as const;

const slot = (label: string, color: string, ...meshes: string[]): PartSlot => ({
  label,
  color,
  meshes,
});

const model = (name: string) => `furniture/models/${name}.glb`;

export const catalog: FurnitureDef[] = [
  {
    id: "armchair",
    label: "Armchair",
    category: "furniture",
    placement: "floor",
    model: model("armchair"),
    slots: {
      frame: slot("Frame", C.mustard, "armchair_base"),
      cushions: slot(
        "Cushions",
        C.mustard,
        "armchair_cusion",
        "armchair_cusion001",
        "armchair_cusion_btm"
      ),
      legs: slot("Legs", C.walnut, "armchair_legs"),
    },
    shadowMesh: "armchair_base",
  },
  {
    id: "bed",
    label: "Bed",
    category: "furniture",
    placement: "floor",
    model: model("bed"),
    slots: {
      frame: slot("Frame", C.oak, "bed"),
      mattress: slot("Mattress", C.cream, "base"),
      blanket: slot("Blanket", C.dustyBlue, "sheet"),
      pillow: slot("Pillow", C.white, "pillow"),
      legs: slot("Legs", C.walnut, "legs"),
    },
    shadowMesh: "bed",
  },
  {
    id: "book",
    label: "Book",
    category: "decor",
    placement: "surface",
    model: model("book"),
    slots: {
      cover: slot("Cover", C.terracotta, "cover"),
      pages: slot("Pages", C.white, "paper"),
    },
  },
  {
    id: "chair",
    label: "Chair",
    category: "furniture",
    placement: "floor",
    model: model("chair"),
    slots: {
      back: slot("Back", C.oak, "chair_back"),
      seat: slot("Seat", C.sage, "chair_cushion"),
      legs: slot("Legs", C.walnut, "chair_legs"),
    },
  },
  {
    id: "clock",
    label: "Clock",
    category: "decor",
    placement: "wall",
    model: model("clock"),
    slots: {
      rim: slot("Rim", C.charcoal, "frame002"),
      face: slot("Face", C.white, "Circle", "clockface"),
      hands: slot("Hands & marks", C.charcoal, "hours", "arrow_1", "arrow_2"),
    },
  },
  {
    id: "coffee_table",
    label: "Coffee table",
    category: "furniture",
    placement: "floor",
    support: true,
    model: model("coffee_table"),
    slots: {
      top: slot("Top", C.oak, "coffee_table"),
      legs: slot("Legs", C.walnut, "coffee_table_legs"),
    },
  },
  {
    id: "commode",
    label: "Commode",
    category: "furniture",
    placement: "floor",
    support: true,
    model: model("commode"),
    slots: {
      body: slot("Body", C.sage, "commode_base"),
      drawers: slot("Drawers", C.white, "commode_drawer1", "commode_drawer2"),
      shelf: slot("Shelf", C.oak, "commode_open"),
      handles: slot("Handles", C.brass, "commode_btn1002", "commode_btn2002"),
      legs: slot("Legs", C.walnut, "commode_legs"),
    },
    shadowMesh: "commode_base",
  },
  {
    id: "lamp",
    label: "Lamp",
    category: "furniture",
    placement: "floor",
    model: model("lamp"),
    slots: {
      body: slot("Body", C.charcoal, "lamp_stand", "lamp_head", "Cylinder"),
      bulb: slot("Bulb", C.warmLight, "lamp_light"),
    },
  },
  {
    // Model moved to _archive until it is optimized (37.8k tris)
    id: "orchid",
    label: "Orchid",
    category: "decor",
    placement: "surface",
    model: model("orchid"),
    slots: {
      pot: slot("Pot", C.white, "pot"),
      soil: slot("Soil", C.soil, "soil001"),
      leaves: slot("Stem & leaves", C.leaf, "stem", "leaf001", "leaf002"),
      flowers: slot(
        "Flowers",
        C.pink,
        "flower",
        "flower001",
        "flower002",
        "flower003",
        "flower004",
        "flower005"
      ),
    },
    hidden: true,
  },
  {
    id: "painting",
    label: "Painting",
    category: "decor",
    placement: "wall",
    model: model("painting"),
    artworkFrame: "frame001",
    slots: { frame: slot("Frame", C.brass, "frame001") },
  },
  {
    id: "photo_frame",
    label: "Photo frame",
    category: "decor",
    placement: "surface",
    model: model("photo_frame"),
    slots: {
      frame: slot("Frame", C.charcoal, "frame", "stand"),
      photo: slot("Photo", C.dustyBlue, "photo"),
    },
  },
  {
    id: "plant2",
    label: "Plant",
    category: "decor",
    placement: "surface",
    model: model("plant2"),
    slots: {
      pot: slot("Pot", C.terracotta, "plant_pot"),
      soil: slot("Soil", C.soil, "soil"),
      leaves: slot(
        "Leaves",
        C.leaf,
        "Plane002",
        "Plane003",
        "Plane004",
        "Plane005",
        "Plane006",
        "Plane007"
      ),
    },
  },
  {
    id: "rug",
    label: "Rug",
    category: "decor",
    placement: "flat",
    model: model("rug"),
    slots: { rug: slot("Rug", C.cream, "rug") },
  },
  {
    id: "sofa",
    label: "Sofa",
    category: "furniture",
    placement: "floor",
    model: model("sofa"),
    slots: {
      frame: slot("Frame", C.sage, "sofa_base"),
      cushions: slot(
        "Cushions",
        C.sage,
        "sofa_cusion",
        "sofa_cusion_1",
        "sofa_cusion_2",
        "sofa_cusion_btm"
      ),
      legs: slot("Legs", C.walnut, "sofa_legs"),
    },
    shadowMesh: "sofa_base",
  },
  {
    id: "table_1",
    label: "Desk",
    category: "furniture",
    placement: "floor",
    support: true,
    model: model("table_1"),
    slots: { table: slot("Desk", C.oak, "table") },
  },
  {
    id: "table_2",
    label: "Desk with drawers",
    category: "furniture",
    placement: "floor",
    support: true,
    model: model("table_2"),
    slots: {
      table: slot("Desk", C.oak, "table"),
      drawers: slot("Drawers", C.white, "drawer_1", "drawer_2"),
      handles: slot("Handles", C.brass, "commode_btn1", "commode_btn2"),
    },
  },
  {
    id: "window",
    label: "Window",
    category: "decor",
    placement: "wall",
    model: model("window"),
    glassFrame: "frame_main",
    slots: { frame: slot("Frame", C.white, "frame_main", "frame_external", "frame_inner") },
  },
  {
    id: "zzplant",
    label: "ZZ plant",
    category: "decor",
    placement: "surface",
    model: model("zzplant"),
    slots: {
      pot: slot("Pot", C.white, "plant_pot"),
      soil: slot("Soil", C.soil, "soil"),
      leaves: slot("Leaves", C.darkLeaf, "Cylinder003", "Cylinder004", "Cylinder005"),
    },
  },
];

const catalogById: Record<string, FurnitureDef> = Object.fromEntries(
  catalog.map((def) => [def.id, def])
);

export const getFurnitureDef = (id: string): FurnitureDef | undefined =>
  catalogById[id];

/** Thumbnail path relative to the public dir */
export const thumbnailOf = (def: FurnitureDef) =>
  def.thumbnail ?? `furniture/gallery/${def.id}.png`;

/** Slot a mesh belongs to (the mesh name itself when it is not listed in any slot) */
export const slotOfMesh = (def: FurnitureDef, meshName: string): string => {
  for (const [id, s] of Object.entries(def.slots ?? {})) {
    if (s.meshes.includes(meshName)) return id;
  }
  return meshName;
};

/** Slots present in a loaded model, declared slots first */
export const slotIdsFor = (def: FurnitureDef, meshNames: readonly string[]): string[] => {
  const ids = meshNames.map((name) => slotOfMesh(def, name));
  const declared = Object.keys(def.slots ?? {}).filter((id) => ids.includes(id));
  const rest = ids.filter((id) => !(def.slots && id in def.slots));
  return [...new Set([...declared, ...rest])];
};

export const slotLabel = (def: FurnitureDef, slotId: string) =>
  def.slots?.[slotId]?.label ?? slotId.replace(/_/g, " ");

export const slotDefaultColor = (def: FurnitureDef, slotId: string) =>
  def.slots?.[slotId]?.color ?? DEFAULT_COLOR;
