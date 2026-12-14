#version 440

layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;

layout(binding = 1) uniform sampler2D uAtlas;

layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;

    // 16-byte aligned colors & clicks
    vec4 uBackground;
    vec4 uColor0;
    vec4 uColor1;
    vec4 uColor2;
    vec4 uClick0; // xy = norm uv, z = age, w = active
    vec4 uClick1;

    // 8-byte aligned vec2s
    vec2 uResolution;
    vec2 uMouse; // norm uv

    // 4-byte aligned floats
    float uTime;
    float uSpeed;
    float uMode; // 0=horizon, 1=aurora ribbon, 2=eclipse
    float uCellPx;
    float uGlow;
    float uMousePresence;
};

const float GLYPHS = 10.0;

float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 19.19);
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

// Evaluates original smooth light field in [0,1] for (uv, mode)
float lightField(vec2 uv, float aspect, float t, int mode) {
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
    float warp = (vnoise(p * 2.2 + vec2(t * 0.25, -t * 0.18)) - 0.5) * 0.14;
    if (mode == 1) {
        // Flowing aurora ribbon across the middle
        float wave = 0.14 * sin(p.x * 2.6 + t * 0.85) + warp;
        float band = exp(-pow((p.y - wave) / 0.22, 2.0));
        return clamp(band * (0.75 + 0.35 * vnoise(p * 3.5 + t * 0.3)), 0.0, 1.0);
    } else if (mode == 2) {
        // Dark disc with luminous corona (eclipse)
        float r = 0.24 * min(1.0, aspect);
        float d = length(p) - r;
        float rays = 0.75 + 0.35 * vnoise(vec2(atan(p.y, p.x) * 2.5, t * 0.35));
        return clamp(smoothstep(-0.01, 0.015, d) * exp(-max(d, 0.0) / (0.14 * rays)), 0.0, 1.0);
    }
    // Mode 0: Horizon arch glowing from below/above
    float arch = -0.18 + 0.16 * p.x * p.x + warp * 0.6;
    float dist = p.y - arch;
    float glowBand = exp(-max(dist, 0.0) * 2.4) * smoothstep(-0.18, 0.08, dist);
    float sky = smoothstep(-0.1, 0.55, dist) * 0.45;
    return clamp(glowBand * 1.15 + sky, 0.0, 1.0);
}

vec3 rampColor(float v) {
    if (v < 0.5) return mix(uColor0.rgb, uColor1.rgb, v * 2.0);
    return mix(uColor1.rgb, uColor2.rgb, (v - 0.5) * 2.0);
}

float clickWave(vec4 clk, vec2 uv, float aspect) {
    if (clk.w < 0.5) return 0.0;
    float d = length((uv - clk.xy) * vec2(aspect, 1.0));
    float r = clk.z * 0.75;
    return exp(-pow((d - r) / 0.06, 2.0)) * exp(-clk.z * 1.8);
}

void main() {
    float aspect = uResolution.x / max(1.0, uResolution.y);
    // Flip Y so horizon rises upward naturally
    vec2 uv = vec2(qt_TexCoord0.x, 1.0 - qt_TexCoord0.y);
    vec2 px = uv * uResolution;
    float t = uTime * uSpeed;
    int mode = int(uMode + 0.5);

    float bgVal = lightField(uv, aspect, t, mode);
    vec3 gradCol = rampColor(bgVal) * smoothstep(0.02, 0.65, bgVal);

    // ASCII cell grid
    float ch = max(8.0, uCellPx);
    float cw = ch * 0.6;
    vec2 cellSz = vec2(cw, ch);
    vec2 cell = floor(px / cellSz);
    vec2 local = fract(px / cellSz);
    vec2 cellUv = clamp((cell + 0.5) * cellSz / uResolution, vec2(0.0), vec2(1.0));

    float cellVal = lightField(cellUv, aspect, t, mode);
    float h = hash21(cell);

    // Subtle character flicker
    float tick = floor(uTime * 7.5 + h * 11.0);
    float flick = (hash21(cell + tick * 3.17) - 0.5) * 0.16;

    // Cursor scramble & click decode wave
    float scramble = 0.0;
    if (uMousePresence > 0.01) {
        float dm = length((cellUv - uMouse) * vec2(aspect, 1.0));
        scramble = max(scramble, exp(-dm * dm * 48.0) * uMousePresence);
    }
    scramble = max(scramble, clickWave(uClick0, cellUv, aspect));
    scramble = max(scramble, clickWave(uClick1, cellUv, aspect));

    float tone = clamp(cellVal + flick, 0.0, 1.0);
    float idx = floor(tone * (GLYPHS - 1.0) + 0.5);
    if (scramble > 0.08) {
        float frm = floor(uTime * 18.0);
        if (hash21(cell * 2.1 + frm * 4.3) < scramble) {
            idx = 1.0 + floor(hash21(cell + frm * 1.9) * (GLYPHS - 1.0));
        }
    }

    vec2 atlasUv = vec2((idx + local.x) / GLYPHS, 1.0 - local.y);
    float glyphAlpha = texture(uAtlas, atlasUv).a;
    float present = step(h * 0.85, cellVal * 1.25 + scramble * 0.5);
    float gMask = glyphAlpha * present * smoothstep(0.04, 0.14, cellVal + scramble * 0.3);

    vec3 glyphCol = mix(rampColor(cellVal), vec3(1.0), 0.25 + scramble * 0.4);
    vec3 combined = uBackground.rgb * (1.0 - smoothstep(0.0, 0.85, bgVal) * 0.75)
                  + gradCol * 0.72
                  + glyphCol * gMask * (0.75 + 0.35 * uGlow);

    fragColor = vec4(clamp(combined, 0.0, 1.0), 1.0) * qt_Opacity;
}
