# 用远程调试端口启动 Chrome，供 Playwright MCP 连接（不经 Edge）。
# 用法：先关闭所有 Chrome 窗口，再运行本脚本；MCP 改为 --cdp-endpoint http://127.0.0.1:9222 且去掉 --extension。
$chrome = "${env:ProgramFiles}\Google\Chrome\Application\chrome.exe"
$userData = Join-Path $env:LOCALAPPDATA "Google\Chrome\User Data"
$port = 9222

if (-not (Test-Path $chrome)) {
  Write-Error "未找到 Chrome: $chrome"
  exit 1
}

Write-Host "启动 Chrome（user-data-dir: $userData, CDP: $port）"
Write-Host "关闭此 Chrome 后 MCP 会断开。"
Start-Process -FilePath $chrome -ArgumentList @(
  "--remote-debugging-port=$port",
  "--user-data-dir=`"$userData`"",
  "https://github.com/yArna/isChinaUser"
)