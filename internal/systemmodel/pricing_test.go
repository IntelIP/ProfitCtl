package systemmodel

import (
	"testing"

	"github.com/stretchr/testify/require"
)

const workersExample = "workers-paid-synthetic"

func workers(t *testing.T, requests float64) Model {
	t.Helper()
	m := fixture(t, workersExample)
	m.Drivers[1].Value.Value = &requests
	return m
}

func total(t *testing.T, m Model) float64 {
	t.Helper()
	r, err := Evaluate(m)
	require.NoError(t, err)
	require.NotNil(t, r.Total)
	return *r.Total
}

// oneLine prices the requests line alone, at $1 a unit, with plain evidence.
func oneLine(t *testing.T, usage float64) (Model, *CostLine, func(float64) *Assumption) {
	t.Helper()
	m := workers(t, usage)
	known := func(v float64) *Assumption { return &Assumption{Value: &v, Evidence: m.Revenue.Evidence} }
	m.Services[0].Costs = []CostLine{{ID: "line", Driver: "requests", Unit: "request", Price: *known(1)}}
	return m, &m.Services[0].Costs[0], known
}

func TestWorkersPaidBill(t *testing.T) {
	for requests, want := range map[float64]float64{0: 5, 1e6: 5, 8e6: 5.2, 15e6: 7.4, 100e6: 41.4} {
		require.InDelta(t, want, total(t, workers(t, requests)), 1e-9, "%v requests", requests)
	}
	m := workers(t, 20e6)
	m.Services[0].Costs = m.Services[0].Costs[:2]
	require.InDelta(t, 8, total(t, m), 1e-9, "requests only")
}

func TestPricingTerms(t *testing.T) {
	for name, tc := range map[string]struct {
		usage, want              float64
		round, included, minimum float64
		tiers                    map[float64]float64
	}{
		"plain":                         {usage: 7, want: 7},
		"rounds a part block up":        {usage: 7, round: 5, want: 10},
		"keeps a whole block":           {usage: 1.1, round: 0.1, want: 1.1},
		"rounds tiny usage up":          {usage: 1e-13, round: 1, want: 1},
		"zero usage stays zero":         {round: 5},
		"rounds before included":        {usage: 11, round: 10, included: 15, want: 5},
		"usage under included is free":  {usage: 11, included: 15},
		"at the tier boundary":          {usage: 10, tiers: map[float64]float64{10: 0.5}, want: 10},
		"two tiers up":                  {usage: 30, tiers: map[float64]float64{10: 0.5, 20: 0.1}, want: 16},
		"included before tiers":         {usage: 17, included: 5, tiers: map[float64]float64{10: 0.5}, want: 11},
		"minimum lifts a small bill":    {usage: 3, minimum: 20, want: 20},
		"minimum is owed without usage": {minimum: 20, want: 20},
		"minimum is not added on top":   {usage: 30, minimum: 20, want: 30},
		"all four in order":             {usage: 21, round: 10, included: 5, tiers: map[float64]float64{10: 0.5}, minimum: 17, want: 17.5},
	} {
		t.Run(name, func(t *testing.T) {
			m, line, known := oneLine(t, tc.usage)
			if tc.round > 0 {
				line.RoundUpTo = &tc.round
			}
			if tc.included > 0 {
				line.Included = known(tc.included)
			}
			if tc.minimum > 0 {
				line.Minimum = known(tc.minimum)
			}
			for _, above := range []float64{10, 20} {
				if price, ok := tc.tiers[above]; ok {
					line.Tiers = append(line.Tiers, Tier{Above: above, Price: *known(price)})
				}
			}
			require.InDelta(t, tc.want, total(t, m), 1e-9)
		})
	}
}

func TestMissingPricingTermStaysMissing(t *testing.T) {
	unknown := Assumption{Missing: &Acquisition{Question: "How much?", Source: "Plan page", Owner: "owner"}}
	for gap, set := range map[string]func(*CostLine){
		"price:workers/line":    func(c *CostLine) { c.Price = unknown },
		"included:workers/line": func(c *CostLine) { c.Included = &unknown },
		"minimum:workers/line":  func(c *CostLine) { c.Minimum = &unknown },
		"tier:workers/line/1":   func(c *CostLine) { c.Tiers = []Tier{{Above: 10, Price: unknown}} },
	} {
		t.Run(gap, func(t *testing.T) {
			m, line, _ := oneLine(t, 7)
			set(line)
			r, err := Evaluate(m)
			require.NoError(t, err)
			require.Equal(t, "incomplete", r.Status)
			require.Nil(t, r.Services[0].Lines[0].Cost)
			require.Nil(t, r.Total)
			require.Len(t, r.Gaps, 1)
			require.Equal(t, gap, r.Gaps[0].Input)
		})
	}
}

func TestInvalidPricingTerms(t *testing.T) {
	for name, set := range map[string]func(*Model, *CostLine, func(float64) *Assumption){
		"zero rounding":            func(_ *Model, c *CostLine, _ func(float64) *Assumption) { c.RoundUpTo = number(0) },
		"negative included":        func(_ *Model, c *CostLine, k func(float64) *Assumption) { c.Included = k(-1) },
		"minimum without evidence": func(_ *Model, c *CostLine, _ func(float64) *Assumption) { c.Minimum = &Assumption{Value: number(1)} },
		"tier from zero":           func(_ *Model, c *CostLine, k func(float64) *Assumption) { c.Tiers = []Tier{{0, *k(1)}} },
		"tiers out of order":       func(_ *Model, c *CostLine, k func(float64) *Assumption) { c.Tiers = []Tier{{20, *k(1)}, {10, *k(1)}} },
		"tier without price":       func(_ *Model, c *CostLine, _ func(float64) *Assumption) { c.Tiers = []Tier{{Above: 10}} },
		"month is not a month":     func(m *Model, _ *CostLine, _ func(float64) *Assumption) { m.Month = "January" },
	} {
		t.Run(name, func(t *testing.T) {
			m, line, known := oneLine(t, 7)
			set(&m, line, known)
			_, err := Evaluate(m)
			require.Error(t, err)
		})
	}
}

func TestExpiredPriceIsRefused(t *testing.T) {
	m := workers(t, 1e6)
	m.Month = "2027-04" // stale_after is 2027-04-02, inside the month
	require.Equal(t, 5.0, total(t, m))
	m.Month = "2027-05"
	_, err := Evaluate(m)
	require.ErrorContains(t, err, "price:workers/plan")
	require.ErrorContains(t, err, "2027-04-02")
	require.ErrorContains(t, err, "2027-05")
	_, err = Compare(workers(t, 1e6), m)
	require.ErrorContains(t, err, "proposed: price:workers/plan")

	// A date on any kind of source counts, and so do the other terms of a price.
	m, line, known := oneLine(t, 7)
	evidence := *m.Revenue.Evidence
	evidence.Source.StaleAfter = "2020-01-31"
	line.Included = known(5)
	line.Included.Evidence = &evidence
	_, err = Evaluate(m)
	require.ErrorContains(t, err, "included:workers/line")
	m.Month = "" // no month declared: the current one
	_, err = Evaluate(m)
	require.ErrorContains(t, err, "2020-01-31")
	m.Month = "2020-01"
	require.Equal(t, 2.0, total(t, m))
}

func TestCompareAcrossTiers(t *testing.T) {
	model := func(usage float64) Model {
		m, line, known := oneLine(t, usage)
		line.Included = known(5)
		line.Tiers = []Tier{{10, *known(0.5)}, {20, *known(0.1)}}
		return m
	}
	// 8 pays 3 at $1. 35 pays 10 at $1, 10 at $0.50 and 10 at $0.10.
	for _, tc := range []struct{ before, after, delta float64 }{{8, 35, 13}, {35, 8, -13}, {3, 8, 3}} {
		c, err := Compare(model(tc.before), model(tc.after))
		require.NoError(t, err)
		require.InDelta(t, tc.delta, *c.Delta, 1e-9)
		require.InDelta(t, tc.delta, *c.Services[0].Delta, 1e-9)
	}
	later := model(8)
	later.Month = "2027-02"
	c, err := Compare(model(8), later)
	require.NoError(t, err)
	require.Equal(t, []string{"month"}, c.ChangedInputs)
}
