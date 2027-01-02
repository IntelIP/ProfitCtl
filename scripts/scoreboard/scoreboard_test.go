package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"

	"github.com/IntelIP/ProfitCtl/internal/systemmodel"
)

func write(t *testing.T, path, content string) {
	t.Helper()
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(path, []byte(content), 0o600); err != nil {
		t.Fatal(err)
	}
}

// repository makes a commit of files and returns its folder and ID.
func repository(t *testing.T, files map[string]string) (string, string) {
	t.Helper()
	folder := t.TempDir()
	git := func(args ...string) string {
		out, err := exec.Command("git", append([]string{"-C", folder, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false"}, args...)...).CombinedOutput()
		if err != nil {
			t.Fatalf("git %v: %s", args, out)
		}
		return strings.TrimSpace(string(out))
	}
	git("init", "-q")
	for name, content := range files {
		write(t, filepath.Join(folder, name), content)
	}
	git("add", ".")
	git("commit", "-qm", "x")
	return folder, git("rev-parse", "HEAD")
}

const plainQuestion = `{"id":"secret-id","public":PUBLIC,"question":"secret question","worked_out_by_hand":["2 x 3"],
 "usage":[{"id":"jobs"},{"id":"calls","from":"jobs","times":2}],
 "services":[{"provider":"secret-provider","url":"https://example.com/pricing","read_on":"2027-01-02","good_until":"2027-04-02",
  "prices":[{"usage":"calls","usd":3,"per":1}]}],
 "parts":[{"name":"secret-part","month":"2027-01","usage":{"jobs":1},"answer":{"usd":USD}}]}`

func asked(public, usd string) string {
	return strings.NewReplacer("PUBLIC", public, "USD", usd).Replace(plainQuestion)
}

func TestScoresBothHalvesAndHidesOne(t *testing.T) {
	repo, commit := repository(t, map[string]string{"app.py": "import modal\n# exa.ai and upstash\n"})
	private, public := t.TempDir(), t.TempDir()
	app := func(public, id string) string {
		return `{"id":"` + id + `","public":` + public + `,"repository":"` + repo + `","commit":"` + commit + `","read_on":"2027-01-02",
		 "services":[{"name":"Modal","evidence":"app.py"},{"name":"acme","evidence":"x"}],"optional":[{"name":"exa","evidence":"x"}]}`
	}
	write(t, filepath.Join(public, "questions/a.json"), asked("true", "6"))
	write(t, filepath.Join(public, "stacks/a.json"), app("true", "open-app"))
	write(t, filepath.Join(private, "questions/a.json"), asked("false", "7"))
	// A case that doesn't say it is public is hidden.
	write(t, filepath.Join(private, "questions/b.json"), strings.Replace(asked("false", "6"), `"public":false,`, "", 1))
	write(t, filepath.Join(private, "stacks/secret-app.json"), app("false", "secret-app"))

	for _, format := range [][]string{nil, {"--json"}} {
		var out bytes.Buffer
		if err := run(append([]string{"--cases", public, "--cases", private}, format...), &out); err != nil {
			t.Fatal(err)
		}
		for _, secret := range []string{"secret-app", private, repo, commit} {
			if strings.Contains(out.String(), secret) {
				t.Errorf("output shows %q:\n%s", secret, &out)
			}
		}
		if strings.Count(out.String(), "secret-part") != 1 || strings.Contains(out.String(), "$7.00") {
			t.Errorf("only the public question may be shown:\n%s", &out)
		}
		if format == nil {
			for _, want := range []string{"67% (2 of 3)", "100% (1 of 1)", "50% (1 of 2)", "33% (1 of 3)", "not measured", "found: Modal", "missed: acme", "invented: upstash"} {
				if !strings.Contains(out.String(), want) {
					t.Errorf("no %q in:\n%s", want, &out)
				}
			}
			continue
		}
		var board scoreboard
		if err := json.Unmarshal(out.Bytes(), &board); err != nil {
			t.Fatal(err)
		}
		want := tally{Questions: 2, Right: 1, Stacks: 1, Real: 2, Found: 1, Reported: 3, Invented: 1}
		if board.Hidden.Counts != want || board.All.Counts.Questions != 3 || board.All.Numbers.Prices != nil {
			t.Errorf("got %+v", board)
		}
	}
}

func TestBrokenCasesAreErrorsNotScores(t *testing.T) {
	good := `{"id":"x","public":true,"repository":"/nowhere","commit":"` + strings.Repeat("a", 40) + `","read_on":"2027-01-02","services":[{"name":"s","evidence":"e"}]}`
	for name, c := range map[string]struct{ file, content, want string }{
		"no cases":            {"README.md", "x", "no cases"},
		"unknown field":       {"questions/a.json", `{"id":"x","public":true,"typo":1}`, "typo"},
		"no parts":            {"questions/a.json", `{"id":"x","public":true}`, "needs parts"},
		"no answer":           {"questions/a.json", strings.Replace(asked("true", "6"), `{"usd":6}`, `{}`, 1), "no answer"},
		"short commit":        {"stacks/a.json", `{"id":"x","public":true,"commit":"abc"}`, "full commit"},
		"repository is gone":  {"stacks/a.json", good, "git fetch"},
		"hidden says nothing": {"stacks/a.json", strings.Replace(good, `"public":true,`, "", 1), "details are not shown"},
		"not JSON":            {"questions/a.json", `{secret`, "details are not shown"},
	} {
		t.Run(name, func(t *testing.T) {
			folder := t.TempDir()
			write(t, filepath.Join(folder, c.file), c.content)
			err := run([]string{"--cases", folder}, &bytes.Buffer{})
			if err == nil || !strings.Contains(err.Error(), c.want) {
				t.Fatalf("got %v, want %q", err, c.want)
			}
			if strings.HasPrefix(name, "hidden") && strings.Contains(err.Error(), "nowhere") {
				t.Fatalf("shows a hidden case: %v", err)
			}
		})
	}
	if run(nil, &bytes.Buffer{}) == nil || run([]string{"--wrong"}, &bytes.Buffer{}) == nil {
		t.Error("wrong arguments were accepted")
	}
}

func TestGradesAnswers(t *testing.T) {
	n := func(v float64) *float64 { return &v }
	gap := systemmodel.Report{Gaps: []systemmodel.Gap{{Input: "driver:emails"}}}
	for name, c := range map[string]struct {
		want   answer
		report systemmodel.Report
		err    error
		right  bool
	}{
		"to the cent":                {answer{USD: n(14.11)}, systemmodel.Report{Total: n(14.1105)}, nil, true},
		"a cent off":                 {answer{USD: n(14.11)}, systemmodel.Report{Total: n(14.12)}, nil, false},
		"no total":                   {answer{USD: n(0)}, systemmodel.Report{}, nil, false},
		"refused instead":            {answer{USD: n(1)}, systemmodel.Report{}, errors.New("no"), false},
		"margin":                     {answer{MarginPercent: n(70)}, systemmodel.Report{Total: n(3), Margin: n(70)}, nil, true},
		"margin wrong, cost right":   {answer{USD: n(3), MarginPercent: n(70)}, systemmodel.Report{Total: n(3), Margin: n(60)}, nil, false},
		"expired price refused":      {answer{RefusedFor: "2027-03-15"}, systemmodel.Report{}, errors.New("stale_after 2027-03-15"), true},
		"refused for another reason": {answer{RefusedFor: "2027-03-15"}, systemmodel.Report{}, errors.New("unknown field"), false},
		"expired price used":         {answer{RefusedFor: "2027-03-15"}, systemmodel.Report{Total: n(1)}, nil, false},
		"missing and named":          {answer{Missing: "emails"}, gap, nil, true},
		"missing but not named":      {answer{Missing: "calls"}, gap, nil, false},
		"missing counted as zero":    {answer{Missing: "emails"}, systemmodel.Report{Total: n(20), Gaps: gap.Gaps}, nil, false},
	} {
		if said, right := c.want.grade(c.report, c.err); right != c.right {
			t.Errorf("%s: right = %v: %s", name, right, said)
		}
	}
}

// Every term of a price page reaches the model. A version without a field for a term still
// answers, and the term is named.
func TestModelCarriesEveryTerm(t *testing.T) {
	one := 1.0
	q := question{ID: "q", Usage: []usage{{ID: "gb"}}, Services: []pricedService{{
		Provider: "p", URL: "https://example.com", ReadOn: "2027-01-02", GoodUntil: "2027-04-02", PlanUSD: 5, MinimumUSD: 50, CreditUSD: 20,
		Prices: []price{{Usage: "gb", USD: 2, Per: 1, RoundUpTo: 1, Included: 1, Tiers: []tier{{Above: 10, USD: 1}}}},
	}}}
	p := part{Month: "2027-01", Usage: map[string]*float64{"gb": &one}}
	data, err := json.Marshal(q.model(p))
	if err != nil {
		t.Fatal(err)
	}
	for _, term := range terms {
		if !strings.Contains(string(data), `"`+term+`"`) {
			t.Errorf("the model has no %s", term)
		}
	}
	report, lost, err := ask(q.model(p))
	if err != nil || report.Total == nil {
		t.Fatalf("no answer: %v, lost %v", err, lost)
	}
	broken := q.model(p)
	broken["currency"] = "EUR"
	if _, _, err := ask(broken); err == nil {
		t.Error("a real refusal was lost")
	}
}

func TestFloor(t *testing.T) {
	half, all := 0.5, 1.0
	file := filepath.Join(t.TempDir(), "floor.json")
	now := numbers{StackFound: &half, StackInvented: &half, Math: &half}
	for content, ok := range map[string]bool{
		`{"stack_found":0.5,"stack_invented":0.5,"math":0.5}`:   true,
		`{"stack_found":0.501,"stack_invented":0.5,"math":0.5}`: false,
		`{"stack_found":0.5,"stack_invented":0.499,"math":0.5}`: false,
		`{"stack_found":0.5,"stack_invented":0.5,"math":0.6}`:   false,
		`{"typo":1}`: false,
	} {
		write(t, file, content)
		if err := checkFloor(file, now); (err == nil) != ok {
			t.Errorf("%s: %v", content, err)
		}
	}
	if checkFloor(file+"x", now) == nil || checkFloor(file, numbers{Math: &all}) == nil {
		t.Error("a missing file or measure was accepted")
	}
}

// The private half must never land here, and each public case must say where its answer is from.
func TestPublicCases(t *testing.T) {
	files, _ := filepath.Glob("../../test/scoreboard/*/*.json")
	if len(files) != 7 {
		t.Fatalf("%d public cases, want five questions and two stacks", len(files))
	}
	for _, file := range files {
		data, err := os.ReadFile(file)
		if err != nil {
			t.Fatal(err)
		}
		var head struct{ Public bool }
		if err := json.Unmarshal(data, &head); err != nil || !head.Public {
			t.Errorf("%s isn't a public case: %v", file, err)
		}
		if !strings.Contains(file, "questions") {
			continue
		}
		if result, _, err := scoreQuestion(data); err != nil || result.Questions != 1 {
			t.Errorf("%s: %v", file, err)
		}
	}
}
