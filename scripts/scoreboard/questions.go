package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"math"
	"slices"
	"strings"

	"github.com/IntelIP/ProfitCtl/internal/systemmodel"
)

// question is a cost question with a price page's own terms and the answer worked out by hand.
// It says nothing about ProfitCtl's file format; model below is the only place that does.
type question struct {
	ID       string          `json:"id"`
	Public   bool            `json:"public"`
	Question string          `json:"question"`
	ByHand   []string        `json:"worked_out_by_hand"`
	Usage    []usage         `json:"usage"`
	Services []pricedService `json:"services"`
	Parts    []part          `json:"parts"`
}

// usage is a monthly quantity: given by each part, or so many times another one.
type usage struct {
	ID    string  `json:"id"`
	From  string  `json:"from,omitempty"`
	Times float64 `json:"times,omitempty"`
}

type pricedService struct {
	Provider   string  `json:"provider"`
	URL        string  `json:"url"`
	ReadOn     string  `json:"read_on"`
	GoodUntil  string  `json:"good_until"`
	MinimumUSD float64 `json:"minimum_usd,omitempty"` // the least the whole service costs in a month
	CreditUSD  float64 `json:"credit_usd,omitempty"`  // taken off the usage of the whole service, not off the plan fee
	PlanUSD    float64 `json:"plan_usd,omitempty"`
	Prices     []price `json:"prices"`
}

type price struct {
	Usage     string  `json:"usage"`
	USD       float64 `json:"usd"`
	Per       float64 `json:"per"`
	RoundUpTo float64 `json:"round_up_to,omitempty"`
	Included  float64 `json:"included,omitempty"`
	Tiers     []tier  `json:"tiers,omitempty"`
}

// tier is the price of the units above a quantity.
type tier struct {
	Above float64 `json:"above"`
	USD   float64 `json:"usd"`
}

// part asks the question once. A null usage is one that nobody knows.
type part struct {
	Name       string              `json:"name"`
	Month      string              `json:"month"`
	Usage      map[string]*float64 `json:"usage"`
	RevenueUSD *float64            `json:"revenue_usd,omitempty"`
	Answer     answer              `json:"answer"`
}

// answer is a total, a total with a margin, a price refused because of a date, or a missing usage.
type answer struct {
	USD           *float64 `json:"usd,omitempty"`
	MarginPercent *float64 `json:"margin_percent,omitempty"`
	RefusedFor    string   `json:"refused_for,omitempty"`
	Missing       string   `json:"missing,omitempty"`
}

// scoreQuestion counts a question as right only when all its parts are.
func scoreQuestion(data []byte) (tally, []string, error) {
	var q question
	if err := systemmodel.Decode(bytes.NewReader(data), &q); err != nil {
		return tally{}, nil, err
	}
	if len(q.Parts) == 0 || len(q.ByHand) == 0 {
		return tally{}, nil, fmt.Errorf("a question needs parts and the answer worked out by hand")
	}
	result := tally{Questions: 1, Right: 1}
	var notes []string
	for _, p := range q.Parts {
		a := p.Answer
		if a.USD == nil && a.MarginPercent == nil && a.RefusedFor == "" && a.Missing == "" {
			return tally{}, nil, fmt.Errorf("part %q has no answer", p.Name)
		}
		report, lost, err := ask(q.model(p))
		said, right := a.grade(report, err)
		note := "right: "
		if !right {
			note = "WRONG: "
			result.Right = 0
		}
		note += p.Name + ": " + said
		if len(lost) > 0 {
			note += " (no place for: " + strings.Join(lost, ", ") + ")"
		}
		notes = append(notes, note)
	}
	return result, notes, nil
}

func (a answer) grade(r systemmodel.Report, err error) (said string, right bool) {
	said = "a total is missing"
	if r.Total != nil {
		said = fmt.Sprintf("$%.2f", *r.Total)
	}
	if r.Margin != nil && a.MarginPercent != nil {
		said += fmt.Sprintf(" and %.2f%% margin", *r.Margin)
	}
	if err != nil {
		said = "refused: " + err.Error()
	}
	switch {
	case a.RefusedFor != "":
		// A refusal for any other reason doesn't count.
		return said + "; should refuse the price of " + a.RefusedFor, err != nil && strings.Contains(err.Error(), a.RefusedFor)
	case a.Missing != "":
		named := slices.ContainsFunc(r.Gaps, func(g systemmodel.Gap) bool { return g.Input == "driver:"+a.Missing })
		return said + "; should report " + a.Missing + " as missing", err == nil && r.Total == nil && named
	}
	right = err == nil
	// Right means right to the cent, or to the hundredth of a percent.
	near := func(got, want *float64) bool { return want == nil || got != nil && math.Abs(*got-*want) < 0.00501 }
	if a.USD != nil {
		said += fmt.Sprintf("; should be $%.2f", *a.USD)
		right = right && near(r.Total, a.USD)
	}
	if a.MarginPercent != nil {
		said += fmt.Sprintf("; the margin should be %.2f%%", *a.MarginPercent)
		right = right && near(r.Margin, a.MarginPercent)
	}
	return said, right
}

// model writes a part as a profitctl.system/v1 file, with every term of the price page.
func (q question) model(p part) map[string]any {
	source := func(kind, measurement string, from map[string]any) map[string]any {
		return map[string]any{"kind": kind, "measurement": measurement, "source": from,
			"confidence": "medium", "confidence_rationale": "Scoreboard case " + q.ID}
	}
	given := func(v float64) map[string]any {
		return map[string]any{"value": v, "evidence": source("user_supplied", "declared",
			map[string]any{"type": "user_supplied", "artifact_identity": q.ID, "captured_at": "2027-01-02"})}
	}
	unknown := func(what string) map[string]any {
		return map[string]any{"value": nil, "missing": map[string]any{"question": "What is " + what + "?", "source": "The account", "owner": "Scoreboard"}}
	}
	drivers := []any{map[string]any{"id": "month", "unit": "month", "value": given(1)}}
	for _, u := range q.Usage {
		driver := map[string]any{"id": u.ID, "unit": u.ID}
		quantity, set := p.Usage[u.ID]
		switch {
		case set && quantity != nil:
			driver["value"] = given(*quantity)
		case set || u.From == "":
			driver["value"] = unknown(u.ID)
		default:
			driver["inputs"] = []any{map[string]any{"id": u.ID + "-from-" + u.From, "from": u.From,
				"input_unit": u.From, "output_unit": u.ID, "factor": given(u.Times)}}
		}
		drivers = append(drivers, driver)
	}
	services := []any{}
	for i, s := range q.Services {
		published := func(v float64) map[string]any {
			return map[string]any{"value": v, "evidence": source("predicted", "declared", map[string]any{
				"type": "provider_catalog", "url": s.URL, "captured_at": s.ReadOn, "stale_after": s.GoodUntil,
				"refresh_owner": "scoreboard", "refresh_cadence": "quarterly"})}
		}
		service := map[string]any{"id": fmt.Sprintf("%s-%d", s.Provider, i+1), "provider": s.Provider, "role": "Asked about", "evidence": []string{s.URL}}
		lines := []any{}
		if s.PlanUSD > 0 {
			lines = append(lines, map[string]any{"id": "plan", "driver": "month", "unit": "month", "usd_per_unit": published(s.PlanUSD)})
		}
		for _, c := range s.Prices {
			line := map[string]any{"id": c.Usage, "driver": c.Usage, "unit": c.Usage, "usd_per_unit": published(c.USD / c.Per)}
			if c.RoundUpTo > 0 {
				line["round_up_to"] = c.RoundUpTo
			}
			if c.Included > 0 {
				line["included"] = published(c.Included)
			}
			if len(c.Tiers) > 0 {
				tiers := []any{}
				for _, t := range c.Tiers {
					tiers = append(tiers, map[string]any{"above": t.Above, "usd_per_unit": published(t.USD / c.Per)})
				}
				line["tiers"] = tiers
			}
			lines = append(lines, line)
		}
		// ProfitCtl has no agreed field for these two yet. The names are a guess: change them
		// here when a minimum or a credit for a whole service gets its field.
		if s.MinimumUSD > 0 {
			service["minimum_usd"] = published(s.MinimumUSD)
		}
		if s.CreditUSD > 0 {
			service["credit_usd"] = published(s.CreditUSD)
		}
		service["costs"] = lines
		services = append(services, service)
	}
	revenue := unknown("the revenue")
	if p.RevenueUSD != nil {
		revenue = given(*p.RevenueUSD)
	}
	return map[string]any{"schema_version": systemmodel.SchemaVersion, "name": q.ID, "period": "monthly", "month": p.Month,
		"currency": "USD", "revenue_usd": revenue, "drivers": drivers, "services": services}
}

// terms are the parts of a price that a ProfitCtl version may have no field for.
var terms = []string{"month", "round_up_to", "included", "tiers", "minimum_usd", "credit_usd"}

// ask gives the model to ProfitCtl. A term without a field is left out, as a user would have
// to, and named in lost. So an older version answers, and a newer one gets the full terms.
func ask(model map[string]any) (report systemmodel.Report, lost []string, err error) {
	for {
		data, err := json.Marshal(model)
		if err != nil {
			return report, lost, err
		}
		var m systemmodel.Model
		err = systemmodel.Decode(bytes.NewReader(data), &m)
		if err == nil {
			report, err = systemmodel.Evaluate(m)
			return report, lost, err
		}
		i := slices.IndexFunc(terms, func(term string) bool {
			return !slices.Contains(lost, term) && strings.Contains(err.Error(), fmt.Sprintf("unknown field %q", term))
		})
		if i < 0 {
			return report, lost, err
		}
		lost = append(lost, terms[i])
		remove(model, terms[i])
	}
}

func remove(value any, key string) {
	switch v := value.(type) {
	case map[string]any:
		delete(v, key)
		for _, child := range v {
			remove(child, key)
		}
	case []any:
		for _, child := range v {
			remove(child, key)
		}
	}
}
