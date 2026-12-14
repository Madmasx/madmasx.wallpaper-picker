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
};

float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
}

float vnoise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
    for (int i = 0; i < 4; ++i) {
        v += amp * vnoise2(p);
        p = rot * p * 2.05 + vec2(1.7, 9.2);
        amp *= 0.5;
    }
    return v;
}

void main() {
    float side = max(1.0, min(uResolution.x, uResolution.y));
    vec2 p = (vec2(qt_TexCoord0.x, 1.0 - qt_TexCoord0.y) * uResolution - uResolution * 0.5) / side * 2.0;

    float t = uTime * uSpeed;

    // Subtle gravitational pull toward cursor
    vec2 toMouse = uMouse - p;
    float mDist = length(toMouse);
    float pull = exp(-mDist * mDist * 2.4) * uMousePresence;
    vec2 q = p - normalize(toMouse + vec2(1e-5)) * (pull * 0.055);

    float len = length(q);
    float ang = atan(q.y, q.x);

    // Organic ring radius modulation via polar fBm
    vec2 polarSample = vec2(cos(ang), sin(ang)) * 1.45;
    float turb = fbm(polarSample + vec2(t * 0.32, -t * 0.24));
    float turb2 = fbm(polarSample * 2.1 - vec2(t * 0.45, t * 0.28));

    float pulseExpand = uPulseActive > 0.5 ? sin(min(uPulseAge * 5.0, 3.14159)) * exp(-uPulseAge * 3.0) * 0.06 : 0.0;
    float ringR = uRadius + (turb - 0.5) * 0.085 + pulseExpand;

    float d = abs(len - ringR);
    float innerMask = smoothstep(ringR * 0.55, ringR * 0.98, len);

    // Sharp plasma core + wide corona
    float core = exp(-d * 34.0) * 1.25;
    float midGlow = exp(-d * (10.5 / max(0.25, uGlow))) * 0.72 * innerMask;
    float outerCorona = exp(-max(len - ringR, 0.0) * 5.5) * smoothstep(ringR - 0.04, ringR + 0.02, len) * 0.35 * uGlow;

    // Dual orbiting specular comets along the ring
    float orb1 = ang - t * 1.35;
    float orb2 = ang + t * 0.92 + 2.4;
    float comet1 = pow(0.5 + 0.5 * cos(orb1), 7.0) * exp(-d * 24.0);
    float comet2 = pow(0.5 + 0.5 * cos(orb2), 5.0) * exp(-d * 18.0) * 0.65;

    // Click shockwave ring
    float shock = 0.0;
    if (uPulseActive > 0.5 && uPulseAge < 1.6) {
        float sr = ringR + uPulseAge * 0.55;
        shock = exp(-pow((len - sr) / 0.022, 2.0)) * (1.0 - uPulseAge / 1.6) * 0.95;
    }

    // Color blend driven by angle + turbulence
    float colorMix = 0.5 + 0.5 * sin(ang * 2.0 + t * 0.8 + turb2 * 3.5);
    vec3 ringCol = mix(uColorA.rgb, uColorB.rgb, colorMix);
    vec3 deepCol = mix(uColorC.rgb, ringCol, clamp(core + midGlow, 0.0, 1.0));

    vec3 light = deepCol * (core + midGlow + outerCorona)
               + mix(ringCol, vec3(1.0), 0.55) * (comet1 + comet2) * (1.0 + pull * 0.8)
               + ringCol * shock
               + ringCol * pull * exp(-d * 16.0) * 0.55;

    float alpha = clamp(max(max(light.r, light.g), light.b), 0.0, 1.0);
    vec3 composed = uBackground.rgb * (1.0 - alpha * 0.85) + clamp(light, 0.0, 1.0);
    fragColor = vec4(clamp(composed, 0.0, 1.0), 1.0) * qt_Opacity;
}
