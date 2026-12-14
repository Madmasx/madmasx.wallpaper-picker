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
const float TAU = 6.28318530718;

float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 19.19);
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

// Smooth domain-warped dark-mode aurora / horizon / eclipse field
float lightField(vec2 uv, float aspect, float t, int mode) {
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
    vec2 warp = vec2(
        gnoise(p * 1.9 + vec2(t * 0.22, -t * 0.14)),
        gnoise(p * 1.9 + vec2(-t * 0.16, t * 0.19) + vec2(4.1, 2.3))
    ) - 0.5;

    if (mode == 1) {
        // Silky multi-ribbon aurora curtain
        float w1 = 0.12 * sin(p.x * 2.4 + t * 0.75) + warp.y * 0.16;
        float w2 = -0.08 * cos(p.x * 3.1 - t * 0.55) + warp.x * 0.14;
        float b1 = 1.0 / (1.0 + pow((p.y - w1) / 0.12, 2.0));
        float b2 = 1.0 / (1.0 + pow((p.y - w2) / 0.16, 2.0)) * 0.55;
        return clamp((b1 + b2) * (0.58 + 0.35 * gnoise(p * 3.2 + warp)), 0.0, 0.92);
    } else if (mode == 2) {
        // Optical solar eclipse with silk corona rays
        float r = 0.24 * min(1.0, aspect);
        float d = length(p) - r;
        float ang = atan(p.y, p.x);
        float rays = 0.68 + 0.38 * gnoise(vec2(cos(ang), sin(ang)) * 2.4 + t * 0.28);
        float corona = (1.0 / (1.0 + max(d, 0.0) * max(d, 0.0) * (90.0 / max(0.4, rays))));
        return clamp(smoothstep(-0.006, 0.012, d) * corona * 0.92, 0.0, 0.92);
    }
    // Mode 0: Cinematic planetary horizon rim with soft atmospheric falloff
    float arch = -0.15 + 0.17 * p.x * p.x + warp.y * 0.08;
    float dist = p.y - arch;
    float rim = (1.0 / (1.0 + max(dist, 0.0) * max(dist, 0.0) * 68.0)) * smoothstep(-0.08, 0.025, dist) * 0.88;
    float atmo = exp(-max(dist - 0.04, 0.0) * 2.8) * smoothstep(-0.04, 0.14, dist) * 0.30;
    return clamp(rim + atmo, 0.0, 0.92);
}

vec3 rampColor(float v) {
    float t = clamp(v, 0.0, 1.0);
    if (t < 0.55) return mix(uColor0.rgb, uColor1.rgb, t / 0.55);
    return mix(uColor1.rgb, uColor2.rgb, (t - 0.55) / 0.45);
}

float clickWave(vec4 clk, vec2 uv, float aspect) {
    if (clk.w < 0.5) return 0.0;
    float d = length((uv - clk.xy) * vec2(aspect, 1.0));
    float r = clk.z * 0.72;
    return (1.0 / (1.0 + pow((d - r) / 0.045, 2.0))) * exp(-clk.z * 1.7);
}

void main() {
    float aspect = uResolution.x / max(1.0, uResolution.y);
    vec2 uv = vec2(qt_TexCoord0.x, 1.0 - qt_TexCoord0.y);
    vec2 px = uv * uResolution;
    float t = uTime * uSpeed;
    int mode = int(uMode + 0.5);

    float bgVal = lightField(uv, aspect, t, mode);
    vec3 gradCol = rampColor(bgVal) * smoothstep(0.02, 0.75, bgVal) * 0.46;

    // ASCII cell grid
    float ch = max(8.0, uCellPx);
    float cw = ch * 0.6;
    vec2 cellSz = vec2(cw, ch);
    vec2 cell = floor(px / cellSz);
    vec2 local = fract(px / cellSz);
    vec2 cellUv = clamp((cell + 0.5) * cellSz / uResolution, vec2(0.0), vec2(1.0));

    float cellVal = lightField(cellUv, aspect, t, mode);
    float h = hash21(cell);

    float tick = floor(uTime * 7.0 + h * 11.0);
    float flick = (hash21(cell + tick * 3.17) - 0.5) * 0.16;

    // Cursor decode spotlight & click shockwave
    float scramble = 0.0;
    if (uMousePresence > 0.01) {
        float dm = length((cellUv - uMouse) * vec2(aspect, 1.0));
        scramble = max(scramble, exp(-dm * dm * 42.0) * uMousePresence);
    }
    scramble = max(scramble, clickWave(uClick0, cellUv, aspect));
    scramble = max(scramble, clickWave(uClick1, cellUv, aspect));

    float tone = clamp(cellVal + flick, 0.0, 1.0);
    float idx = floor(tone * (GLYPHS - 1.0) + 0.5);
    if (scramble > 0.08) {
        float frm = floor(uTime * 16.0);
        if (hash21(cell * 2.1 + frm * 4.3) < scramble) {
            idx = 1.0 + floor(hash21(cell + frm * 1.9) * (GLYPHS - 1.0));
        }
    }

    vec2 atlasUv = vec2((idx + local.x) / GLYPHS, 1.0 - local.y);
    float glyphAlpha = texture(uAtlas, atlasUv).a;
    float present = step(h * 0.90, cellVal * 1.18 + scramble * 0.55);
    float gMask = glyphAlpha * present * smoothstep(0.04, 0.16, cellVal + scramble * 0.35);

    // Subtle terminal scanline polish
    float scanline = 0.96 + 0.04 * sin(px.y * 1.57079);

    vec3 glyphCol = mix(rampColor(cellVal), uColor2.rgb, 0.22 + scramble * 0.45);
    vec3 energy = gradCol + glyphCol * gMask * (0.58 + 0.26 * uGlow);

    // Luminance-preserving rolloff (keeps saturated glow, zero harsh white blowout)
    float luma = dot(energy, vec3(0.2126, 0.7152, 0.0722));
    vec3 mapped = energy * ((luma / (1.0 + luma * 0.52)) / max(luma, 1e-5));
    float dither = (hash21(px + fract(uTime) * 19.0) - 0.5) / 255.0;
    float alpha = clamp(max(max(mapped.r, mapped.g), mapped.b), 0.0, 1.0);

    vec3 combined = (uBackground.rgb * (1.0 - alpha * 0.80) + mapped) * scanline + dither;
    fragColor = vec4(clamp(combined, 0.0, 1.0), 1.0) * qt_Opacity;
}
