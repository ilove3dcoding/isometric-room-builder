import { INTERIOR } from "./palette";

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
  /**
   * baked — Blender light bake × color (default)
   * unlit — flat color, no bake: lamp shades that glow, photo placeholders
   * glass — transparent tinted glass, no bake
   * thin — baked, rendered from both sides (petals, leaves: single-sided planes)
   */
  material?: PartMaterial;
  /** The part is a light source: warm pool around it, scaled by the part's brightness */
  light?: { intensity: number; radius: number };
}

export type PartMaterial = "baked" | "unlit" | "glass" | "thin";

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
  /** Mesh whose XZ bounding box defines the soft shadow patch (default: the whole footprint) */
  shadowMesh?: string;
  /** Surface items can be placed on top of it (top = bounding box max Y) */
  support?: boolean;
  /** Window: a stylized glass pane is generated inside this frame mesh */
  glassFrame?: string;
  /** Painting: an artwork canvas is generated inside this frame mesh, frame adapts to the image */
  artworkFrame?: string;
  /** Photo frame: this mesh shows an uploaded photo or a preset (item option "photo") */
  photoMesh?: string;
  /** Not offered in the gallery (e.g. model is being reworked) */
  hidden?: boolean;
}

export const DEFAULT_COLOR = "#D2691E";

/** Shared palette so the defaults look like one interior */
const C = INTERIOR;

const slot = (label: string, color: string, ...meshes: string[]): PartSlot => ({
  label,
  color,
  meshes,
});

const withMaterial = (part: PartSlot, material: PartMaterial): PartSlot => ({ ...part, material });

const model = (name: string) => `furniture/models/${name}.glb`;

export const catalog: FurnitureDef[] = [
  {
    id: "armchair",
    label: "Armchair",
    category: "furniture",
    placement: "floor",
    model: model("armchair"),
    slots: {
      frame: slot("Frame", C.mustard, "armchair_frame"),
      cushions: slot("Cushions", C.mustard, "armchair_cushions"),
      legs: slot("Legs", C.walnut, "armchair_legs"),
    },
    shadowMesh: "armchair_frame",
  },
  {
    id: "bed",
    label: "Bed",
    category: "furniture",
    placement: "floor",
    model: model("bed"),
    slots: {
      frame: slot("Frame", C.oak, "bed_frame"),
      mattress: slot("Mattress", C.cream, "bed_mattress"),
      blanket: slot("Blanket", C.dustyBlue, "bed_blanket"),
      pillow: slot("Pillow", C.white, "bed_pillow"),
      legs: slot("Legs", C.walnut, "bed_legs"),
    },
    shadowMesh: "bed_frame",
  },
  {
    id: "book",
    label: "Book",
    category: "decor",
    placement: "surface",
    // Books stack
    support: true,
    model: model("book"),
    slots: {
      cover: slot("Cover", C.terracotta, "book_cover"),
      pages: slot("Pages", C.white, "book_pages"),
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
      seat: slot("Seat", C.sage, "chair_seat"),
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
      rim: slot("Rim", C.charcoal, "clock_rim"),
      face: slot("Face", C.white, "clock_face"),
      // Hands stay separate meshes so they can be animated later
      hands: slot(
        "Hands & marks",
        C.charcoal,
        "clock_marks",
        "clock_hour_hand",
        "clock_minute_hand"
      ),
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
      top: withMaterial(slot("Glass", C.white, "coffee_table_top"), "glass"),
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
      body: slot("Body", C.sage, "commode_body"),
      // Drawers stay separate meshes so they can slide open later
      drawers: slot("Drawers", C.white, "commode_drawer_top", "commode_drawer_bottom"),
      shelf: slot("Shelf", C.oak, "commode_shelf"),
      handles: slot("Handles", C.brass, "commode_handles"),
      legs: slot("Legs", C.walnut, "commode_legs"),
    },
    shadowMesh: "commode_body",
  },
  {
    id: "lamp",
    label: "Lamp",
    category: "decor",
    // Desk lamp: on a table or commode, or on the floor when there is no free surface
    placement: "surface",
    model: model("lamp"),
    slots: {
      body: slot("Body", C.charcoal, "lamp_body"),
      bulb: {
        ...withMaterial(slot("Light", C.warmLight, "lamp_light"), "unlit"),
        light: { intensity: 0.9, radius: 1.1 },
      },
    },
  },
  {
    id: "orchid",
    label: "Orchid",
    category: "decor",
    placement: "surface",
    model: model("orchid"),
    slots: {
      pot: slot("Pot", C.white, "orchid_pot"),
      soil: slot("Soil", C.soil, "orchid_soil"),
      leaves: withMaterial(slot("Stem & leaves", C.leaf, "orchid_leaves"), "thin"),
      // Six instances of one shared mesh
      flowers: withMaterial(
        slot(
          "Flowers",
          C.pink,
          "orchid_flower_1",
          "orchid_flower_2",
          "orchid_flower_3",
          "orchid_flower_4",
          "orchid_flower_5",
          "orchid_flower_6"
        ),
        "thin"
      ),
    },
  },
  {
    id: "painting",
    label: "Painting",
    category: "decor",
    placement: "wall",
    model: model("painting"),
    artworkFrame: "painting_frame",
    slots: { frame: slot("Frame", C.brass, "painting_frame") },
  },
  {
    id: "photo_frame",
    label: "Photo frame",
    category: "decor",
    placement: "surface",
    model: model("photo_frame"),
    photoMesh: "photo_frame_photo",
    slots: {
      frame: slot("Frame", C.charcoal, "photo_frame_frame"),
      // Plain color when the frame has no photo ("Blank")
      photo: withMaterial(slot("Photo", C.cream, "photo_frame_photo"), "unlit"),
    },
  },
  {
    id: "plant2",
    label: "Plant",
    category: "decor",
    placement: "surface",
    model: model("plant2"),
    slots: {
      pot: slot("Pot", C.terracotta, "plant2_pot"),
      soil: slot("Soil", C.soil, "plant2_soil"),
      leaves: withMaterial(slot("Leaves", C.leaf, "plant2_leaves"), "thin"),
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
      frame: slot("Frame", C.sage, "sofa_frame"),
      cushions: slot("Cushions", C.sage, "sofa_cushions"),
      legs: slot("Legs", C.walnut, "sofa_legs"),
    },
    shadowMesh: "sofa_frame",
  },
  {
    id: "table_1",
    label: "Desk",
    category: "furniture",
    placement: "floor",
    support: true,
    model: model("table_1"),
    slots: { table: slot("Desk", C.oak, "table_1_top") },
  },
  {
    id: "table_2",
    label: "Desk with drawers",
    category: "furniture",
    placement: "floor",
    support: true,
    model: model("table_2"),
    slots: {
      table: slot("Desk", C.oak, "table_2_top"),
      drawers: slot("Drawers", C.white, "table_2_drawers"),
      handles: slot("Handles", C.brass, "table_2_handles"),
    },
  },
  {
    id: "window",
    label: "Window",
    category: "decor",
    placement: "wall",
    model: model("window"),
    glassFrame: "window_frame_main",
    slots: { frame: slot("Frame", C.white, "window_frame_main", "window_frame_trim") },
  },
  {
    id: "zzplant",
    label: "ZZ plant",
    category: "decor",
    placement: "surface",
    model: model("zzplant"),
    slots: {
      pot: slot("Pot", C.white, "zzplant_pot"),
      soil: slot("Soil", C.soil, "zzplant_soil"),
      // Four instances of one shared mesh
      leaves: slot(
        "Leaves",
        C.darkLeaf,
        "zzplant_leaf1",
        "zzplant_leaf2",
        "zzplant_leaf3",
        "zzplant_leaf4"
      ),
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

export const slotMaterial = (def: FurnitureDef, slotId: string): PartMaterial =>
  def.slots?.[slotId]?.material ?? "baked";
