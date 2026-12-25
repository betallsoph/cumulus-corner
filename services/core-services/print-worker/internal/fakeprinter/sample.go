package fakeprinter

import (
	"image"
	"image/color"
	"image/draw"
	"image/png"
	"io"
)

// WriteSample writes a 1200x1800 test picture: lines every 1/6 inch counted from the edges, so a
// real print shows how much the borderless mode cuts off, and colour bars to compare with a screen.
func WriteSample(w io.Writer) error {
	img := image.NewRGBA(image.Rect(0, 0, 1200, 1800))
	fill := func(r image.Rectangle, c color.Color) {
		draw.Draw(img, r, image.NewUniform(c), image.Point{}, draw.Src)
	}
	fill(img.Bounds(), color.White)
	lines := []color.Color{
		color.RGBA{220, 0, 0, 255}, color.RGBA{0, 140, 0, 255}, color.RGBA{0, 0, 220, 255}, color.Black,
	}
	for i, c := range lines {
		outer := img.Bounds().Inset(i * 50)
		fill(outer, c)
		fill(outer.Inset(3), color.White)
	}
	bars := []color.Color{
		color.RGBA{0, 174, 239, 255}, color.RGBA{236, 0, 140, 255}, color.RGBA{255, 242, 0, 255}, color.Black,
		color.RGBA{224, 172, 135, 255}, color.RGBA{141, 85, 54, 255}, color.RGBA{128, 128, 128, 255}, color.RGBA{200, 200, 200, 255},
	}
	for i, c := range bars {
		fill(image.Rect(200, 300+i*150, 1000, 300+(i+1)*150), c)
	}
	return png.Encode(w, img)
}
