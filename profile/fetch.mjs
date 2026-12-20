import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const configPath = path.join(__dirname, "config.json");
const outDir = path.join(__dirname, "data");
const outPath = path.join(outDir, "github.json");

const token = process.env.GITHUB_TOKEN;
if (!token) {
  console.log("No GITHUB_TOKEN set — skipping fetch. Renderer will use sample data if profile/data/github.json is missing.");
  process.exit(0);
}

const config = JSON.parse(await fs.readFile(configPath, "utf8"));
const login = config.username;

const query = `
query ProfileData($login: String!) {
  user(login: $login) {
    login
    name
    followers {
      totalCount
    }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, orderBy: { field: UPDATED_AT, direction: DESC }) {
      totalCount
      nodes {
        name
        stargazerCount
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
      }
    }
    pullRequests {
      totalCount
    }
    issues {
      totalCount
    }
    contributionsCollection {
      totalCommitContributions
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            color
          }
        }
      }
    }
  }
}
`;

const res = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    "User-Agent": "marcreantaso-profile-cards",
  },
  body: JSON.stringify({ query, variables: { login } }),
});

if (!res.ok) {
  const body = await res.text();
  console.error(`GitHub GraphQL HTTP ${res.status}: ${body}`);
  process.exit(1);
}

const json = await res.json();
if (json.errors?.length) {
  console.error("GitHub GraphQL errors:", JSON.stringify(json.errors, null, 2));
  process.exit(1);
}

const user = json.data?.user;
if (!user) {
  console.error(`User "${login}" not found in GitHub GraphQL response.`);
  process.exit(1);
}

const weeks = user.contributionsCollection.contributionCalendar.weeks;
const days = weeks.flatMap((w) => w.contributionDays);

// Compute longest streak and current streak
let longestLen = 0;
let longestStart = null;
let longestEnd = null;
let runLen = 0;
let runStart = null;

for (const d of days) {
  if (d.contributionCount > 0) {
    if (runLen === 0) runStart = d.date;
    runLen += 1;
    if (runLen > longestLen) {
      longestLen = runLen;
      longestStart = runStart;
      longestEnd = d.date;
    }
  } else {
    runLen = 0;
    runStart = null;
  }
}

let currentLen = 0;
let currentStart = null;
let currentEnd = null;
for (let i = days.length - 1; i >= 0; i--) {
  const d = days[i];
  if (d.contributionCount > 0) {
    if (currentLen === 0) currentEnd = d.date;
    currentStart = d.date;
    currentLen += 1;
  } else if (i === days.length - 1) {
    // Allow today to be 0 if user hasn't committed yet today
    continue;
  } else {
    break;
  }
}

// Aggregate stars and language sizes
let totalStars = 0;
const langMap = new Map();
for (const repo of user.repositories.nodes) {
  totalStars += repo.stargazerCount || 0;
  for (const edge of repo.languages?.edges || []) {
    const name = edge.node.name;
    const prev = langMap.get(name) || { name, size: 0, color: edge.node.color || "#E1141A" };
    prev.size += edge.size;
    langMap.set(name, prev);
  }
}

const languages = [...langMap.values()].sort((a, b) => b.size - a.size);

const output = {
  isSample: false,
  fetchedAt: new Date().toISOString(),
  login: user.login,
  followers: user.followers.totalCount,
  stats: {
    commits:
      user.contributionsCollection.totalCommitContributions +
      user.contributionsCollection.restrictedContributionsCount,
    prs: user.pullRequests.totalCount,
    issues: user.issues.totalCount,
    stars: totalStars,
    repos: user.repositories.totalCount,
  },
  languages,
  calendar: {
    totalContributions: user.contributionsCollection.contributionCalendar.totalContributions,
    weeks,
  },
  streaks: {
    longest: { length: longestLen, start: longestStart, end: longestEnd },
    current: { length: currentLen, start: currentStart, end: currentEnd },
  },
};

await fs.mkdir(outDir, { recursive: true });
await fs.writeFile(outPath, JSON.stringify(output, null, 2) + "\n", "utf8");
console.log(`Saved GitHub data for ${login} to ${outPath}`);
