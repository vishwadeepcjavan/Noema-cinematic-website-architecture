param(
  [string]$Path
)
Add-Type -AssemblyName System.Drawing
$img = [System.Drawing.Bitmap]::FromFile((Resolve-Path $Path))
$w = $img.Width; $h = $img.Height
$sr = 0.0; $sg = 0.0; $sb = 0.0; $n = 0; $sat = 0.0; $luma = 0.0
$bright = 0; $warm = 0
for ($y = 0; $y -lt $h; $y += 3) {
  for ($x = 0; $x -lt $w; $x += 3) {
    $c = $img.GetPixel($x, $y)
    $r = $c.R / 255.0; $g = $c.G / 255.0; $b = $c.B / 255.0
    $mx = [Math]::Max($r, [Math]::Max($g, $b)); $mn = [Math]::Min($r, [Math]::Min($g, $b))
    $sat += if ($mx -gt 0) { ($mx - $mn) / $mx } else { 0 }
    $luma += 0.2126 * $r + 0.7152 * $g + 0.0722 * $b
    $sr += $r; $sg += $g; $sb += $b; $n++
    if ($luma / $n -gt 0.5) { $bright++ }
    if (($sr - $sb) / $n -gt 0.08) { $warm++ }
  }
}
$img.Dispose()
$mr = $sr / $n; $mg = $sg / $n; $mb = $sb / $n
[pscustomobject]@{
  File = (Split-Path $Path -Leaf)
  MeanR = [Math]::Round($mr, 3)
  MeanG = [Math]::Round($mg, 3)
  MeanB = [Math]::Round($mb, 3)
  MeanLuma = [Math]::Round($luma / $n, 3)
  WarmthRB = [Math]::Round($mr - $mb, 3)
  MeanSat = [Math]::Round($sat / $n, 3)
} | Format-List
