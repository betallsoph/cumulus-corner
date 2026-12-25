// Dark corners, so the eye goes to the people in the middle.

// One line per slider, in the same order as in Vignette.json.
struct Sliders {
    float amount;
    float reach;
    float softness;
};

// Runs once for every pixel of the picture.
kernel void effect(texture2d<float> source [[texture(0)]],
                   texture2d<float, access::write> result [[texture(1)]],
                   constant Common &common [[buffer(0)]],
                   constant Sliders &sliders [[buffer(1)]],
                   uint2 pixel [[thread_position_in_grid]]) {
    float3 color = source.read(pixel).rgb;

    // Distance from the middle: 0 in the center, 1 in the corners.
    // Move the bright spot by changing 0.5, 0.5 (left to right, top to bottom).
    float2 fromMiddle = place(pixel, common) - float2(0.5, 0.5);
    float distance = length(fromMiddle) / 0.7071;

    // 0 where nothing happens, 1 where it is darkest, with a smooth change in between.
    float dark = smoothstep(sliders.reach, sliders.reach + sliders.softness, distance);

    // The color the corners move toward. Try float3(0.10, 0.03, 0.0) for a brown edge.
    float3 edge = float3(0, 0, 0);

    result.write(float4(mix(color, edge, dark * sliders.amount), 1), pixel);
}
