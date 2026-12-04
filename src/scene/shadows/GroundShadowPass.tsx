import * as THREE from "three";
import { FC, useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import {
  GROUND_SHADOW_BOUNDS as B,
  GROUND_SHADOW_LAYER,
  groundShadowUniforms,
  resetGroundShadow,
} from "./groundShadow";

/** ~7 mm per texel over the room: plenty for soft shadows */
const RESOLUTION = 512;
const clearColor = new THREE.Color();

/**
 * Renders the shadow quads of floor items from above into the ground shadow map, before the
 * main render of every frame (a few quads into 512², negligible). See groundShadow.ts.
 */
const GroundShadowPass: FC = () => {
  const target = useMemo(
    () =>
      new THREE.WebGLRenderTarget(RESOLUTION, RESOLUTION, {
        depthBuffer: false,
        magFilter: THREE.LinearFilter,
        minFilter: THREE.LinearFilter,
      }),
    []
  );
  const camera = useMemo(() => {
    // Looking straight down; texture u = x, v = z (top of the image = min z)
    const cam = new THREE.OrthographicCamera(0, B.sizeX, 0, -B.sizeZ, 0.1, 100);
    cam.position.set(B.minX, 50, B.minZ);
    cam.up.set(0, 0, -1);
    cam.lookAt(B.minX, 0, B.minZ);
    cam.layers.set(GROUND_SHADOW_LAYER);
    return cam;
  }, []);

  useEffect(() => {
    groundShadowUniforms.uGroundShadow.value = target.texture;
    return () => {
      resetGroundShadow();
      target.dispose();
    };
  }, [target]);

  // Negative priority: runs before R3F's own render without taking it over
  useFrame(({ gl, scene }) => {
    const previousTarget = gl.getRenderTarget();
    const previousAlpha = gl.getClearAlpha();
    gl.getClearColor(clearColor);
    gl.setRenderTarget(target);
    gl.setClearColor(0x000000, 0);
    gl.clear(true, false, false);
    gl.render(scene, camera);
    gl.setRenderTarget(previousTarget);
    gl.setClearColor(clearColor, previousAlpha);
  }, -1);

  return null;
};

export default GroundShadowPass;
