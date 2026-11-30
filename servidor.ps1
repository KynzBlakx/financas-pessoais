# Servidor local do Finanças Pessoais
# Usa TcpListener (sem admin e sem dependências) e abre o navegador.
$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$rootWithSep = $root.TrimEnd('\') + '\'
$port = 8080
$url = "http://localhost:$port/"

$mime = @{
  '.html' = 'text/html; charset=utf-8'
  '.htm'  = 'text/html; charset=utf-8'
  '.css'  = 'text/css; charset=utf-8'
  '.js'   = 'application/javascript; charset=utf-8'
  '.json' = 'application/json; charset=utf-8'
  '.md'   = 'text/markdown; charset=utf-8'
  '.svg'  = 'image/svg+xml'
  '.png'  = 'image/png'
  '.jpg'  = 'image/jpeg'
  '.ico'  = 'image/x-icon'
  '.woff2' = 'font/woff2'
}

$listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, $port)
try {
  $listener.Start()
} catch {
  Write-Host ""
  Write-Host "Nao foi possivel abrir a porta $port." -ForegroundColor Red
  Write-Host "Feche outro programa que esteja usando essa porta e tente novamente."
  exit 1
}

Write-Host ""
Write-Host "Financas Pessoais rodando em $url" -ForegroundColor Green
Write-Host "Pressione Ctrl+C para encerrar."
Write-Host ""
try { Start-Process $url } catch { Write-Host "Abra manualmente: $url" }

try {
  while ($true) {
    $client = $listener.AcceptTcpClient()
    try {
      $client.ReceiveTimeout = 5000
      $stream = $client.GetStream()
      $reader = New-Object System.IO.StreamReader($stream, [System.Text.Encoding]::ASCII, $false, 1024, $true)
      $requestLine = $reader.ReadLine()
      if ([string]::IsNullOrWhiteSpace($requestLine)) { continue }

      $parts = $requestLine -split ' '
      if ($parts.Count -lt 2) { continue }
      $method = $parts[0].ToUpperInvariant()
      $target = $parts[1]

      # Consome os cabecalhos da requisicao.
      while (($line = $reader.ReadLine()) -ne $null -and $line -ne '') { }

      $path = ($target -split '\?')[0]
      try { $path = [System.Uri]::UnescapeDataString($path) } catch { $path = '/' }
      if ([string]::IsNullOrEmpty($path) -or $path -eq '/') { $path = '/index.html' }

      $relative = $path.TrimStart('/').Replace('/', '\')
      $full = [System.IO.Path]::GetFullPath((Join-Path $root $relative))

      if (-not $full.StartsWith($rootWithSep, [System.StringComparison]::OrdinalIgnoreCase)) {
        $status = 'HTTP/1.1 403 Forbidden'
        $contentType = 'text/plain; charset=utf-8'
        $body = [System.Text.Encoding]::UTF8.GetBytes('403 - Acesso negado')
      } elseif (-not (Test-Path -LiteralPath $full -PathType Leaf)) {
        $status = 'HTTP/1.1 404 Not Found'
        $contentType = 'text/plain; charset=utf-8'
        $body = [System.Text.Encoding]::UTF8.GetBytes('404 - Arquivo nao encontrado')
      } else {
        $status = 'HTTP/1.1 200 OK'
        $ext = [System.IO.Path]::GetExtension($full).ToLowerInvariant()
        if ($mime.ContainsKey($ext)) { $contentType = $mime[$ext] } else { $contentType = 'application/octet-stream' }
        $body = [System.IO.File]::ReadAllBytes($full)
      }

      $headers = "$status`r`nContent-Type: $contentType`r`nContent-Length: $($body.Length)`r`nCache-Control: no-store`r`nConnection: close`r`n`r`n"
      $headerBytes = [System.Text.Encoding]::ASCII.GetBytes($headers)
      $stream.Write($headerBytes, 0, $headerBytes.Length)
      if ($method -ne 'HEAD') { $stream.Write($body, 0, $body.Length) }
      $stream.Flush()
    } catch {
      # Requisicoes incompletas ou conexoes fechadas pelo navegador sao ignoradas.
    } finally {
      try { $client.Close() } catch { }
    }
  }
} finally {
  $listener.Stop()
  Write-Host ""
  Write-Host "Servidor encerrado."
}
