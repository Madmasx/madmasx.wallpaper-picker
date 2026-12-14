#version 440

layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;

layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;

    // 16-byte aligned colors
    vec4 uBackground;
    vec4 uColorA;
    vec4 uColorB;
    vec4 uColorC;

    // 8-byte aligned vec2s
    vec2 uResolution;
    vec2 uMouse; // normalized [-aspect..aspect, -1..1]

    // 4-byte aligned floats
    float uTime;
    float uSpeed;
    float uRadius;
    float uGlow;
    float uMousePresence;
    float uPulseAge;
    float uPulseActive;
    float uOrbit;
};

float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
}

float vnoise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float plasmaNoise(vec2 p, float t) {
    float v = 0.0;
    float amp = 0.55;
    mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
    for (int i = 0; i < 4; ++i) {
        v += amp * vnoise2(p + vec2(t * 0.25, -t * 0.19));
        p = rot * p * 1.9 + vec2(1.9, 4.7);
        amp *= 0.48;
    }
    return v;
}

void main() {
    vec2 fragPx = vec2(qt_TexCoord0.x, 1.0 - qt_TexCoord0.y) * uResolution;
    float side = max(1.0, min(uResolution.x, uResolution.y));
    vec2 p = (fragPx - uResolution * 0.5) / side * 2.0;

    float t = uTime * uSpeed;
    float len = length(p);
    vec2 dir = len > 1e-5 ? p / len : vec2(1.0, 0.0);
    float ang = atan(dir.y, dir.x);

    // Smooth radial attraction toward cursor (never pinches)
    float mLen = length(uMouse);
    vec2 mDir = mLen > 1e-4 ? uMouse / mLen : vec2(1.0, 0.0);
    float mZone = uMousePresence * smoothstep(1.65, 0.3, mLen);
    float facing = exp((dot(dir, mDir) - 1.0) * 3.2);
    float cursorPull = facing * mZone * 0.045;

    // 2D liquid-plasma field sampled across the whole ring surface
    float neb = plasmaNoise(p * 1.25, t);
    float neb2 = plasmaNoise(p * 2.1 - vec2(t * 0.18, t * 0.22), t * 0.7);

    float pulseExpand = uPulseActive > 0.5
        ? sin(min(uPulseAge * 5.0, 3.14159)) * exp(-uPulseAge * 2.8) * 0.055
        : 0.0;

    float baseR = max(0.76, uRadius);
    float ringR = baseR + (neb - 0.5) * 0.055 + cursorPull + pulseExpand;
    float signedD = len - ringR;
    float absD = abs(signedD);

    // Thick, plush volumetric ring band:
    // - Rich inner nebula body bleeding from ~0.58*R up to R
    // - Luminous thick crest around R
    // - Soft outer glow fading smoothly to ~1.22*R
    float innerFade = smoothstep(ringR * 0.56, ringR * 0.94, len);
    float outerFade = smoothstep(ringR * 1.24, ringR * 0.96, len);
    float thickBand = innerFade * outerFade;

    float crest = exp(-absD * (9.5 / max(0.35, uGlow))) * smoothstep(ringR * 1.12, ringR * 0.94, len) * innerFade;
    float coreRidge = exp(-absD * 24.0) * innerFade * 0.75;
    float outerAtmosphere = exp(-max(signedD, 0.0) * 6.5) * smoothstep(ringR * 0.92, ringR * 1.0, len) * 0.38 * uGlow;

    // Wide, luminous orbiting spotlight + long silky comet tail
    vec2 orbPos = vec2(cos(uOrbit), sin(uOrbit)) * ringR;
    float orbDist = length(p - orbPos);
    float orbCore = (1.0 / (1.0 + orbDist * orbDist * 6.5)) * exp(-absD * 14.0) * 1.25;

    float lag = mod(uOrbit - ang + 3.14159265, 6.2831853) - 3.14159265;
    float orbTail = lag >= 0.0
        ? smoothstep(0.0, 0.28, lag) * exp(-lag * 2.1) * exp(-absD * 16.0) * 0.75
        : 0.0;

    // Click shockwave
    float echo = 0.0;
    if (uPulseActive > 0.5 && uPulseAge < 1.4) {
        float sr = ringR + uPulseAge * 0.5;
        float ed = abs(len - sr);
        echo = exp(-ed * 32.0) * pow(1.0 - uPulseAge / 1.4, 1.8) * 0.95;
    }

    // Lush swirling color gradient (deep indigo inner shadow -> violet/cyan plasma crest)
    float swirl = 0.5 + 0.5 * cos(ang + t * 0.95 + (neb2 - 0.5) * 1.8);
    vec3 vibrant = mix(uColorA.rgb, uColorB.rgb, swirl);
    vec3 volumetric = mix(uColorC.rgb, vibrant, clamp(crest * 1.15 + neb * 0.25, 0.0, 1.0));

    float boost = 1.0 + mZone * 0.20 + facing * mZone * 0.35;
    vec3 light = volumetric * (thickBand * (0.62 + 0.45 * neb) + crest * 0.85) * boost
               + vibrant * (outerAtmosphere + echo)
               + mix(vibrant, vec3(1.0), 0.32) * (coreRidge * 0.55 + orbCore + orbTail) * thickBand;

    // Filmic soft saturation (lush glow without harsh white clipping)
    vec3 mapped = 1.0 - exp(-light * 1.25);
    float lum = clamp(max(max(mapped.r, mapped.g), mapped.b), 0.0, 1.0);
    float dither = (hash21(fragPx + fract(uTime) * 19.0) - 0.5) / 255.0;

    vec3 composed = uBackground.rgb * (1.0 - lum * 0.92) + mapped + dither;
    fragColor = vec4(clamp(composed, 0.0, 1.0), 1.0) * qt_Opacity;
}
