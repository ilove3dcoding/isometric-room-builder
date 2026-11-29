// Stylized window glass: sky gradient seen through the window + two diagonal glints.
// Colors are given in sRGB and converted to linear, so encodings_fragment can encode them back.
// NB: the chunk is called `colorspace_fragment` from three r154 on.
uniform vec3 uSkyTop;
uniform vec3 uSkyBottom;
uniform float uGlint;
varying vec2 vUv;

vec3 toLinear(vec3 c) {
    return pow(c, vec3(2.2));
}

float band(float x, float center, float halfWidth) {
    return smoothstep(center - halfWidth, center - halfWidth * 0.4, x)
         - smoothstep(center + halfWidth * 0.4, center + halfWidth, x);
}

void main() {
    vec3 color = mix(toLinear(uSkyBottom), toLinear(uSkyTop), smoothstep(0.0, 1.0, vUv.y));

    // Diagonal glints: one wide, one thin
    float d = vUv.x + vUv.y * 0.75;
    float glint = band(d, 0.55, 0.12) * 0.55 + band(d, 0.85, 0.04) * 0.8;
    color = mix(color, vec3(1.0), glint * uGlint);

    // Slight darkening towards the frame edges
    vec2 edge = min(vUv, 1.0 - vUv);
    color *= mix(0.88, 1.0, smoothstep(0.0, 0.08, min(edge.x, edge.y)));

    gl_FragColor = vec4(color, 1.0);
    #include <encodings_fragment>
}
