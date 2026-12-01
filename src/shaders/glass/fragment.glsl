// Window glass with a parallax landscape behind it (no textures, one draw call).
//
// The landscape is one world shared by all windows: a set of concentric cylinders around
// the room (field, tree line, forest, far hills, clouds). The view ray leaving the glass is
// intersected with each cylinder, and the layer is sampled at the hit point (arc length,
// world height). So a window lower on the wall sees more field, two windows side by side show
// a continuous view, the corner works, and orbiting the camera shifts near layers less than
// far ones — parallax.
// On top: tinted glass, Fresnel reflection of the room with glints that slide as the view
// changes, faint smudges and the shadow of the frame reveal.
//
// Colors are sRGB and converted to linear, so colorspace_fragment can encode them back.
uniform float uTime;
varying vec2 vUv;
varying vec3 vWorld;
varying vec3 vRay;
varying vec3 vWallRay;

/** Slope (rise / horizontal run) of the default builder camera's view: 5 / sqrt(10² + 10²) */
const float NOMINAL_SLOPE = -0.3536;
/**
 * Looking down through a real window would show only the ground: the vertical tilt is
 * measured from the default view and softened. Horizontal parallax is kept as is.
 */
const float VERTICAL_PARALLAX = 0.35;
/** Depth of the frame reveal in front of the glass (world units) */
const float REVEAL_DEPTH = 0.035;

vec3 toLinear(vec3 c) {
    return pow(c, vec3(2.2));
}

float hash(float n) {
    return fract(sin(n * 127.1) * 43758.5453);
}

float hash2(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(float x) {
    float i = floor(x);
    float f = fract(x);
    return mix(hash(i), hash(i + 1.0), f * f * (3.0 - 2.0 * f));
}

float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
        mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x),
        mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x),
        u.y
    );
}

float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
        v += a * noise2(p);
        p = p * 2.03 + vec2(17.3, 5.1);
        a *= 0.5;
    }
    return v;
}

float fbm3(vec2 p) {
    return noise2(p) * 0.57 + noise2(p * 2.1 + 3.7) * 0.29 + noise2(p * 4.3 + 9.1) * 0.14;
}

float ridge(float x) {
    return noise(x) * 0.6 + noise(x * 2.3 + 4.1) * 0.3 + noise(x * 5.7 + 9.3) * 0.1;
}

/** 1 below the silhouette, 0 above, anti-aliased over about one pixel */
float below(float y, float top, float aa) {
    return 1.0 - smoothstep(-aa, aa, y - top);
}

/** Where the view ray leaves the cylinder of radius r around the room: (arc length, height) */
vec2 layer(float r, vec2 origin, vec2 dir, float y0, float slope) {
    float b = dot(origin, dir);
    float c = dot(origin, origin) - r * r;
    float t = -b + sqrt(max(b * b - c, 0.0));
    vec2 hit = origin + dir * t;
    // Angle measured from the direction the windows face (−x −z), so the atan seam is behind the camera
    float angle = atan(hit.x - hit.y, -(hit.x + hit.y));
    return vec2(angle * r, y0 + slope * t);
}

void main() {
    float horizontal = max(length(vRay.xz), 1e-3);
    vec2 dir = vRay.xz / horizontal;
    float slope = (vRay.y / horizontal - NOMINAL_SLOPE) * VERTICAL_PARALLAX;
    vec2 origin = vWorld.xz;
    float y0 = vWorld.y;
    float aa = fwidth(vWorld.y) * 1.2;

    // --- Sky: gradient by height on a far cylinder, sun glow, drifting clouds ------------
    vec2 sp = layer(20.0, origin, dir, y0, slope);
    float skyT = clamp((sp.y - 1.1) / 1.6, 0.0, 1.0);
    vec3 color = mix(toLinear(vec3(0.86, 0.91, 0.94)), toLinear(vec3(0.4, 0.62, 0.84)), pow(skyT, 0.6));
    float sun = exp(-length(sp - vec2(-6.0, 2.2)) * 0.5);
    color += toLinear(vec3(1.0, 0.9, 0.72)) * sun * 0.4;

    vec2 cp = layer(14.0, origin, dir, y0, slope);
    vec2 cq = vec2(cp.x * 0.5 + uTime * 0.01, cp.y * 1.6);
    float density = fbm(cq);
    float cloud = smoothstep(0.38, 0.62, density) * smoothstep(1.25, 1.8, cp.y);
    float lit = smoothstep(0.3, 0.7, fbm(cq + vec2(-0.25, 0.3)));
    color = mix(color, mix(toLinear(vec3(0.78, 0.81, 0.86)), vec3(1.0), lit), cloud * 0.92);

    // --- Far hills: hazy, low contrast ----------------------------------------------------
    vec2 fp = layer(9.0, origin, dir, y0, slope);
    float farTop = 1.15 + ridge(fp.x * 0.35 + 3.0) * 0.45;
    vec3 farColor = mix(toLinear(vec3(0.6, 0.7, 0.74)), toLinear(vec3(0.7, 0.78, 0.8)), fbm3(fp * vec2(1.2, 3.0)));
    color = mix(color, farColor, below(fp.y, farTop, aa));

    // --- Forest on the middle hills -------------------------------------------------------
    vec2 mp = layer(5.0, origin, dir, y0, slope);
    float leaves = fbm3(mp * vec2(9.0, 10.0));
    float midTop = 1.05 + ridge(mp.x * 0.6 + 11.0) * 0.3 + (leaves - 0.5) * 0.06;
    vec3 midColor = mix(toLinear(vec3(0.27, 0.38, 0.27)), toLinear(vec3(0.45, 0.55, 0.4)), leaves);
    midColor = mix(midColor, toLinear(vec3(0.62, 0.7, 0.72)), 0.3); // aerial perspective
    color = mix(color, midColor, below(mp.y, midTop, aa));

    // --- Tree line: leafy crowns, lit from above --------------------------------------------
    vec2 tp = layer(3.2, origin, dir, y0, slope);
    const float CELL = 0.32;
    float cell = floor(tp.x / CELL);
    float treeTop = -1e3;
    float treeId = 0.0;
    for (int j = -1; j <= 1; j++) {
        float c = cell + float(j);
        float r = CELL * (0.5 + 0.5 * hash(c * 3.1));
        float cx = (c + 0.5 + (hash(c * 5.3) - 0.5) * 0.6) * CELL;
        float dx = tp.x - cx;
        float base = 0.82 + hash(c * 7.7) * 0.12;
        float top = dx * dx < r * r ? base + sqrt(r * r - dx * dx) * 1.3 : -1e3;
        if (top > treeTop) {
            treeTop = top;
            treeId = c;
        }
    }
    float foliage = fbm3(tp * 16.0 + treeId * 13.0);
    treeTop += (foliage - 0.5) * 0.1;
    float treeLight = smoothstep(treeTop - 0.35, treeTop, tp.y) * 0.6 + foliage * 0.6;
    vec3 treeColor = mix(toLinear(vec3(0.13, 0.22, 0.12)), toLinear(vec3(0.38, 0.52, 0.27)), treeLight);
    treeColor *= 0.85 + 0.3 * hash(treeId * 1.7);
    color = mix(color, treeColor, below(tp.y, treeTop, aa));

    // --- Field right outside: grass with mowing stripes, rising slightly to the trees -------
    vec2 gp = layer(2.4, origin, dir, y0, slope);
    float fieldTop = 0.78 + noise(gp.x * 3.0) * 0.04;
    float grass = fbm3(gp * vec2(10.0, 30.0));
    float stripes = smoothstep(0.3, 0.7, noise(gp.x * 2.0 + gp.y * 1.3));
    vec3 field = mix(toLinear(vec3(0.42, 0.55, 0.24)), toLinear(vec3(0.62, 0.68, 0.33)), grass * 0.7 + stripes * 0.3);
    field *= mix(0.8, 1.0, smoothstep(0.0, fieldTop, gp.y)); // darker close to the house
    color = mix(color, field, below(gp.y, fieldTop, aa));

    // --- Glass (wall space) ---------------------------------------------------------------
    vec3 ray = normalize(vWallRay);
    float out_ = max(ray.z, 0.15);

    color *= toLinear(vec3(0.95, 0.99, 0.98)); // faint green tint of float glass

    // Fresnel: barely reflective head-on, mirror-like at grazing angles
    float cosTheta = clamp(ray.z, 0.0, 1.0);
    float fresnel = 0.06 + 0.6 * pow(1.0 - cosTheta, 4.0);
    float smudge = fbm3(vUv * vec2(5.0, 7.0) + 2.3);
    fresnel *= 0.7 + 0.6 * smudge;

    // Reflection of the room: darker below, light from above; glints follow the reflected ray
    vec3 reflected = vec3(ray.x, ray.y, -ray.z);
    vec3 room = mix(toLinear(vec3(0.42, 0.36, 0.4)), toLinear(vec3(0.96, 0.94, 0.92)), smoothstep(-0.7, 0.5, reflected.y));
    float phase = vUv.x + vUv.y * 0.7 + reflected.x * 0.9 - reflected.y * 0.6;
    float glint = smoothstep(0.1, 0.0, abs(fract(phase * 0.5) - 0.35)) * 0.35
                + smoothstep(0.025, 0.0, abs(fract(phase * 0.5 + 0.17) - 0.35)) * 0.45;
    color = mix(color, room, fresnel);
    color += glint * (0.4 + 0.6 * smudge) * 0.35;

    // Frame: ambient occlusion along the edges + the reveal shadow on the side we look past
    // Pane size in world units: world position is linear in uv
    vec2 size = vec2(length(fwidth(vWorld.xz)), fwidth(vWorld.y)) / max(fwidth(vUv), vec2(1e-5));
    vec2 reveal = REVEAL_DEPTH * vec2(ray.x, ray.y) / out_ / size;
    vec2 uvShift = vUv + reveal;
    float inside = step(0.0, uvShift.x) * step(uvShift.x, 1.0) * step(0.0, uvShift.y) * step(uvShift.y, 1.0);
    vec2 edge = min(vUv, 1.0 - vUv);
    float ao = mix(0.72, 1.0, smoothstep(0.0, 0.07, min(edge.x, edge.y)));
    color *= ao * mix(0.55, 1.0, inside);

    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
}
