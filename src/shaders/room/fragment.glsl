uniform sampler2D uTexture;
uniform vec3 uColor;
uniform float uBrightness;
varying vec2 vUv;

void main() {
    vec4 textureColor = texture2D(uTexture, vUv);
    vec4 finalColor = textureColor * vec4(uColor, 1.0);
    finalColor.rgb *= uBrightness;
    gl_FragColor = finalColor;
}
