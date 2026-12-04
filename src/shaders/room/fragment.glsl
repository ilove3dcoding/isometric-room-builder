uniform sampler2D uTexture;
uniform vec3 uColor;
uniform float uBrightness;
uniform float uExposure;
// 1 = flat color without the bake (glowing lamp shades, photo placeholders)
uniform float uUnlit;
// Ground shadow map of floor items (see scene/shadows/groundShadow.ts)
uniform sampler2D uGroundShadow;
uniform vec4 uGroundBounds; // minX, minZ, sizeX, sizeZ
uniform float uGroundY;
varying vec2 vUv;
varying vec3 vWorld;

/**
 * Full shadow on anything lying on the floor (rug, books, low trays), then fading out:
 * surfaces higher than FADE_END above the floor (seats, table tops) receive none
 */
const float GROUND_SHADOW_FULL = 0.04;
const float GROUND_SHADOW_FADE_END = 0.16;

// Everything here is in linear space:
//  - uTexture is tagged sRGB, so the sampler decodes it to linear
//  - uColor comes from THREE.Color, which converts sRGB hex to linear (ColorManagement)
// colorspace_fragment then converts the result back to the output color space (sRGB).
void main() {
    vec3 light = mix(texture2D(uTexture, vUv).rgb * uExposure, vec3(1.0), uUnlit);
    vec3 color = light * uColor * uBrightness;

    // Floor shadows land on whatever lies on the floor (rug, books, legs, wall bottoms)
    vec2 shadowUv = vec2(
        (vWorld.x - uGroundBounds.x) / uGroundBounds.z,
        1.0 - (vWorld.z - uGroundBounds.y) / uGroundBounds.w
    );
    float shadow = texture2D(uGroundShadow, shadowUv).r;
    shadow *= 1.0 - smoothstep(GROUND_SHADOW_FULL, GROUND_SHADOW_FADE_END, vWorld.y - uGroundY);
    shadow *= 1.0 - uUnlit;
    // Shadow opacities were tuned as alpha over the sRGB image: same darkening in linear space
    color *= pow(1.0 - shadow, 2.2);

    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
}
