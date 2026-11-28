export interface BedColors {
  sheet: string;
  bed: string;
  base: string;
  pillow: string;
  legs: string;
}

interface DebugObject {
  wallColor: string;
  floorColor: string;
  bedColor: string;
  bed: BedColors;
  sofa: string;
  armchair: string;
  legs: string;
  windowColor: string;
  light: string;
  frame: string;
  painting: string;
  clearColor: string;
}

export const debugObject: DebugObject = {
  wallColor: "#ee7cdd",
  floorColor: "#eec7fe",
  bedColor: "#ffff00",
  bed: {
    sheet: "#ffffff",
    bed: "#D2691E",
    base: "#f5deb3",
    pillow: "#ffffff",
    legs: "#8b4513",
  },
  sofa: "#dd9292",
  armchair: "#dd9292",
  legs: "#7b3d0a",
  windowColor: "#7b3d0a",
  light: "#7b3d0a",
  frame: "#7b3d0a",
  painting: "#7b3d0a",
  clearColor: "#201919",
};
