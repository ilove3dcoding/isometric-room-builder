// Soft fake shadow: a rounded rectangle or an ellipse, blurred by a fixed world-space radius.
uniform vec3 uShadowColor;
varying vec2 vLocal;
varying vec2 vHalf;
varying vec3 vParams;

void main() {
    float soft = max(vParams.y, 1e-3);
    float dist;
    if (vParams.z > 0.5) {
        // Ellipse: approximate signed distance, scaled by the smaller radius
        vec2 h = max(vHalf, vec2(1e-3));
        dist = (length(vLocal / h) - 1.0) * min(h.x, h.y);
    } else {
        // Rounded rectangle: corners rounded by the blur radius
        vec2 q = abs(vLocal) - vHalf + soft;
        dist = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - soft;
    }
    // Darkest inside, fading out over `soft` on both sides of the edge
    float alpha = vParams.x * (1.0 - smoothstep(-soft, soft, dist));
    gl_FragColor = vec4(uShadowColor, alpha);
}
