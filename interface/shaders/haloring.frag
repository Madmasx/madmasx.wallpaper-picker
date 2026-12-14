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

const float PI = 3.14159265359;
const float TAU = 6.28318530718;

// Smooth 2D gradient noise (Perlin-style, zero blocky artifacts)
vec2 grad2(vec2 i) {
    float a = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453123) * TAU;
    return vec2(cos(a), sin(a));
}

float gnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    float a = dot(grad2(i + vec2(0.0, 0.0)), f - vec2(0.0, 0.0));
    float b = dot(grad2(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0));
    float c = dot(grad2(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0));
    float d = dot(grad2(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y) * 0.5 + 0.5;
}

float fbmSilk(vec2 p) {
    float v = 0.0;
    float a = 0.52;
    mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
    for (int i = 0; i < 4; ++i) {
        v += a * gnoise(p);
        p = rot * p * 1.92 + vec2(3.1, 1.7);
        a *= 0.48;
    }
    return v;
}

float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
}

// Evaluates optical ring intensity at radius r with chromatic offset
float ringProfile(float r, float R, float glowAmt) {
    float d = r - R;
    // Deep velvet hollow center, razor-crisp outer lip, true optical inverse-square bloom
    float innerMask = smoothstep(R * 0.56, R * 0.995, r);
    float crispRim = (1.0 / (1.0 + d * d * 2800.0)) * 1.15;
    float innerVelvet = (1.0 / (1.0 + max(-d, 0.0) * 14.0)) * innerMask * smoothstep(R * 1.03, R * 0.98, r) * 0.78;
    float outerLens = (1.0 / (1.0 + max(d, 0.0) * max(d, 0.0) * (110.0 / max(0.3, glowAmt)))) * smoothstep(R * 0.95, R * 1.0, r) * 0.52 * glowAmt;
    return crispRim + innerVelvet + outerLens;
}

void main() {
    vec2 fragPx = vec2(qt_TexCoord0.x, 1.0 - qt_TexCoord0.y) * uResolution;
    float side = max(1.0, min(uResolution.x, uResolution.y));
    vec2 p = (fragPx - uResolution * 0.5) / side * 2.0;

    float t = uTime * uSpeed;
    float len = length(p);
    vec2 dir = len > 1e-5 ? p / len : vec2(1.0, 0.0);
    float ang = atan(dir.y, dir.x);

    // Smooth radial magnetic reach toward cursor (zero pinch)
    float mLen = length(uMouse);
    vec2 mDir = mLen > 1e-4 ? uMouse / mLen : vec2(1.0, 0.0);
    float mZone = uMousePresence * smoothstep(1.75, 0.25, mLen);
    float facing = exp((dot(dir, mDir) - 1.0) * 3.0);
    float pull = facing * mZone * 0.048 * smoothstep(0.25, 0.75, len);

    // Domain-warped silky turbulence sampled smoothly around the ring
    vec2 circleCoord = vec2(cos(ang), sin(ang));
    vec2 warp = vec2(
        fbmSilk(circleCoord * 1.3 + vec2(t * 0.18, -t * 0.14)),
        fbmSilk(circleCoord * 1.3 + vec2(-t * 0.15, t * 0.21) + vec2(4.2, 1.9))
    ) - 0.5;
    float silk = fbmSilk(p * 1.35 + warp * 0.55 + vec2(t * 0.12, -t * 0.09));

    // Spring pulse on click
    float clickSpring = uPulseActive > 0.5
        ? sin(min(uPulseAge * 5.8, PI)) * exp(-uPulseAge * 3.0) * 0.055
        : 0.0;

    float baseR = max(0.76, uRadius);
    float R = baseR + (silk - 0.5) * 0.036 + pull + clickSpring;

    // Chromatic prism dispersion across the luminous rim (subtle optical lensing)
    float disp = 0.0085 * (1.0 + facing * mZone * 0.9);
    float profR = ringProfile(len - disp, R, uGlow);
    float profG = ringProfile(len,        R, uGlow);
    float profB = ringProfile(len + disp, R, uGlow);

    // Intertwined liquid-plasma caustic filaments weaving inside the ring
    float ribbon1Off = sin(ang * 2.0 - t * 0.95 + warp.x * 4.5) * 0.026;
    float ribbon2Off = cos(ang * 3.0 + t * 0.72 + warp.y * 4.2) * 0.034;
    float dRib1 = abs(len - (R - 0.018 + ribbon1Off));
    float dRib2 = abs(len - (R - 0.032 + ribbon2Off));
    float rib1 = (1.0 / (1.0 + dRib1 * dRib1 * 5500.0)) * smoothstep(R * 0.65, R * 0.98, len) * 0.65;
    float rib2 = (1.0 / (1.0 + dRib2 * dRib2 * 4200.0)) * smoothstep(R * 0.60, R * 0.98, len) * 0.45;

    // Orbiting luminous flare + long sleek comet tail tracking cursor
    vec2 orbPos = vec2(cos(uOrbit), sin(uOrbit)) * R;
    float orbD = length(p - orbPos);
    float absD = abs(len - R);
    float orbFlare = (1.0 / (1.0 + orbD * orbD * 18.0)) * (1.0 / (1.0 + absD * absD * 900.0)) * 1.45;
    float orbHalo = (1.0 / (1.0 + orbD * orbD * 5.5)) * (1.0 / (1.0 + absD * 22.0)) * 0.45;

    float lag = mod(uOrbit - ang + PI, TAU) - PI;
    float cometTail = lag >= 0.0
        ? smoothstep(0.0, 0.16, lag) * exp(-lag * 2.2) * (1.0 / (1.0 + absD * absD * 2400.0)) * 0.95
        : 0.0;

    // Crisp gravitational ripple ring on click
    float shock = 0.0;
    if (uPulseActive > 0.5 && uPulseAge < 1.5) {
        float sr = R + uPulseAge * 0.56;
        float sd = abs(len - sr);
        float fade = pow(1.0 - uPulseAge / 1.5, 2.0);
        shock = (1.0 / (1.0 + sd * sd * 3600.0)) * fade * 1.25;
    }

    // Jewel-like color swirl (rich saturated violet <-> electric cyan over deep abyss indigo)
    float swirl = 0.5 + 0.5 * cos(ang * 1.0 - t * 0.85 + (silk - 0.5) * 2.6);
    vec3 colMain = mix(uColorA.rgb, uColorB.rgb, swirl);
    vec3 colAlt  = mix(uColorB.rgb, uColorA.rgb, swirl);

    // Chromatic rim tinting
    vec3 rimRGB = vec3(
        mix(uColorC.r, colMain.r, clamp(profR, 0.0, 1.0)) * profR,
        mix(uColorC.g, colMain.g, clamp(profG, 0.0, 1.0)) * profG,
        mix(uColorC.b, colMain.b, clamp(profB, 0.0, 1.0)) * profB
    );

    float wake = 1.0 + mZone * 0.16 + facing * mZone * 0.35;
    vec3 energy = rimRGB * wake
                + colMain * (rib1 * 0.85 + shock + orbHalo)
                + colAlt  * (rib2 * 0.75)
                + mix(colMain, vec3(1.0), 0.55) * (orbFlare + cometTail * 0.85);

    // Soft atmospheric ambient aura fading smoothly to zero (no hard cutoff edge)
    float ambientDist = abs(len - R);
    float ambient = (1.0 / (1.0 + ambientDist * ambientDist * 14.0)) * 0.14 * uGlow;
    energy += mix(uColorC.rgb, colMain, 0.45) * ambient;

    // Preserve rich color saturation under bright peaks (luminance-based ACES rolloff)
    float luma = dot(energy, vec3(0.2126, 0.7152, 0.0722));
    float mappedLuma = luma / (1.0 + luma * 0.58);
    vec3 mapped = energy * (mappedLuma / max(luma, 1e-5));

    // Micro-dither eliminates 8-bit dark gradient banding
    float dither = (hash21(fragPx + fract(uTime) * 23.0) - 0.5) / 255.0;
    float alpha = clamp(max(max(mapped.r, mapped.g), mapped.b), 0.0, 1.0);
    vec3 composed = uBackground.rgb * (1.0 - alpha * 0.90) + mapped + dither;

    fragColor = vec4(clamp(composed, 0.0, 1.0), 1.0) * qt_Opacity;
}
