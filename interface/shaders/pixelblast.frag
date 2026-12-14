#version 440

layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;

layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;

    // 16-byte aligned vec4 / colors
    vec4 uBackground;
    vec4 uColor;
    vec4 uAccent;
    vec4 uClick0; // xy = pos in px, z = age, w = active (>0.5)
    vec4 uClick1;
    vec4 uClick2;
    vec4 uClick3;

    // 8-byte aligned vec2s
    vec2 uResolution;
    vec2 uDrift;
    vec2 uMouse;

    // 4-byte aligned floats
    float uTime;
    float uClock;
    float uPixelSize;
    float uScale;
    float uDensity;
    float uSoftness;
    float uGlow;
    float uTwinkle;
    float uEdgeFade;
    float uShapeType;
    float uHover;
    float uMouseRadius;
    float uMousePresence;
    float uIntro;
    float uRippleSpeed;
    float uRippleThickness;
    float uRippleIntensity;
    float uEnableRipples;
};

float hash11(float n) {
    return fract(sin(n) * 43758.5453);
}

float bayer2(vec2 p) {
    vec2 fp = floor(p);
    return fract(fp.x * 0.5 + fp.y * fp.y * 0.75);
}

float bayer8(vec2 p) {
    return (bayer2(p * 0.25) * 0.25 + bayer2(p * 0.5)) * 0.25 + bayer2(p);
}

float vnoise(vec3 p) {
    vec3 ip = floor(p);
    vec3 fp = fract(p);
    float n000 = hash11(dot(ip + vec3(0.0, 0.0, 0.0), vec3(1.0, 57.0, 113.0)));
    float n100 = hash11(dot(ip + vec3(1.0, 0.0, 0.0), vec3(1.0, 57.0, 113.0)));
    float n010 = hash11(dot(ip + vec3(0.0, 1.0, 0.0), vec3(1.0, 57.0, 113.0)));
    float n110 = hash11(dot(ip + vec3(1.0, 1.0, 0.0), vec3(1.0, 57.0, 113.0)));
    float n001 = hash11(dot(ip + vec3(0.0, 0.0, 1.0), vec3(1.0, 57.0, 113.0)));
    float n101 = hash11(dot(ip + vec3(1.0, 0.0, 1.0), vec3(1.0, 57.0, 113.0)));
    float n011 = hash11(dot(ip + vec3(0.0, 1.0, 1.0), vec3(1.0, 57.0, 113.0)));
    float n111 = hash11(dot(ip + vec3(1.0, 1.0, 1.0), vec3(1.0, 57.0, 113.0)));
    vec3 w = fp * fp * fp * (fp * (fp * 6.0 - 15.0) + 10.0);
    float x00 = mix(n000, n100, w.x);
    float x10 = mix(n010, n110, w.x);
    float x01 = mix(n001, n101, w.x);
    float x11 = mix(n011, n111, w.x);
    float y0 = mix(x00, x10, w.y);
    float y1 = mix(x01, x11, w.y);
    return mix(y0, y1, w.z) * 2.0 - 1.0;
}

float fbm2(vec2 uv, float t) {
    vec3 p = vec3(uv * uScale, t);
    float amp = 1.0;
    float freq = 1.0;
    float sum = 1.0;
    for (int i = 0; i < 5; ++i) {
        sum += amp * vnoise(p * freq);
        freq *= 1.25;
    }
    return sum * 0.5 + 0.5;
}

float applyRipple(vec4 clk, vec2 uv, float cellPixelSize, float aspectRatio) {
    if (clk.w < 0.5) return -10.0;
    vec2 cuv = ((clk.xy - uResolution * 0.5 - cellPixelSize * 0.5) / uResolution) * vec2(aspectRatio, 1.0);
    float t = max(clk.z, 0.0);
    float r = distance(uv, cuv);
    float waveR = uRippleSpeed * t;
    float ring = exp(-pow((r - waveR) / max(uRippleThickness, 0.001), 2.0));
    float atten = exp(-1.0 * t) * exp(-10.0 * r);
    return ring * atten * uRippleIntensity;
}

float maskSquare(vec2 p, float cov, float soft, float aa) {
    if (soft <= 0.0) return cov;
    float side = 0.5 * sqrt(clamp(cov, 0.0, 1.0));
    vec2 c = p - 0.5;
    vec2 q = abs(c) - side;
    float d = max(q.x, q.y);
    return 1.0 - smoothstep(-aa * 0.5, aa * 0.5, d);
}

float maskCircle(vec2 p, float cov, float aa) {
    float r = sqrt(clamp(cov, 0.0, 1.0)) * 0.42;
    float d = length(p - 0.5) - r;
    return clamp(cov, 0.0, 1.0) * (1.0 - smoothstep(-aa, aa, d));
}

float maskTriangle(vec2 p, vec2 id, float cov, float aa) {
    bool flip = mod(id.x + id.y, 2.0) > 0.5;
    if (flip) p.x = 1.0 - p.x;
    float r = sqrt(clamp(cov, 0.0, 1.0));
    float d = p.y - r * (1.0 - p.x);
    return clamp(cov, 0.0, 1.0) * clamp(0.5 - d / max(aa, 0.01), 0.0, 1.0);
}

float maskDiamond(vec2 p, float cov, float aa) {
    float r = sqrt(clamp(cov, 0.0, 1.0)) * 0.564;
    float d = abs(p.x - 0.5) + abs(p.y - 0.5) - r;
    return 1.0 - smoothstep(-aa, aa, d);
}

float maskCross(vec2 p, float cov, float aa) {
    float s = sqrt(clamp(cov, 0.0, 1.0));
    vec2 q = abs(p - 0.5);
    float arm = 0.42 * s;
    float bar = 0.13 * s + 0.02;
    float a1 = max(q.x - arm, q.y - bar);
    float a2 = max(q.x - bar, q.y - arm);
    float d = min(a1, a2);
    return 1.0 - smoothstep(-aa * 0.5, aa * 0.5, d);
}

float maskRing(vec2 p, float cov, float aa) {
    float s = sqrt(clamp(cov, 0.0, 1.0));
    float len = length(p - 0.5);
    float d = abs(len - 0.3 * s) - 0.09 * s;
    return 1.0 - smoothstep(-aa * 0.5, aa * 0.5, d);
}

void main() {
    float pixelSize = max(1.0, uPixelSize);
    vec2 screen = vec2(qt_TexCoord0.x * uResolution.x, (1.0 - qt_TexCoord0.y) * uResolution.y);
    vec2 fragCoord = screen - uResolution * 0.5;
    float aspectRatio = uResolution.x / max(1.0, uResolution.y);
    float cellPixelSize = 8.0 * pixelSize;

    // Smoothly evaluate the cloud field at fragment coordinates
    vec2 uv = fragCoord / uResolution * vec2(aspectRatio, 1.0);
    float base = fbm2(uv + uDrift, uTime * 0.05);
    base = base * 0.5 - 0.65;
    float feed = base + (uDensity - 0.5) * 0.3;

    if (uEnableRipples > 0.5) {
        feed = max(feed, applyRipple(uClick0, uv, cellPixelSize, aspectRatio));
        feed = max(feed, applyRipple(uClick1, uv, cellPixelSize, aspectRatio));
        feed = max(feed, applyRipple(uClick2, uv, cellPixelSize, aspectRatio));
        feed = max(feed, applyRipple(uClick3, uv, cellPixelSize, aspectRatio));
    }

    if (uIntro < 1.0) {
        vec2 center = vec2(0.0);
        float reach = length(vec2(aspectRatio, 1.0)) * 0.5 + 0.2;
        float eased = 1.0 - pow(1.0 - uIntro, 2.4);
        float front = eased * reach;
        float r = distance(uv, center);
        float shown = smoothstep(front + 0.04, front - 0.06, r);
        float ring = exp(-pow((r - front) / 0.07, 2.0)) * (1.0 - uIntro);
        feed = mix(-1.0, feed, shown);
        feed = max(feed, ring * 1.4);
    }

    float brush = 0.0;
    if (uHover > 0.5) {
        vec2 d = (screen - uMouse) / max(uMouseRadius, 10.0);
        brush = exp(-dot(d, d)) * uMousePresence;
        if (uHover > 1.5) feed += brush * 0.9; // reveal
    }
    float trail = (uHover > 0.5 && uHover < 1.5) ? brush : 0.0; // grow

    vec2 pixelId = floor(fragCoord / pixelSize);
    vec2 pixelUV = fract(fragCoord / pixelSize);
    float bayer = bayer8(mod(pixelId, 8.0)) - 0.5;
    float margin = feed + bayer - 0.5;
    float bw = uSoftness > 0.0
        ? smoothstep(-0.12 * uSoftness, 0.12 * uSoftness, margin)
        : step(0.0, margin);

    float h = fract(sin(dot(pixelId, vec2(127.1, 311.7))) * 43758.5453);
    float heat = max(trail, clamp((feed - 1.0) * 2.5, 0.0, 1.0) * min(uGlow * 2.0, 1.0));
    float coverage = bw * (1.0 + heat * 0.35);

    float aa = max(1.0 / pixelSize, 0.02);
    int shape = int(uShapeType + 0.5);
    float M = 0.0;
    if (shape == 1) M = maskCircle(pixelUV, coverage, aa);
    else if (shape == 2) M = maskTriangle(pixelUV, pixelId, coverage, aa);
    else if (shape == 3) M = maskDiamond(pixelUV, coverage, aa);
    else if (shape == 4) M = maskCross(pixelUV, coverage, aa);
    else if (shape == 5) M = maskRing(pixelUV, coverage, aa);
    else M = maskSquare(pixelUV, coverage, uSoftness, aa);

    if (uTwinkle > 0.0) {
        float rate = 1.5 + 3.0 * fract(h * 7.31);
        float wave = 0.5 + 0.5 * sin(uClock * rate + h * 37.0);
        M *= 1.0 - uTwinkle * 0.55 * wave * wave;
    }

    float density = clamp(feed, 0.0, 1.0);
    float glow = 0.0;
    if (uGlow > 0.0) {
        float bloom = smoothstep(0.2, 1.0, density);
        glow = bloom * bloom * uGlow * 0.22;
    }

    float fade = 1.0;
    if (uEdgeFade > 0.0) {
        vec2 norm = screen / max(vec2(1.0), uResolution);
        vec2 edgeA = clamp(norm / uEdgeFade, 0.0, 1.0);
        vec2 edgeB = clamp((1.0 - norm) / uEdgeFade, 0.0, 1.0);
        vec2 sa = edgeA * edgeA * edgeA * (edgeA * (edgeA * 6.0 - 15.0) + 10.0);
        vec2 sb = edgeB * edgeB * edgeB * (edgeB * (edgeB * 6.0 - 15.0) + 10.0);
        fade = sa.x * sa.y * sb.x * sb.y;
    }

    M = clamp(M, 0.0, 1.0) * fade;
    glow *= fade;

    float hot = clamp(heat, 0.0, 1.0);
    float tone = smoothstep(0.3, 1.0, density) * 0.85;
    vec3 col = mix(uColor.rgb, uAccent.rgb, max(tone, hot));
    vec3 lit = mix(col, vec3(1.0), 0.45 * hot);
    float alpha = M + glow * (1.0 - M);
    vec3 premul = lit * M + col * glow * (1.0 - M);
    vec3 composed = premul + uBackground.rgb * (1.0 - alpha);
    fragColor = vec4(composed, 1.0) * qt_Opacity;
}
