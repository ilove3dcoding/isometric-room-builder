uniform vec2 uShadowScale;
uniform vec3 uShadowColor;
varying vec2 vUv;

void main() {
    vec2 scaledUv = (vUv - 0.5) * uShadowScale + 0.5;
    
    // Calculate distance from the center of the UV coordinates for x and y separately
    float distX = abs(scaledUv.x - 0.5) * 1.0;
    float distY = abs(scaledUv.y - 0.5) * 1.0;
    
    // Smooth transition to transparency at the edges
    float edgeX = smoothstep(0.35, 0.63, distX);
    float edgeY = smoothstep(0.35, 0.63, distY);
    
    // Combine both edges to get the final alpha value
    float alpha = 0.6 - max(edgeX, edgeY);
    
    // Apply shadow color and alpha
    vec4 shadowColor = vec4(uShadowColor, alpha * 0.8);
    gl_FragColor = shadowColor;
}
