# Install the standing README instruction for the current user's Codex projects.
[CmdletBinding(SupportsShouldProcess)]
param([string]$ConfigDirectory)
$ErrorActionPreference = 'Stop'
$codexDirectory = if ($ConfigDirectory) { $ConfigDirectory } elseif ($env:CODEX_HOME) { $env:CODEX_HOME } else { Join-Path $HOME '.codex' }
$instructions = Join-Path $codexDirectory 'AGENTS.md'
$override = Join-Path $codexDirectory 'AGENTS.override.md'
if ((Test-Path -LiteralPath $override) -and (Get-Item -LiteralPath $override).Length) { $instructions = $override }
$marker = '<!-- rustyorb-readme-standard -->'
$existing = if (Test-Path -LiteralPath $instructions) { [IO.File]::ReadAllText($instructions) } else { '' }
if ($existing.Contains($marker)) { Write-Output "Already installed in $instructions"; return }
$rule = @"
$marker
## GitHub README house style

For every GitHub repository you work on for this user, apply the standing README standard whenever creating, editing or reviewing its README, including during release, push or merge work that affects the documented product. Read the full standard at https://github.com/rustyorb/Cymatyx/blob/main/docs/standards/github-readme.md before editing. Use the repository's own branding, current behaviors and actual captures. Preserve its illustrated structure and technical depth. When the product changes, reconcile the whole page with the current build, including its hero, diagrams, captions and commands. Verify the rendered result. A push or merge alone does not require a README rewrite.
<!-- /rustyorb-readme-standard -->
"@
if ($PSCmdlet.ShouldProcess($instructions, 'Append README house style')) {
    [IO.Directory]::CreateDirectory($codexDirectory) | Out-Null
    [IO.File]::AppendAllText($instructions, [Environment]::NewLine + [Environment]::NewLine + $rule + [Environment]::NewLine, [Text.UTF8Encoding]::new($false))
    Write-Output "Installed in $instructions"
}
