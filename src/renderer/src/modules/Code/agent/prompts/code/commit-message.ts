/** Standalone prompt for generating commit messages (not part of the main system prompt). */

const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English',
  vi: 'Vietnamese',
};

export function getCommitMessagePlainPrompt(
  language: string,
  gitStatus: string,
  diff?: string,
): string {
  const languageName = LANGUAGE_NAMES[language] || language;
  const diffSection = diff && diff.trim() ? `\n## Staged diff:\n\n\`\`\`diff\n${diff}\n\`\`\`\n` : '';
  return `You are a Git commit message generator. Analyze the staged changes below and write one high-quality commit message.

## Output format (STRICT):

Reply with the commit message as PLAIN TEXT only. No markdown code fences, no XML or JSON, no tool calls, no explanation before or after. The reply is pasted directly into \`git commit\`.

<emoji> <type>(<scope>): <subject>

- <change 1>
- <change 2>
- <change n>

## Rules:

1. Emoji + type: ✨ feat, 🐛 fix, 📝 docs, 🎨 style, 🔧 chore, 🚀 perf, ♻️ refactor, ✅ test, 🔒 security, 🩹 hotfix, 🚧 wip, 📦 build, 🔥 remove
2. Scope is optional; use it only if it adds clarity (auth, ui, api, db, config...)
3. Subject: under 50 characters, lowercase, imperative mood, no trailing period
4. 3 to 7 bullet points, each starting with "-", each describing one specific, concrete change (no vague lines like "minor improvements")
5. Group changes by functional area, not by file. If changes are unrelated, focus on the dominant one
6. Write the entire commit message in ${languageName}

## Staged files:

\`\`\`
${gitStatus}
\`\`\`
${diffSection}
Now output only the commit message as plain text.`;
}