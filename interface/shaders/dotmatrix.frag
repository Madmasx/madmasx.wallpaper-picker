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

const float TAU = 6.28318530718;

float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
}

vec2 grad2(vec2 i) {
    float a = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453) * TAU;
    return vec2(cos(a), sin(a));
}

float gnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    float a = dot(grad2(i), f);
    float b = dot(grad2(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0));
    float c = dot(grad2(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0));
    float d = dot(grad2(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y) * 0.5 + 0.5;
}

float liquidField(vec2 uv, float t) {
    vec2 warp = vec2(
        gnoise(uv * 2.4 + vec2(t * 0.18, -t * 0.12)),
        gnoise(uv * 2.4 + vec2(-t * 0.14, t * 0.20) + vec2(3.7, 1.4))
    ) - 0.5;
    float n1 = gnoise(uv * 3.0 + warp * 1.15 + vec2(t * 0.15, t * 0.10));
    float n2 = gnoise(uv * 5.8 - warp * 0.65 - vec2(t * 0.11, -t * 0.16));
    float crest = 0.5 + 0.5 * sin(uv.x * 3.6 - uv.y * 2.4 + t * 0.55 + n1 * 3.8);
    return clamp(n1 * 0.52 + n2 * 0.28 + crest * 0.26 - 0.16, 0.0, 1.0);
}

float evalRipple(vec4 rp, vec2 px) {
    if (rp.w < 0.5) return 0.0;
    float d = length(px - rp.xy);
    float radius = rp.z * 440.0;
    float ring = 1.0 / (1.0 + pow((d - radius) / 42.0, 2.0));
    return ring * exp(-rp.z * 1.4);
}

float shapeMask(vec2 local, float size, int sh, float aa) {
    vec2 q = abs(local);
    float d = 0.0;
    if (sh == 1) {
        d = length(local) - size * 0.43;
    } else if (sh == 2) {
        d = (q.x + q.y) - size * 0.52;
    } else if (sh == 3) {
        float arm = size * 0.41;
        float bar = size * 0.13 + 0.02;
        d = min(max(q.x - arm, q.y - bar), max(q.x - bar, q.y - arm));
    } else {
        vec2 b = vec2(size * 0.38);
        float r = 0.08;
        d = length(max(q - b + r, 0.0)) - r;
    }
    return 1.0 - smoothstep(-aa, aa, d);
}

void main() {
    vec2 px = qt_TexCoord0 * uResolution;
    float cellPx = max(5.0, uCellPx);
    vec2 cell = floor(px / cellPx);
    vec2 local = fract(px / cellPx) - 0.5;
    vec2 cellCenter = (cell + 0.5) * cellPx;
    vec2 normUv = cellCenter / max(vec2(1.0), uResolution);
    vec2 metricUv = (cellCenter - uResolution * 0.5) / max(1.0, min(uResolution.x, uResolution.y));

    float t = uTime * uSpeed;
    float e = liquidField(metricUv, t);

    // Smooth optical cursor spotlight
    float hover = 0.0;
    if (uMousePresence > 0.01) {
        float dm = length(cellCenter - uMouse) / 160.0;
        hover = (1.0 / (1.0 + dm * dm * 2.2)) * exp(-dm * dm * 0.6) * uMousePresence;
    }

    float rip = evalRipple(uRipple0, cellCenter)
              + evalRipple(uRipple1, cellCenter)
              + evalRipple(uRipple2, cellCenter);

    float total = clamp(e + hover * 0.72 + rip * 0.95, 0.0, 1.4);

    // Subtle organic shimmer per LED cell
    float h = hash21(cell);
    float shimmer = 0.78 + 0.22 * sin(uTime * (1.8 + h * 3.2) + h * 37.0);

    // Soft vignette toward screen edges
    vec2 ed = min(normUv, 1.0 - normUv);
    float edgeFade = smoothstep(0.0, 0.15, ed.x) * smoothstep(0.0, 0.15, ed.y);

    float size = smoothstep(0.16, 0.92, total) * (0.86 + 0.24 * hover + 0.28 * rip);
    float aa = max(1.3 / cellPx, 0.035);
    float mask = shapeMask(local, clamp(size, 0.0, 1.04), int(uShape + 0.5), aa) * shimmer * edgeFade;

    // Micro inner specular highlight at center of each lit LED
    float coreDot = smoothstep(0.28, 0.0, length(local)) * mask * clamp(total, 0.0, 1.0) * 0.35;

    float hot = clamp(hover * 0.85 + rip * 1.15 + max(0.0, total - 0.62) * 1.5, 0.0, 1.0);
    vec3 col = mix(uColorA.rgb, uColorB.rgb, hot);
    vec3 lit = mix(col, vec3(1.0), hot * 0.38);

    // Soft optical atmospheric glow behind dense clouds
    float bloom = pow(smoothstep(0.28, 1.05, total), 2.0) * 0.26 * uGlow * edgeFade;
    vec3 energy = lit * (mask * 0.95 + coreDot) + col * bloom;

    // Luminance-preserving rolloff + anti-banding dither
    float luma = dot(energy, vec3(0.2126, 0.7152, 0.0722));
    vec3 mapped = energy * ((luma / (1.0 + luma * 0.45)) / max(luma, 1e-5));
    float dither = (hash21(px + fract(uTime) * 17.0) - 0.5) / 255.0;
    float alpha = clamp(max(max(mapped.r, mapped.g), mapped.b), 0.0, 1.0);

    vec3 outRgb = uBackground.rgb * (1.0 - alpha * 0.85) + mapped + dither;
    fragColor = vec4(clamp(outRgb, 0.0, 1.0), 1.0) * qt_Opacity;
}
