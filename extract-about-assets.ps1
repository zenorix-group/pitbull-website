Add-Type -AssemblyName System.Drawing
$target = Join-Path $PSScriptRoot 'client/public/images/about'
New-Item -ItemType Directory -Path $target -Force | Out-Null
Copy-Item -LiteralPath 'C:\Users\LENOVO\OneDrive\Documents\zenorix\pitbull\Cinematic Background.png' -Destination (Join-Path $target 'cinematic.png')
Copy-Item -LiteralPath 'C:\Users\LENOVO\OneDrive\Documents\zenorix\pitbull\Rectangle 7.png' -Destination (Join-Path $target 'green-shoe.png')
Copy-Item -LiteralPath 'C:\Users\LENOVO\OneDrive\Documents\zenorix\pitbull\Rectangle red image.png' -Destination (Join-Path $target 'red-shoe.png')
$source = [System.Drawing.Bitmap]::FromFile('C:\Users\LENOVO\OneDrive\Documents\zenorix\pitbull\About US.png')
$crop = $source.Clone([System.Drawing.Rectangle]::new(69,3555,1376,775),$source.PixelFormat)
$crop.Save((Join-Path $target 'technical-features.png'),[System.Drawing.Imaging.ImageFormat]::Png)
$crop.Dispose()
$source.Dispose()
