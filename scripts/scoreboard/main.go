// Command scoreboard measures how often ProfitCtl is right, on cases whose answer is known.
//
//	go run ./scripts/scoreboard --cases test/scoreboard [--cases <private folder>] [--json] [--floor <file>]
//
// A case is hidden unless it says "public": true. Of hidden cases only totals are printed.
package main

import (
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"text/tabwriter"

	"github.com/IntelIP/ProfitCtl/internal/systemmodel"
)

// tally counts one group of cases: all, the public ones or the hidden ones.
type tally struct {
	Questions int `json:"questions"`
	Right     int `json:"questions_right"`
	Stacks    int `json:"repositories"`
	Real      int `json:"services_real"`
	Found     int `json:"services_found"`
	Reported  int `json:"services_reported"`
	Invented  int `json:"services_invented"`
}

func (t *tally) add(o tally) {
	t.Questions += o.Questions
	t.Right += o.Right
	t.Stacks += o.Stacks
	t.Real += o.Real
	t.Found += o.Found
	t.Reported += o.Reported
	t.Invented += o.Invented
}

// numbers are the scoreboard's five measures. Null means not measured. The last three get
// a value when their stories are done.
type numbers struct {
	StackFound    *float64 `json:"stack_found"`
	StackInvented *float64 `json:"stack_invented"`
	Math          *float64 `json:"math"`
	Prices        *float64 `json:"prices"`
	Forecast      *float64 `json:"forecast_against_bill"`
	FirstAnswer   *float64 `json:"first_answer"`
}

func share(part, whole int) *float64 {
	if whole == 0 {
		return nil
	}
	v := float64(part) / float64(whole)
	return &v
}

func (t tally) numbers() numbers {
	n := numbers{StackFound: share(t.Found, t.Real), Math: share(t.Right, t.Questions)}
	if t.Stacks > 0 {
		// Reporting nothing invents nothing.
		n.StackInvented = share(t.Invented, max(t.Reported, 1))
	}
	return n
}

type group struct {
	Numbers numbers `json:"numbers"`
	Counts  tally   `json:"counts"`
}

// outcome is what happened to one public case.
type outcome struct {
	ID    string   `json:"id"`
	Notes []string `json:"notes"`
}

type scoreboard struct {
	Commit string    `json:"profitctl_commit"`
	All    group     `json:"all"`
	Public group     `json:"public"`
	Hidden group     `json:"hidden"`
	Cases  []outcome `json:"public_cases"`
}

func main() {
	if err := run(os.Args[1:], os.Stdout); err != nil {
		fmt.Fprintln(os.Stderr, "scoreboard:", err)
		os.Exit(1)
	}
}

func run(args []string, out io.Writer) error {
	var folders []string
	flags := flag.NewFlagSet("scoreboard", flag.ContinueOnError)
	flags.Func("cases", "folder with questions/ and stacks/; can be repeated", func(folder string) error {
		folders = append(folders, folder)
		return nil
	})
	asJSON := flags.Bool("json", false, "print JSON")
	floorFile := flags.String("floor", "", "fail when the public numbers are worse than in this file")
	if err := flags.Parse(args); err != nil {
		return err
	}
	if len(folders) == 0 {
		return errors.New("give at least one --cases folder")
	}
	board := scoreboard{Commit: currentCommit(), Cases: []outcome{}}
	for _, folder := range folders {
		if err := board.score(folder); err != nil {
			return err
		}
	}
	board.All.Counts = board.Public.Counts
	board.All.Counts.add(board.Hidden.Counts)
	for _, g := range []*group{&board.All, &board.Public, &board.Hidden} {
		g.Numbers = g.Counts.numbers()
	}
	if *asJSON {
		e := json.NewEncoder(out)
		e.SetIndent("", "  ")
		if err := e.Encode(board); err != nil {
			return err
		}
	} else if err := board.print(out); err != nil {
		return err
	}
	if *floorFile == "" {
		return nil
	}
	return checkFloor(*floorFile, board.Public.Numbers)
}

// score runs every case of a folder. A case that can't be run is an error, not a wrong answer.
func (b *scoreboard) score(folder string) error {
	count := 0
	for _, kind := range []string{"questions", "stacks"} {
		files, err := filepath.Glob(filepath.Join(folder, kind, "*.json"))
		if err != nil {
			return err
		}
		for _, file := range files {
			count++
			data, err := os.ReadFile(file)
			if err != nil {
				return errors.New("a case file can't be read")
			}
			var head struct {
				ID     string `json:"id"`
				Public bool   `json:"public"`
			}
			// A file too broken to say that it is public is hidden.
			_ = json.Unmarshal(data, &head)
			var result tally
			var notes []string
			if kind == "questions" {
				result, notes, err = scoreQuestion(data)
			} else {
				result, notes, err = scoreStack(data)
			}
			if !head.Public {
				if err != nil {
					return errors.New("a hidden case can't be run; its details are not shown")
				}
				b.Hidden.Counts.add(result)
				continue
			}
			if err != nil {
				return fmt.Errorf("%s: %w", file, err)
			}
			b.Public.Counts.add(result)
			b.Cases = append(b.Cases, outcome{head.ID, notes})
		}
	}
	if count == 0 {
		return fmt.Errorf("no cases in %s", folder)
	}
	return nil
}

func (b scoreboard) print(out io.Writer) error {
	w := tabwriter.NewWriter(out, 0, 0, 3, ' ', 0)
	fmt.Fprintf(w, "ProfitCtl's accuracy at %s\n\n\tAll\tPublic\tHidden\n", b.Commit)
	row := func(name string, cell func(tally) (int, int)) {
		fmt.Fprint(w, name)
		for _, t := range []tally{b.All.Counts, b.Public.Counts, b.Hidden.Counts} {
			part, whole := cell(t)
			if whole == 0 {
				fmt.Fprint(w, "\t-")
			} else {
				fmt.Fprintf(w, "\t%.0f%% (%d of %d)", 100*float64(part)/float64(whole), part, whole)
			}
		}
		fmt.Fprintln(w)
	}
	row("Stack found", func(t tally) (int, int) { return t.Found, t.Real })
	row("  invented", func(t tally) (int, int) { return t.Invented, t.Reported })
	row("Math", func(t tally) (int, int) { return t.Right, t.Questions })
	for _, name := range []string{"Prices", "Forecast against the real bill", "First answer"} {
		fmt.Fprintf(w, "%s\tnot measured\tnot measured\tnot measured\n", name)
	}
	if err := w.Flush(); err != nil {
		return err
	}
	for _, c := range b.Cases {
		fmt.Fprintf(out, "\n%s\n", c.ID)
		for _, note := range c.Notes {
			fmt.Fprintf(out, "  %s\n", note)
		}
	}
	return nil
}

func checkFloor(file string, now numbers) error {
	f, err := os.Open(file)
	if err != nil {
		return err
	}
	defer f.Close()
	var floor struct {
		StackFound    float64 `json:"stack_found"`
		StackInvented float64 `json:"stack_invented"`
		Math          float64 `json:"math"`
	}
	if err := systemmodel.Decode(f, &floor); err != nil {
		return err
	}
	if now.StackFound == nil || now.Math == nil {
		return errors.New("the floor needs public questions and public stacks")
	}
	var worse []string
	const rounding = 0.0005 // the floor is written with three decimals
	check := func(name string, value, limit, sign float64) {
		if sign*(value-limit) < -rounding {
			worse = append(worse, fmt.Sprintf("%s is %.3f, the floor is %.3f", name, value, limit))
		}
	}
	check("stack found", *now.StackFound, floor.StackFound, 1)
	check("stack invented", *now.StackInvented, floor.StackInvented, -1)
	check("math", *now.Math, floor.Math, 1)
	if len(worse) > 0 {
		return errors.New("the score fell: " + strings.Join(worse, "; "))
	}
	return nil
}

func currentCommit() string {
	commit, err := exec.Command("git", "describe", "--always", "--dirty", "--exclude=*", "--abbrev=40").Output()
	if err != nil {
		return "unknown"
	}
	return strings.TrimSpace(string(commit))
}
