#version 440

layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;

layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;

    // 16-byte aligned colors & ripples
    vec4 uBackground;
    vec4 uColorA;
    vec4 uColorB;
    vec4 uRipple0; // xy = px coords, z = age, w = active
    vec4 uRipple1;
    vec4 uRipple2;

    // 8-byte aligned vec2s
    vec2 uResolution;
    vec2 uMouse; // px coords

    // 4-byte aligned floats
    float uTime;
    float uSpeed;
    float uCellPx;
    float uShape; // 0=rounded square, 1=circle, 2=diamond, 3=cross
    float uGlow;
    float uMousePresence;
};

float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
}

float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
        mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
        mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
        u.y
    );
}

float fieldEnergy(vec2 uv, float t) {
    float w1 = vnoise(uv * 3.2 + vec2(t * 0.22, t * 0.14));
    float w2 = vnoise(uv * 6.4 - vec2(t * 0.16, -t * 0.25));
    float wave = 0.5 + 0.5 * sin(uv.x * 4.5 + uv.y * 3.0 + t * 0.7 + w1 * 3.2);
    return clamp(w1 * 0.55 + w2 * 0.30 + wave * 0.25 - 0.18, 0.0, 1.0);
}

float evalRipple(vec4 rp, vec2 px) {
    if (rp.w < 0.5) return 0.0;
    float d = length(px - rp.xy);
    float radius = rp.z * 420.0;
    float ring = exp(-pow((d - radius) / 54.0, 2.0));
    return ring * exp(-rp.z * 1.45);
}

float shapeMask(vec2 local, float size, int sh, float aa) {
    vec2 q = abs(local);
    float d = 0.0;
    if (sh == 1) {
        d = length(local) - size * 0.44;
    } else if (sh == 2) {
        d = (q.x + q.y) - size * 0.54;
    } else if (sh == 3) {
        float arm = size * 0.42;
        float bar = size * 0.14 + 0.02;
        d = min(max(q.x - arm, q.y - bar), max(q.x - bar, q.y - arm));
    } else {
        vec2 b = vec2(size * 0.39);
        float r = 0.07;
        d = length(max(q - b + r, 0.0)) - r;
    }
    return 1.0 - smoothstep(-aa, aa, d);
}

void main() {
    vec2 px = qt_TexCoord0 * uResolution;
    float cellPx = max(4.0, uCellPx);
    vec2 cell = floor(px / cellPx);
    vec2 local = fract(px / cellPx) - 0.5;
    vec2 cellCenter = (cell + 0.5) * cellPx;
    vec2 normUv = cellCenter / max(vec2(1.0), uResolution);
    vec2 metricUv = (cellCenter - uResolution * 0.5) / max(1.0, min(uResolution.x, uResolution.y));

    float t = uTime * uSpeed;
    float e = fieldEnergy(metricUv, t);

    // Cursor proximity boost
    float hover = 0.0;
    if (uMousePresence > 0.01) {
        float dm = length(cellCenter - uMouse);
        hover = exp(-(dm * dm) / (165.0 * 165.0)) * uMousePresence;
    }

    // Click ripples
    float rip = evalRipple(uRipple0, cellCenter)
              + evalRipple(uRipple1, cellCenter)
              + evalRipple(uRipple2, cellCenter);

    float total = clamp(e + hover * 0.65 + rip * 0.95, 0.0, 1.35);

    // Per-cell subtle twinkle
    float h = hash21(cell);
    float twinkle = 0.80 + 0.20 * sin(uTime * (2.0 + h * 3.5) + h * 31.0);

    // Edge vignette fade
    vec2 ed = min(normUv, 1.0 - normUv);
    float edgeFade = smoothstep(0.0, 0.16, ed.x) * smoothstep(0.0, 0.16, ed.y);

    float size = smoothstep(0.18, 0.95, total) * (0.85 + 0.25 * hover + 0.30 * rip);
    float aa = max(1.5 / cellPx, 0.04);
    float mask = shapeMask(local, clamp(size, 0.0, 1.05), int(uShape + 0.5), aa) * twinkle * edgeFade;

    float hot = clamp(hover * 0.8 + rip * 1.1 + max(0.0, total - 0.72) * 1.4, 0.0, 1.0);
    vec3 col = mix(uColorA.rgb, uColorB.rgb, hot);
    vec3 lit = mix(col, vec3(1.0), hot * 0.35);

    // Ambient soft glow under dense regions
    float haze = smoothstep(0.35, 1.0, total) * 0.18 * uGlow * edgeFade;
    vec3 outRgb = uBackground.rgb * (1.0 - clamp(mask + haze, 0.0, 1.0))
                + lit * mask
                + col * haze;

    fragColor = vec4(clamp(outRgb, 0.0, 1.0), 1.0) * qt_Opacity;
}
