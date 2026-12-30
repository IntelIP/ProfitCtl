const targets = {
  "darwin-arm64": "darwin_arm64",
  "darwin-x64": "darwin_amd64",
  "linux-arm64": "linux_arm64",
  "linux-x64": "linux_amd64",
};

/** The npm package and release archive that hold the program for one platform. */
export function nativeTarget(platform = process.platform, architecture = process.arch) {
  const key = `${platform}-${architecture}`;
  if (!Object.hasOwn(targets, key)) {
    throw new Error(`ProfitCtl's npm package does not support ${platform}/${architecture}. Other downloads: https://github.com/IntelIP/ProfitCtl/releases`);
  }
  return {
    package: `profitctl-${key}`,
    archive: targets[key],
    os: platform,
    cpu: architecture,
  };
}

export const nativeTargets = Object.keys(targets).map((key) => nativeTarget(...key.split("-")));
