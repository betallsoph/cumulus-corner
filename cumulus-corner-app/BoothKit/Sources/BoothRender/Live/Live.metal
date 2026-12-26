// The live picture: cut the people out, put them in the scene, show the result.
// Everything between `cutout` and `show` is linear Display P3 and in the true direction; only
// `show` turns it into a mirror. So a print has the same scene behind the same person.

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
    float finer;        // 0 in the mirror, 1 when the picture is twice as high, 2 for four times
    float front;        // 1 when something stands in front of the people
};

constexpr sampler smooth(filter::linear, mip_filter::linear, address::clamp_to_edge);

// Uses only the middle part of a picture that has another shape.
inline float2 inside(float2 spot, float2 crop) { return 0.5 + (spot - 0.5) * crop; }

// From the camera's brightness and two color numbers to linear Display P3.
inline float3 cameraColor(texture2d<float> brightnessPlane, texture2d<float> colorPlane, float2 spot,
                          constant Live &live) {
    float y = (brightnessPlane.sample(smooth, spot).r - live.range.x) * live.range.y;
    float2 c = (colorPlane.sample(smooth, spot).rg - 128.0 / 255) * live.range.z;
    float red = y + 2 * (1 - live.weights.x) * c.y;
    float blue = y + 2 * (1 - live.weights.y) * c.x;
    float green = (y - live.weights.x * red - live.weights.y * blue) / (1 - live.weights.x - live.weights.y);
    float3 color = toLight(saturate(float3(red, green, blue)));

    // From the camera's color space (Rec. 709) to Display P3.
    return float3(dot(color, float3(0.8225, 0.1774, 0.0000)),
                  dot(color, float3(0.0332, 0.9669, 0.0000)),
                  dot(color, float3(0.0171, 0.0724, 0.9108)));
}

// MARK: The edge of the people
//
// The mask knows roughly where people are, but it is coarse and soft: it cuts off hair and fills
// the gaps between fingers. The camera picture has every hair, but does not know what it belongs
// to. So in a small window around every pixel we look for the straight line that leads best from
// color to mask, and then ask that line about the exact color of the pixel. This is a guided
// filter (He, Sun and Tang, 2010). The lines are found in small pictures, a quarter of the mirror's
// size, also for a photo.

// A window goes this many small pixels to each side.
constant int reach = 8;
// Colors that differ less than this inside a window say nothing about the edge.
constant float quiet = 0.0002;

inline uint2 near(uint2 pixel, int2 step, uint2 size) {
    return uint2(clamp(int2(pixel) + step, int2(0), int2(size) - 1));
}

// 1. The small pictures. `colors` is linear, `guide` is as the eye sees it, around zero.
kernel void gather(texture2d<float> brightnessPlane [[texture(0)]],
                   texture2d<float> colorPlane [[texture(1)]],
                   texture2d<float> mask [[texture(2)]],
                   texture2d<float, access::write> colors [[texture(3)]],
                   texture2d<float, access::write> guide [[texture(4)]],
                   constant Live &live [[buffer(0)]],
                   uint2 pixel [[thread_position_in_grid]]) {
    float2 size = float2(guide.get_width(), guide.get_height());
    // One sample blends two by two camera pixels. Two rows of two are enough for the mirror; a photo
    // has more pixels under every small one, and none may be skipped.
    float2 camera = float2(brightnessPlane.get_width(), brightnessPlane.get_height()) * live.crop;
    int rows = clamp(int(ceil(camera.y / size.y / 2)), 2, 8);
    float3 color = 0;
    float part = 0;
    for (int i = 0; i < rows * rows; i++) {
        float2 corner = (float2(i % rows, i / rows) + 0.5) / rows;
        float2 spot = inside((float2(pixel) + corner) / size, live.crop);
        color += cameraColor(brightnessPlane, colorPlane, spot, live);
        part += smoothstep(0.25, 0.75, mask.sample(smooth, spot).r);
    }
    color /= rows * rows;
    part /= rows * rows;
    colors.write(float4(color, 1), pixel);
    guide.write(float4(toEye(color) - 0.5, part), pixel);
}

// 2. What the line needs to know about a window: the averages of color, mask, color times mask
// and color times color. First along the row.
kernel void sumAcross(texture2d<float> guide [[texture(0)]],
                      texture2d<float, access::write> plain [[texture(1)]],
                      texture2d<float, access::write> withMask [[texture(2)]],
                      texture2d<float, access::write> squares [[texture(3)]],
                      texture2d<float, access::write> mixed [[texture(4)]],
                      uint2 pixel [[thread_position_in_grid]]) {
    uint2 size = uint2(guide.get_width(), guide.get_height());
    float4 a = 0, b = 0, c = 0, d = 0;
    for (int i = -reach; i <= reach; i++) {
        float4 g = guide.read(near(pixel, int2(i, 0), size));
        a += g;
        b += float4(g.rgb * g.a, 0);
        c += float4(g.rgb * g.rgb, 0);
        d += float4(g.r * g.g, g.r * g.b, g.g * g.b, 0);
    }
    float count = 2 * reach + 1;
    plain.write(a / count, pixel);
    withMask.write(b / count, pixel);
    squares.write(c / count, pixel);
    mixed.write(d / count, pixel);
}

// 3. Then down the column, and out comes the line: three slopes and where it starts.
kernel void fit(texture2d<float> plain [[texture(0)]],
                texture2d<float> withMask [[texture(1)]],
                texture2d<float> squares [[texture(2)]],
                texture2d<float> mixed [[texture(3)]],
                texture2d<float, access::write> line [[texture(4)]],
                uint2 pixel [[thread_position_in_grid]]) {
    uint2 size = uint2(plain.get_width(), plain.get_height());
    float4 mean = 0;
    float3 together = 0, own = 0, cross = 0;
    for (int i = -reach; i <= reach; i++) {
        uint2 spot = near(pixel, int2(0, i), size);
        mean += plain.read(spot);
        together += withMask.read(spot).rgb;
        own += squares.read(spot).rgb;
        cross += mixed.read(spot).rgb;
    }
    float count = 2 * reach + 1;
    mean /= count;
    float3 goal = together / count - mean.rgb * mean.a;
    own = own / count - mean.rgb * mean.rgb + quiet;
    cross = cross / count - float3(mean.r * mean.g, mean.r * mean.b, mean.g * mean.b);

    // Three equations with three unknowns, solved from the top down and back up.
    float a = cross.x / own.x;
    float b = cross.y / own.x;
    float second = own.y - a * cross.x;
    float rest = cross.z - a * cross.y;
    float c = rest / second;
    float third = own.z - b * cross.y - c * rest;
    float3 slope = goal;
    slope.y -= a * slope.x;
    slope.z -= b * slope.x + c * slope.y;
    slope.z /= third;
    slope.y = slope.y / second - c * slope.z;
    slope.x = slope.x / own.x - a * slope.y - b * slope.z;
    line.write(float4(slope, mean.a - dot(slope, mean.rgb)), pixel);
}

// 4. and 5. Neighbors agree on one line.
inline float4 average(texture2d<float> picture, uint2 pixel, int2 step) {
    uint2 size = uint2(picture.get_width(), picture.get_height());
    float4 sum = 0;
    for (int i = -reach; i <= reach; i++) { sum += picture.read(near(pixel, i * step, size)); }
    return sum / (2 * reach + 1);
}
kernel void averageAcross(texture2d<float> line [[texture(0)]],
                          texture2d<float, access::write> result [[texture(1)]],
                          uint2 pixel [[thread_position_in_grid]]) {
    result.write(average(line, pixel, int2(1, 0)), pixel);
}
kernel void averageDown(texture2d<float> line [[texture(0)]],
                        texture2d<float, access::write> result [[texture(1)]],
                        uint2 pixel [[thread_position_in_grid]]) {
    result.write(average(line, pixel, int2(0, 1)), pixel);
}

// How much of a pixel is person, 0 to 1. `guide` is its color as the eye sees it, around zero.
inline float personPart(float4 line, float3 guide, constant Live &live) {
    float soft = max(live.edge, 0.01) * 0.5;
    float middle = 0.5 - live.grow * 0.4;
    return smoothstep(middle - soft, middle + soft, dot(line.rgb, guide) + line.a);
}

// 6. and 7. The color of the people nearby and of the room nearby, without the other one in it.
// A pixel on the edge is a mix of both, and the room has to go.
kernel void splitAcross(texture2d<float> colors [[texture(0)]],
                        texture2d<float> guide [[texture(1)]],
                        texture2d<float> line [[texture(2)]],
                        texture2d<float, access::write> person [[texture(3)]],
                        texture2d<float, access::write> room [[texture(4)]],
                        constant Live &live [[buffer(0)]],
                        uint2 pixel [[thread_position_in_grid]]) {
    uint2 size = uint2(colors.get_width(), colors.get_height());
    float4 ours = 0, theirs = 0;
    for (int i = -2 * reach; i <= 2 * reach; i++) {
        uint2 spot = near(pixel, int2(i, 0), size);
        float weight = 2 * reach + 1 - abs(i);
        float part = personPart(line.read(spot), guide.read(spot).rgb, live);
        float4 color = float4(colors.read(spot).rgb, 1);
        ours += color * part * weight;
        theirs += color * (1 - part) * weight;
    }
    float all = (2 * reach + 1) * (2 * reach + 1);
    person.write(ours / all, pixel);
    room.write(theirs / all, pixel);
}
kernel void splitDown(texture2d<float> personAcross [[texture(0)]],
                      texture2d<float> roomAcross [[texture(1)]],
                      texture2d<float, access::write> person [[texture(2)]],
                      texture2d<float, access::write> room [[texture(3)]],
                      uint2 pixel [[thread_position_in_grid]]) {
    uint2 size = uint2(person.get_width(), person.get_height());
    float4 ours = 0, theirs = 0;
    for (int i = -2 * reach; i <= 2 * reach; i++) {
        uint2 spot = near(pixel, int2(0, i), size);
        float weight = 2 * reach + 1 - abs(i);
        ours += personAcross.read(spot) * weight;
        theirs += roomAcross.read(spot) * weight;
    }
    float all = (2 * reach + 1) * (2 * reach + 1);
    person.write(ours / all, pixel);
    room.write(theirs / all, pixel);
}

// 8. People in their own colors, everything else empty.
kernel void cutout(texture2d<float> brightnessPlane [[texture(0)]],
                   texture2d<float> colorPlane [[texture(1)]],
                   texture2d<float> line [[texture(2)]],
                   texture2d<float> person [[texture(3)]],
                   texture2d<float> room [[texture(4)]],
                   texture2d<float, access::write> people [[texture(5)]],
                   constant Live &live [[buffer(0)]],
                   uint2 pixel [[thread_position_in_grid]]) {
    float2 spot = (float2(pixel) + 0.5) / live.size;
    float3 color = cameraColor(brightnessPlane, colorPlane, inside(spot, live.crop), live);
    float part = personPart(line.sample(smooth, spot), toEye(color) - 0.5, live);

    // What the pixel would be if there were no room in it.
    float4 ours = person.sample(smooth, spot);
    float4 theirs = room.sample(smooth, spot);
    float3 inner = ours.a > 0.001 ? ours.rgb / ours.a : color;
    float3 outer = theirs.a > 0.001 ? theirs.rgb / theirs.a : color;
    color = saturate(inner + part * (color - part * inner - (1 - part) * outer));
    people.write(float4(color * part, part), pixel);
}

// How much person there is around a spot, very soft. It reaches equally far in a picture with
// more pixels.
inline float around(texture2d<float> people, float2 spot, float size, constant Live &live) {
    size += live.finer;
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
// `front` lies over everything, in the same place as the scene, like an arm on a shoulder. Its colors
// are already multiplied by how solid they are.
kernel void compose(texture2d<float> people [[texture(0)]],
                    texture2d<float> scene [[texture(1)]],
                    texture2d<float> front [[texture(2)]],
                    texture2d<float, access::write> result [[texture(3)]],
                    constant Live &live [[buffer(0)]],
                    uint2 pixel [[thread_position_in_grid]]) {
    float2 spot = (float2(pixel) + 0.5) / live.size;
    float2 sceneSpot = inside(spot, live.sceneCrop);
    float4 person = people.read(pixel);
    float3 back = scene.sample(smooth, sceneSpot, level(0)).rgb;

    // The shadow falls a little down and to the side.
    float shade = around(people, spot - float2(0.012, 0.02), 5, live);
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
    float edge = person.a * saturate(1 - around(people, spot, 4, live)) * 2;
    color += scene.sample(smooth, sceneSpot, level(6)).rgb * edge * live.rim;

    color += back * (1 - person.a);
    if (live.front > 0.5) {
        float4 over = front.sample(smooth, sceneSpot, level(0));
        color = over.rgb + color * (1 - over.a);
    }
    result.write(float4(color, 1), pixel);
}

// Makes the finished picture as small as the window. Four samples keep thin lines calm.
kernel void show(texture2d<float> picture [[texture(0)]],
                 texture2d<float, access::write> screen [[texture(1)]],
                 constant Live &live [[buffer(0)]],
                 uint2 pixel [[thread_position_in_grid]]) {
    float2 size = float2(screen.get_width(), screen.get_height());
    float3 color = 0;
    for (int i = 0; i < 4; i++) {
        float2 corner = float2(i % 2, i / 2) * 0.5 + 0.25;
        float2 spot = (float2(pixel) + corner) / size;
        if (live.range.w > 0.5) { spot.x = 1 - spot.x; }
        color += picture.sample(smooth, spot, level(0)).rgb;
    }
    screen.write(float4(color / 4, 1), pixel);
}
