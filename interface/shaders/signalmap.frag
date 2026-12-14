#version 440

layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;

layout(binding = 1) uniform sampler2D uWorldMask;

layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;

    // 16-byte aligned colors & click slots
    vec4 uBackground;
    vec4 uDotColor;
    vec4 uSignalColor;
    vec4 uAccentColor;
    vec4 uClick0; // xy = mapUv*vec2(2,1) pos, z = age, w = active
    vec4 uClick1;

    // 8-byte aligned vec2s
    vec2 uResolution;
    vec2 uMouse; // mapUv pos

    // 4-byte aligned floats
    float uTime;
    float uSpeed;
    float uDotDensity;
    float uGlow;
    float uMousePresence;
};

float hash12(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
}

vec2 distToSeg(vec2 p, vec2 a, vec2 b) {
    vec2 pa = p - a;
    vec2 ba = b - a;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
    return vec2(length(pa - ba * h), h);
}

vec2 quadBezier(vec2 a, vec2 c, vec2 b, float t) {
    float u = 1.0 - t;
    return u * u * a + 2.0 * u * t * c + t * t * b;
}

// Optical glowing Bezier signal arc between city A and city B
vec3 evalArc(vec2 p, vec2 a, vec2 b, float archHeight, float phase, float duration) {
    vec2 mid = (a + b) * 0.5;
    float span = length(b - a);
    vec2 ctrl = mid + vec2(0.0, -archHeight * (0.28 + 0.36 * span));

    float cycle = fract(uTime * uSpeed / duration + phase);
    float travelT = clamp(cycle / 0.72, 0.0, 1.0);
    float arriveT = clamp((cycle - 0.72) / 0.28, 0.0, 1.0);

    float ring = 0.0;
    if (arriveT > 0.0 && arriveT < 1.0) {
        float db = length(p - b);
        float rr = arriveT * 0.036;
        ring = (1.0 / (1.0 + pow((db - rr) / 0.0028, 2.0))) * pow(1.0 - arriveT, 2.0);
    }

    vec2 bmin = min(min(a, b), ctrl) - vec2(0.035);
    vec2 bmax = max(max(a, b), ctrl) + vec2(0.035);
    if (p.x < bmin.x || p.x > bmax.x || p.y < bmin.y || p.y > bmax.y) {
        return vec3(0.0, 0.0, ring);
    }

    float minD = 99.0;
    float bestT = 0.0;
    const int STEPS = 12;
    vec2 prev = a;
    for (int i = 1; i <= STEPS; ++i) {
        float t1 = float(i) / float(STEPS);
        vec2 cur = quadBezier(a, ctrl, b, t1);
        vec2 ds = distToSeg(p, prev, cur);
        if (ds.x < minD) {
            minD = ds.x;
            bestT = (float(i - 1) + ds.y) / float(STEPS);
        }
        prev = cur;
    }

    // Optical inverse-square arc filament
    float baseArc = (1.0 / (1.0 + minD * minD * 180000.0)) * 0.26
                  + (1.0 / (1.0 + minD * minD * 22000.0)) * 0.06;

    float packet = 0.0;
    if (cycle < 0.76) {
        float distBehind = travelT - bestT;
        if (distBehind >= -0.02 && distBehind <= 0.28) {
            float trail = distBehind >= 0.0
                ? exp(-distBehind * 12.5)
                : exp(-abs(distBehind) * 95.0);
            float core = (1.0 / (1.0 + minD * minD * 260000.0)) * 1.55
                       + (1.0 / (1.0 + minD * minD * 28000.0)) * 0.45;
            float fadeEnds = smoothstep(0.0, 0.06, travelT) * smoothstep(0.76, 0.68, cycle);
            packet = core * trail * fadeEnds;
        }
    }

    return vec3(baseArc, packet, ring);
}

float cityBeacon(vec2 p, vec2 c, float phase) {
    float d = length(p - c);
    float core = smoothstep(0.0052, 0.0016, d) * 1.2;
    float halo = (1.0 / (1.0 + d * d * 18000.0)) * 0.55;
    float pulse = 0.65 + 0.35 * sin(uTime * 2.2 + phase * 6.2831);
    float ringR = fract(uTime * 0.35 + phase) * 0.022;
    float ring = exp(-pow((d - ringR) / 0.0018, 2.0)) * (1.0 - ringR / 0.022) * 0.35;
    return core + halo * pulse + ring;
}

float clickRadar(vec4 clk, vec2 p) {
    if (clk.w < 0.5) return 0.0;
    float d = length(p - clk.xy);
    float r = clk.z * 0.24;
    return (1.0 / (1.0 + pow((d - r) / 0.009, 2.0))) * exp(-clk.z * 1.35);
}

void main() {
    float aspect = uResolution.x / max(1.0, uResolution.y);
    vec2 uv = qt_TexCoord0;
    vec2 px = uv * uResolution;
    vec2 centered = uv - 0.5;
    float mapAspect = 2.0;
    vec2 mapUv;
    if (aspect > mapAspect) {
        mapUv = vec2(centered.x * (aspect / mapAspect) / 0.92 + 0.5, centered.y / 0.92 + 0.5);
    } else {
        mapUv = vec2(centered.x / 0.94 + 0.5, centered.y * (mapAspect / aspect) / 0.94 + 0.5);
    }

    // Subtle deep radial vignette backdrop
    float vig = 1.0 - dot(centered * 1.12, centered * 1.12);
    vec3 bg = uBackground.rgb * (0.80 + 0.30 * clamp(vig, 0.0, 1.0));

    // Subtle longitude/latitude graticule
    vec2 grat = abs(fract(mapUv * vec2(12.0, 6.0) + 0.5) - 0.5);
    float gridLine = (smoothstep(0.007, 0.0, grat.x) + smoothstep(0.007, 0.0, grat.y)) * 0.032;
    vec3 energy = uDotColor.rgb * gridLine;

    // Gentle horizontal radar scan wave sweeping across the globe
    float sweepX = fract(uTime * 0.065);
    float sweepDist = mod(sweepX - mapUv.x + 1.0, 1.0);
    float radarSweep = smoothstep(0.0, 0.015, sweepDist) * exp(-sweepDist * 14.0) * 0.45;

    if (mapUv.x >= 0.0 && mapUv.x <= 1.0 && mapUv.y >= 0.0 && mapUv.y <= 1.0) {
        vec2 gridDims = vec2(uDotDensity * 2.0, uDotDensity);
        vec2 cell = floor(mapUv * gridDims);
        vec2 local = fract(mapUv * gridDims) - 0.5;
        vec2 sampleUv = (cell + 0.5) / gridDims;
        float land = texture(uWorldMask, sampleUv).a;

        float r = length(local);
        float dotMask = smoothstep(0.36, 0.14, r);

        float h = hash12(cell);
        float shimmer = 0.72 + 0.28 * sin(uTime * 1.3 + h * 18.0 + sampleUv.x * 5.0);

        float cursorBoost = 0.0;
        if (uMousePresence > 0.01) {
            float dm = length((sampleUv - uMouse) * vec2(2.0, 1.0));
            cursorBoost = (1.0 / (1.0 + dm * dm * 28.0)) * exp(-dm * dm * 4.0) * uMousePresence;
        }

        float ping = clickRadar(uClick0, sampleUv * vec2(2.0, 1.0))
                   + clickRadar(uClick1, sampleUv * vec2(2.0, 1.0));

        if (land > 0.35) {
            vec3 dCol = mix(uDotColor.rgb, uAccentColor.rgb, clamp(cursorBoost * 0.85 + ping * 0.85 + radarSweep * 0.5, 0.0, 1.0));
            float brightness = 0.44 * shimmer + radarSweep * 0.48 + cursorBoost * 0.90 + ping * 0.95;
            energy += dCol * dotMask * brightness;
        } else {
            float oceanDot = smoothstep(0.15, 0.05, r) * (0.04 + radarSweep * 0.07 + ping * 0.20);
            energy += uDotColor.rgb * oceanDot;
        }
    }

    vec2 p = mapUv * vec2(2.0, 1.0);

    // 13 major world hub cities
    vec2 SF  = vec2(0.160 * 2.0, 0.290);
    vec2 MEX = vec2(0.225 * 2.0, 0.392);
    vec2 NY  = vec2(0.294 * 2.0, 0.274);
    vec2 SAO = vec2(0.371 * 2.0, 0.631);
    vec2 LON = vec2(0.500 * 2.0, 0.214);
    vec2 MAD = vec2(0.490 * 2.0, 0.276);
    vec2 FRA = vec2(0.524 * 2.0, 0.222);
    vec2 LAG = vec2(0.509 * 2.0, 0.464);
    vec2 DXB = vec2(0.654 * 2.0, 0.360);
    vec2 BOM = vec2(0.702 * 2.0, 0.394);
    vec2 SIN = vec2(0.788 * 2.0, 0.493);
    vec2 TYO = vec2(0.888 * 2.0, 0.302);
    vec2 SYD = vec2(0.920 * 2.0, 0.688);

    vec3 arcs = vec3(0.0);
    arcs += evalArc(p, SF,  LON, 0.45, 0.00, 4.6);
    arcs += evalArc(p, NY,  FRA, 0.42, 0.17, 4.1);
    arcs += evalArc(p, NY,  SAO, 0.32, 0.31, 4.4);
    arcs += evalArc(p, MEX, MAD, 0.48, 0.52, 5.0);
    arcs += evalArc(p, LON, DXB, 0.36, 0.66, 3.8);
    arcs += evalArc(p, FRA, TYO, 0.52, 0.11, 5.4);
    arcs += evalArc(p, DXB, SIN, 0.32, 0.43, 3.7);
    arcs += evalArc(p, SIN, SYD, 0.30, 0.78, 3.9);
    arcs += evalArc(p, BOM, TYO, 0.35, 0.24, 4.2);
    arcs += evalArc(p, LON, LAG, 0.26, 0.85, 3.6);

    energy += uSignalColor.rgb * arcs.x * (0.80 + 0.35 * uGlow);
    energy += mix(uSignalColor.rgb, vec3(1.0), clamp(arcs.y * 0.50, 0.0, 0.80)) * arcs.y * (0.95 + 0.45 * uGlow);
    energy += uAccentColor.rgb * arcs.z * (1.15 + 0.4 * uGlow);

    float beacons = 0.0;
    beacons += cityBeacon(p, SF,  0.1);
    beacons += cityBeacon(p, MEX, 0.2);
    beacons += cityBeacon(p, NY,  0.3);
    beacons += cityBeacon(p, SAO, 0.4);
    beacons += cityBeacon(p, LON, 0.5);
    beacons += cityBeacon(p, MAD, 0.6);
    beacons += cityBeacon(p, FRA, 0.7);
    beacons += cityBeacon(p, LAG, 0.8);
    beacons += cityBeacon(p, DXB, 0.9);
    beacons += cityBeacon(p, BOM, 1.0);
    beacons += cityBeacon(p, SIN, 1.1);
    beacons += cityBeacon(p, TYO, 1.2);
    beacons += cityBeacon(p, SYD, 1.3);

    energy += mix(uAccentColor.rgb, vec3(1.0), 0.35) * min(beacons, 1.65) * 0.82;

    float pRing = clickRadar(uClick0, p) + clickRadar(uClick1, p);
    energy += uAccentColor.rgb * pRing * 0.70;

    // Luminance-preserving rolloff + anti-banding dither
    float luma = dot(energy, vec3(0.2126, 0.7152, 0.0722));
    vec3 mapped = energy * ((luma / (1.0 + luma * 0.42)) / max(luma, 1e-5));
    float dither = (hash12(px + fract(uTime) * 19.0) - 0.5) / 255.0;

    fragColor = vec4(clamp(bg + mapped + dither, 0.0, 1.0), 1.0) * qt_Opacity;
}
