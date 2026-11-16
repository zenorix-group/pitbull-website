Add-Type -AssemblyName System.Drawing
$dest = Join-Path $PSScriptRoot 'client/public/images/product'
New-Item -ItemType Directory -Path $dest -Force | Out-Null
foreach ($index in 1..6) {
 $number = $index.ToString('00')
 Copy-Item -LiteralPath ('C:\Users\LENOVO\OneDrive\Documents\zenorix\pitbull\Card ' + $number + '.png') -Destination (Join-Path $dest ('feature-' + $number + '.png'))
}
$source = [System.Drawing.Bitmap]::FromFile('C:\Users\LENOVO\OneDrive\Documents\zenorix\pitbull\Single prod.png')
$regions = @(@('side',180,500,570,305),@('front',335,1070,75,80),@('rear',550,1070,70,80),@('top',740,1070,70,80))
foreach ($region in $regions) {
 $crop = $source.Clone([System.Drawing.Rectangle]::new($region[1],$region[2],$region[3],$region[4]),$source.PixelFormat)
 $crop.Save((Join-Path $dest ($region[0]+'.png')),[System.Drawing.Imaging.ImageFormat]::Png)
 $crop.Dispose()
}
$source.Dispose()
