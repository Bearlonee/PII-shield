# PowerShell script to create admin account
# Run this in PowerShell: .\create_admin.ps1

$body = @{
    email = "admin@pii-shield.com"
    password = "admin123"
} | ConvertTo-Json

$headers = @{
    "Content-Type" = "application/json"
    "X-Admin-Secret" = "admin123"  # Change this to match your Render ADMIN_SECRET
}

try {
    $response = Invoke-RestMethod -Uri "https://pii-shield-backend.onrender.com/api/create-admin" `
        -Method POST `
        -Headers $headers `
        -Body $body
    
    Write-Host "✅ Admin created successfully!" -ForegroundColor Green
    Write-Host "Email: $($response.email)" -ForegroundColor Cyan
    Write-Host "Role: $($response.role)" -ForegroundColor Cyan
    Write-Host "ID: $($response.id)" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "⚠️  Remember to change the password after first login!" -ForegroundColor Yellow
} catch {
    Write-Host "❌ Error: $($_.Exception.Message)" -ForegroundColor Red
    if ($_.ErrorDetails.Message) {
        Write-Host "Details: $($_.ErrorDetails.Message)" -ForegroundColor Red
    }
}

