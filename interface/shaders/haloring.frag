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

float smoothFbm(vec2 p) {
    float v = 0.0;
    float amp = 0.55;
    mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
    for (int i = 0; i < 3; ++i) {
        v += amp * vnoise2(p);
        p = rot * p * 1.85 + vec2(2.3, 5.7);
        amp *= 0.45;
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

    // Smooth radial attraction toward cursor (zero pinching)
    float mLen = length(uMouse);
    vec2 mDir = mLen > 1e-4 ? uMouse / mLen : vec2(1.0, 0.0);
    float mZone = uMousePresence * smoothstep(1.6, 0.35, mLen);
    float facing = exp((dot(dir, mDir) - 1.0) * 3.4);
    float cursorPull = facing * mZone * 0.036;

    // Gentle organic breathing on the ring contour
    vec2 unitP = vec2(cos(ang), sin(ang));
    float n = smoothFbm(unitP * 1.1 + vec2(t * 0.24, -t * 0.18));
    float pulseExpand = uPulseActive > 0.5
        ? sin(min(uPulseAge * 5.2, 3.14159)) * exp(-uPulseAge * 3.0) * 0.05
        : 0.0;

    float ringR = uRadius + (n - 0.5) * 0.034 + cursorPull + pulseExpand;
    float signedD = len - ringR;
    float absD = abs(signedD);

    // 3D portal-ring profile: crisp glowing outer lip + deep velvety inward bleed
    float outerCut = smoothstep(ringR * 1.06, ringR * 0.99, len);
    float innerFade = smoothstep(ringR * 0.62, ringR * 0.96, len);
    float rimGlow = (1.0 / (1.0 + absD * (11.5 / max(0.3, uGlow)))) * outerCut * innerFade;

    // Deep atmospheric inner body (gives the lush, soft volumetric ring depth)
    float innerBody = smoothstep(ringR * 0.58, ringR * 0.99, len)
                    * smoothstep(ringR * 1.18, ringR * 0.96, len)
                    * (0.65 + 0.35 * n);

    // Subtle soft outer halo beyond the lip
    float outerHalo = exp(-max(signedD, 0.0) * 14.0) * step(0.0, signedD) * 0.22 * uGlow;

    // Orbiting specular light + silky trailing arc along the ring
    vec2 orbPos = vec2(cos(uOrbit), sin(uOrbit)) * ringR;
    float orbDist = length(p - orbPos);
    float orbSpot = (1.0 / (1.0 + orbDist * orbDist * 9.0)) * (1.0 / (1.0 + absD * 38.0));

    float lag = mod(uOrbit - ang + 3.14159265, 6.2831853) - 3.14159265;
    float orbTrail = lag >= 0.0
        ? smoothstep(0.0, 0.22, lag) * exp(-lag * 2.5) * (1.0 / (1.0 + absD * 34.0)) * 0.55
        : 0.0;

    // Expanding echo ring on click
    float echo = 0.0;
    if (uPulseActive > 0.5 && uPulseAge < 1.4) {
        float sr = ringR + uPulseAge * 0.48;
        float ed = abs(len - sr);
        echo = (1.0 / (1.0 + ed * 55.0)) * smoothstep(0.10, 0.0, ed) * pow(1.0 - uPulseAge / 1.4, 2.0);
    }

    // Lush swirling violet/cyan gradient over deep indigo base
    float swirl = 0.5 + 0.5 * cos(ang + t * 1.15);
    vec3 rimCol = mix(uColorA.rgb, uColorB.rgb, swirl);
    vec3 baseCol = mix(uColorC.rgb, rimCol, clamp(rimGlow * 1.15, 0.0, 1.0));

    float awake = 1.0 + mZone * 0.18 + facing * mZone * 0.32;
    vec3 energy = baseCol * innerBody * awake
                + mix(rimCol, vec3(1.0), 0.35) * (orbSpot * 1.15 + orbTrail) * outerCut
                + rimCol * (outerHalo + echo * 0.9);

    // Crisp specular ridge on the hottest part of the rim
    float hot = pow(clamp(rimGlow * innerBody, 0.0, 1.0), 2.8);
    energy += mix(rimCol, vec3(1.0), 0.28) * hot * (0.32 + facing * mZone * 0.28);

    vec3 finalCol = clamp(energy, 0.0, 1.0);
    float alpha = clamp(max(max(finalCol.r, finalCol.g), finalCol.b), 0.0, 1.0);
    float dither = (hash21(fragPx + fract(uTime) * 19.0) - 0.5) / 255.0;

    vec3 composed = uBackground.rgb * (1.0 - alpha) + finalCol + dither;
    fragColor = vec4(clamp(composed, 0.0, 1.0), 1.0) * qt_Opacity;
}
