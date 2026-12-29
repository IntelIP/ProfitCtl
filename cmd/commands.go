package cmd

import "github.com/spf13/cobra"

func AddCommands(root *cobra.Command) {
	root.AddCommand(systemCommand(), decisionCommand(), skillCommand())
	var cfgFile string
	root.PersistentFlags().StringVarP(&cfgFile, "file", "f", "profit.yml", "Configuration file path")
	root.AddCommand(initCmd, simulateCmd, compareCmd, validateCmd, calibrateCmd, detectCmd, assessCmd, ledgerCmd, upstashCmd, versionCmd, doctorCmd, mcpCmd)
}
