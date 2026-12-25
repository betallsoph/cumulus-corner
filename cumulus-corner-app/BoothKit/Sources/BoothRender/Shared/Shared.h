// This text is put in front of every effect before it is compiled,
// so everything here can be used in any .metal file.
#include <metal_stdlib>
using namespace metal;

// The same for every effect. The app fills it in.
struct Common {
    float2 size;   // width and height of the picture, in pixels
    float time;    // seconds, for effects that move
    float scale;   // pixels in one thousandth of the picture height
};

// Position of a pixel from 0 to 1, starting at the top left corner.
inline float2 place(uint2 pixel, constant Common &common) {
    return (float2(pixel) + 0.5) / common.size;
}

// How bright a color looks to the eye, 0 (black) to 1 (white).
// These three weights belong to Display P3, the color space every effect works in.
inline float brightness(float3 color) {
    return dot(color, float3(0.2290, 0.6917, 0.0793));
}

// Effects get linear light, where the middle gray people see is only about 0.2.
// `toEye` spreads the dark tones out the way the eye sees them, `toLight` goes back.
inline float3 toEye(float3 color) { return pow(max(color, 0), 1 / 2.2); }
inline float3 toLight(float3 color) { return pow(max(color, 0), 2.2); }

// A random number from 0 to 1. The same input always gives the same number.
inline float random(float2 p) {
    p = fract(p * float2(0.1031, 0.1030));
    p += dot(p, p.yx + 33.33);
    return fract((p.x + p.y) * p.x);
}
