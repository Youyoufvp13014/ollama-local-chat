# ============================================================
#  Local AI - mini serveur local pour Windows
#  Aucune installation : Windows PowerShell est deja present.
#  Aucun droit administrateur necessaire.
#  Garde cette fenetre ouverte pendant l'utilisation. Ctrl+C pour arreter.
# ============================================================

$ErrorActionPreference = 'Stop'

$root = $PSScriptRoot
if ([string]::IsNullOrEmpty($root)) { $root = (Get-Location).Path }
$root = [System.IO.Path]::GetFullPath($root)

# --- Types de fichiers connus -------------------------------------------
$mime = @{
    '.html'  = 'text/html; charset=utf-8'
    '.htm'   = 'text/html; charset=utf-8'
    '.css'   = 'text/css; charset=utf-8'
    '.js'    = 'application/javascript; charset=utf-8'
    '.mjs'   = 'application/javascript; charset=utf-8'
    '.json'  = 'application/json; charset=utf-8'
    '.map'   = 'application/json; charset=utf-8'
    '.svg'   = 'image/svg+xml'
    '.png'   = 'image/png'
    '.jpg'   = 'image/jpeg'
    '.jpeg'  = 'image/jpeg'
    '.gif'   = 'image/gif'
    '.webp'  = 'image/webp'
    '.ico'   = 'image/x-icon'
    '.woff'  = 'font/woff'
    '.woff2' = 'font/woff2'
    '.ttf'   = 'font/ttf'
    '.txt'   = 'text/plain; charset=utf-8'
    '.md'    = 'text/plain; charset=utf-8'
}

function Send-Reply {
    param(
        [System.IO.Stream]$Stream,
        [int]$Code,
        [string]$Reason,
        [string]$Type,
        [byte[]]$Body,
        [bool]$HeadOnly
    )

    $head = "HTTP/1.1 $Code $Reason`r`n" +
            "Content-Type: $Type`r`n" +
            "Content-Length: $($Body.Length)`r`n" +
            "Cache-Control: no-store`r`n" +
            "Connection: close`r`n`r`n"

    $headBytes = [System.Text.Encoding]::ASCII.GetBytes($head)
    $Stream.Write($headBytes, 0, $headBytes.Length)

    if (-not $HeadOnly -and $Body.Length -gt 0) {
        $Stream.Write($Body, 0, $Body.Length)
    }
    $Stream.Flush()
}

function Send-Error {
    param(
        [System.IO.Stream]$Stream,
        [int]$Code,
        [string]$Reason,
        [string]$Message,
        [bool]$HeadOnly
    )

    $text = "<!doctype html><meta charset=""utf-8""><title>$Code $Reason</title>" +
            "<body style=""font-family:system-ui,sans-serif;padding:2rem;background:#111;color:#eee"">" +
            "<h1>$Code - $Reason</h1><p>$Message</p>" +
            "<p><a style=""color:#7cc4ff"" href=""/"">Retour a l'interface</a></p></body>"
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($text)
    Send-Reply -Stream $Stream -Code $Code -Reason $Reason -Type 'text/html; charset=utf-8' -Body $bytes -HeadOnly $HeadOnly
}

function Handle-Client {
    param([System.Net.Sockets.TcpClient]$Client)

    $stream = $Client.GetStream()
    $stream.ReadTimeout = 800      # connexion ouverte par le navigateur sans rien envoyer
    $stream.WriteTimeout = 8000

    $reader = New-Object System.IO.StreamReader -ArgumentList ($stream, [System.Text.Encoding]::ASCII, $false, 1024, $true)

    $requestLine = $reader.ReadLine()
    if ([string]::IsNullOrWhiteSpace($requestLine)) { return }

    # on vide les en-tetes de la requete
    while ($true) {
        $line = $reader.ReadLine()
        if ($null -eq $line -or $line -eq '') { break }
    }

    $parts = $requestLine.Split(' ')
    if ($parts.Length -lt 2) {
        Send-Error -Stream $stream -Code 400 -Reason 'Requete invalide' -Message 'La demande du navigateur est incomplete.' -HeadOnly $false
        return
    }

    $method = $parts[0]
    $headOnly = ($method -eq 'HEAD')

    if ($method -ne 'GET' -and $method -ne 'HEAD') {
        Send-Error -Stream $stream -Code 405 -Reason 'Methode non autorisee' -Message 'Cette adresse ne repond qu aux navigations normales.' -HeadOnly $false
        return
    }

    $rawPath = $parts[1].Split('?')[0].Replace('\', '/')
    try { $rawPath = [System.Uri]::UnescapeDataString($rawPath) } catch { }
    if ($rawPath -eq '' -or $rawPath -eq '/') { $rawPath = '/index.html' }
    if ($rawPath.EndsWith('/')) { $rawPath = $rawPath + 'index.html' }

    $relative = $rawPath.TrimStart('/').Replace('/', [System.IO.Path]::DirectorySeparatorChar)
    $full = [System.IO.Path]::GetFullPath((Join-Path $root $relative))

    # securite : on ne sort jamais du dossier de l'application
    if (-not $full.StartsWith($root, [System.StringComparison]::OrdinalIgnoreCase)) {
        Send-Error -Stream $stream -Code 403 -Reason 'Acces refuse' -Message 'Ce fichier est en dehors du dossier de l application.' -HeadOnly $headOnly
        return
    }

    if (-not (Test-Path -LiteralPath $full -PathType Leaf)) {
        Send-Error -Stream $stream -Code 404 -Reason 'Fichier introuvable' -Message "Le fichier demande n existe pas : $relative" -HeadOnly $headOnly
        return
    }

    $ext = [System.IO.Path]::GetExtension($full).ToLowerInvariant()
    if ($mime.ContainsKey($ext)) { $type = $mime[$ext] } else { $type = 'application/octet-stream' }
    $bytes = [System.IO.File]::ReadAllBytes($full)
    Send-Reply -Stream $stream -Code 200 -Reason 'OK' -Type $type -Body $bytes -HeadOnly $headOnly
}

# --- On prend le premier port libre entre 3000 et 3010 ------------------
$listener = $null
$port = 0
foreach ($candidate in 3000..3010) {
    $tryListener = $null
    try {
        $tryListener = New-Object System.Net.Sockets.TcpListener -ArgumentList ([System.Net.IPAddress]::Loopback), $candidate
        $tryListener.Start()
        $listener = $tryListener
        $port = $candidate
        break
    }
    catch {
        if ($tryListener) { try { $tryListener.Stop() } catch { } }
    }
}

if (-not $listener) {
    Write-Host ""
    Write-Host "  Impossible de demarrer : les ports 3000 a 3010 sont tous occupes." -ForegroundColor Red
    Write-Host "  Ferme les autres fenetres du programme, puis relance ce fichier."
    Write-Host ""
    Read-Host "Appuie sur Entree pour fermer"
    exit 1
}

$url = "http://127.0.0.1:$port/"

Write-Host ""
Write-Host "  Local AI - interface locale" -ForegroundColor Cyan
Write-Host "  Adresse : $url"
Write-Host ""

# --- Petit etat des lieux sur Ollama (facultatif) -----------------------
try {
    $null = Invoke-WebRequest -Uri "http://127.0.0.1:11434/api/tags" -UseBasicParsing -TimeoutSec 2
    Write-Host "  Ollama : connecte." -ForegroundColor Green
}
catch {
    Write-Host "  Ollama : pas de reponse pour le moment." -ForegroundColor Yellow
    Write-Host "  (Lance l'application Ollama, puis rafraichis la page.)"
}

Write-Host ""
Write-Host "  Le navigateur va s'ouvrir. Garde cette fenetre ouverte."
Write-Host "  Pour arreter : ferme cette fenetre, ou Ctrl+C."
Write-Host ""

# --- Ouverture du navigateur -------------------------------------------
if (-not $env:LOCALAI_NO_BROWSER) {
    try { Start-Process $url } catch { }
}

# --- Boucle principale --------------------------------------------------
while ($true) {
    $client = $null
    try {
        $client = $listener.AcceptTcpClient()
    }
    catch {
        # listener arrete (Ctrl+C) : on sort proprement
        break
    }

    try {
        Handle-Client -Client $client
    }
    catch {
        # client parti, connexion vide, fichier verrouille : on ignore et on continue
    }
    finally {
        if ($client) { try { $client.Close() } catch { } }
    }
}
