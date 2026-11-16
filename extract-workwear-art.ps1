Add-Type -AssemblyName System.Drawing
$source = [System.Drawing.Bitmap]::FromFile('C:\Users\LENOVO\OneDrive\Documents\zenorix\pitbull\card 2.png')
$image = $source.Clone([System.Drawing.Rectangle]::new(145,132,160,148), $source.PixelFormat)
$image.Save((Join-Path $PSScriptRoot 'client/public/images/home/workwear-coverall-original.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$image.Dispose()
$source.Dispose()
