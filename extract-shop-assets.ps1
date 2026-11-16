Add-Type -AssemblyName System.Drawing
$source = [System.Drawing.Bitmap]::FromFile('C:\Users\LENOVO\OneDrive\Documents\zenorix\pitbull\Desktop - 4.png')
$crop = $source.Clone([System.Drawing.Rectangle]::new(0,0,1050,510),$source.PixelFormat)
$crop.Save((Join-Path $PSScriptRoot 'client/public/images/home/shop-hero-shoe.png'),[System.Drawing.Imaging.ImageFormat]::Png)
$crop.Dispose()
$source.Dispose()
