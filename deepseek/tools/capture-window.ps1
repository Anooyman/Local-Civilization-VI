param(
  [string]$Out = 'tools\shots\window.png',
  [int]$X = 37, [int]$Y = 30, [int]$W = 1586, [int]$H = 993,
  [int]$CropLeft = 0, [int]$CropTop = 0, [int]$CropW = 0, [int]$CropH = 0
)
Add-Type -AssemblyName System.Drawing
$bmp = New-Object System.Drawing.Bitmap $W,$H
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.CopyFromScreen($X,$Y,0,0,$bmp.Size)
$g.Dispose()
if ($CropW -gt 0 -and $CropH -gt 0) {
  $crop = New-Object System.Drawing.Bitmap $CropW,$CropH
  $g2 = [System.Drawing.Graphics]::FromImage($crop)
  $g2.DrawImage($bmp, (New-Object System.Drawing.Rectangle 0,0,$CropW,$CropH), (New-Object System.Drawing.Rectangle $CropLeft,$CropTop,$CropW,$CropH), [System.Drawing.GraphicsUnit]::Pixel)
  $g2.Dispose(); $bmp.Dispose()
  $path = Join-Path (Get-Location) $Out
  New-Item -ItemType Directory -Force -Path (Split-Path $path) | Out-Null
  $crop.Save($path,[System.Drawing.Imaging.ImageFormat]::Png)
  $crop.Dispose()
} else {
  $path = Join-Path (Get-Location) $Out
  New-Item -ItemType Directory -Force -Path (Split-Path $path) | Out-Null
  $bmp.Save($path,[System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
}
Write-Output "saved $Out"
