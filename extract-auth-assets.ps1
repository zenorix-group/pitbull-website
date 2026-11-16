Add-Type -AssemblyName System.Drawing
$taskAssetRoot = Join-Path $PSScriptRoot 'client/public/images/auth'
New-Item -ItemType Directory -Force -Path $taskAssetRoot | Out-Null
function Export-AuthCrop($sourceName, $targetName, $x, $y, $width, $height) {
  $taskSourcePath = Join-Path (Split-Path $PSScriptRoot -Parent) $sourceName
  $taskSource = [System.Drawing.Bitmap]::FromFile($taskSourcePath)
  try {
    $taskCrop = $taskSource.Clone([System.Drawing.Rectangle]::new($x,$y,$width,$height), [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    try { $taskCrop.Save((Join-Path $taskAssetRoot $targetName), [System.Drawing.Imaging.ImageFormat]::Png) } finally { $taskCrop.Dispose() }
  } finally { $taskSource.Dispose() }
}
Export-AuthCrop 'Sign in.png' 'sign-in-art.png' 181 95 575 792
Export-AuthCrop 'Sign up.png' 'sign-up-art.png' 755 58 494 867
Copy-Item -LiteralPath (Join-Path (Split-Path $PSScriptRoot -Parent) 'Hero.png') -Destination (Join-Path $taskAssetRoot 'backdrop.png') -Force
