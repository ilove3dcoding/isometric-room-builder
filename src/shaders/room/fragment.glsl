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
// Lamps in the room (see scene/lighting/lamps.ts)
#define MAX_LAMPS 4
uniform vec4 uLamps[MAX_LAMPS];      // xyz bulb position, w radius
uniform vec3 uLampColors[MAX_LAMPS]; // linear color × intensity
uniform int uLampCount;
varying vec2 vUv;
varying vec3 vWorld;

/**
 * Full shadow on anything lying on the floor (rug, books, low trays), then fading out:
 * surfaces higher than FADE_END above the floor (seats, table tops) receive none
 */
const float GROUND_SHADOW_FULL = 0.04;
const float GROUND_SHADOW_FADE_END = 0.16;

/** Soft pool of light around each lamp, mostly below the bulb (shades point down) */
vec3 lampLight(vec3 p) {
    vec3 sum = vec3(0.0);
    for (int i = 0; i < MAX_LAMPS; i++) {
        if (i >= uLampCount) break;
        vec3 toPoint = p - uLamps[i].xyz;
        float dist = length(toPoint);
        float falloff = clamp(1.0 - dist / uLamps[i].w, 0.0, 1.0);
        float below = smoothstep(0.25, -0.35, toPoint.y / max(dist, 1e-4));
        sum += uLampColors[i] * falloff * falloff * below;
    }
    return sum;
}

// Everything here is in linear space:
//  - uTexture is tagged sRGB, so the sampler decodes it to linear
//  - uColor comes from THREE.Color, which converts sRGB hex to linear (ColorManagement)
// colorspace_fragment then converts the result back to the output color space (sRGB).
void main() {
    vec3 light = mix(texture2D(uTexture, vUv).rgb * uExposure, vec3(1.0), uUnlit);

    // Floor shadows land on whatever lies on the floor (rug, books, legs, wall bottoms)
    vec2 shadowUv = vec2(
        (vWorld.x - uGroundBounds.x) / uGroundBounds.z,
        1.0 - (vWorld.z - uGroundBounds.y) / uGroundBounds.w
    );
    float shadow = texture2D(uGroundShadow, shadowUv).r;
    shadow *= 1.0 - smoothstep(GROUND_SHADOW_FULL, GROUND_SHADOW_FADE_END, vWorld.y - uGroundY);
    shadow *= 1.0 - uUnlit;
    // Shadow opacities were tuned as alpha over the sRGB image: same darkening in linear space
    light *= pow(1.0 - shadow, 2.2);
    light += lampLight(vWorld) * (1.0 - uUnlit);
    vec3 color = light * uColor * uBrightness;

    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
}
