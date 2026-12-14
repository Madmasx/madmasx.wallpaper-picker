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

    // Smooth radial attraction toward cursor (never pinches or folds the ring)
    float mLen = length(uMouse);
    vec2 mDir = mLen > 1e-4 ? uMouse / mLen : vec2(1.0, 0.0);
    float mZone = uMousePresence * smoothstep(1.65, 0.35, mLen);
    float facing = exp((dot(dir, mDir) - 1.0) * 3.8);
    float cursorBulge = facing * mZone * 0.032;

    // Silky, geometrically clean ring with very subtle organic breathing
    vec2 unitCircle = vec2(cos(ang), sin(ang));
    float breathe = (smoothFbm(unitCircle * 1.15 + vec2(t * 0.22, -t * 0.16)) - 0.5) * 0.022;
    float flow = smoothFbm(unitCircle * 2.1 - vec2(t * 0.35, t * 0.24));

    float pulseExpand = uPulseActive > 0.5
        ? sin(min(uPulseAge * 5.2, 3.14159)) * exp(-uPulseAge * 3.2) * 0.045
        : 0.0;

    float ringR = uRadius + breathe + cursorBulge + pulseExpand;
    float signedD = len - ringR;
    float d = abs(signedD);

    // Clean inner cavity cutoff so the center stays deep and velvety
    float innerWall = smoothstep(ringR * 0.68, ringR * 0.99, len);
    float outerFade = smoothstep(ringR + 0.48, ringR, len);

    // Layered energy profile: razor core + velvety body + soft atmospheric bloom
    float thinCore = exp(-d * 62.0) * 0.95;
    float silkyBody = exp(-d * 19.0) * 0.68 * innerWall;
    float innerHalo = exp(-max(-signedD, 0.0) * 14.0) * smoothstep(ringR * 0.52, ringR, len) * 0.28 * uGlow;
    float outerBloom = exp(-max(signedD, 0.0) * (6.2 / max(0.3, uGlow))) * outerFade * 0.42 * uGlow;

    // Sleek orbiting highlight with smooth exponential tail
    float orbitAng = t * 1.15;
    float diff = mod(orbitAng - ang + 3.14159265, 6.2831853) - 3.14159265;
    float tail = diff >= 0.0
        ? exp(-diff * 2.4) * smoothstep(0.0, 0.08, diff + 0.08)
        : exp(diff * 16.0);
    float comet = tail * exp(-d * 34.0) * 0.85;

    // Subtle secondary specular under cursor
    float cursorLit = facing * mZone * exp(-d * 24.0) * 0.55;

    // Expanding shockwave ring on click
    float shock = 0.0;
    if (uPulseActive > 0.5 && uPulseAge < 1.5) {
        float sr = ringR + uPulseAge * 0.52;
        shock = exp(-pow((len - sr) / 0.014, 2.0)) * pow(1.0 - uPulseAge / 1.5, 1.8) * 0.85;
    }

    // Rich swirling color palette along the ring
    float swirl = 0.5 + 0.5 * cos(ang * 1.0 - t * 0.75 + flow * 2.4);
    vec3 primary = mix(uColorA.rgb, uColorB.rgb, swirl);
    vec3 shadow = mix(uColorC.rgb, primary, clamp(silkyBody + thinCore, 0.0, 1.0));

    vec3 energy = shadow * (silkyBody + innerHalo + outerBloom)
                + primary * (thinCore * 0.85 + shock + cursorLit)
                + mix(primary, vec3(1.0), 0.55) * (comet + thinCore * 0.32);

    // Smooth filmic rolloff: keeps colors rich and prevents flat white blowout
    vec3 mapped = energy / (energy + vec3(0.72));
    float lum = clamp(max(max(mapped.r, mapped.g), mapped.b), 0.0, 1.0);
    float dither = (hash21(fragPx + fract(uTime) * 19.0) - 0.5) / 255.0;

    vec3 composed = uBackground.rgb * (1.0 - lum * 0.88) + mapped + dither;
    fragColor = vec4(clamp(composed, 0.0, 1.0), 1.0) * qt_Opacity;
}
