Add-Type -AssemblyName System.Drawing
$source = [System.Drawing.Bitmap]::FromFile('C:\Users\LENOVO\OneDrive\Documents\zenorix\pitbull\Article.png')
$image = $source.Clone([System.Drawing.Rectangle]::new(162,106,244,206), $source.PixelFormat)
$image.Save((Join-Path $PSScriptRoot 'client/public/images/home/product-premium-original.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$image.Dispose()
$source.Dispose()
