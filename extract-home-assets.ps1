Add-Type -AssemblyName System.Drawing
$source = [System.Drawing.Bitmap]::FromFile('C:\Users\LENOVO\OneDrive\Documents\zenorix\pitbull\Home.png')
$target = Join-Path $PSScriptRoot 'client/public/images/home'
New-Item -ItemType Directory -Path $target -Force | Out-Null
$regions = @(
 @('hero',0,72,876,290),
 @('category-green',37,835,200,274), @('category-red',238,835,200,274),
 @('banner-green',0,1140,876,339), @('banner-red',0,2045,876,339),
 @('sport',49,1700,166,139), @('executive',253,1700,166,139), @('premium',457,1700,166,139), @('esd',661,1700,166,139),
 @('coverall',49,3070,166,160), @('shirt',253,3070,166,160), @('uniform',457,3070,166,160), @('vest',661,3070,166,160),
 @('bulk',0,4463,876,339),
 @('user1',60,5215,32,33), @('user2',333,5215,32,33), @('user3',606,5215,32,33)
)
foreach ($region in $regions) {
 $scale = $source.Width / 876.0
 $rect = [System.Drawing.Rectangle]::new([int]($region[1]*$scale),[int]($region[2]*$scale),[int]($region[3]*$scale),[int]($region[4]*$scale))
 $crop = $source.Clone($rect,$source.PixelFormat)
 $crop.Save((Join-Path $target ($region[0]+'.jpg')),[System.Drawing.Imaging.ImageFormat]::Jpeg)
 $crop.Dispose()
}
$source.Dispose()
