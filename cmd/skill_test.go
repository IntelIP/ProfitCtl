package cmd

import (
	"bytes"
	"os"
	"path/filepath"
	"runtime"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestInstallSkillCopiesFilesAndReplacesPrograms(t *testing.T) {
	suffix := ""
	if runtime.GOOS == "windows" {
		suffix = ".exe"
	}
	programs, target := t.TempDir(), filepath.Join(t.TempDir(), "skills", "profitctl-cost-aware")
	executable := filepath.Join(programs, "profitctl"+suffix)
	require.NoError(t, os.WriteFile(executable, []byte("cli-1"), 0o755))
	require.ErrorContains(t, installSkill(executable, target), "profitctl-standards")

	require.NoError(t, os.WriteFile(filepath.Join(programs, "profitctl-standards"+suffix), []byte("standards"), 0o755))
	require.NoError(t, installSkill(executable, target))
	for _, name := range []string{"SKILL.md", "agents/openai.yaml", "scripts/run_profitctl_scenarios.py", "references/templates/vercel-ai-saas.yml"} {
		want, err := os.ReadFile(filepath.Join("..", "skills", "profitctl-cost-aware", name))
		require.NoError(t, err)
		got, err := os.ReadFile(filepath.Join(target, name))
		require.NoError(t, err)
		assert.Equal(t, want, got, name)
	}

	installed := filepath.Join(target, "bin", "profitctl"+suffix)
	before, err := os.Stat(installed)
	require.NoError(t, err)
	require.NoError(t, os.WriteFile(executable, []byte("cli-2"), 0o755))
	require.NoError(t, installSkill(executable, target))
	after, err := os.Stat(installed)
	require.NoError(t, err)
	assert.False(t, os.SameFile(before, after), "an upgrade must not rewrite the old program in place")
	got, err := os.ReadFile(installed)
	require.NoError(t, err)
	assert.Equal(t, "cli-2", string(got))
}

func TestSkillInstallSelectsClients(t *testing.T) {
	codex, claude := t.TempDir(), t.TempDir()
	t.Setenv("CODEX_HOME", codex)
	t.Setenv("CLAUDE_CONFIG_DIR", claude)
	for client, want := range map[string][]string{"codex": {codex}, "claude": {claude}, "both": {codex, claude}} {
		got, err := skillHomes(client)
		require.NoError(t, err)
		assert.Equal(t, want, got)
	}

	command := skillCommand()
	command.SetArgs([]string{"install", "--client", "other"})
	command.SetOut(&bytes.Buffer{})
	command.SetErr(&bytes.Buffer{})
	err := command.Execute()
	require.ErrorContains(t, err, "unknown client")
	assert.Equal(t, 2, ExitCode(err))
}
