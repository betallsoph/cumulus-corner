// The live picture: cut the people out, put them in the scene, show the result.
// Everything between `cutout` and `show` is linear Display P3.

// The same layout as `Numbers` in LivePath.swift.
struct Live {
    float2 size;        // of the picture these functions write, in pixels
    float2 crop;        // how much of the camera picture is used, across and down, 0 to 1
    float2 sceneCrop;   // the same for the scene
    float2 weights;     // red and blue weight of the camera's brightness
    float4 range;       // darkest brightness, brightness scale, color scale, 1 when mirrored
    float edge;         // how soft the edge of a person is
    float grow;         // moves the edge out (above 0) or in (below 0)
    float match;        // how much people take over the light of the scene
    float rim;          // light of the scene that wraps around the edge
    float shadow;       // how dark the shadow behind people is
};

constexpr sampler smooth(filter::linear, mip_filter::linear, address::clamp_to_edge);

// Uses only the middle part of a picture that has another shape.
inline float2 inside(float2 spot, float2 crop) { return 0.5 + (spot - 0.5) * crop; }

// People in their own colors, everything else empty.
kernel void cutout(texture2d<float> brightnessPlane [[texture(0)]],
                   texture2d<float> colorPlane [[texture(1)]],
                   texture2d<float> mask [[texture(2)]],
                   texture2d<float, access::write> people [[texture(3)]],
                   constant Live &live [[buffer(0)]],
                   uint2 pixel [[thread_position_in_grid]]) {
    float2 spot = (float2(pixel) + 0.5) / live.size;
    if (live.range.w > 0.5) { spot.x = 1 - spot.x; }
    spot = inside(spot, live.crop);

    // From the camera's brightness and two color numbers to red, green, blue.
    float y = (brightnessPlane.sample(smooth, spot).r - live.range.x) * live.range.y;
    float2 c = (colorPlane.sample(smooth, spot).rg - 128.0 / 255) * live.range.z;
    float red = y + 2 * (1 - live.weights.x) * c.y;
    float blue = y + 2 * (1 - live.weights.y) * c.x;
    float green = (y - live.weights.x * red - live.weights.y * blue) / (1 - live.weights.x - live.weights.y);
    float3 color = toLight(saturate(float3(red, green, blue)));

    // From the camera's color space (Rec. 709) to Display P3.
    color = float3(dot(color, float3(0.8225, 0.1774, 0.0000)),
                   dot(color, float3(0.0332, 0.9669, 0.0000)),
                   dot(color, float3(0.0171, 0.0724, 0.9108)));

    float soft = max(live.edge, 0.01) * 0.5;
    float middle = 0.5 - live.grow * 0.4;
    float part = smoothstep(middle - soft, middle + soft, mask.sample(smooth, spot).r);
    people.write(float4(color * part, part), pixel);
}

// How much person there is around a spot, very soft.
inline float around(texture2d<float> people, float2 spot, float size) {
    float2 step = exp2(size) / float2(people.get_width(), people.get_height());
    float sum = 0;
    for (int y = -1; y <= 1; y++) {
        for (int x = -1; x <= 1; x++) {
            sum += people.sample(smooth, spot + float2(x, y) * step, level(size)).a;
        }
    }
    return sum / 9;
}

// `people` and `scene` carry smaller and smaller copies; the smallest is their average color.
kernel void compose(texture2d<float> people [[texture(0)]],
                    texture2d<float> scene [[texture(1)]],
                    texture2d<float, access::write> result [[texture(2)]],
                    constant Live &live [[buffer(0)]],
                    uint2 pixel [[thread_position_in_grid]]) {
    float2 spot = (float2(pixel) + 0.5) / live.size;
    float2 sceneSpot = inside(spot, live.sceneCrop);
    float4 person = people.read(pixel);
    float3 back = scene.sample(smooth, sceneSpot, level(0)).rgb;

    // The shadow falls a little down and to the side.
    float shade = around(people, spot - float2(0.012, 0.02), 5);
    back *= 1 - live.shadow * shade;

    // Take over part of the scene's brightness and only a hint of its tint: under a blue sky the
    // full tint turns faces purple.
    float4 all = people.sample(smooth, float2(0.5), level(people.get_num_mip_levels() - 1));
    float3 ours = max(all.rgb / max(all.a, 0.001), 0.001);
    float3 theirs = max(scene.sample(smooth, float2(0.5), level(scene.get_num_mip_levels() - 1)).rgb, 0.001);
    float light = sqrt(brightness(theirs) / brightness(ours));
    float3 tint = pow((theirs / brightness(theirs)) / (ours / brightness(ours)), float3(0.2));
    tint *= brightness(ours) / brightness(ours * tint);
    float3 change = clamp(tint * light, 0.5, 2.0);
    float3 color = person.rgb * mix(float3(1), change, live.match);

    // Near the edge the scene shines around the person.
    float edge = person.a * saturate(1 - around(people, spot, 4)) * 2;
    color += scene.sample(smooth, sceneSpot, level(6)).rgb * edge * live.rim;

    result.write(float4(color + back * (1 - person.a), 1), pixel);
}

// Makes the finished picture as small as the window. Four samples keep thin lines calm.
kernel void show(texture2d<float> picture [[texture(0)]],
                 texture2d<float, access::write> screen [[texture(1)]],
                 uint2 pixel [[thread_position_in_grid]]) {
    float2 size = float2(screen.get_width(), screen.get_height());
    float3 color = 0;
    for (int i = 0; i < 4; i++) {
        float2 corner = float2(i % 2, i / 2) * 0.5 + 0.25;
        color += picture.sample(smooth, (float2(pixel) + corner) / size, level(0)).rgb;
    }
    screen.write(float4(color / 4, 1), pixel);
}
