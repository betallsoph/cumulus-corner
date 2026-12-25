// Package pictures keeps the pictures to print in one folder.
package pictures

import (
	"bufio"
	"crypto/sha256"
	"errors"
	"image/png"
	"io"
	"os"
	"path/filepath"
	"strings"
	"time"
)

// The app composes every sheet at this size: 4x6 inch at 300 dots per inch.
const (
	Width  = 1200
	Height = 1800
)

// ErrNotASheet means the file is not a whole PNG of 1200x1800.
var ErrNotASheet = errors.New("the picture must be a PNG of 1200x1800")

const tempPrefix = ".incoming-"

// Folder is the picture folder.
type Folder struct{ dir string }

// Open makes the folder if it is not there. Only this user may read it: these are customers' photos.
func Open(dir string) (Folder, error) {
	return Folder{dir}, os.MkdirAll(dir, 0o700)
}

// Incoming is a picture that arrived but does not count yet.
type Incoming struct {
	folder Folder
	temp   string
	SHA256 [sha256.Size]byte
}

// Receive writes the picture to disk and checks it. Call Keep or Drop after.
func (f Folder) Receive(r io.Reader) (*Incoming, error) {
	file, err := os.CreateTemp(f.dir, tempPrefix)
	if err != nil {
		return nil, err
	}
	in := &Incoming{folder: f, temp: file.Name()}
	err = in.write(file, r)
	if closeErr := file.Close(); err == nil {
		err = closeErr
	}
	if err != nil {
		in.Drop()
		return nil, err
	}
	return in, nil
}

func (in *Incoming) write(file *os.File, r io.Reader) error {
	hash := sha256.New()
	if _, err := io.Copy(io.MultiWriter(file, hash), r); err != nil {
		return err
	}
	hash.Sum(in.SHA256[:0])
	if _, err := file.Seek(0, io.SeekStart); err != nil {
		return err
	}
	if err := check(file); err != nil {
		return err
	}
	return file.Sync()
}

// check reads the whole picture, so a file damaged on the way does not cost a sheet of paper.
func check(file io.ReadSeeker) error {
	head, err := png.DecodeConfig(bufio.NewReader(file))
	if err != nil || head.Width != Width || head.Height != Height {
		return ErrNotASheet
	}
	if _, err := file.Seek(0, io.SeekStart); err != nil {
		return err
	}
	if _, err := png.Decode(bufio.NewReader(file)); err != nil {
		return ErrNotASheet
	}
	return nil
}

// Keep gives the picture its final name. After it returns, a power cut does not lose the file.
func (in *Incoming) Keep(name string) error {
	if err := os.Rename(in.temp, in.folder.path(name)); err != nil {
		return err
	}
	dir, err := os.Open(in.folder.dir)
	if err != nil {
		return err
	}
	defer dir.Close()
	return dir.Sync()
}

// Drop removes a picture that was not kept.
func (in *Incoming) Drop() { _ = os.Remove(in.temp) }

func (f Folder) path(name string) string { return filepath.Join(f.dir, name) }

// Open opens a kept picture.
func (f Folder) Open(name string) (*os.File, error) { return os.Open(f.path(name)) }

// Delete removes a kept picture. One that is already gone is fine.
func (f Folder) Delete(name string) error {
	err := os.Remove(f.path(name))
	if errors.Is(err, os.ErrNotExist) {
		return nil
	}
	return err
}

// Leftovers lists files older than this age, unfinished ones included. The caller knows which still count.
func (f Folder) Leftovers(age time.Duration) ([]string, error) {
	entries, err := os.ReadDir(f.dir)
	if err != nil {
		return nil, err
	}
	var names []string
	for _, e := range entries {
		info, err := e.Info()
		if err != nil || !info.Mode().IsRegular() || time.Since(info.ModTime()) < age {
			continue
		}
		if strings.HasPrefix(e.Name(), tempPrefix) || strings.HasSuffix(e.Name(), ".png") {
			names = append(names, e.Name())
		}
	}
	return names, nil
}
