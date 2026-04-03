#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  Tool,
} from "@modelcontextprotocol/sdk/types.js";
import { Octokit } from "@octokit/rest";
import { z } from "zod";

// Zod schemas for input validation
const RepoStatsSchema = z.object({
  owner: z.string().describe("Repository owner (username or organization)"),
  repo: z.string().describe("Repository name"),
});

const ContributorAnalysisSchema = z.object({
  owner: z.string().describe("Repository owner (username or organization)"),
  repo: z.string().describe("Repository name"),
  limit: z.number().optional().default(10).describe("Number of top contributors to return"),
});

const CommitActivitySchema = z.object({
  owner: z.string().describe("Repository owner (username or organization)"),
  repo: z.string().describe("Repository name"),
});

const IssueMetricsSchema = z.object({
  owner: z.string().describe("Repository owner (username or organization)"),
  repo: z.string().describe("Repository name"),
  state: z.enum(["open", "closed", "all"]).optional().default("all").describe("Issue state filter"),
});

const PullRequestMetricsSchema = z.object({
  owner: z.string().describe("Repository owner (username or organization)"),
  repo: z.string().describe("Repository name"),
  state: z.enum(["open", "closed", "all"]).optional().default("all").describe("PR state filter"),
});

// Initialize Octokit (GitHub API client)
const octokit = new Octokit({
  auth: process.env.GITHUB_TOKEN,
});

// Define available tools
const tools: Tool[] = [
  {
    name: "get_repo_stats",
    description: "Get comprehensive repository statistics including stars, forks, watchers, open issues, and language distribution",
    inputSchema: {
      type: "object",
      properties: {
        owner: { type: "string", description: "Repository owner (username or organization)" },
        repo: { type: "string", description: "Repository name" },
      },
      required: ["owner", "repo"],
    },
  },
  {
    name: "analyze_contributors",
    description: "Analyze repository contributors and their contribution counts, sorted by number of commits",
    inputSchema: {
      type: "object",
      properties: {
        owner: { type: "string", description: "Repository owner (username or organization)" },
        repo: { type: "string", description: "Repository name" },
        limit: { type: "number", description: "Number of top contributors to return (default: 10)" },
      },
      required: ["owner", "repo"],
    },
  },
  {
    name: "get_commit_activity",
    description: "Get commit activity statistics showing code frequency and commit patterns over the past year",
    inputSchema: {
      type: "object",
      properties: {
        owner: { type: "string", description: "Repository owner (username or organization)" },
        repo: { type: "string", description: "Repository name" },
      },
      required: ["owner", "repo"],
    },
  },
  {
    name: "analyze_issue_metrics",
    description: "Analyze issue response times, resolution times, and current issue distribution",
    inputSchema: {
      type: "object",
      properties: {
        owner: { type: "string", description: "Repository owner (username or organization)" },
        repo: { type: "string", description: "Repository name" },
        state: { type: "string", enum: ["open", "closed", "all"], description: "Issue state filter (default: all)" },
      },
      required: ["owner", "repo"],
    },
  },
  {
    name: "analyze_pr_metrics",
    description: "Analyze pull request metrics including merge times, review times, and PR status distribution",
    inputSchema: {
      type: "object",
      properties: {
        owner: { type: "string", description: "Repository owner (username or organization)" },
        repo: { type: "string", description: "Repository name" },
        state: { type: "string", enum: ["open", "closed", "all"], description: "PR state filter (default: all)" },
      },
      required: ["owner", "repo"],
    },
  },
];

// Tool implementations
async function getRepoStats(owner: string, repo: string) {
  try {
    const { data: repoData } = await octokit.repos.get({ owner, repo });
    const { data: languages } = await octokit.repos.listLanguages({ owner, repo });

    const totalBytes = Object.values(languages).reduce((sum: number, bytes) => sum + (bytes as number), 0);
    const languagePercentages = Object.entries(languages).map(([lang, bytes]) => ({
      language: lang,
      percentage: ((bytes as number / totalBytes) * 100).toFixed(2),
    }));

    return {
      name: repoData.name,
      full_name: repoData.full_name,
      description: repoData.description,
      stars: repoData.stargazers_count,
      forks: repoData.forks_count,
      watchers: repoData.watchers_count,
      open_issues: repoData.open_issues_count,
      size_kb: repoData.size,
      created_at: repoData.created_at,
      updated_at: repoData.updated_at,
      pushed_at: repoData.pushed_at,
      default_branch: repoData.default_branch,
      language: repoData.language,
      language_distribution: languagePercentages,
      topics: repoData.topics,
      license: repoData.license?.name,
      is_fork: repoData.fork,
      is_archived: repoData.archived,
    };
  } catch (error: any) {
    throw new Error(`Failed to fetch repository stats: ${error.message}`);
  }
}

async function analyzeContributors(owner: string, repo: string, limit: number = 10) {
  try {
    const { data: contributors } = await octokit.repos.listContributors({
      owner,
      repo,
      per_page: limit,
    });

    return contributors.map((contributor) => ({
      username: contributor.login,
      contributions: contributor.contributions,
      profile_url: contributor.html_url,
      avatar_url: contributor.avatar_url,
      type: contributor.type,
    }));
  } catch (error: any) {
    throw new Error(`Failed to analyze contributors: ${error.message}`);
  }
}

async function getCommitActivity(owner: string, repo: string) {
  try {
    const { data: commitActivity } = await octokit.repos.getCommitActivityStats({ owner, repo });
    const { data: codeFrequency } = await octokit.repos.getCodeFrequencyStats({ owner, repo });

    if (!commitActivity) {
      throw new Error("Commit activity data not available (repository may be empty or recently created)");
    }

    const totalCommits = commitActivity.reduce((sum, week) => sum + week.total, 0);
    const avgCommitsPerWeek = (totalCommits / commitActivity.length).toFixed(2);

    const last4Weeks = commitActivity.slice(-4);
    const recentCommits = last4Weeks.reduce((sum, week) => sum + week.total, 0);

    return {
      total_commits_last_year: totalCommits,
      avg_commits_per_week: avgCommitsPerWeek,
      commits_last_4_weeks: recentCommits,
      weekly_breakdown: last4Weeks.map((week) => ({
        week_timestamp: week.week,
        total_commits: week.total,
        daily_commits: week.days,
      })),
      code_frequency: codeFrequency ? {
        recent_additions: codeFrequency.slice(-4).reduce((sum, week) => sum + week[1], 0),
        recent_deletions: Math.abs(codeFrequency.slice(-4).reduce((sum, week) => sum + week[2], 0)),
      } : null,
    };
  } catch (error: any) {
    throw new Error(`Failed to fetch commit activity: ${error.message}`);
  }
}

async function analyzeIssueMetrics(owner: string, repo: string, state: "open" | "closed" | "all" = "all") {
  try {
    const { data: issues } = await octokit.issues.listForRepo({
      owner,
      repo,
      state,
      per_page: 100,
      sort: "created",
      direction: "desc",
    });

    // Filter out pull requests (GitHub API includes PRs in issues endpoint)
    const pureIssues = issues.filter((issue) => !issue.pull_request);

    const openIssues = pureIssues.filter((issue) => issue.state === "open");
    const closedIssues = pureIssues.filter((issue) => issue.state === "closed");

    const responseTimesMs: number[] = [];
    const resolutionTimesMs: number[] = [];

    for (const issue of closedIssues) {
      const created = new Date(issue.created_at).getTime();
      const closed = issue.closed_at ? new Date(issue.closed_at).getTime() : null;

      if (closed) {
        resolutionTimesMs.push(closed - created);
      }

      // Check for first comment as response time
      if (issue.comments > 0) {
        try {
          const { data: comments } = await octokit.issues.listComments({
            owner,
            repo,
            issue_number: issue.number,
            per_page: 1,
          });
          if (comments.length > 0) {
            const firstComment = new Date(comments[0].created_at).getTime();
            responseTimesMs.push(firstComment - created);
          }
        } catch {
          // Skip if comments fetch fails
        }
      }
    }

    const avgResponseTimeHours = responseTimesMs.length > 0
      ? (responseTimesMs.reduce((sum, time) => sum + time, 0) / responseTimesMs.length / (1000 * 60 * 60)).toFixed(2)
      : null;

    const avgResolutionTimeDays = resolutionTimesMs.length > 0
      ? (resolutionTimesMs.reduce((sum, time) => sum + time, 0) / resolutionTimesMs.length / (1000 * 60 * 60 * 24)).toFixed(2)
      : null;

    return {
      total_issues: pureIssues.length,
      open_issues: openIssues.length,
      closed_issues: closedIssues.length,
      avg_response_time_hours: avgResponseTimeHours,
      avg_resolution_time_days: avgResolutionTimeDays,
      recent_issues: pureIssues.slice(0, 5).map((issue) => ({
        number: issue.number,
        title: issue.title,
        state: issue.state,
        created_at: issue.created_at,
        comments: issue.comments,
        labels: issue.labels.map((label) => typeof label === 'string' ? label : label.name),
      })),
    };
  } catch (error: any) {
    throw new Error(`Failed to analyze issue metrics: ${error.message}`);
  }
}

async function analyzePRMetrics(owner: string, repo: string, state: "open" | "closed" | "all" = "all") {
  try {
    const { data: pullRequests } = await octokit.pulls.list({
      owner,
      repo,
      state,
      per_page: 100,
      sort: "created",
      direction: "desc",
    });

    const openPRs = pullRequests.filter((pr) => pr.state === "open");
    const closedPRs = pullRequests.filter((pr) => pr.state === "closed");
    const mergedPRs = pullRequests.filter((pr) => pr.merged_at !== null);

    const mergeTimesMs: number[] = [];

    for (const pr of mergedPRs) {
      const created = new Date(pr.created_at).getTime();
      const merged = pr.merged_at ? new Date(pr.merged_at).getTime() : null;

      if (merged) {
        mergeTimesMs.push(merged - created);
      }
    }

    const avgMergeTimeDays = mergeTimesMs.length > 0
      ? (mergeTimesMs.reduce((sum, time) => sum + time, 0) / mergeTimesMs.length / (1000 * 60 * 60 * 24)).toFixed(2)
      : null;

    return {
      total_prs: pullRequests.length,
      open_prs: openPRs.length,
      closed_prs: closedPRs.length,
      merged_prs: mergedPRs.length,
      merge_rate_percentage: pullRequests.length > 0
        ? ((mergedPRs.length / pullRequests.length) * 100).toFixed(2)
        : null,
      avg_merge_time_days: avgMergeTimeDays,
      recent_prs: pullRequests.slice(0, 5).map((pr) => ({
        number: pr.number,
        title: pr.title,
        state: pr.state,
        created_at: pr.created_at,
        merged_at: pr.merged_at,
        user: pr.user?.login,
      })),
    };
  } catch (error: any) {
    throw new Error(`Failed to analyze PR metrics: ${error.message}`);
  }
}

// Initialize MCP server
const server = new Server(
  {
    name: "mcp-github-analytics",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// Register tool list handler
server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools,
}));

// Register tool call handler
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  try {
    const { name, arguments: args } = request.params;

    switch (name) {
      case "get_repo_stats": {
        const validated = RepoStatsSchema.parse(args);
        const stats = await getRepoStats(validated.owner, validated.repo);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(stats, null, 2),
            },
          ],
        };
      }

      case "analyze_contributors": {
        const validated = ContributorAnalysisSchema.parse(args);
        const contributors = await analyzeContributors(
          validated.owner,
          validated.repo,
          validated.limit
        );
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(contributors, null, 2),
            },
          ],
        };
      }

      case "get_commit_activity": {
        const validated = CommitActivitySchema.parse(args);
        const activity = await getCommitActivity(validated.owner, validated.repo);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(activity, null, 2),
            },
          ],
        };
      }

      case "analyze_issue_metrics": {
        const validated = IssueMetricsSchema.parse(args);
        const metrics = await analyzeIssueMetrics(
          validated.owner,
          validated.repo,
          validated.state
        );
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(metrics, null, 2),
            },
          ],
        };
      }

      case "analyze_pr_metrics": {
        const validated = PullRequestMetricsSchema.parse(args);
        const metrics = await analyzePRMetrics(
          validated.owner,
          validated.repo,
          validated.state
        );
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(metrics, null, 2),
            },
          ],
        };
      }

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      throw new Error(`Invalid arguments: ${error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(', ')}`);
    }
    throw error;
  }
});

// Start server
async function main() {
  if (!process.env.GITHUB_TOKEN) {
    console.error("Warning: GITHUB_TOKEN environment variable not set. API rate limits will be severely restricted.");
  }

  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("GitHub Analytics MCP Server running on stdio");
}

main().catch((error) => {
  console.error("Server error:", error);
  process.exit(1);
});
