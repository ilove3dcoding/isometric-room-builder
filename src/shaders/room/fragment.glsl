uniform sampler2D uTexture;
uniform vec3 uColor;
uniform float uBrightness;
uniform float uExposure;
varying vec2 vUv;

// Everything here is in linear space:
//  - uTexture is tagged sRGB, so the sampler decodes it to linear
//  - uColor comes from THREE.Color, which converts sRGB hex to linear (ColorManagement)
// encodings_fragment then converts the result back to the output color space (sRGB).
// NB: the chunk is called `colorspace_fragment` from three r154 on.
void main() {
    vec3 ao = texture2D(uTexture, vUv).rgb;
    gl_FragColor = vec4(ao * uExposure * uColor * uBrightness, 1.0);
    #include <encodings_fragment>
}
