#version 440

layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;

layout(binding = 1) uniform sampler2D uAtlas;

layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;

    // 16-byte aligned vec4 / colors
    vec4 uBackground;
    vec4 uColor0;
    vec4 uColor1;
    vec4 uColor2;
    vec4 uColor3;
    vec4 uClick0; // xy = pos in p-space, z = age, w = envelope
    vec4 uClick1;
    vec4 uClick2;
    vec4 uClick3;

    // 8-byte aligned vec2s
    vec2 uResolution;
    vec2 uMouse; // in p-space

    // 4-byte aligned floats
    float uTime;
    float uGlyphTime;
    float uShape; // 0=horizon, 1=pinch, 2=rise, 3=eclipse
    float uScale;
    float uSoftness;
    float uFlow;
    float uCellSize;
    float uDensity;
    float uGlyphOpacity;
    float uGradientOpacity;
    float uGlow;
    float uFlicker;
    float uGrain;
    float uIntro;
    float uFrame;
    float uMousePresence;
    float uRadius;
    float uClickEffect; // 0=none, 1=wave, 2=burst
};

const float GLYPH_COUNT = 10.0;

float hash12(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
}

vec2 hash22(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.103, 0.0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.xx + q.yz) * q.zy) * 2.0 - 1.0;
}

float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    float a = dot(hash22(i), f);
    float b = dot(hash22(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0));
    float c = dot(hash22(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0));
    float d = dot(hash22(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0));
    return 0.5 + 0.5 * mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

vec3 horizonShape(vec2 p, float aspect, float time, out float order) {
    float span = 0.5 * max(aspect, 1.0);
    float x = p.x / span;
    float arch = -0.17 - 0.2 * x * x + 0.02 * sin(time * 0.6);
    float soft = mix(0.05, 0.22, uSoftness);
    float edge = p.y - arch;
    float rim = 0.38 * smoothstep(-soft, 0.42, edge);
    vec2 sun = vec2(0.08 * sin(time * 0.31) * span, 0.58);
    float spread = length((p - sun) / vec2(0.95 * span, 0.75));
    float sky = mix(0.55, 1.0, smoothstep(0.2, 0.95, spread));
    order = clamp(edge * 1.3, 0.0, 1.0);
    return vec3(rim, sky, smoothstep(0.18, 0.62, edge));
}

vec3 pinchShape(vec2 p, float aspect, float time, out float order) {
    float span = 0.5 * max(aspect, 0.75);
    float x = p.x / span;
    float sway = 0.02 * sin(x * 1.7 + time * 0.55);
    float breathe = 1.0 + 0.06 * sin(time * 0.8);
    float width = (0.13 + 0.22 * x * x) * breathe * mix(0.85, 1.2, uSoftness);
    float y = abs(p.y - sway) / width;
    float t = exp(-pow(y, 2.2)) * (0.42 + 0.58 * exp(-x * x * 1.8));
    order = clamp(abs(p.y - sway) * 2.4 + abs(x) * 0.3, 0.0, 1.0);
    return vec3(t, t, 0.0);
}

vec3 riseShape(vec2 p, float aspect, float time, out float order) {
    float wide = max(aspect, 0.9);
    vec2 center = vec2(0.05 * sin(time * 0.45) * wide, -0.7);
    vec2 radius = vec2(0.82 * wide, 0.64 * (1.0 + 0.04 * sin(time * 0.8)));
    float d = length((p - center) / radius);
    float soft = mix(0.6, 1.15, uSoftness);
    float t = clamp(pow(clamp(1.0 - d, 0.0, 1.0), soft) * 1.35, 0.0, 1.0);
    order = clamp((d - 0.2) * 1.3, 0.0, 1.0);
    return vec3(t, t, 0.0);
}

vec3 eclipseShape(vec2 p, float aspect, float time, out float order) {
    float fit = min(1.0, aspect * 1.25);
    float r = 0.23 * fit * (1.0 + 0.015 * sin(time * 0.9));
    float angle = atan(p.y, p.x);
    float rays = noise(vec2(cos(angle), sin(angle)) * 2.2 + time * 0.08) * 0.8 + 0.6;
    float d = length(p) - r;
    float reach = mix(0.07, 0.15, uSoftness) * rays * fit;
    float t = smoothstep(-0.006, 0.006 + 0.02 * uSoftness, d) * exp(-max(d, 0.0) / reach);
    order = clamp(d * 2.0, 0.0, 1.0);
    return vec3(t, t, 0.0);
}

vec4 toneRamp(float t) {
    float x = smoothstep(0.3, 1.0, t) * 3.0;
    vec3 c;
    if (x < 1.0) c = mix(uColor0.rgb, uColor1.rgb, x);
    else if (x < 2.0) c = mix(uColor1.rgb, uColor2.rgb, x - 1.0);
    else c = mix(uColor2.rgb, uColor3.rgb, clamp(x - 2.0, 0.0, 1.0));
    return vec4(c, smoothstep(0.0, 0.38, t));
}

float evalClick(vec4 c, vec2 p) {
    if (c.w <= 0.001) return 0.0;
    float d = length(p - c.xy);
    if (uClickEffect > 1.5) {
        float sz = 0.08 + 0.22 * (1.0 - exp(-c.z * 5.0));
        return (1.0 - smoothstep(sz * 0.6, sz, d)) * c.w;
    } else if (uClickEffect > 0.5) {
        return exp(-pow((d - c.z * 0.75) / 0.06, 2.0)) * c.w;
    }
    return 0.0;
}

vec4 evalField(vec2 uv, float aspect, out float revealOut, out float scrambleOut) {
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
    int sh = int(uShape + 0.5);
    vec2 q = p / max(0.2, uScale);
    vec2 warp = vec2(
        noise(q * 1.6 + vec2(0.0, uTime * 0.3)),
        noise(q * 1.6 + vec2(4.3, -uTime * 0.24))
    ) - 0.5;
    q += warp * uFlow * (sh == 3 ? 0.04 : 0.18);

    float order = 0.0;
    vec3 shp;
    if (sh == 1) shp = pinchShape(q, aspect, uTime, order);
    else if (sh == 2) shp = riseShape(q, aspect, uTime, order);
    else if (sh == 3) shp = eclipseShape(q, aspect, uTime, order);
    else shp = horizonShape(q, aspect, uTime, order);

    float reveal = clamp((uIntro * 1.45 - order) / 0.45, 0.0, 1.0);
    reveal = reveal * reveal * (3.0 - 2.0 * reveal);
    revealOut = reveal;

    float scramble = 0.0;
    if (uMousePresence > 0.001) {
        vec2 dm = p - uMouse;
        float rad = max(0.02, uRadius);
        scramble = max(scramble, uMousePresence * exp(-dot(dm, dm) / (rad * rad)));
    }
    scramble = max(scramble, evalClick(uClick0, p));
    scramble = max(scramble, evalClick(uClick1, p));
    scramble = max(scramble, evalClick(uClick2, p));
    scramble = max(scramble, evalClick(uClick3, p));
    scrambleOut = scramble;

    vec2 t = clamp(shp.xy * mix(0.7, 1.0, reveal), 0.0, 1.0);
    vec4 mixed = mix(toneRamp(t.x), toneRamp(t.y), shp.z);
    float alpha = mixed.a * reveal;
    return vec4(mixed.rgb * alpha, alpha);
}

void main() {
    float aspect = uResolution.x / max(1.0, uResolution.y);
    // WebGL-style bottom-up UV so horizon/rise match React Bits orientation
    vec2 uv = vec2(qt_TexCoord0.x, 1.0 - qt_TexCoord0.y);
    vec2 px = uv * uResolution;

    float baseReveal = 1.0;
    float baseScramble = 0.0;
    vec4 base = evalField(uv, aspect, baseReveal, baseScramble) * uGradientOpacity;

    // ASCII cell grid
    float cellH = max(6.0, uCellSize);
    float cellW = cellH * 0.6;
    vec2 cellSz = vec2(cellW, cellH);
    vec2 offset = (uResolution - ceil(uResolution / cellSz) * cellSz) * 0.5;
    vec2 coord = (px - offset) / cellSz;
    vec2 cell = floor(coord);
    vec2 local = fract(coord);
    vec2 cellUv = clamp(((cell + 0.5) * cellSz + offset) / uResolution, vec2(0.0), vec2(1.0));

    float cellReveal = 1.0;
    float cellScramble = 0.0;
    vec4 field = evalField(cellUv, aspect, cellReveal, cellScramble);

    float luma = dot(field.rgb, vec3(0.2126, 0.7152, 0.0722));
    float pick = hash12(cell + 7.31);
    float level = hash12(cell * 1.73 + 4.1);
    float tick = floor(uGlyphTime * 9.0 + level * 9.0);
    float wobble = (hash12(cell * 2.31 + tick * 17.7) - 0.5) * uFlicker * 0.4 + (level - 0.5) * 0.1;
    float tone = clamp(pow(max(luma, 0.0), 0.75) + wobble, 0.0, 1.0);
    float idx = floor(tone * (GLYPH_COUNT - 1.0) + 0.5);

    float decode = max(cellScramble, 1.0 - cellReveal);
    if (decode > 0.02) {
        float frm = floor(uGlyphTime * 20.0);
        if (hash12(cell * 3.7 + frm * 5.3) < decode * 1.25) {
            idx = 1.0 + floor(hash12(cell + frm * 1.37) * (GLYPH_COUNT - 1.0));
        }
    }

    float present = step(pick, uDensity * mix(1.0, 0.3 + tone * 1.1, 0.55));
    float cutoff = smoothstep(0.03, 0.1, luma);

    // Sample glyph from horizontal 10-cell atlas (top-down V = 1.0 - local.y)
    vec2 atlasUv = vec2((idx + local.x) / GLYPH_COUNT, 1.0 - local.y);
    float coverage = texture(uAtlas, atlasUv).a;
    // Soft halo approximation around glyph
    float halo = 0.0;
    if (uGlow > 0.01) {
        vec2 du = vec2(1.5 / (GLYPH_COUNT * 60.0), 0.0);
        vec2 dv = vec2(0.0, 1.5 / 100.0);
        halo = (texture(uAtlas, atlasUv + du).a + texture(uAtlas, atlasUv - du).a
              + texture(uAtlas, atlasUv + dv).a + texture(uAtlas, atlasUv - dv).a) * 0.25;
    }

    float weight = uGlyphOpacity * present * cutoff * mix(1.0, 0.35 + 0.65 * level, 0.55);
    vec3 lightCol = field.rgb * 0.65 + vec3(0.04) * field.a;
    vec4 glyph = vec4(lightCol * (coverage * weight + halo * weight * uGlow * 0.7), 0.6 * field.a * coverage * weight);

    vec4 col = base + glyph;
    float grain = (hash12(px + uFrame * vec2(17.0, 59.0)) + hash12(px * 1.31 + uFrame * 7.0) - 1.0) * uGrain;
    float body = clamp(col.a, 0.0, 1.0);
    col.rgb += grain * (0.25 + body) * 0.5;
    col.a = clamp(col.a, 0.0, 1.0);
    col.rgb = clamp(col.rgb, 0.0, 1.0);

    vec3 composed = col.rgb + uBackground.rgb * (1.0 - col.a);
    fragColor = vec4(composed, 1.0) * qt_Opacity;
}
