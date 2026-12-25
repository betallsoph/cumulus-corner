// Film grain: tiny random spots, like a photo from an old film camera.

// One line per slider, in the same order as in Grain.json.
struct Sliders {
    float amount;
    float size;
};

// Turns a position around the corner of the picture. 6.28 is one full turn.
float2 turn(float2 p, float angle) {
    return float2(p.x * cos(angle) - p.y * sin(angle), p.x * sin(angle) + p.y * cos(angle));
}

// Random spots with soft edges.
float spots(float2 p) {
    float2 corner = floor(p);
    float2 inside = fract(p);
    inside = inside * inside * (3 - 2 * inside);
    float top = mix(random(corner), random(corner + float2(1, 0)), inside.x);
    float bottom = mix(random(corner + float2(0, 1)), random(corner + float2(1, 1)), inside.x);
    return mix(top, bottom, inside.y);
}

// Runs once for every pixel of the picture.
kernel void effect(texture2d<float> source [[texture(0)]],
                   texture2d<float, access::write> result [[texture(1)]],
                   constant Common &common [[buffer(0)]],
                   constant Sliders &sliders [[buffer(1)]],
                   uint2 pixel [[thread_position_in_grid]]) {
    float3 color = toEye(source.read(pixel).rgb);

    // The size is in thousandths of the picture height, so a small preview and a big print
    // get the same look.
    float2 p = float2(pixel) / (sliders.size * common.scale);

    // Moves the grain 24 times a second when the picture is a video.
    p += floor(common.time * 24) * 7.3;

    // The spots sit in rows, which would look like woven cloth. Two layers, each turned its
    // own way, hide the rows. The result is around 0: darker below, lighter above.
    float grain = spots(turn(p, 0.4)) + spots(turn(p, 1.3) * 1.7 + 31.4) - 1;

    // Film shows most grain in the middle tones. Change 0.7 to 0 for grain everywhere.
    float gray = brightness(color);
    float middle = 1 - 0.7 * abs(gray * 2 - 1);

    color += grain * sliders.amount * middle;
    result.write(float4(toLight(color), 1), pixel);
}
