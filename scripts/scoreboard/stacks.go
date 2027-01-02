package main

import (
	"bytes"
	"fmt"
	"os"
	"os/exec"
	"regexp"
	"strings"

	"github.com/IntelIP/ProfitCtl/internal/systemmodel"
)

// stack is a repository at one commit, and the services it uses according to a person who read it.
type stack struct {
	ID         string    `json:"id"`
	Public     bool      `json:"public"`
	Repository string    `json:"repository"`
	Commit     string    `json:"commit"`
	ReadOn     string    `json:"read_on"`
	Services   []service `json:"services"`
	// Optional services count neither as missed nor as invented: the code can call them, but
	// this deployment doesn't, or they need no account.
	Optional []service `json:"optional,omitempty"`
}

type service struct {
	Name     string   `json:"name"`
	Also     []string `json:"also,omitempty"` // other names for it, and its products
	Evidence string   `json:"evidence"`
}

func (s service) is(name string) bool {
	for _, known := range append([]string{s.Name}, s.Also...) {
		if plain(known) == plain(name) {
			return true
		}
	}
	return false
}

var notInNames = regexp.MustCompile(`[^a-z0-9]+`)

func plain(name string) string { return notInNames.ReplaceAllString(strings.ToLower(name), "") }

var fullCommit = regexp.MustCompile(`^[0-9a-f]{40}$`)

func scoreStack(data []byte) (tally, []string, error) {
	var s stack
	if err := systemmodel.Decode(bytes.NewReader(data), &s); err != nil {
		return tally{}, nil, err
	}
	if !fullCommit.MatchString(s.Commit) || len(s.Services) == 0 {
		return tally{}, nil, fmt.Errorf("a stack needs a full commit and its services")
	}
	folder, err := os.MkdirTemp("", "scoreboard-")
	if err != nil {
		return tally{}, nil, err
	}
	defer os.RemoveAll(folder)
	if err := checkout(folder, s.Repository, s.Commit); err != nil {
		return tally{}, nil, err
	}
	reported, err := reportedServices(folder)
	result, notes := s.grade(reported)
	if err != nil {
		// ProfitCtl gave no list, so it found nothing.
		notes = append(notes, "the scan failed: "+strings.ReplaceAll(err.Error(), folder, s.ID))
	}
	return result, notes, nil
}

func (s stack) grade(reported []string) (tally, []string) {
	result := tally{Stacks: 1, Real: len(s.Services)}
	var found, missed, invented []string
	known := map[string]bool{}
	for _, real := range s.Services {
		hit := false
		for _, name := range reported {
			if real.is(name) {
				hit, known[name] = true, true
			}
		}
		if hit {
			found = append(found, real.Name)
		} else {
			missed = append(missed, real.Name)
		}
	}
	for _, name := range reported {
		for _, optional := range s.Optional {
			known[name] = known[name] || optional.is(name)
		}
		if !known[name] {
			invented = append(invented, name)
		}
	}
	result.Found, result.Reported, result.Invented = len(found), len(reported), len(invented)
	list := func(names []string) string {
		if len(names) == 0 {
			return "none"
		}
		return strings.Join(names, ", ")
	}
	return result, []string{"found: " + list(found), "missed: " + list(missed), "invented: " + list(invented)}
}

// reportedServices is the list ProfitCtl gives a user for a repository, each name once.
func reportedServices(folder string) ([]string, error) {
	inventory, err := systemmodel.Inspect(folder)
	if err != nil {
		return nil, err
	}
	var names []string
	seen := map[string]bool{}
	for _, file := range inventory.Files {
		for _, name := range file.Providers {
			if !seen[name] {
				seen[name] = true
				names = append(names, name)
			}
		}
	}
	return names, nil
}

// checkout gets one commit without its history. It only reads the repository.
func checkout(folder, repository, commit string) error {
	for _, args := range [][]string{
		{"init", "--quiet"},
		{"fetch", "--quiet", "--depth=1", "--no-tags", "--", repository, commit},
		{"checkout", "--quiet", "--detach", commit},
	} {
		cmd := exec.Command("git", append([]string{"-C", folder, "-c", "core.hooksPath=/dev/null"}, args...)...)
		cmd.Env = append(os.Environ(), "GIT_TERMINAL_PROMPT=0", "GIT_LFS_SKIP_SMUDGE=1")
		if output, err := cmd.CombinedOutput(); err != nil {
			return fmt.Errorf("git %s: %w: %s", args[0], err, bytes.TrimSpace(output))
		}
	}
	return nil
}
