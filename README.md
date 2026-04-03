# MCP GitHub Analytics

A production-grade Model Context Protocol (MCP) server that provides Claude with deep GitHub repository analytics capabilities.

## What It Does

This MCP server gives Claude direct access to comprehensive GitHub repository analytics, enabling it to:

- Analyze repository health and popularity metrics
- Track contributor activity and engagement
- Monitor code frequency and commit patterns
- Measure issue response and resolution times
- Analyze pull request metrics and merge rates

Perfect for portfolio analysis, repository health checks, competitive analysis, and automated reporting.

## Features

### Available Tools

1. **get_repo_stats** - Comprehensive repository statistics
   - Stars, forks, watchers counts
   - Language distribution with percentages
   - Repository metadata and configuration
   - Creation and activity timestamps

2. **analyze_contributors** - Contributor activity analysis
   - Top contributors ranked by commit count
   - Contribution distribution
   - Contributor profiles and metadata

3. **get_commit_activity** - Code frequency and commit patterns
   - Total commits over the past year
   - Average commits per week
   - Recent activity trends
   - Code additions/deletions frequency

4. **analyze_issue_metrics** - Issue response and resolution analysis
   - Average response time to issues
   - Average resolution time
   - Open vs closed issue distribution
   - Recent issue summaries with labels

5. **analyze_pr_metrics** - Pull request metrics
   - Merge rate and statistics
   - Average time to merge
   - PR state distribution
   - Recent PR activity

## Installation

```bash
cd mcp-github-analytics
npm install
npm run build
```

## Configuration

### GitHub Token (Recommended)

For higher rate limits, set a GitHub personal access token:

```bash
export GITHUB_TOKEN="your_github_token_here"
```

Without a token, you'll be limited to 60 requests per hour. With a token, you get 5,000 requests per hour.

### Claude Code Configuration

Add to your Claude Code MCP settings (`~/Library/Application Support/Claude/claude_desktop_config.json` on macOS):

```json
{
  "mcpServers": {
    "github-analytics": {
      "command": "node",
      "args": ["/absolute/path/to/mcp-github-analytics/dist/index.js"],
      "env": {
        "GITHUB_TOKEN": "your_github_token_here"
      }
    }
  }
}
```

## Example Usage with Claude Code

Once configured, you can ask Claude:

> "Analyze the repository anthropics/anthropic-sdk-python - give me stats, top contributors, and recent commit activity"

> "Compare issue response times between facebook/react and vuejs/vue"

> "What's the merge rate and average PR merge time for microsoft/vscode?"

> "Show me the language distribution and top 5 contributors for tensorflow/tensorflow"

## Development

```bash
# Watch mode for development
npm run dev

# Build for production
npm run build

# Start the server
npm start
```

## API Rate Limits

- **Without token**: 60 requests/hour
- **With token**: 5,000 requests/hour

The server will warn you if no token is configured.

## Error Handling

The server includes comprehensive error handling for:
- Invalid repository names
- Network failures
- API rate limiting
- Missing or malformed data
- Schema validation errors

All errors are returned with clear, actionable messages.

## Tech Stack

- TypeScript for type safety
- @modelcontextprotocol/sdk for MCP protocol
- @octokit/rest for GitHub API access
- Zod for runtime schema validation

## License

MIT
