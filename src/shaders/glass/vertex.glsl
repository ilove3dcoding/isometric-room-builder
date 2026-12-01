// Window pane. The landscape outside is one shared world around the room (see fragment),
// so every window on every wall, at any height, shows its own part of the same view.
varying vec2 vUv;
varying vec3 vWorld;
/** View ray in world space */
varying vec3 vRay;
/** View ray in wall space: x = along the wall (right), y = up, z = outwards through the glass */
varying vec3 vWallRay;

void main() {
    vUv = uv;
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorld = worldPosition.xyz;

    // Orthographic: one direction for the whole screen (the camera's forward vector)
    vec3 ray = isOrthographic
        ? -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2])
        : normalize(worldPosition.xyz - cameraPosition);
    vRay = ray;

    vec3 inward = normalize(mat3(modelMatrix) * normal);
    vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), inward));
    vWallRay = vec3(dot(ray, right), ray.y, -dot(ray, inward));

    gl_Position = projectionMatrix * viewMatrix * worldPosition;
}
