interface FurnitureData {
  name: string; // the glb model should have the same name as this
  defaultPosition?: [number, number, number];
  defaultColors?: {
    [index: string]: string;
  };
  shadowMeshName?: string;
  shadowPosition?: { x: number; y: number; z: number };
  controls?: ["x"?, "y"?, "z"?]
}

export const defaultColor = "#D2691E";
export const defaultColorLegs = "#8b4513";

export const defaultFurnitureData: FurnitureData[] = [
  {
    name: "armchair",
    defaultColors: {
      armchair_legs: defaultColorLegs,
    },
    shadowMeshName: "armchair_base",
    shadowPosition: { x: -0.1, y: 0.175, z: -0.09 },
    controls: ["x", "y"]
  },
  {
    name: "bed",
    defaultColors: {
      sheet: "#ffffff",
      bed: "#D2691E",
      base: "#f5deb3",
      pillow: "#ffffff",
      legs: defaultColorLegs,
    },
    shadowMeshName: "bed",
  },
  {
    name: "book",
    defaultColors: {
      paper: "#fff",
    },
  },
  {
    name: "chair",
    defaultColors: {
      chair_cushion: "#8b4513",
      chair_legs: defaultColorLegs,
    },
  },
  {
    name: "clock",
    defaultColors: {
      Circle: "#fff",
      clockface: "#fff",
    },
  },
  {
    name: "coffee_table",
  },
  {
    name: "commode",
    defaultColors: {
      commode_legs: defaultColorLegs,
      commode_open: "#f5deb3",
      commode_drawer1: "#fff",
      commode_drawer2: "#fff",
    },
    shadowMeshName: "commode_base",
    shadowPosition: { x: 0.0, y: 0.175, z: -0.03 }
  },
  {
    name: "lamp",
    defaultColors: {
      lamp_light: "#fff",
    },
  },
  {
    name: "orchid",
    defaultColors: {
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
  },
  {
    name: "painting",
  },
  {
    name: "photoframe",
  },
  {
    name: "plant2",
  },
  {
    name: "room",
  },
  {
    name: "rug",
  },
  {
    name: "sofa",
    defaultColors: {
      sofa_legs: defaultColorLegs,
    },
    shadowMeshName: "sofa_base",
  },
  {
    name: "table_1",
  },
  {
    name: "table_2",
  },
  {
    name: "window",
  },
  {
    name: "zzplant",
  },
];
