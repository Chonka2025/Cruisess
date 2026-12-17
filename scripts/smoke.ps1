param(
  [string]$BaseUrl = 'http://localhost:3000/api',
  [string]$Email = 'passenger@example.com',
  [string]$Password = 'Passenger123!'
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$script:failures = 0

function Step([string]$name, [scriptblock]$action) {
  Write-Host "`n== $name" -ForegroundColor Cyan
  try {
    & $action
    Write-Host "   OK" -ForegroundColor Green
  } catch {
    $script:failures++
    Write-Host "   FAIL: $($_.Exception.Message)" -ForegroundColor Red
    if ($_.ErrorDetails.Message) { Write-Host "   $($_.ErrorDetails.Message)" -ForegroundColor DarkRed }
  }
}

function Invoke-Api {
  param(
    [string]$Method = 'GET',
    [string]$Path,
    $Body,
    $Headers = @{}
  )
  $params = @{
    Uri = "$BaseUrl$Path"
    Method = $Method
    Headers = $Headers
    ContentType = 'application/json'
  }
  if ($null -ne $Body) { $params.Body = ($Body | ConvertTo-Json -Depth 8) }
  Invoke-RestMethod @params
}

$state = @{}

Step 'GET /health' {
  $health = Invoke-Api -Path '/health'
  if ($health.status -ne 'ok') { throw 'health status is not ok' }
}

Step 'POST /auth/login' {
  $login = Invoke-Api -Method POST -Path '/auth/login' -Body @{ email = $Email; password = $Password }
  if (-not $login.accessToken) { throw 'no accessToken' }
  $state.headers = @{ Authorization = "Bearer $($login.accessToken)" }
  $state.user = $login.user
  Write-Host "   user: $($login.user.fullName) [$($login.user.role)]"
}

Step 'GET /auth/me' {
  $me = Invoke-Api -Path '/auth/me' -Headers $state.headers
  if (-not $me.user) { throw 'no user' }
}

Step 'GET /cruises' {
  $list = Invoke-Api -Path '/cruises?limit=3&sort=date_asc'
  if (-not $list.items -or $list.items.Count -lt 1) { throw 'empty catalog' }
  $state.cruiseId = $list.items[0].id
  Write-Host "   cruises: $($list.total), first: $($list.items[0].route.name) ($($list.items[0].departureDate))"
}

Step 'GET /cruises/:id' {
  $details = Invoke-Api -Path "/cruises/$($state.cruiseId)"
  $cabin = $details.cruise.decks | ForEach-Object { $_.cabins } | Where-Object { $_.available -gt 0 } | Select-Object -First 1
  if (-not $cabin) { throw 'no available cabin' }
  $state.cabinId = $cabin.id
  $state.decks = $details.cruise.decks.Count
  $state.stops = $details.cruise.stops.Count
  Write-Host "   decks: $($state.decks), stops: $($state.stops), cabin: $($cabin.number) ($($cabin.price) RUB)"
}

Step 'GET /services' {
  $services = Invoke-Api -Path '/services'
  $state.services = @($services.items | Select-Object -First 2)
  Write-Host "   services: $($services.items.Count)"
}

Step 'POST /orders/quote' {
  $body = @{
    cruiseId = $state.cruiseId
    cabinId = $state.cabinId
    passengers = 2
    services = @($state.services | ForEach-Object { @{ serviceId = $_.id; quantity = 2 } })
  }
  $quote = Invoke-Api -Method POST -Path '/orders/quote' -Body $body -Headers $state.headers
  $state.quote = $quote.quote
  $state.quoteBody = $body
  if ($null -eq $state.quote.total -or $state.quote.total -le 0) { throw 'quote total is invalid' }
  Write-Host "   total: $($state.quote.total) RUB, discount: $($state.quote.discountTotal)"
}

Step 'POST /orders' {
  $created = Invoke-Api -Method POST -Path '/orders' -Body $state.quoteBody -Headers $state.headers
  $state.orderId = $created.order.id
  if ($created.order.status -ne 'pending') { throw "unexpected status $($created.order.status)" }
  Write-Host "   order #$($state.orderId), total: $($created.order.totals.total)"
}

Step 'GET /orders/my' {
  $orders = Invoke-Api -Path '/orders/my' -Headers $state.headers
  if (-not ($orders.items | Where-Object { $_.id -eq $state.orderId })) { throw 'created order not listed' }
  Write-Host "   orders: $($orders.items.Count)"
}

Step 'POST /orders/:id/pay (success card)' {
  $paid = Invoke-Api -Method POST -Path "/orders/$($state.orderId)/pay" -Headers $state.headers -Body @{
    cardNumber = '4242 4242 4242 4242'
    holder = 'IVAN IVANOV'
    expiry = '12/30'
    cvv = '123'
  }
  if ($paid.order.status -ne 'paid') { throw "unexpected status $($paid.order.status)" }
  Write-Host "   status: $($paid.order.status)"
}

Step 'GET /orders/:id/voucher (PDF)' {
  $tmp = Join-Path $env:TEMP "voucher-$($state.orderId).pdf"
  Invoke-WebRequest -UseBasicParsing -Uri "$BaseUrl/orders/$($state.orderId)/voucher" -Headers $state.headers -OutFile $tmp
  $bytes = [IO.File]::ReadAllBytes($tmp)
  if ($bytes.Length -lt 1000) { throw 'PDF looks empty' }
  $magic = [Text.Encoding]::ASCII.GetString($bytes[0..3])
  if ($magic -ne '%PDF') { throw "not a PDF: $magic" }
  Write-Host "   saved: $tmp ($([math]::Round($bytes.Length / 1KB)) KB)"
  Remove-Item $tmp -Force
}

Step 'POST /orders/:id/voucher/send' {
  $sent = Invoke-Api -Method POST -Path "/orders/$($state.orderId)/voucher/send" -Headers $state.headers
  if ([string]::IsNullOrWhiteSpace($sent.message)) { throw 'empty response message' }
  Write-Host "   message: $($sent.message.Length) chars"
}

Step 'GET /notifications' {
  $notifications = Invoke-Api -Path '/notifications' -Headers $state.headers
  if (-not $notifications.items) { throw 'no notifications' }
  Write-Host "   notifications: $($notifications.items.Count)"
}

Step 'Operator: login + stats' {
  $login = Invoke-Api -Method POST -Path '/auth/login' -Body @{ email = 'operator@river.ru'; password = 'Operator123!' }
  $headers = @{ Authorization = "Bearer $($login.accessToken)" }
  $stats = Invoke-Api -Path '/operator/stats' -Headers $headers
  Write-Host "   orders: $($stats.ordersTotal), revenue: $($stats.revenue), active cruises: $($stats.activeCruises)"
}

Write-Host ''
if ($script:failures -gt 0) {
  Write-Host "SMOKE FAILED: $($script:failures) step(s)" -ForegroundColor Red
  exit 1
}
Write-Host 'SMOKE PASSED' -ForegroundColor Green
