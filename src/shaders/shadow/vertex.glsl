attribute vec2 aLocal;
attribute vec2 aHalf;
attribute vec3 aParams;
/** Position relative to the blob center (world units, XZ) */
varying vec2 vLocal;
varying vec2 vHalf;
/** x = peak opacity, y = blur radius, z = 1 for an ellipse */
varying vec3 vParams;

void main() {
    vLocal = aLocal;
    vHalf = aHalf;
    vParams = aParams;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
