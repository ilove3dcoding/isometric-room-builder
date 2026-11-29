export type FurnitureCategory = "furniture" | "decor";

/**
 * floor   — stands on the floor, collides with other floor items
 * flat    — lies on the floor (rug), other items can stand on it
 * wall    — hangs on a wall, slides along it, no rotation
 * surface — sits on furniture (table top); no collisions yet
 */
export type Placement = "floor" | "flat" | "wall" | "surface";

export interface FurnitureDef {
  id: string;
  label: string;
  category: FurnitureCategory;
  placement: Placement;
  /** Path to the .glb relative to the public dir */
  model: string;
  /** Path to the gallery thumbnail relative to the public dir */
  thumbnail?: string;
  /**
   * Default color per mesh (part) name.
   * NB: GLTFLoader sanitizes node names — dots are stripped ("soil.001" -> "soil001").
   */
  colors?: Record<string, string>;
  /** Mesh whose XZ bounding box defines the fake contact shadow */
  shadowMesh?: string;
  /** Not offered in the gallery (e.g. model is being reworked) */
  hidden?: boolean;
}

export const DEFAULT_COLOR = "#D2691E";
export const DEFAULT_LEGS_COLOR = "#8b4513";

const model = (name: string) => `furniture/models/${name}.glb`;

export const catalog: FurnitureDef[] = [
  {
    id: "armchair",
    label: "Armchair",
    category: "furniture",
    placement: "floor",
    model: model("armchair"),
    thumbnail: "furniture/gallery/armchair.jpg",
    colors: { armchair_legs: DEFAULT_LEGS_COLOR },
    shadowMesh: "armchair_base",
  },
  {
    id: "bed",
    label: "Bed",
    category: "furniture",
    placement: "floor",
    model: model("bed"),
    colors: {
      sheet: "#ffffff",
      bed: "#D2691E",
      base: "#f5deb3",
      pillow: "#ffffff",
      legs: DEFAULT_LEGS_COLOR,
    },
    shadowMesh: "bed",
  },
  {
    id: "book",
    label: "Book",
    category: "decor",
    placement: "surface",
    model: model("book"),
    colors: { paper: "#fff" },
  },
  {
    id: "chair",
    label: "Chair",
    category: "furniture",
    placement: "floor",
    model: model("chair"),
    colors: { chair_cushion: "#8b4513", chair_legs: DEFAULT_LEGS_COLOR },
  },
  {
    id: "clock",
    label: "Clock",
    category: "decor",
    placement: "wall",
    model: model("clock"),
    colors: { Circle: "#fff", clockface: "#fff" },
  },
  {
    id: "coffee_table",
    label: "Coffee table",
    category: "furniture",
    placement: "floor",
    model: model("coffee_table"),
  },
  {
    id: "commode",
    label: "Commode",
    category: "furniture",
    placement: "floor",
    model: model("commode"),
    colors: {
      commode_legs: DEFAULT_LEGS_COLOR,
      commode_open: "#f5deb3",
      commode_drawer1: "#fff",
      commode_drawer2: "#fff",
    },
    shadowMesh: "commode_base",
  },
  {
    id: "lamp",
    label: "Lamp",
    category: "furniture",
    placement: "floor",
    model: model("lamp"),
    colors: { lamp_light: "#fff" },
  },
  {
    // Model moved to _archive until it is optimized (37.8k tris)
    id: "orchid",
    label: "Orchid",
    category: "decor",
    placement: "surface",
    model: model("orchid"),
    colors: {
      soil001: "#402a23",
      stem: "#199401",
      flower: "#F075AA",
      flower001: "#F075AA",
      flower002: "#F075AA",
      flower003: "#F075AA",
      flower004: "#F075AA",
      flower005: "#F075AA",
      leaf001: "#199401",
      leaf002: "#199401",
    },
    hidden: true,
  },
  { id: "painting", label: "Painting", category: "decor", placement: "wall", model: model("painting") },
  { id: "photo_frame", label: "Photo frame", category: "decor", placement: "surface", model: model("photo_frame") },
  { id: "plant2", label: "Plant", category: "decor", placement: "surface", model: model("plant2") },
  { id: "rug", label: "Rug", category: "decor", placement: "flat", model: model("rug") },
  {
    id: "sofa",
    label: "Sofa",
    category: "furniture",
    placement: "floor",
    model: model("sofa"),
    colors: { sofa_legs: DEFAULT_LEGS_COLOR },
    shadowMesh: "sofa_base",
  },
  { id: "table_1", label: "Table 1", category: "furniture", placement: "floor", model: model("table_1") },
  { id: "table_2", label: "Table 2", category: "furniture", placement: "floor", model: model("table_2") },
  { id: "window", label: "Window", category: "decor", placement: "wall", model: model("window") },
  { id: "zzplant", label: "ZZ plant", category: "decor", placement: "surface", model: model("zzplant") },
];

const catalogById: Record<string, FurnitureDef> = Object.fromEntries(
  catalog.map((def) => [def.id, def])
);

export const getFurnitureDef = (id: string): FurnitureDef | undefined =>
  catalogById[id];
