// Color grade: warmer or cooler, softer or harder, more or less color.
// Change a number, save, and look at the picture.

// One line per slider, in the same order as in Grade.json.
struct Sliders {
    float warmth;
    float contrast;
    float color;
    float fade;
};

// Runs once for every pixel of the picture.
kernel void effect(texture2d<float> source [[texture(0)]],
                   texture2d<float, access::write> result [[texture(1)]],
                   constant Common &common [[buffer(0)]],
                   constant Sliders &sliders [[buffer(1)]],
                   uint2 pixel [[thread_position_in_grid]]) {
    // x is red, y is green, z is blue.
    float3 color = source.read(pixel).rgb;

    // Warmth: more red and less blue. Try 0.5 instead of 0.3 for a stronger sunset.
    color *= float3(1 + 0.3 * sliders.warmth, 1, 1 - 0.3 * sliders.warmth);

    // From here on, work the way the eye sees.
    color = toEye(color);

    // Contrast: push every tone away from the middle. A higher 0.5 makes the picture darker.
    color = (color - 0.5) * sliders.contrast + 0.5;

    // Color strength: 0 is black and white, 1 is unchanged.
    float gray = brightness(max(color, 0));
    color = mix(float3(gray), color, sliders.color);

    // Fade: black becomes gray, like an old print. The three numbers are the tint of the shadows.
    color = mix(color, float3(1), sliders.fade * float3(0.9, 0.9, 1.0) * (1 - gray));

    result.write(float4(toLight(color), 1), pixel);
}
