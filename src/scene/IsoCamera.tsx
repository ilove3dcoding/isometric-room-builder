import { FC } from "react";
import { useThree } from "@react-three/fiber";
import { OrthographicCamera } from "@react-three/drei";
import { FRUSTUM_SIZE } from "./constants";

/** Visible frustum height at zoom 1 (world units); the room sits low in the frame */
const BASE_TOP = FRUSTUM_SIZE / 15;
const BASE_BOTTOM = -FRUSTUM_SIZE / 35;
/** Half width per unit of aspect: frustum aspect === canvas aspect, so nothing is stretched */
const HALF_WIDTH_PER_ASPECT = (BASE_TOP - BASE_BOTTOM) / 2;
/** The room is ~6.3 units wide on screen; keep at least this much visible on narrow screens */
const MIN_VISIBLE_WIDTH = 7.2;

/**
 * Orthographic iso camera. `manual` stops R3F from resetting the frustum to ±size/2 pixels
 * on resize (it only re-applies changed props, so top/bottom would stay in pixels and the
 * scene would look squashed). The frustum is recomputed here from the canvas size instead;
 * drei updates the projection matrix after every render.
 */
const IsoCamera: FC = () => {
  const size = useThree((state) => state.size);
  const aspect = size.width / size.height;

  // Landscape: height fixed, width follows the aspect. Narrow screens: scale everything up
  // so the whole room still fits horizontally.
  const scale = Math.max(1, MIN_VISIBLE_WIDTH / (2 * HALF_WIDTH_PER_ASPECT * aspect));
  const halfWidth = HALF_WIDTH_PER_ASPECT * aspect * scale;

  return (
    <OrthographicCamera
      makeDefault
      manual
      position={[10, 5, 10]}
      left={-halfWidth}
      right={halfWidth}
      top={BASE_TOP * scale}
      bottom={BASE_BOTTOM * scale}
      near={0.1}
      far={1000}
    />
  );
};

export default IsoCamera;
