varying vec3 vNormalWorld;
/** View ray in world space */
varying vec3 vRay;

void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    // Orthographic: one direction for the whole screen (the camera's forward vector)
    vRay = isOrthographic
        ? -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2])
        : normalize(worldPosition.xyz - cameraPosition);
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
}
