package cmd

import (
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"runtime"

	"github.com/IntelIP/ProfitCtl/skills"
	"github.com/spf13/cobra"
)

func skillCommand() *cobra.Command {
	root := &cobra.Command{
		Use:   "skill",
		Short: "Add the ProfitCtl skill to your coding agent",
	}
	var client string
	install := &cobra.Command{
		Use:   "install",
		Short: "Install the skill for Codex, Claude Code or both",
		Long:  "Copy the skill and this version of ProfitCtl into your agent's skills folder. CODEX_HOME and CLAUDE_CONFIG_DIR select other folders.",
		Args:  cobra.NoArgs,
		RunE: func(cmd *cobra.Command, _ []string) error {
			homes, err := skillHomes(client)
			if err != nil {
				return wrapExit(2, err)
			}
			executable, err := os.Executable()
			if err != nil {
				return err
			}
			if executable, err = filepath.EvalSymlinks(executable); err != nil {
				return err
			}
			for _, home := range homes {
				target := filepath.Join(home, "skills", skills.Name)
				if err := installSkill(executable, target); err != nil {
					return fmt.Errorf("install skill to %s: %w", target, err)
				}
				fmt.Fprintf(cmd.OutOrStdout(), "Installed %s skill to %s\n", skills.Name, target)
			}
			return nil
		},
	}
	install.Flags().StringVar(&client, "client", "both", "Agent to set up: codex, claude or both")
	root.AddCommand(install)
	return root
}

func skillHomes(client string) ([]string, error) {
	home, err := os.UserHomeDir()
	if err != nil {
		return nil, err
	}
	folder := func(variable, fallback string) string {
		if value := os.Getenv(variable); value != "" {
			return value
		}
		return filepath.Join(home, fallback)
	}
	codex, claude := folder("CODEX_HOME", ".codex"), folder("CLAUDE_CONFIG_DIR", ".claude")
	switch client {
	case "codex":
		return []string{codex}, nil
	case "claude":
		return []string{claude}, nil
	case "both":
		return []string{codex, claude}, nil
	}
	return nil, fmt.Errorf("unknown client %q: use codex, claude or both", client)
}

func installSkill(executable, target string) error {
	source, err := fs.Sub(skills.Files, skills.Name)
	if err != nil {
		return err
	}
	err = fs.WalkDir(source, ".", func(name string, entry fs.DirEntry, err error) error {
		if err != nil || entry.IsDir() {
			return err
		}
		data, err := fs.ReadFile(source, name)
		if err != nil {
			return err
		}
		mode := fs.FileMode(0o644)
		if filepath.Ext(name) == ".py" {
			mode = 0o755
		}
		return replaceFile(filepath.Join(target, filepath.FromSlash(name)), data, mode)
	})
	if err != nil {
		return err
	}
	// The skill calls both programs from its own bin folder.
	suffix := ""
	if runtime.GOOS == "windows" {
		suffix = ".exe"
	}
	programs := map[string]string{
		"profitctl" + suffix:           executable,
		"profitctl-standards" + suffix: filepath.Join(filepath.Dir(executable), "profitctl-standards"+suffix),
	}
	for name, path := range programs {
		data, err := os.ReadFile(path)
		if errors.Is(err, fs.ErrNotExist) {
			return fmt.Errorf("%s is missing beside ProfitCtl; reinstall ProfitCtl", name)
		}
		if err != nil {
			return err
		}
		if err := replaceFile(filepath.Join(target, "bin", name), data, 0o755); err != nil {
			return err
		}
	}
	return nil
}

// replaceFile swaps in a new file. macOS kills a program whose file was
// rewritten in place, so an upgrade must never reuse the old one.
func replaceFile(path string, data []byte, mode fs.FileMode) error {
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return err
	}
	temporary, err := os.CreateTemp(filepath.Dir(path), ".profitctl-*")
	if err != nil {
		return err
	}
	defer os.Remove(temporary.Name())
	_, err = temporary.Write(data)
	if err = errors.Join(err, temporary.Close()); err != nil {
		return err
	}
	if err := os.Chmod(temporary.Name(), mode); err != nil {
		return err
	}
	return os.Rename(temporary.Name(), path)
}
