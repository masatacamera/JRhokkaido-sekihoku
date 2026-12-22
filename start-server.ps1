# Windows標準PowerShellのみで動く軽量ローカルWebサーバー（Node/Python不要）
# + JR北海道公式運行情報（webunkou）リアルタイム中継プロキシ /api/jr-status
param(
  [int]$Port = 8765
)

[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$Root = $PSScriptRoot
$Prefix = "http://localhost:$Port/"

$Listener = New-Object System.Net.HttpListener
$Listener.Prefixes.Add($Prefix)
$Listener.Start()

Write-Host "北鉄レーダー ローカルサーバーを起動しました: $Prefix" -ForegroundColor Cyan
Write-Host "JR北海道 運行情報プロキシ: ${Prefix}api/jr-status" -ForegroundColor Green
Write-Host "終了するには Ctrl+C を押してください。" -ForegroundColor DarkGray

$MimeTypes = @{
  ".html" = "text/html; charset=utf-8"
  ".css"  = "text/css; charset=utf-8"
  ".js"   = "application/javascript; charset=utf-8"
  ".json" = "application/json; charset=utf-8"
  ".webmanifest" = "application/manifest+json; charset=utf-8"
  ".svg"  = "image/svg+xml"
  ".png"  = "image/png"
  ".ico"  = "image/x-icon"
}

$JrCacheJson = $null
$JrCacheTime = [DateTime]::MinValue

function Get-JrHokkaidoStatusJson {
  $now = [DateTime]::UtcNow
  if ($script:JrCacheJson -and ($now - $script:JrCacheTime).TotalSeconds -lt 60) {
    return $script:JrCacheJson
  }

  $wc = New-Object System.Net.WebClient
  $wc.Encoding = [System.Text.Encoding]::UTF8
  $wc.Headers.Add("User-Agent", "Mozilla/5.0 HokkaidoRailRadar/1.0")

  try {
    $raw04 = $wc.DownloadString("https://www3.jrhokkaido.co.jp/webunkou/json/senku/senku_04.json").TrimStart([char]0xFEFF)
    $raw05 = $wc.DownloadString("https://www3.jrhokkaido.co.jp/webunkou/json/senku/senku_05.json").TrimStart([char]0xFEFF)
    $j04 = $raw04 | ConvertFrom-Json
    $j05 = $raw05 | ConvertFrom-Json

    $payload = [ordered]@{
      ok = $true
      fetchedAt = (Get-Date).ToString("yyyy-MM-dd HH:mm:ss")
      officialTime = if ($j05.time) { $j05.time } else { $j04.time }
      sourceUrl = "https://www3.jrhokkaido.co.jp/webunkou/"
      doto = $j04.today
      dohoku = $j05.today
    }
    $script:JrCacheJson = ($payload | ConvertTo-Json -Depth 8 -Compress)
    $script:JrCacheTime = $now
    return $script:JrCacheJson
  } catch {
    $errPayload = [ordered]@{
      ok = $false
      fetchedAt = (Get-Date).ToString("yyyy-MM-dd HH:mm:ss")
      error = $_.Exception.Message
      sourceUrl = "https://www3.jrhokkaido.co.jp/webunkou/"
    }
    return ($errPayload | ConvertTo-Json -Depth 4 -Compress)
  } finally {
    $wc.Dispose()
  }
}

try {
  while ($Listener.IsListening) {
    $Context = $Listener.GetContext()
    $ReqPath = $Context.Request.Url.AbsolutePath.TrimStart('/')
    $Res = $Context.Response

    if ($ReqPath -eq "api/jr-status") {
      $JsonStr = Get-JrHokkaidoStatusJson
      $Bytes = [System.Text.Encoding]::UTF8.GetBytes($JsonStr)
      $Res.ContentType = "application/json; charset=utf-8"
      $Res.Headers.Add("Cache-Control", "no-store")
      $Res.ContentLength64 = $Bytes.Length
      $Res.StatusCode = 200
      $Res.OutputStream.Write($Bytes, 0, $Bytes.Length)
      $Res.Close()
      continue
    }

    if ([string]::IsNullOrWhiteSpace($ReqPath)) { $ReqPath = "index.html" }

    $FilePath = Join-Path $Root ($ReqPath -replace '/', '\')

    if (Test-Path $FilePath -PathType Leaf) {
      $Ext = [System.IO.Path]::GetExtension($FilePath).ToLower()
      $Res.ContentType = if ($MimeTypes.ContainsKey($Ext)) { $MimeTypes[$Ext] } else { "application/octet-stream" }
      $Bytes = [System.IO.File]::ReadAllBytes($FilePath)
      $Res.ContentLength64 = $Bytes.Length
      $Res.StatusCode = 200
      $Res.OutputStream.Write($Bytes, 0, $Bytes.Length)
    } else {
      $Res.StatusCode = 404
      $Msg = [System.Text.Encoding]::UTF8.GetBytes("Not Found: $ReqPath")
      $Res.OutputStream.Write($Msg, 0, $Msg.Length)
    }
    $Res.Close()
  }
} finally {
  $Listener.Stop()
}
