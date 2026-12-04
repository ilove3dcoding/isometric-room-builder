import * as THREE from "three";
import { FC, useEffect } from "react";
import { useThree } from "@react-three/fiber";
import { clearSelection } from "../../store/interaction";
import { registerCapturer, ROOM_OBJECT_NAME } from "./roomSnapshot";

/** Long edge of the picture (px) */
const TARGET_SIZE = 2400;
/** Never render more than this many device pixels per CSS pixel */
const MAX_SCALE = 6;
/** Empty space around the room, share of its size */
const PADDING = 0.08;
const WATERMARK = "Isometric Room Builder";

/** Relative luminance (0..1) of an `rgb(r, g, b)` / `#rrggbb` color, for the caption contrast */
const luminance = (color: string) => {
  const channels = color.startsWith("#")
    ? [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16))
    : (color.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
  if (channels.length < 3 || channels.some(Number.isNaN)) return 1;
  const [r, g, b] = channels.map((c) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

type OffsetCamera = THREE.OrthographicCamera | THREE.PerspectiveCamera;
const hasViewOffset = (camera: THREE.Camera): camera is OffsetCamera =>
  "setViewOffset" in camera && "clearViewOffset" in camera;

/** Screen rectangle (CSS px) of an object's bounds, padded and clamped to the canvas */
const screenRect = (
  object: THREE.Object3D | undefined,
  camera: THREE.Camera,
  width: number,
  height: number
) => {
  const full = { x: 0, y: 0, width, height };
  if (!object) return full;
  const box = new THREE.Box3().setFromObject(object);
  if (box.isEmpty()) return full;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const corner = new THREE.Vector3();
  for (let i = 0; i < 8; i++) {
    corner
      .set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z)
      .project(camera);
    const x = ((corner.x + 1) / 2) * width;
    const y = ((1 - corner.y) / 2) * height;
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  const pad = Math.max(maxX - minX, maxY - minY) * PADDING;
  const x = Math.max(0, Math.floor(minX - pad));
  const y = Math.max(0, Math.floor(minY - pad));
  return {
    x,
    y,
    width: Math.min(width, Math.ceil(maxX + pad)) - x,
    height: Math.min(height, Math.ceil(maxY + pad)) - y,
  };
};

const toPng = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("PNG encoding failed"))), "image/png")
  );

/**
 * Registers the room capturer. The room is rendered once more at high resolution, cropped to
 * the room with `setViewOffset` (no wasted pixels), copied onto a 2D canvas with the page
 * background and a small caption, then the renderer is restored — all within one task, so
 * the visible canvas never flickers and `preserveDrawingBuffer` is not needed.
 */
const CaptureBridge: FC = () => {
  const get = useThree((state) => state.get);

  useEffect(() => {
    registerCapturer(async () => {
      // No gizmo, no inspector-lifted camera in the picture
      clearSelection();
      await nextFrame();
      await nextFrame();

      const { gl, scene, camera, size } = get();
      const rect = screenRect(scene.getObjectByName(ROOM_OBJECT_NAME), camera, size.width, size.height);
      const limit = gl.capabilities.maxTextureSize;
      const scale = Math.min(
        MAX_SCALE,
        TARGET_SIZE / Math.max(rect.width, rect.height),
        limit / Math.max(rect.width, rect.height)
      );

      const output = document.createElement("canvas");
      output.width = Math.round(rect.width * scale);
      output.height = Math.round(rect.height * scale);
      const context = output.getContext("2d");
      if (!context) throw new Error("2D canvas is not available");

      const background = getComputedStyle(document.body).backgroundColor || "#ffcfa7";
      context.fillStyle = background;
      context.fillRect(0, 0, output.width, output.height);

      const previousRatio = gl.getPixelRatio();
      try {
        if (hasViewOffset(camera)) camera.setViewOffset(size.width, size.height, rect.x, rect.y, rect.width, rect.height);
        gl.setPixelRatio(scale);
        gl.setSize(rect.width, rect.height, false);
        gl.render(scene, camera);
        context.drawImage(gl.domElement, 0, 0, output.width, output.height);
      } finally {
        if (hasViewOffset(camera)) camera.clearViewOffset();
        gl.setPixelRatio(previousRatio);
        gl.setSize(size.width, size.height, false);
        gl.render(scene, camera);
      }

      const fontSize = Math.round(output.height * 0.022);
      context.font = `600 ${fontSize}px system-ui, sans-serif`;
      context.textAlign = "right";
      context.textBaseline = "bottom";
      context.fillStyle = luminance(background) > 0.18 ? "rgb(0 0 0 / 0.35)" : "rgb(255 255 255 / 0.45)";
      context.fillText(WATERMARK, output.width - fontSize, output.height - fontSize * 0.8);

      return toPng(output);
    });
    return () => registerCapturer(null);
  }, [get]);

  return null;
};

export default CaptureBridge;
