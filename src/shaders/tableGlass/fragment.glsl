// Glass slab (table tops): tinted and see-through from above, darker green and more opaque
// on the edges (light travels through the glass lengthwise there), plus a Fresnel reflection
// of the room that grows at grazing angles. No refraction pass: one draw, alpha blended.
uniform vec3 uColor;      // tint, linear (THREE.Color)
uniform float uBrightness;
varying vec3 vNormalWorld;
varying vec3 vRay;

void main() {
    vec3 n = normalize(vNormalWorld);
    vec3 ray = normalize(vRay);
    float cosTheta = clamp(dot(n, -ray), 0.0, 1.0);
    float fresnel = 0.04 + 0.96 * pow(1.0 - cosTheta, 5.0);
    // Side faces of the slab: normal close to horizontal
    float edge = smoothstep(0.3, 0.9, 1.0 - abs(n.y));

    vec3 body = uColor * vec3(0.9, 0.97, 0.95);
    vec3 rim = uColor * vec3(0.32, 0.5, 0.42);
    // Reflected room: darker floor/furniture below, bright ceiling light above
    vec3 reflected = reflect(ray, n);
    vec3 room = mix(vec3(0.35, 0.32, 0.34), vec3(1.0), smoothstep(-0.3, 0.7, reflected.y));

    vec3 color = mix(body, rim, edge);
    color = mix(color, room, clamp(fresnel * 0.9, 0.0, 1.0)) * uBrightness;
    float alpha = mix(0.14, 0.8, edge) + fresnel * 0.45;

    gl_FragColor = vec4(color, clamp(alpha, 0.0, 0.95));
    #include <colorspace_fragment>
}
