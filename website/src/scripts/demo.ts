export const exampleMarginTarget = 60;
export const exampleRequestCost = { baseline: 0.01, candidate: 0.08 };

export interface ExampleInputs {
  users: number;
  requests: number;
  price: number;
}

export function calculateExample({ users, requests, price }: ExampleInputs) {
  if (![users, requests, price].every(Number.isFinite) || users <= 0 || requests < 0 || price <= 0) {
    throw new RangeError("Use positive users and price, and nonnegative requests.");
  }
  const revenue = users * price;
  const option = (requestCost: number) => {
    const cost = 400 + users * (1.5 + requests * requestCost);
    return { cost, unitCost: cost / users, margin: (revenue - cost) / revenue * 100 };
  };
  const baseline = option(exampleRequestCost.baseline);
  const candidate = option(exampleRequestCost.candidate);
  return {
    revenue, baseline, candidate,
    addedCost: candidate.cost - baseline.cost,
    minimumPrice: Math.ceil(candidate.unitCost / (1 - exampleMarginTarget / 100) * 100) / 100,
    passes: candidate.margin >= exampleMarginTarget,
  };
}

export const money = (value: number, digits = 0) => value.toLocaleString("en-US", {
  style: "currency", currency: "USD", minimumFractionDigits: digits, maximumFractionDigits: digits,
});
export const percent = (value: number) => `${value.toFixed(1)}%`;
