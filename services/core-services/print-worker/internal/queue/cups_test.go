package queue

import (
	"fmt"
	"os"
	"os/exec"
	"os/user"
	"path/filepath"
	"strconv"
	"syscall"
	"testing"
	"time"

	"github.com/betallsoph/cumulus-corner/services/core-services/print-worker/internal/fakeprinter"
	"github.com/betallsoph/cumulus-corner/services/core-services/print-worker/internal/ipp"
)

// cups is a real CUPS server of its own: its own folder, no network port, not the one of the system.
type cups struct {
	t      *testing.T
	dir    string
	socket string
	cmd    *exec.Cmd
}

// saveSeconds is how long CUPS waits before it saves its list of jobs; normally 30.
func startCups(t *testing.T, saveSeconds int) *cups {
	t.Helper()
	system, err := exec.LookPath("cupsd")
	if err != nil {
		system = "/usr/sbin/cupsd"
	}
	binary, err := os.ReadFile(system)
	if err != nil {
		if os.Getenv("REQUIRE_CUPS") != "" {
			t.Fatal(err)
		}
		t.Skip("CUPS is not installed (GitHub Actions runs this test, with REQUIRE_CUPS=1)")
	}
	// Not t.TempDir: CUPS may run its helpers as another user, and a socket path must be short.
	dir, err := os.MkdirTemp("", "cups")
	if err != nil {
		t.Fatal(err)
	}
	c := &cups{t: t, dir: dir, socket: filepath.Join(dir, "sock")}
	t.Cleanup(func() {
		c.kill()
		if t.Failed() {
			log, _ := os.ReadFile(filepath.Join(dir, "error_log"))
			t.Logf("%s", log[max(0, len(log)-8000):])
		}
		os.RemoveAll(dir)
	})
	me, err := user.Current()
	if err != nil {
		t.Fatal(err)
	}
	group, err := user.LookupGroupId(me.Gid)
	if err != nil {
		t.Fatal(err)
	}
	owner, ownerGroup := me.Username, group.Name
	if me.Uid == "0" {
		// CUPS refuses to run its helpers as root.
		owner, ownerGroup = "lp", "lp"
	}
	run, err := user.Lookup(owner)
	if err != nil {
		t.Fatal(err)
	}
	uid, _ := strconv.Atoi(run.Uid)
	gid, _ := strconv.Atoi(run.Gid)
	check := func(err error) {
		t.Helper()
		if err != nil {
			t.Fatal(err)
		}
	}
	check(os.Chmod(dir, 0o755))
	for _, name := range []string{"etc", "spool", "cache", "state", "tmp"} {
		check(os.Mkdir(filepath.Join(dir, name), 0o755))
		check(os.Chown(filepath.Join(dir, name), uid, gid))
	}
	// A copy, because Ubuntu lets the program at the system path read only the system folders.
	check(os.WriteFile(filepath.Join(dir, "cupsd"), binary, 0o755))
	check(os.WriteFile(filepath.Join(dir, "cups-files.conf"), fmt.Appendf(nil, `ServerRoot %[1]s/etc
RequestRoot %[1]s/spool
CacheDir %[1]s/cache
StateDir %[1]s/state
TempDir %[1]s/tmp
AccessLog %[1]s/access_log
ErrorLog %[1]s/error_log
PageLog %[1]s/page_log
SystemGroup %[4]s
User %[2]s
Group %[3]s
`, dir, owner, ownerGroup, group.Name), 0o644))
	// The policy is the part of the normal one that matters here: names of jobs are private, and
	// only the owner of a job may cancel it. That is how a Mac is set up too.
	check(os.WriteFile(filepath.Join(dir, "cupsd.conf"), fmt.Appendf(nil, `Listen %s
DirtyCleanInterval %d
Browsing No
WebInterface No
LogLevel info
DefaultAuthType None
<Location />
  Order allow,deny
  Allow all
</Location>
<Policy default>
  JobPrivateAccess default
  JobPrivateValues default
  <Limit Send-Document Cancel-Job Hold-Job Release-Job Restart-Job Set-Job-Attributes>
    Require user @OWNER @SYSTEM
    Order deny,allow
  </Limit>
  <Limit All>
    Order deny,allow
  </Limit>
</Policy>
`, c.socket, saveSeconds), 0o644))
	c.start()
	return c
}

func (c *cups) start() {
	c.t.Helper()
	os.Remove(c.socket)
	c.cmd = exec.Command(filepath.Join(c.dir, "cupsd"), "-f",
		"-c", filepath.Join(c.dir, "cupsd.conf"), "-s", filepath.Join(c.dir, "cups-files.conf"))
	c.cmd.Stdout, c.cmd.Stderr = testLog{c.t}, testLog{c.t}
	if err := c.cmd.Start(); err != nil {
		c.t.Fatal(err)
	}
	eventually(c.t, "CUPS must answer", func() bool {
		return exec.Command("lpstat", "-h", c.socket, "-r").Run() == nil && exists(c.socket)
	})
}

func exists(path string) bool {
	_, err := os.Stat(path)
	return err == nil
}

func (c *cups) stop() {
	c.t.Helper()
	if err := c.cmd.Process.Signal(syscall.SIGTERM); err != nil {
		c.t.Fatal(err)
	}
	_ = c.cmd.Wait()
}

func (c *cups) kill() {
	if c.cmd != nil {
		_ = c.cmd.Process.Kill()
		_ = c.cmd.Wait()
		c.cmd = nil
	}
}

// add makes a driverless queue for a printer, the way it is done on a Mac.
func (c *cups) add(name, address string) {
	c.t.Helper()
	out, err := exec.Command("lpadmin", "-h", c.socket, "-p", name, "-E", "-v", address,
		"-m", "everywhere", "-o", "printer-error-policy=abort-job").CombinedOutput()
	if err != nil {
		c.t.Fatalf("lpadmin: %v %s", err, out)
	}
}

// newCupsWorld puts the real CUPS in the middle: print-worker, CUPS with its driverless filters,
// and the fake printer as the printer.
func newCupsWorld(t *testing.T, saveSeconds int) (*world, *cups) {
	t.Helper()
	c := startCups(t, saveSeconds)
	w := newWorld(t, 1, func(cfg *Config) {
		cfg.SlowLimit, cfg.Poll, cfg.OfflineAfter = 30*time.Second, 50*time.Millisecond, time.Second
		options, err := ipp.Options(map[string]any{
			"media-col": map[string]any{
				"media-size":       map[string]any{"x-dimension": 10160.0, "y-dimension": 15240.0},
				"media-top-margin": 0.0, "media-bottom-margin": 0.0, "media-left-margin": 0.0, "media-right-margin": 0.0,
				"media-type": "photographic-glossy",
			},
			"print-quality": 5.0, "print-color-mode": "color", "print-scaling": "none",
		})
		if err != nil {
			t.Fatal(err)
		}
		cfg.Printers[0].Options = options
		client, err := ipp.NewClient("ipp://localhost/printers/L8050", c.socket)
		if err != nil {
			t.Fatal(err)
		}
		cfg.Printers[0].Client = client
	})
	eventually(t, "without a queue the printer is offline", func() bool { return w.status(0).State == "offline" })
	c.add("L8050", "ipp://"+w.server[0].Listener.Addr().String()+"/ipp/print")
	// A normal stop makes CUPS save the new queue.
	c.stop()
	c.start()
	eventually(t, "the new queue must be ready", func() bool { return w.status(0).State == "idle" })
	return w, c
}

func TestRealCups(t *testing.T) {
	w, c := newCupsWorld(t, 3600)

	t.Run("each copy once, over a restart", func(t *testing.T) {
		job := w.submit(3)
		eventually(t, "the first sheet", func() bool { return w.sheetsOf(job.ID) == 1 })
		w.stop()
		w.start()
		w.waitState(job.ID, StateDone)
		if n := w.sheetsOf(job.ID); n != 3 {
			t.Errorf("got %d sheets, want 3", n)
		}
		if inks := w.status(0).Inks; len(inks) != 6 || *inks[0].Percent != 80 || inks[4].Percent != nil {
			t.Errorf("got inks %+v", inks)
		}
	})

	t.Run("out of paper", func(t *testing.T) {
		w.printer[0].LoadPaper(0)
		job := w.submit(1)
		w.waitStuck(job.ID, PaperEmpty)
		if s := w.status(0); s.State != "stopped" {
			t.Errorf("got %+v", s)
		}
		w.printer[0].LoadPaper(20)
		w.waitState(job.ID, StateDone)
		if n := w.sheetsOf(job.ID); n != 1 {
			t.Errorf("got %d sheets, want 1", n)
		}
	})

	t.Run("cancelled by staff", func(t *testing.T) {
		job := w.submitAndHold(2)
		if _, err := w.q.Cancel(w.ctx, job.ID, "khách đổi ý"); err != nil {
			t.Fatal(err)
		}
		eventually(t, "the print queue must let go of the sheet", func() bool {
			s, err := w.q.active(w.ctx, "a")
			return err == nil && s == nil
		})
		w.printer[0].SetFault(fakeprinter.None)
		w.waitState(w.submit(1).ID, StateDone)
		// CUPS may be a moment too late for the first sheet, never for the second.
		if n := w.sheetsOf(job.ID); n > 1 {
			t.Errorf("a cancelled job printed %d sheets", n)
		}
	})

	t.Run("an empty job in the queue is not a picture", func(t *testing.T) {
		client := w.cfg.Printers[0].Client
		id, err := client.CreateJob(w.ctx, "empty", nil)
		if err != nil {
			t.Fatal(err)
		}
		if job, err := client.Job(w.ctx, id); err != nil || job.Name != "empty" || job.Documents != 0 || job.State != ipp.JobHeld {
			t.Errorf("got %+v, %v", job, err)
		}
		if err := client.CancelJob(w.ctx, id); err != nil {
			t.Fatal(err)
		}
		// The picture that arrives after the cancel must not print: follow counts on this.
		file, err := w.folder.Open(anyFile(t, w.picDir))
		if err != nil {
			t.Fatal(err)
		}
		defer file.Close()
		info, err := file.Stat()
		if err != nil {
			t.Fatal(err)
		}
		before := len(w.printer[0].Sheets())
		_ = client.SendDocument(w.ctx, id, "image/png", file, info.Size())
		time.Sleep(time.Second)
		if job, err := client.Job(w.ctx, id); err != nil || job.State != ipp.JobCanceled || len(w.printer[0].Sheets()) != before {
			t.Errorf("got %+v, %v and %d more sheets", job, err, len(w.printer[0].Sheets())-before)
		}
		if _, err := client.Job(w.ctx, 9999); !ipp.IsStatus(err, ipp.StatusNotFound) {
			t.Errorf("an unknown job: got %v", err)
		}
	})

	t.Run("the power goes before CUPS saved the job", func(t *testing.T) {
		job := w.submitAndHold(2)
		c.kill()
		eventually(t, "the printer must be offline", func() bool { return w.status(0).State == "offline" })
		c.start()
		stuck := w.waitStuck(job.ID, Unknown)
		if stuck.Note == nil {
			t.Error("staff must read what to look at")
		}
		w.printer[0].SetFault(fakeprinter.None)
		time.Sleep(2 * time.Second)
		if n := w.sheetsOf(job.ID); n > 1 {
			t.Errorf("%d sheets came out without asking staff", n)
		}
	})
}

// The other half of a power cut: CUPS did save the job, and starts the sheet again by itself.
func TestRealCupsStartsASheetAgain(t *testing.T) {
	w, c := newCupsWorld(t, 0)
	job := w.submitAndHold(1)
	eventually(t, "the start of the sheet must be saved", func() bool {
		s, err := w.q.active(w.ctx, "a")
		return err == nil && s != nil && s.Started != nil
	})
	// CUPS counts in seconds, and the two starts must differ.
	time.Sleep(1100 * time.Millisecond)
	c.kill()
	c.start()
	w.waitStuck(job.ID, Unknown)
	w.printer[0].SetFault(fakeprinter.None)
	time.Sleep(2 * time.Second)
	if n := w.sheetsOf(job.ID); n > 1 {
		t.Errorf("%d sheets came out without asking staff", n)
	}
}

func anyFile(t *testing.T, dir string) string {
	t.Helper()
	files, err := os.ReadDir(dir)
	if err != nil || len(files) == 0 {
		t.Fatalf("no picture in the folder: %v", err)
	}
	return files[0].Name()
}
